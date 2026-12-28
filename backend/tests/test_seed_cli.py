from pathlib import Path

import pytest
from sqlalchemy import select

from backend.app import schema, seed_cli
from backend.app.db import open_database


@pytest.mark.parametrize(("answer", "kept"), [("n", True), ("", True), ("y", False)])
def test_seed_asks_before_resetting(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, answer: str, kept: bool
) -> None:
    path = tmp_path / "support.db"
    engine = open_database(path)
    with engine.begin() as connection:
        connection.execute(schema.tickets.update().values(subject="Changed"))
    monkeypatch.setenv("SUPPORT_DB", str(path))
    monkeypatch.setattr("builtins.input", lambda _prompt: answer)

    seed_cli.main()

    with engine.begin() as connection:
        subjects = set(connection.scalars(select(schema.tickets.c.subject)))
    engine.dispose()
    assert ("Changed" in subjects) == kept
