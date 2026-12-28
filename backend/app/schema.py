"""The database tables, for all six features.

There are no migrations: a new database is created from these definitions, and
`npm run seed` rebuilds an existing one. All times are stored in UTC.
"""

from datetime import UTC, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)
from sqlalchemy.engine import Dialect
from sqlalchemy.types import TypeDecorator

PRIORITIES = ("Low", "Normal", "High", "Urgent")
STATUSES = ("New", "Open", "Waiting on customer", "Solved")
EVENT_KINDS = (
    "customer_message",
    "reply",
    "note",
    "status_change",
    "priority_change",
    "assignee_change",
)
FIRST_TICKET_NUMBER = 1001


class UTCDateTime(TypeDecorator[datetime]):
    """SQLite drops time zones, so store naive UTC and hand back aware UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Times must have a time zone")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return None if value is None else value.replace(tzinfo=UTC)


def one_of(column: str, values: tuple[str, ...]) -> CheckConstraint:
    listed = ", ".join(f"'{v}'" for v in values)
    return CheckConstraint(f"{column} IN ({listed})")


metadata = MetaData()

team_members = Table(
    "team_members",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
    Column("industry", String, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("name", String, nullable=False),
    Column("job_title", String, nullable=False),
    Column("email", String, nullable=False, unique=True),
    Column("is_main", Boolean, nullable=False, default=False),
)

# The ticket's id is its number.
tickets = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("subject", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), nullable=False),
    Column("priority", String, nullable=False),
    Column("status", String, nullable=False),
    Column("assignee_id", ForeignKey("team_members.id")),
    Column("created_at", UTCDateTime, nullable=False),
    Column("first_replied_at", UTCDateTime),
    Column("solved_at", UTCDateTime),
    # The unguessable part of the customer's satisfaction link.
    Column("rating_token", String, nullable=False, unique=True),
    one_of("priority", PRIORITIES),
    one_of("status", STATUSES),
    sqlite_autoincrement=True,
)

# The conversation and history of a ticket. Messages use `body`; changes use
# `old_value` and `new_value` (a status, a priority, or a team member's name,
# where NULL means unassigned). `author_id` is NULL for the customer's messages
# and for changes made while nobody was assigned.
ticket_events = Table(
    "ticket_events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False, index=True),
    Column("kind", String, nullable=False),
    Column("author_id", ForeignKey("team_members.id")),
    Column("body", Text),
    Column("old_value", String),
    Column("new_value", String),
    Column("created_at", UTCDateTime, nullable=False),
    one_of("kind", EVENT_KINDS),
)

articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", String, nullable=False),
    Column("category", String, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", UTCDateTime, nullable=False),
    Column("updated_at", UTCDateTime, nullable=False),
)

ticket_articles = Table(
    "ticket_articles",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("article_id", ForeignKey("articles.id"), primary_key=True),
)

ratings = Table(
    "ratings",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("score", Integer, nullable=False),
    Column("comment", Text),
    Column("created_at", UTCDateTime, nullable=False),
    CheckConstraint("score BETWEEN 1 AND 5"),
)
