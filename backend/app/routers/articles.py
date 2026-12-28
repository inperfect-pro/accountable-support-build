"""The knowledge base: its articles, and the tickets they are linked to."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, StringConstraints
from sqlalchemy import Connection, delete, func, insert, select, update
from sqlalchemy.dialects.sqlite import insert as upsert

from backend.app.db import Database
from backend.app.routers.tickets import Text, Ticket, read_tickets, ticket_query
from backend.app.schema import articles, ticket_articles, tickets

router = APIRouter()


class Article(BaseModel):
    id: int
    title: str
    category: str
    body: str
    updated_at: datetime


class ArticleDetail(Article):
    tickets: list[Ticket]


class ArticleText(BaseModel):
    title: Annotated[Text, StringConstraints(max_length=200)]
    category: Annotated[Text, StringConstraints(max_length=60)]
    body: Annotated[Text, StringConstraints(max_length=20_000)]


def read_article(connection: Connection, article_id: int) -> ArticleDetail:
    row = connection.execute(select(articles).where(articles.c.id == article_id)).one_or_none()
    if row is None:
        raise HTTPException(404, "Unknown article")
    linked = (
        ticket_query()
        .join(ticket_articles, ticket_articles.c.ticket_id == tickets.c.id)
        .where(ticket_articles.c.article_id == article_id)
        .order_by(tickets.c.created_at.desc())
    )
    return ArticleDetail(**row._mapping, tickets=read_tickets(connection, linked))


def check_ticket(connection: Connection, number: int) -> None:
    if connection.scalar(select(tickets.c.id).where(tickets.c.id == number)) is None:
        raise HTTPException(404, "Unknown ticket")


@router.get("/articles")
def list_articles(db: Database) -> list[Article]:
    order = (func.lower(articles.c.category), func.lower(articles.c.title))
    return [Article(**row._mapping) for row in db.execute(select(articles).order_by(*order))]


@router.get("/articles/{article_id}")
def get_article(article_id: int, db: Database) -> ArticleDetail:
    return read_article(db, article_id)


@router.post("/articles", status_code=201)
def add_article(new: ArticleText, db: Database) -> ArticleDetail:
    now = datetime.now(UTC)
    result = db.execute(
        insert(articles).values(**new.model_dump(), created_at=now, updated_at=now)
    )
    assert result.inserted_primary_key is not None
    return read_article(db, result.inserted_primary_key[0])


@router.put("/articles/{article_id}")
def edit_article(article_id: int, changed: ArticleText, db: Database) -> ArticleDetail:
    db.execute(
        update(articles)
        .where(articles.c.id == article_id)
        .values(**changed.model_dump(), updated_at=datetime.now(UTC))
    )
    return read_article(db, article_id)


@router.get("/tickets/{number}/articles")
def list_ticket_articles(number: int, db: Database) -> list[Article]:
    check_ticket(db, number)
    query = (
        select(articles)
        .join(ticket_articles, ticket_articles.c.article_id == articles.c.id)
        .where(ticket_articles.c.ticket_id == number)
        .order_by(func.lower(articles.c.title))
    )
    return [Article(**row._mapping) for row in db.execute(query)]


@router.put("/tickets/{number}/articles/{article_id}", status_code=204, response_class=Response)
def link_article(number: int, article_id: int, db: Database) -> None:
    check_ticket(db, number)
    if db.scalar(select(articles.c.id).where(articles.c.id == article_id)) is None:
        raise HTTPException(404, "Unknown article")
    db.execute(
        upsert(ticket_articles)
        .values(ticket_id=number, article_id=article_id)
        .on_conflict_do_nothing()
    )


@router.delete("/tickets/{number}/articles/{article_id}", status_code=204, response_class=Response)
def unlink_article(number: int, article_id: int, db: Database) -> None:
    db.execute(
        delete(ticket_articles).where(
            ticket_articles.c.ticket_id == number, ticket_articles.c.article_id == article_id
        )
    )
