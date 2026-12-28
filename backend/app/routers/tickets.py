import secrets
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlalchemy import Connection, Row, Select, insert, select

from backend.app.db import Database
from backend.app.schema import (
    PRIORITIES,
    STATUSES,
    contacts,
    organizations,
    ratings,
    team_members,
    ticket_events,
    tickets,
)
from backend.app.sla import due_times

router = APIRouter()


class Person(BaseModel):
    id: int
    name: str


class Contact(Person):
    job_title: str
    email: str


class Organization(Person):
    contacts: list[Contact]


class Options(BaseModel):
    """What the filters and forms choose from."""

    team: list[Person]
    organizations: list[Organization]
    priorities: list[str]
    statuses: list[str]


class Rating(BaseModel):
    score: int
    comment: str | None
    created_at: datetime


class Ticket(BaseModel):
    number: int
    subject: str
    contact: Person
    organization: Person
    priority: str
    status: str
    assignee: Person | None
    created_at: datetime
    first_replied_at: datetime | None
    solved_at: datetime | None
    first_reply_due_at: datetime
    solve_due_at: datetime
    rating: Rating | None
    # The customer's satisfaction link, once the ticket is solved.
    rating_token: str | None


def rating_of(row: Row) -> Rating | None:
    if row.score is None:
        return None
    return Rating(score=row.score, comment=row.comment, created_at=row.rated_at)


Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class NewTicket(BaseModel):
    subject: Annotated[Text, StringConstraints(max_length=200)]
    message: Annotated[Text, StringConstraints(max_length=10_000)]
    contact_id: int
    priority: Literal["Low", "Normal", "High", "Urgent"] = "Normal"
    assignee_id: int | None = None


def ticket_query() -> Select:
    return (
        select(
            tickets,
            contacts.c.name.label("contact_name"),
            organizations.c.id.label("organization_id"),
            organizations.c.name.label("organization_name"),
            team_members.c.name.label("assignee_name"),
            ratings.c.score,
            ratings.c.comment,
            ratings.c.created_at.label("rated_at"),
        )
        .join(contacts, tickets.c.contact_id == contacts.c.id)
        .join(organizations, contacts.c.organization_id == organizations.c.id)
        .outerjoin(team_members, tickets.c.assignee_id == team_members.c.id)
        .outerjoin(ratings, ratings.c.ticket_id == tickets.c.id)
    )


def read_tickets(connection: Connection, query: Select) -> list[Ticket]:
    found = []
    for row in connection.execute(query):
        first_reply_due_at, solve_due_at = due_times(row.priority, row.created_at)
        ticket = Ticket(
            number=row.id,
            subject=row.subject,
            contact=Person(id=row.contact_id, name=row.contact_name),
            organization=Person(id=row.organization_id, name=row.organization_name),
            priority=row.priority,
            status=row.status,
            assignee=None
            if row.assignee_id is None
            else Person(id=row.assignee_id, name=row.assignee_name),
            created_at=row.created_at,
            first_replied_at=row.first_replied_at,
            solved_at=row.solved_at,
            first_reply_due_at=first_reply_due_at,
            solve_due_at=solve_due_at,
            rating=rating_of(row),
            rating_token=row.rating_token if row.status == "Solved" else None,
        )
        found.append(ticket)
    return found


@router.get("/options")
def get_options(db: Database) -> Options:
    people: dict[int, list[Contact]] = {}
    for row in db.execute(select(contacts).order_by(contacts.c.is_main.desc(), contacts.c.name)):
        people.setdefault(row.organization_id, []).append(
            Contact(id=row.id, name=row.name, job_title=row.job_title, email=row.email)
        )
    return Options(
        team=[
            Person(id=row.id, name=row.name)
            for row in db.execute(select(team_members).order_by(team_members.c.name))
        ],
        organizations=[
            Organization(id=row.id, name=row.name, contacts=people.get(row.id, []))
            for row in db.execute(select(organizations).order_by(organizations.c.name))
        ],
        priorities=list(PRIORITIES),
        statuses=list(STATUSES),
    )


@router.get("/tickets")
def list_tickets(db: Database) -> list[Ticket]:
    return read_tickets(db, ticket_query().order_by(tickets.c.created_at.desc()))


@router.post("/tickets", status_code=201)
def add_ticket(new: NewTicket, db: Database) -> Ticket:
    if db.scalar(select(contacts.c.id).where(contacts.c.id == new.contact_id)) is None:
        raise HTTPException(422, "Unknown customer contact")
    if new.assignee_id is not None:
        found = select(team_members.c.id).where(team_members.c.id == new.assignee_id)
        if db.scalar(found) is None:
            raise HTTPException(422, "Unknown team member")

    now = datetime.now(UTC)
    result = db.execute(
        insert(tickets).values(
            subject=new.subject,
            contact_id=new.contact_id,
            priority=new.priority,
            status="New",
            assignee_id=new.assignee_id,
            created_at=now,
            rating_token=secrets.token_urlsafe(16),
        )
    )
    assert result.inserted_primary_key is not None
    number = result.inserted_primary_key[0]
    db.execute(
        insert(ticket_events).values(
            ticket_id=number, kind="customer_message", body=new.message, created_at=now
        )
    )
    return read_tickets(db, ticket_query().where(tickets.c.id == number))[0]
