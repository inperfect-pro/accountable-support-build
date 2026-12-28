"""The SLA targets (docs/intent.md): calendar hours from when a ticket was created.

The clocks don't pause, so when each target is due follows from the priority.
"""

from datetime import datetime, timedelta

# Hours allowed for the first reply and for solving, by priority.
TARGET_HOURS = {"Urgent": (1, 4), "High": (4, 24), "Normal": (8, 72), "Low": (24, 168)}


def due_times(priority: str, created_at: datetime) -> tuple[datetime, datetime]:
    """When the first reply and the solution are due."""
    reply, solve = TARGET_HOURS[priority]
    return created_at + timedelta(hours=reply), created_at + timedelta(hours=solve)
