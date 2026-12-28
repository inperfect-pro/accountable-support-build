from datetime import UTC, datetime, timedelta
from itertools import count
from pathlib import Path

import pytest
from sqlalchemy import Connection, Engine, delete, insert

from backend.app.db import open_database
from backend.app.routers.dashboard import Dashboard, build_dashboard
from backend.app.schema import ratings, ticket_articles, ticket_events, tickets

# A Wednesday at midday, so that no time here falls on another week in any time zone.
NOW = datetime(2026, 6, 17, 12, tzinfo=UTC)
LAST_WEEK = NOW - timedelta(weeks=1)
numbers = count(1)


@pytest.fixture
def engine(database: Path) -> Engine:
    """A database with the sample people and no tickets."""
    engine = open_database(database)
    with engine.begin() as connection:
        for table in (ratings, ticket_articles, ticket_events, tickets):
            connection.execute(delete(table))
    return engine


def add(
    connection: Connection,
    created: datetime,
    priority: str = "Urgent",
    replied_after: float | None = None,
    solved_after: float | None = None,
    score: int | None = None,
) -> None:
    number = next(numbers)
    solved = None if solved_after is None else created + timedelta(hours=solved_after)
    connection.execute(
        insert(tickets).values(
            id=number,
            subject="Till is frozen",
            contact_id=1,
            priority=priority,
            status="Open" if solved is None else "Solved",
            created_at=created,
            first_replied_at=None
            if replied_after is None
            else created + timedelta(hours=replied_after),
            solved_at=solved,
            rating_token=f"token-{number}",
        )
    )
    if score is not None:
        connection.execute(
            insert(ratings).values(ticket_id=number, score=score, created_at=solved)
        )


def read(engine: Engine) -> Dashboard:
    with engine.begin() as connection:
        return build_dashboard(connection, NOW)


def test_counts_tickets_and_ratings_by_week(engine: Engine) -> None:
    with engine.begin() as connection:
        add(connection, NOW - timedelta(weeks=2), solved_after=24 * 7, score=2)
        add(connection, LAST_WEEK, solved_after=1, score=4)
        add(connection, LAST_WEEK, solved_after=2, score=5)
        add(connection, NOW - timedelta(hours=1))

    weeks = read(engine).weeks

    assert [str(w.start) for w in weeks] == ["2026-06-01", "2026-06-08", "2026-06-15"]
    assert [w.created for w in weeks] == [1, 2, 1]
    assert [w.solved for w in weeks] == [0, 3, 0]
    assert [w.rating_average for w in weeks] == [None, 3.67, None]
    assert [w.rating_count for w in weeks] == [0, 3, 0]


def test_takes_medians_by_priority(engine: Engine) -> None:
    with engine.begin() as connection:
        add(connection, LAST_WEEK, replied_after=0.5, solved_after=2)
        add(connection, LAST_WEEK, replied_after=1.5, solved_after=3)
        add(connection, LAST_WEEK, replied_after=8, solved_after=10)
        add(connection, LAST_WEEK, priority="Low")

    by_priority = {p.priority: p for p in read(engine).priorities}

    assert list(by_priority) == ["Urgent", "High", "Normal", "Low"]
    assert by_priority["Urgent"].median_reply_hours == 1.5
    assert by_priority["Urgent"].median_solve_hours == 3
    assert by_priority["Urgent"].reply_target_hours == 1
    assert by_priority["Low"].median_reply_hours is None
    assert by_priority["High"].median_solve_hours is None


def test_counts_breaches_of_both_targets(engine: Engine) -> None:
    with engine.begin() as connection:
        # Inside both: exactly on a target is not past it.
        add(connection, LAST_WEEK, replied_after=1, solved_after=4)
        # Late reply only, then late solve only.
        add(connection, LAST_WEEK, replied_after=2, solved_after=3)
        add(connection, LAST_WEEK, replied_after=0.5, solved_after=5)
        # Unanswered and past both, and unanswered with time to spare.
        add(connection, LAST_WEEK)
        add(connection, NOW - timedelta(minutes=10))

    dashboard = read(engine)
    urgent = dashboard.priorities[0]

    assert (urgent.reply_breaches, urgent.solve_breaches) == (2, 2)
    assert dashboard.open_tickets == 2
    assert dashboard.open_breached == 1


def test_is_empty_with_no_tickets(engine: Engine) -> None:
    dashboard = read(engine)

    assert dashboard.weeks == []
    assert dashboard.rating_average is None
    assert dashboard.open_tickets == 0


def test_serves_the_sample_data(client) -> None:
    body = client.get("/api/dashboard").json()
    every = client.get("/api/tickets").json()

    assert sum(w["created"] for w in body["weeks"]) == len(every)
    assert sum(w["solved"] for w in body["weeks"]) == sum(t["solved_at"] is not None for t in every)
    assert body["open_tickets"] == sum(t["status"] != "Solved" for t in every)
    assert body["open_breached"] > 0
    assert body["rating_count"] == sum(w["rating_count"] for w in body["weeks"])


def test_breaches_agree_with_the_due_times_on_the_tickets(client) -> None:
    """The list flags breaches from the due times the API gives each ticket."""
    body = client.get("/api/dashboard").json()
    every = client.get("/api/tickets").json()
    now = datetime.now(UTC)

    def at(value: str | None) -> datetime:
        return now if value is None else datetime.fromisoformat(value)

    replies = sum(
        at(t["first_replied_at"] or t["solved_at"]) > at(t["first_reply_due_at"]) for t in every
    )
    solves = sum(at(t["solved_at"]) > at(t["solve_due_at"]) for t in every)

    assert sum(p["reply_breaches"] for p in body["priorities"]) == replies
    assert sum(p["solve_breaches"] for p in body["priorities"]) == solves
