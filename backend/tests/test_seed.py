from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import Connection, create_engine, select

from backend.app import schema
from backend.app.db import open_database, reset_database
from backend.app.seed import seed
from backend.app.seed.generate import TARGET_HOURS

NOW = datetime(2030, 3, 4, 9, 0, tzinfo=UTC)


@pytest.fixture(scope="module")
def db() -> Iterator[Connection]:
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        schema.metadata.create_all(connection)
        seed(connection, NOW)
        yield connection


def rows(db: Connection, table: schema.Table) -> list:
    return list(db.execute(select(table)))


def test_covers_every_status_and_priority(db: Connection) -> None:
    tickets = rows(db, schema.tickets)

    assert len(tickets) == 150
    pairs = {(t.status, t.priority) for t in tickets}
    assert pairs == {(s, p) for s in schema.STATUSES for p in schema.PRIORITIES}


def test_dates_fall_in_the_past_three_months(db: Connection) -> None:
    times = [t.created_at for t in rows(db, schema.tickets)]
    times += [e.created_at for e in rows(db, schema.ticket_events)]
    times += [r.created_at for r in rows(db, schema.ratings)]

    assert NOW - timedelta(days=91) <= min(times)
    assert max(times) <= NOW
    assert NOW - min(times) > timedelta(days=75)


def test_each_history_agrees_with_its_ticket(db: Connection) -> None:
    history: dict[int, list] = {}
    for event in db.execute(select(schema.ticket_events).order_by(schema.ticket_events.c.id)):
        history.setdefault(event.ticket_id, []).append(event)

    for ticket in rows(db, schema.tickets):
        events = history[ticket.id]
        times = [e.created_at for e in events]
        assert times == sorted(times)
        assert events[0].kind == "customer_message"
        assert times[0] == ticket.created_at
        replies = [e.created_at for e in events if e.kind == "reply"]
        assert ticket.first_replied_at == (replies[0] if replies else None)
        statuses = [e.new_value for e in events if e.kind == "status_change"]
        assert ticket.status == (statuses[-1] if statuses else "New")
        assert (ticket.solved_at is not None) == (ticket.status == "Solved")
        assert ticket.status == "New" or ticket.assignee_id is not None


def test_some_unsolved_tickets_are_close_to_a_target_and_some_past_it(db: Connection) -> None:
    shares = [
        (NOW - t.created_at) / timedelta(hours=TARGET_HOURS[t.priority][t.status != "New"])
        for t in rows(db, schema.tickets)
        if t.status != "Solved"
    ]

    assert sum(0.8 <= s < 1 for s in shares) >= 5
    assert sum(s > 1 for s in shares) >= 5
    assert sum(s < 0.8 for s in shares) >= 15


def test_articles_links_and_ratings(db: Connection) -> None:
    solved = {t.id for t in rows(db, schema.tickets) if t.status == "Solved"}
    rated = {r.ticket_id for r in rows(db, schema.ratings)}

    assert len(rows(db, schema.articles)) == 15
    assert len(rows(db, schema.ticket_articles)) >= 30
    assert rated <= solved
    assert len(rated) > len(solved) * 0.6


def test_reset_puts_the_sample_data_back(tmp_path: Path) -> None:
    engine = open_database(tmp_path / "support.db")
    with engine.begin() as connection:
        connection.execute(schema.tickets.update().values(subject="Changed"))

    reset_database(engine)

    with engine.begin() as connection:
        subjects = set(connection.scalars(select(schema.tickets.c.subject)))
    engine.dispose()
    assert "Changed" not in subjects
