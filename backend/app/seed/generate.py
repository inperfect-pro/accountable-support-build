import random
import secrets
import unicodedata
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import Connection, insert

from backend.app import schema
from backend.app.seed.articles import ARTICLES
from backend.app.seed.people import CUSTOMERS, TEAM
from backend.app.seed.scenarios import SCENARIOS, Scenario

# Hours allowed for the first reply and for solving, by priority (docs/intent.md).
TARGET_HOURS = {"Urgent": (1, 4), "High": (4, 24), "Normal": (8, 72), "Low": (24, 168)}
PRIORITY_WEIGHTS = {"Low": 22, "Normal": 43, "High": 24, "Urgent": 11}

# How many unsolved tickets to make, as (status, how close to its target).
# "ok" has time to spare, "close" has little left and "breached" has none.
UNSOLVED = (
    [("New", "ok")] * 7 + [("New", "close")] * 3 + [("New", "breached")] * 3
    + [("Open", "ok")] * 12 + [("Open", "close")] * 5 + [("Open", "breached")] * 4
    + [("Waiting on customer", "ok")] * 9 + [("Waiting on customer", "close")] * 2
    + [("Waiting on customer", "breached")] * 2
)
SOLVED_COUNT = 103
HISTORY_DAYS = 90

RATING_COMMENTS = {
    5: ["Quick and clear, thank you.", "Sorted the same day. Great help.",
        "Explained what went wrong, which we appreciated."],
    4: ["All working now.", "Good help, took a little longer than we hoped.", "Happy with the fix."],
    3: ["Fixed in the end.", "We had to chase once."],
    2: ["Took too long while we were losing orders.", "Had to explain the problem twice."],
    1: ["Still not happy with how long this took."],
}


@dataclass
class Draft:
    """A ticket being put together, before it has a number."""

    created_at: datetime
    priority: str
    status: str
    scenario: Scenario
    contact_id: int
    contact_first: str
    assignee: int | None = None
    first_replied_at: datetime | None = None
    solved_at: datetime | None = None
    events: list[dict[str, Any]] = field(default_factory=list)
    rating: dict[str, Any] | None = None

    def add(
        self,
        kind: str,
        at: datetime,
        *,
        author: int | None = None,
        body: str | None = None,
        old: str | None = None,
        new: str | None = None,
    ) -> None:
        text = None if body is None else body.replace("{first}", self.contact_first)
        self.events.append(
            {"kind": kind, "author_id": author, "body": text, "old_value": old,
             "new_value": new, "created_at": at}
        )


def email_for(name: str, organization: str) -> str:
    def slug(text: str) -> str:
        plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
        return "".join(c for c in plain.lower().replace("&", "and") if c.isalnum())

    first, last = name.split(" ", 1)
    return f"{slug(first)}.{slug(last)}@{slug(organization)}.example"


def seed_people(connection: Connection) -> list[tuple[int, str, str]]:
    """Returns each contact's id, first name and industry."""
    connection.execute(
        insert(schema.team_members), [{"id": i, "name": n} for i, n in enumerate(TEAM, 1)]
    )
    found: list[tuple[int, str, str]] = []
    rows: list[dict[str, Any]] = []
    for org_id, (org, industry, main, title, others) in enumerate(CUSTOMERS, 1):
        connection.execute(
            insert(schema.organizations).values(id=org_id, name=org, industry=industry)
        )
        for name, job_title in [(main, title), *others]:
            contact_id = len(rows) + 1
            rows.append(
                {"id": contact_id, "organization_id": org_id, "name": name,
                 "job_title": job_title, "email": email_for(name, org),
                 "is_main": name == main}
            )
            found.append((contact_id, name.split()[0], industry))
    connection.execute(insert(schema.contacts), rows)
    return found


def seed_articles(connection: Connection, now: datetime, rng: random.Random) -> dict[str, int]:
    ids: dict[str, int] = {}
    for article_id, (key, title, category, body) in enumerate(ARTICLES, 1):
        created = now - timedelta(days=rng.uniform(100, 300))
        connection.execute(
            insert(schema.articles).values(
                id=article_id, title=title, category=category, body=body,
                created_at=created,
                updated_at=created + timedelta(days=rng.uniform(0, 90)),
            )
        )
        ids[key] = article_id
    return ids


def unsolved_age(status: str, state: str, priority: str, rng: random.Random) -> timedelta:
    reply_hours, solve_hours = TARGET_HOURS[priority]
    # A new ticket is measured against its first reply, the others against solving.
    target = reply_hours if status == "New" else solve_hours
    low, high = {"ok": (0.1, 0.6), "close": (0.82, 0.94), "breached": (1.15, 2.2)}[state]
    return timedelta(hours=target * rng.uniform(low, high))


def created_in_history(now: datetime, solve_hours: float, rng: random.Random) -> datetime:
    """A weekday, working-hours moment in the past three months."""
    while True:
        at = now - timedelta(days=rng.uniform(solve_hours * 2 / 24 + 0.5, HISTORY_DAYS))
        at = at.replace(hour=rng.randint(7, 17), minute=rng.randrange(60))
        old_enough = at < now - timedelta(hours=solve_hours * 2)
        if old_enough and (at.weekday() < 5 or rng.random() < 0.08):
            return at


def write_history(draft: Draft, now: datetime, state: str, rng: random.Random) -> None:
    """Fills in the conversation and changes that led to the ticket's status."""
    scenario = draft.scenario
    created = draft.created_at
    reply_hours, solve_hours = TARGET_HOURS[draft.priority]
    draft.add("customer_message", created, body=scenario.message)
    if draft.status == "New":
        if draft.assignee is not None:
            draft.add("assignee_change", created + (now - created) * 0.1,
                      new=TEAM[draft.assignee - 1])
        return

    assert draft.assignee is not None
    author = draft.assignee
    name = TEAM[author - 1]

    # Work out when it was solved, or how far the work has got.
    late = state == "breached"
    if draft.status == "Solved":
        share = rng.uniform(1.1, 1.8) if late else rng.uniform(0.2, 0.9)
        end = min(created + timedelta(hours=solve_hours * share), now)
        draft.solved_at = end
    else:
        end = now

    # The first reply is usually inside its target, and always before `end`.
    slow = rng.random() < (0.5 if late else 0.07)
    wait = timedelta(hours=reply_hours * (rng.uniform(1.1, 1.6) if slow else rng.uniform(0.15, 0.8)))
    replied = created + min(wait, (end - created) * 0.5)
    span = end - replied

    draft.add("assignee_change", created + (replied - created) * 0.5, new=name)
    if draft.priority != "Low" and rng.random() < 0.08:
        lower = schema.PRIORITIES[schema.PRIORITIES.index(draft.priority) - 1]
        draft.add("priority_change", created + (replied - created) * 0.7,
                  author=author, old=lower, new=draft.priority)

    draft.first_replied_at = replied
    draft.add("reply", replied, author=author, body=scenario.reply)
    draft.add("status_change", replied, author=author, old="New", new="Open")

    # Some open tickets have only had the first reply so far.
    if draft.status == "Open" and rng.random() < 0.3:
        return

    if draft.status == "Waiting on customer":
        draft.add("status_change", replied + span * 0.1, author=author,
                  old="Open", new="Waiting on customer")
        return

    asked = rng.random() < 0.7
    if asked:
        draft.add("status_change", replied + span * 0.05, author=author,
                  old="Open", new="Waiting on customer")
        draft.add("customer_message", replied + span * 0.3, body=scenario.answer)
        draft.add("status_change", replied + span * 0.3, author=author,
                  old="Waiting on customer", new="Open")
    if rng.random() < 0.6:
        draft.add("note", replied + span * 0.55, author=author, body=scenario.note)

    if draft.status == "Solved":
        draft.add("reply", end, author=author, body=scenario.resolution)
        draft.add("status_change", end, author=author, old="Open", new="Solved")
        if rng.random() < 0.8:
            weights = [8, 17, 30, 30, 15] if late else [1, 3, 8, 30, 58]
            score = rng.choices([1, 2, 3, 4, 5], weights)[0]
            comment = rng.choice(RATING_COMMENTS[score]) if rng.random() < 0.6 else None
            rated = min(end + timedelta(hours=rng.uniform(0.5, 30)), now)
            draft.rating = {"score": score, "comment": comment, "created_at": rated}


def draft_tickets(
    now: datetime, people: list[tuple[int, str, str]], rng: random.Random
) -> list[Draft]:
    plan = [(status, state) for status, state in UNSOLVED]
    plan += [("Solved", "breached" if rng.random() < 0.14 else "ok") for _ in range(SOLVED_COUNT)]
    priorities, weights = zip(*PRIORITY_WEIGHTS.items(), strict=True)
    # Deal the priorities so that every status has all four.
    seen: dict[str, int] = {}
    deck: list[Scenario] = []
    drafts = []
    for status, state in plan:
        position = seen.get(status, 0)
        seen[status] = position + 1
        priority = (schema.PRIORITIES[position] if position < 4
                    else rng.choices(priorities, weights)[0])

        if not deck:
            deck = rng.sample(SCENARIOS, len(SCENARIOS))
        scenario = deck.pop()
        contact_id, first, _ = rng.choice(
            [p for p in people if scenario.industries is None or p[2] in scenario.industries]
        )

        if status == "Solved":
            created = created_in_history(now, TARGET_HOURS[priority][1], rng)
        else:
            created = now - unsolved_age(status, state, priority, rng)

        draft = Draft(created, priority, status, scenario, contact_id, first)
        if status != "New" or rng.random() < 0.3:
            draft.assignee = rng.randint(1, len(TEAM))
        write_history(draft, now, state, rng)
        drafts.append(draft)
    return sorted(drafts, key=lambda d: d.created_at)


def seed(connection: Connection, now: datetime | None = None) -> None:
    """Fills empty tables with the sample data."""
    now = (now or datetime.now(UTC)).replace(microsecond=0)
    rng = random.Random(2026)
    people = seed_people(connection)
    article_ids = seed_articles(connection, now, rng)

    events: list[dict[str, Any]] = []
    links: list[dict[str, int]] = []
    ratings: list[dict[str, Any]] = []
    rows: list[dict[str, Any]] = []
    for number, draft in enumerate(draft_tickets(now, people, rng), schema.FIRST_TICKET_NUMBER):
        rows.append(
            {"id": number, "subject": draft.scenario.subject, "contact_id": draft.contact_id,
             "priority": draft.priority, "status": draft.status,
             "assignee_id": draft.assignee, "created_at": draft.created_at,
             "first_replied_at": draft.first_replied_at, "solved_at": draft.solved_at,
             "rating_token": secrets.token_urlsafe(16)}
        )
        events += [{"ticket_id": number, **e} for e in draft.events]
        article = draft.scenario.article
        if article and draft.status != "New" and rng.random() < 0.45:
            links.append({"ticket_id": number, "article_id": article_ids[article]})
        if draft.rating:
            ratings.append({"ticket_id": number, **draft.rating})

    connection.execute(insert(schema.tickets), rows)
    connection.execute(insert(schema.ticket_events), events)
    connection.execute(insert(schema.ticket_articles), links)
    connection.execute(insert(schema.ratings), ratings)
