"""The customer's satisfaction page, reached by the unguessable link of a ticket."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import Connection, insert
from sqlalchemy.exc import IntegrityError

from backend.app.db import Database
from backend.app.routers.tickets import Rating, Ticket, read_tickets, ticket_query
from backend.app.schema import ratings, tickets

router = APIRouter()


class RatingPage(BaseModel):
    """Only what the customer may see of their ticket."""

    number: int
    subject: str
    contact_name: str
    solved: bool
    rating: Rating | None


class NewRating(BaseModel):
    score: Annotated[int, Field(ge=1, le=5)]
    comment: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] = ""


def find_ticket(db: Connection, token: str) -> Ticket:
    found = read_tickets(db, ticket_query().where(tickets.c.rating_token == token))
    if not found:
        raise HTTPException(404, "Unknown satisfaction link")
    return found[0]


def page(ticket: Ticket) -> RatingPage:
    return RatingPage(
        number=ticket.number,
        subject=ticket.subject,
        contact_name=ticket.contact.name,
        solved=ticket.status == "Solved",
        rating=ticket.rating,
    )


@router.get("/satisfaction/{token}")
def get_rating_page(token: str, db: Database) -> RatingPage:
    return page(find_ticket(db, token))


@router.post("/satisfaction/{token}", status_code=201)
def rate(token: str, new: NewRating, db: Database) -> RatingPage:
    ticket = find_ticket(db, token)
    if ticket.status != "Solved":
        raise HTTPException(409, "This ticket is not solved")
    try:
        db.execute(
            insert(ratings).values(
                ticket_id=ticket.number,
                score=new.score,
                comment=new.comment or None,
                created_at=datetime.now(UTC),
            )
        )
    except IntegrityError:
        raise HTTPException(409, "This ticket has already been rated") from None
    return page(find_ticket(db, token))
