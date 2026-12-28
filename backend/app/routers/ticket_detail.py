"""One ticket: its conversation, replies and notes, and changes to it."""

from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlalchemy import Connection, Row, insert, select, update

from backend.app.db import Database
from backend.app.routers.tickets import Person, Text, Ticket, read_tickets, ticket_query
from backend.app.schema import contacts, team_members, ticket_events, tickets

router = APIRouter()


class Event(BaseModel):
    """A message, or a change, in which case `old_value` and `new_value` are set.

    A customer's message has no author: it is from the ticket's contact.
    """

    id: int
    kind: str
    author: Person | None
    body: str | None
    old_value: str | None
    new_value: str | None
    created_at: datetime


class TicketDetail(Ticket):
    contact_email: str
    events: list[Event]


class NewMessage(BaseModel):
    kind: Literal["reply", "note", "customer_message"]
    body: Annotated[Text, StringConstraints(max_length=10_000)]


class Changes(BaseModel):
    """Only the fields that are sent are changed."""

    status: Literal["New", "Open", "Waiting on customer", "Solved"] = "New"
    priority: Literal["Low", "Normal", "High", "Urgent"] = "Normal"
    # Sent as null to unassign the ticket.
    assignee_id: int | None = None


def find_ticket(db: Connection, number: int) -> Row:
    row = db.execute(select(tickets).where(tickets.c.id == number)).first()
    if row is None:
        raise HTTPException(404, "No such ticket")
    return row


def member_name(db: Connection, member_id: int | None) -> str | None:
    if member_id is None:
        return None
    name = db.scalar(select(team_members.c.name).where(team_members.c.id == member_id))
    if name is None:
        raise HTTPException(422, "Unknown team member")
    return name


def add_event(db: Connection, ticket: Row, kind: str, at: datetime, **values: Any) -> None:
    db.execute(insert(ticket_events).values(ticket_id=ticket.id, kind=kind, created_at=at, **values))


def apply_changes(db: Connection, ticket: Row, changes: dict[str, Any], at: datetime) -> None:
    """Updates the ticket, with an entry in its history for each thing that differs."""
    values = {key: value for key, value in changes.items() if value != getattr(ticket, key)}
    if not values:
        return
    # Changes are made by whoever the ticket was assigned to at the time.
    author = ticket.assignee_id
    if "assignee_id" in values:
        add_event(
            db, ticket, "assignee_change", at, author_id=author,
            old_value=member_name(db, ticket.assignee_id),
            new_value=member_name(db, values["assignee_id"]),
        )  # fmt: skip
    for field in ("priority", "status"):
        if field in values:
            add_event(
                db, ticket, f"{field}_change", at, author_id=author,
                old_value=getattr(ticket, field), new_value=values[field],
            )  # fmt: skip
    if "status" in values:
        values["solved_at"] = at if values["status"] == "Solved" else None
    db.execute(update(tickets).where(tickets.c.id == ticket.id).values(**values))


def read_detail(db: Connection, number: int) -> TicketDetail:
    summary = read_tickets(db, ticket_query().where(tickets.c.id == number))[0]
    email = db.scalar(select(contacts.c.email).where(contacts.c.id == summary.contact.id))
    query = (
        select(ticket_events, team_members.c.name.label("author_name"))
        .outerjoin(team_members, ticket_events.c.author_id == team_members.c.id)
        .where(ticket_events.c.ticket_id == number)
        .order_by(ticket_events.c.created_at, ticket_events.c.id)
    )
    events = [
        Event(
            id=row.id,
            kind=row.kind,
            author=None
            if row.author_id is None
            else Person(id=row.author_id, name=row.author_name),
            body=row.body,
            old_value=row.old_value,
            new_value=row.new_value,
            created_at=row.created_at,
        )
        for row in db.execute(query)
    ]
    return TicketDetail(**summary.model_dump(), contact_email=email, events=events)


@router.get("/tickets/{number}")
def get_ticket(number: int, db: Database) -> TicketDetail:
    find_ticket(db, number)
    return read_detail(db, number)


@router.post("/tickets/{number}/messages", status_code=201)
def add_message(number: int, message: NewMessage, db: Database) -> TicketDetail:
    ticket = find_ticket(db, number)
    from_customer = message.kind == "customer_message"
    if not from_customer and ticket.assignee_id is None:
        raise HTTPException(409, "Assign the ticket before writing on it")

    now = datetime.now(UTC)
    author = None if from_customer else ticket.assignee_id
    add_event(db, ticket, message.kind, now, author_id=author, body=message.body)
    if message.kind == "reply":
        if ticket.first_replied_at is None:
            db.execute(update(tickets).where(tickets.c.id == number).values(first_replied_at=now))
        if ticket.status == "New":
            apply_changes(db, ticket, {"status": "Open"}, now)
    elif from_customer and ticket.status in ("Waiting on customer", "Solved"):
        apply_changes(db, ticket, {"status": "Open"}, now)
    return read_detail(db, number)


@router.patch("/tickets/{number}")
def change_ticket(number: int, changes: Changes, db: Database) -> TicketDetail:
    ticket = find_ticket(db, number)
    apply_changes(db, ticket, changes.model_dump(exclude_unset=True), datetime.now(UTC))
    return read_detail(db, number)
