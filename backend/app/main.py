import importlib
import pkgutil
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from backend.app import routers
from backend.app.db import database_path, open_database


def create_app(path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.engine = open_database(path or database_path())
        yield
        app.state.engine.dispose()

    app = FastAPI(title="Accountable Support", lifespan=lifespan)
    # Every module in routers/ is included, so a new feature only adds a file.
    for module in pkgutil.iter_modules(routers.__path__):
        router = importlib.import_module(f"{routers.__name__}.{module.name}").router
        app.include_router(router, prefix="/api")
    return app
