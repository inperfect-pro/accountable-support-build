"""The figures behind the dashboard, worked out from the tickets on each request."""

from datetime import UTC, date, datetime, timedelta
from statistics import fmean, median

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Connection, select

from backend.app.db import Database
from backend.app.schema import PRIORITIES, ratings, tickets
from backend.app.sla import TARGET_HOURS, due_times

router = APIRouter()


class Week(BaseModel):
    start: date  # the Monday
    created: int
    solved: int
    rating_average: float | None
    rating_count: int


class PriorityFigures(BaseModel):
    priority: str
    reply_target_hours: int
    solve_target_hours: int
    median_reply_hours: float | None
    median_solve_hours: float | None
    reply_breaches: int
    solve_breaches: int


class Dashboard(BaseModel):
    weeks: list[Week]
    priorities: list[PriorityFigures]  # most urgent first
    open_tickets: int
    open_breached: int
    median_reply_hours: float | None
    rating_average: float | None
    rating_count: int


def week_of(at: datetime) -> date:
    """The Monday of the week, by the clock of the computer Support runs on."""
    day = at.astimezone().date()
    return day - timedelta(days=day.weekday())


def hours(start: datetime, end: datetime) -> float:
    return (end - start).total_seconds() / 3600


def middle(values: list[float]) -> float | None:
    return round(median(values), 2) if values else None


def average(values: list[int]) -> float | None:
    return round(fmean(values), 2) if values else None


def build_dashboard(connection: Connection, now: datetime) -> Dashboard:
    found = connection.execute(select(tickets)).all()
    rated = connection.execute(select(ratings.c.score, ratings.c.created_at)).all()

    weeks: list[Week] = []
    if found:
        start = min(week_of(t.created_at) for t in found)
        while start <= week_of(now):
            scores = [r.score for r in rated if week_of(r.created_at) == start]
            weeks.append(
                Week(
                    start=start,
                    created=sum(week_of(t.created_at) == start for t in found),
                    solved=sum(
                        t.solved_at is not None and week_of(t.solved_at) == start for t in found
                    ),
                    rating_average=average(scores),
                    rating_count=len(scores),
                )
            )
            start += timedelta(weeks=1)

    priorities: list[PriorityFigures] = []
    open_breached = 0
    for priority in reversed(PRIORITIES):
        reply_target, solve_target = TARGET_HOURS[priority]
        mine = [t for t in found if t.priority == priority]
        reply_breaches = solve_breaches = 0
        for t in mine:
            # The same rule as the list and the ticket (frontend/src/sla.ts): a clock
            # still running is measured to now, and solving ends the reply clock too.
            reply_due, solve_due = due_times(priority, t.created_at)
            late_reply = (t.first_replied_at or t.solved_at or now) > reply_due
            late_solve = (t.solved_at or now) > solve_due
            reply_breaches += late_reply
            solve_breaches += late_solve
            open_breached += t.status != "Solved" and (late_reply or late_solve)
        priorities.append(
            PriorityFigures(
                priority=priority,
                reply_target_hours=reply_target,
                solve_target_hours=solve_target,
                median_reply_hours=middle(
                    [hours(t.created_at, t.first_replied_at) for t in mine if t.first_replied_at]
                ),
                median_solve_hours=middle(
                    [hours(t.created_at, t.solved_at) for t in mine if t.solved_at]
                ),
                reply_breaches=reply_breaches,
                solve_breaches=solve_breaches,
            )
        )

    return Dashboard(
        weeks=weeks,
        priorities=priorities,
        open_tickets=sum(t.status != "Solved" for t in found),
        open_breached=open_breached,
        median_reply_hours=middle(
            [hours(t.created_at, t.first_replied_at) for t in found if t.first_replied_at]
        ),
        rating_average=average([r.score for r in rated]),
        rating_count=len(rated),
    )


@router.get("/dashboard")
def get_dashboard(db: Database) -> Dashboard:
    return build_dashboard(db, datetime.now(UTC))
