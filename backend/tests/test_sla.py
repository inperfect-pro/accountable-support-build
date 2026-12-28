from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from backend.app.sla import due_times

CREATED = datetime(2030, 3, 4, 9, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    ("priority", "first_reply", "solve"),
    [
        ("Urgent", timedelta(hours=1), timedelta(hours=4)),
        ("High", timedelta(hours=4), timedelta(days=1)),
        ("Normal", timedelta(hours=8), timedelta(days=3)),
        ("Low", timedelta(days=1), timedelta(weeks=1)),
    ],
)
def test_each_priority_has_its_targets(
    priority: str, first_reply: timedelta, solve: timedelta
) -> None:
    assert due_times(priority, CREATED) == (CREATED + first_reply, CREATED + solve)


def test_tickets_carry_when_each_target_is_due(client: TestClient) -> None:
    ticket = client.get("/api/tickets").json()[0]

    created = datetime.fromisoformat(ticket["created_at"])
    expected = due_times(ticket["priority"], created)
    due = (ticket["first_reply_due_at"], ticket["solve_due_at"])
    assert tuple(datetime.fromisoformat(at) for at in due) == expected
