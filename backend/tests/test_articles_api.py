from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.main import create_app

ARTICLE = {"title": "Resetting a till", "category": "Online ordering", "body": "Hold the button."}


def test_the_sample_articles_are_listed_by_category(client: TestClient) -> None:
    found = client.get("/api/articles").json()

    assert len(found) == 15
    assert [a["category"] for a in found] == sorted(
        (a["category"] for a in found), key=str.lower
    )


def test_an_article_is_written_edited_and_kept(database: Path) -> None:
    with TestClient(create_app(database)) as client:
        response = client.post("/api/articles", json={**ARTICLE, "title": "  Resetting a till "})
        assert response.status_code == 201
        added = response.json()
        assert added["title"] == "Resetting a till"
        assert added["tickets"] == []
        client.put(f"/api/articles/{added['id']}", json={**ARTICLE, "body": "Turn it off."})

    with TestClient(create_app(database)) as client:
        kept = client.get(f"/api/articles/{added['id']}").json()

    assert kept["body"] == "Turn it off."
    assert kept["updated_at"] > added["updated_at"]


def test_bad_articles_are_refused(client: TestClient) -> None:
    for field in ARTICLE:
        assert client.post("/api/articles", json={**ARTICLE, field: "  "}).status_code == 422
    assert client.put("/api/articles/999", json=ARTICLE).status_code == 404
    assert client.get("/api/articles/999").status_code == 404


def test_an_article_is_linked_to_a_ticket_and_unlinked(client: TestClient) -> None:
    article = client.post("/api/articles", json=ARTICLE).json()["id"]
    link = f"/api/tickets/1001/articles/{article}"

    assert client.put(link).status_code == 204
    assert client.put(link).status_code == 204  # Linking twice is harmless.
    on_ticket = client.get("/api/tickets/1001/articles").json()
    assert [a["id"] for a in on_ticket].count(article) == 1
    linked = client.get(f"/api/articles/{article}").json()["tickets"]
    assert [t["number"] for t in linked] == [1001]

    assert client.delete(link).status_code == 204
    assert client.get(f"/api/articles/{article}").json()["tickets"] == []


def test_links_to_nothing_are_refused(client: TestClient) -> None:
    assert client.put("/api/tickets/9999/articles/1").status_code == 404
    assert client.put("/api/tickets/1001/articles/999").status_code == 404
    assert client.get("/api/tickets/9999/articles").status_code == 404
