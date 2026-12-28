from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select

from backend.app.main import create_app
from backend.app.schema import tickets


def solved_unrated(client: TestClient) -> dict:
    tickets = client.get("/api/tickets").json()
    return next(t for t in tickets if t["status"] == "Solved" and t["rating"] is None)


def path_for(ticket: dict) -> str:
    return f"/api/satisfaction/{ticket['rating_token']}"


def test_tickets_carry_their_rating(client: TestClient) -> None:
    tickets = client.get("/api/tickets").json()

    rated = [t["rating"] for t in tickets if t["rating"]]
    assert rated
    assert all(1 <= r["score"] <= 5 for r in rated)


def test_only_solved_tickets_show_a_rating_link(client: TestClient) -> None:
    for ticket in client.get("/api/tickets").json():
        assert (ticket["rating_token"] is not None) == (ticket["status"] == "Solved")


def test_the_page_shows_the_solved_ticket(client: TestClient) -> None:
    ticket = solved_unrated(client)

    page = client.get(path_for(ticket)).json()

    assert page == {
        "number": ticket["number"],
        "subject": ticket["subject"],
        "contact_name": ticket["contact"]["name"],
        "solved": True,
        "rating": None,
    }


def test_a_rating_shows_on_the_ticket_after_a_restart(database: Path) -> None:
    with TestClient(create_app(database)) as client:
        ticket = solved_unrated(client)
        response = client.post(path_for(ticket), json={"score": 4, "comment": "  Quick fix. "})
        assert response.status_code == 201

    with TestClient(create_app(database)) as client:
        tickets = client.get("/api/tickets").json()

    rating = next(t for t in tickets if t["number"] == ticket["number"])["rating"]
    assert (rating["score"], rating["comment"]) == (4, "Quick fix.")


def test_a_blank_comment_is_left_out(client: TestClient) -> None:
    ticket = solved_unrated(client)

    response = client.post(path_for(ticket), json={"score": 5, "comment": "   "})

    assert response.json()["rating"]["comment"] is None


def test_a_ticket_is_rated_only_once(client: TestClient) -> None:
    ticket = solved_unrated(client)
    client.post(path_for(ticket), json={"score": 2})

    response = client.post(path_for(ticket), json={"score": 5})

    assert response.status_code == 409
    assert client.get(path_for(ticket)).json()["rating"]["score"] == 2


def test_bad_ratings_are_refused(client: TestClient) -> None:
    ticket = solved_unrated(client)

    for body in ({"score": 0}, {"score": 6}, {"score": 3.5}, {}, {"score": 3, "comment": "x" * 2001}):
        assert client.post(path_for(ticket), json=body).status_code == 422, body


def test_an_unsolved_ticket_cannot_be_rated(client: TestClient, database: Path) -> None:
    with create_engine(f"sqlite:///{database}").begin() as connection:
        token = connection.scalar(
            select(tickets.c.rating_token).where(tickets.c.status == "Open").limit(1)
        )

    assert client.get(f"/api/satisfaction/{token}").json()["solved"] is False
    assert client.post(f"/api/satisfaction/{token}", json={"score": 5}).status_code == 409


def test_an_unknown_link_is_not_found(client: TestClient) -> None:
    assert client.get("/api/satisfaction/nope").status_code == 404
    assert client.post("/api/satisfaction/nope", json={"score": 5}).status_code == 404
