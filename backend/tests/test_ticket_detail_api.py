from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app


def add_ticket(client: TestClient, assignee_id: int | None = 1) -> int:
    contact = client.get("/api/options").json()["organizations"][0]["contacts"][0]
    response = client.post(
        "/api/tickets",
        json={
            "subject": "Till is frozen",
            "message": "It stopped this morning.",
            "contact_id": contact["id"],
            "assignee_id": assignee_id,
        },
    )
    return response.json()["number"]


def say(client: TestClient, number: int, kind: str, body: str = "Hello") -> dict:
    response = client.post(f"/api/tickets/{number}/messages", json={"kind": kind, "body": body})
    assert response.status_code == 201, response.text
    return response.json()


def change(client: TestClient, number: int, **changes: object) -> dict:
    response = client.patch(f"/api/tickets/{number}", json=changes)
    assert response.status_code == 200, response.text
    return response.json()


def team_name(client: TestClient, member_id: int) -> str:
    team = client.get("/api/options").json()["team"]
    return next(m["name"] for m in team if m["id"] == member_id)


def history(ticket: dict) -> list[tuple[str, str | None, str | None]]:
    return [(e["kind"], e["old_value"], e["new_value"]) for e in ticket["events"]]


def test_a_ticket_opens_with_its_conversation_oldest_first(client: TestClient) -> None:
    for summary in client.get("/api/tickets").json():
        ticket = client.get(f"/api/tickets/{summary['number']}").json()
        times = [e["created_at"] for e in ticket["events"]]
        assert ticket["subject"] == summary["subject"]
        assert ticket["events"][0]["kind"] == "customer_message"
        assert times == sorted(times)
    assert ticket["contact_email"].endswith(".example")


def test_an_unknown_ticket_is_not_found(client: TestClient) -> None:
    assert client.get("/api/tickets/9999").status_code == 404
    assert client.patch("/api/tickets/9999", json={"status": "Open"}).status_code == 404
    message = {"kind": "note", "body": "Hello"}
    assert client.post("/api/tickets/9999/messages", json=message).status_code == 404


def test_the_first_reply_sets_when_the_ticket_was_answered(client: TestClient) -> None:
    number = add_ticket(client)

    first = say(client, number, "reply", "  Looking now.  ")

    reply = first["events"][1]
    assert reply["body"] == "Looking now."
    assert reply["author"] == {"id": 1, "name": team_name(client, 1)}
    assert first["first_replied_at"] == reply["created_at"]
    assert first["status"] == "Open"
    assert history(first)[2] == ("status_change", "New", "Open")

    second = say(client, number, "reply")
    assert second["first_replied_at"] == first["first_replied_at"]


def test_a_note_does_not_answer_the_ticket(client: TestClient) -> None:
    ticket = say(client, add_ticket(client), "note")

    assert ticket["first_replied_at"] is None
    assert ticket["status"] == "New"
    assert ticket["events"][-1]["kind"] == "note"


@pytest.mark.parametrize("kind", ["reply", "note"])
def test_the_team_cannot_write_on_an_unassigned_ticket(client: TestClient, kind: str) -> None:
    number = add_ticket(client, assignee_id=None)

    response = client.post(f"/api/tickets/{number}/messages", json={"kind": kind, "body": "Hi"})

    assert response.status_code == 409
    assert len(client.get(f"/api/tickets/{number}").json()["events"]) == 1


@pytest.mark.parametrize("status", ["Waiting on customer", "Solved"])
def test_the_customers_answer_reopens_the_ticket(client: TestClient, status: str) -> None:
    number = add_ticket(client)
    change(client, number, status=status)

    ticket = say(client, number, "customer_message", "Still broken.")

    assert ticket["status"] == "Open"
    assert ticket["solved_at"] is None
    assert ticket["events"][-2]["author"] is None
    assert history(ticket)[-1] == ("status_change", status, "Open")


def test_solving_and_reopening_sets_and_clears_the_solved_time(client: TestClient) -> None:
    number = add_ticket(client)

    solved = change(client, number, status="Solved")
    assert solved["solved_at"] == solved["events"][-1]["created_at"]

    reopened = change(client, number, status="Open")
    assert reopened["solved_at"] is None


def test_each_change_is_recorded_once(client: TestClient) -> None:
    number = add_ticket(client, assignee_id=None)

    change(client, number, assignee_id=2)
    change(client, number, priority="Urgent")
    change(client, number, priority="Urgent")
    ticket = change(client, number, assignee_id=None)

    two = team_name(client, 2)
    assert history(ticket)[1:] == [
        ("assignee_change", None, two),
        ("priority_change", "Normal", "Urgent"),
        ("assignee_change", two, None),
    ]
    assert [e["author"] and e["author"]["id"] for e in ticket["events"][1:]] == [None, 2, 2]
    assert ticket["assignee"] is None


def test_bad_messages_and_changes_are_refused(client: TestClient) -> None:
    number = add_ticket(client)
    before = client.get(f"/api/tickets/{number}").json()

    for message in ({"kind": "note", "body": "  "}, {"kind": "status_change", "body": "x"}):
        response = client.post(f"/api/tickets/{number}/messages", json=message)
        assert response.status_code == 422, message
    for changes in (
        {"status": "Closed"},
        {"status": None},
        {"priority": None},
        {"assignee_id": 9999},
    ):
        response = client.patch(f"/api/tickets/{number}", json=changes)
        assert response.status_code == 422, changes

    assert client.get(f"/api/tickets/{number}").json() == before


def test_the_conversation_is_still_there_after_a_restart(database: Path) -> None:
    with TestClient(create_app(database)) as client:
        number = add_ticket(client)
        before = say(client, number, "reply")

    with TestClient(create_app(database)) as client:
        assert client.get(f"/api/tickets/{number}").json() == before
