from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.main import create_app


def first_contact(client: TestClient) -> int:
    return client.get("/api/options").json()["organizations"][0]["contacts"][0]["id"]


def new_ticket(client: TestClient, **changes: object) -> dict:
    return {
        "subject": "Till is frozen",
        "message": "The till stopped responding this morning.",
        "contact_id": first_contact(client),
        "priority": "High",
        "assignee_id": None,
        **changes,
    }


def test_options_list_the_team_and_customers(client: TestClient) -> None:
    options = client.get("/api/options").json()

    assert len(options["team"]) == 4
    assert len(options["organizations"]) == 24
    harbor = next(o for o in options["organizations"] if o["name"] == "Harbor & Pine")
    assert harbor["contacts"][0]["name"] == "Sam Carter"


def test_tickets_are_listed_newest_first(client: TestClient) -> None:
    tickets = client.get("/api/tickets").json()

    created = [t["created_at"] for t in tickets]
    assert len(tickets) == 150
    assert created == sorted(created, reverse=True)


def test_a_new_ticket_is_added_as_new(client: TestClient) -> None:
    response = client.post("/api/tickets", json=new_ticket(client, subject="  Till is frozen  "))

    assert response.status_code == 201
    ticket = response.json()
    assert ticket["number"] == 1151
    assert ticket["subject"] == "Till is frozen"
    assert ticket["status"] == "New"
    assert ticket["assignee"] is None
    assert ticket["created_at"].endswith("Z")
    assert client.get("/api/tickets").json()[0] == ticket


def test_a_new_ticket_is_still_there_after_a_restart(database: Path) -> None:
    with TestClient(create_app(database)) as client:
        number = client.post("/api/tickets", json=new_ticket(client)).json()["number"]

    with TestClient(create_app(database)) as client:
        tickets = client.get("/api/tickets").json()

    assert len(tickets) == 151
    assert tickets[0]["number"] == number


def test_bad_tickets_are_refused(client: TestClient) -> None:
    for changes in (
        {"subject": "   "},
        {"message": ""},
        {"priority": "Critical"},
        {"contact_id": 9999},
        {"assignee_id": 9999},
    ):
        response = client.post("/api/tickets", json=new_ticket(client, **changes))
        assert response.status_code == 422, changes

    assert len(client.get("/api/tickets").json()) == 150
