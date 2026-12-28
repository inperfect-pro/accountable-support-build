import os
from collections.abc import Iterator
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import Connection, Engine, create_engine, event, func, select

from backend.app.schema import metadata, team_members
from backend.app.seed import seed

DEFAULT_PATH = Path(__file__).resolve().parents[2] / "data" / "support.db"


def database_path() -> Path:
    return Path(os.environ.get("SUPPORT_DB") or DEFAULT_PATH).resolve()


def open_database(path: Path) -> Engine:
    """Opens the database, creating it and filling it with sample data if new."""
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    # pysqlite starts transactions late, which would let two writers interleave
    # and leave table drops outside them. Take over and BEGIN ourselves.
    @event.listens_for(engine, "connect")
    def configure(connection: Any, _record: Any) -> None:
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys = ON")

    @event.listens_for(engine, "begin")
    def begin(connection: Connection) -> None:
        connection.exec_driver_sql("BEGIN")

    # One transaction, so a first run that is interrupted seeds again next time.
    with engine.begin() as connection:
        metadata.create_all(connection)
        if connection.scalar(select(func.count()).select_from(team_members)) == 0:
            seed(connection)
    return engine


def reset_database(engine: Engine) -> None:
    with engine.begin() as connection:
        metadata.drop_all(connection)
        metadata.create_all(connection)
        seed(connection)


def get_connection(request: Request) -> Iterator[Connection]:
    """A connection in a transaction that commits when the request succeeds."""
    with request.app.state.engine.begin() as connection:
        yield connection


# scope="function" commits before the response is sent.
Database = Annotated[Connection, Depends(get_connection, scope="function")]
