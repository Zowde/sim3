"""FastAPI application: routes and error responses."""

from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path as FilePath
from typing import Annotated

from fastapi import FastAPI, Path, Query
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import service
from .database import DEFAULT_DB_PATH, create_tables
from .schemas import MAX_ID, MAX_PARTICIPANTS, DateText, OrderCreate, SlotQuery
from .security import add_security
from .seed import add_starter_data

# Created by "npm run build" in the frontend folder.
FRONTEND_DIR = FilePath(__file__).resolve().parents[2] / "frontend" / "dist"

ERROR_STATUS = {
    service.NotFound: 404,
    service.RoomOccupied: 409,
    service.InvalidOrder: 422,
}


def create_app(db_path=DEFAULT_DB_PATH, clock=datetime.now, frontend_dir=FRONTEND_DIR):
    """Build the app. Tests pass a temporary database and a fixed clock."""

    @asynccontextmanager
    async def lifespan(_app):
        create_tables(db_path)
        add_starter_data(db_path, clock().date())
        yield

    app = FastAPI(title="Smart Meeting Room", lifespan=lifespan)
    add_security(app)

    async def rule_broken(_request, error):
        return JSONResponse(status_code=ERROR_STATUS[type(error)], content={"detail": str(error)})

    for error_type in ERROR_STATUS:
        app.add_exception_handler(error_type, rule_broken)

    @app.exception_handler(RequestValidationError)
    async def invalid_input(_request, error):
        return JSONResponse(
            status_code=422,
            content={"detail": "; ".join(_describe(e) for e in error.errors())},
        )

    @app.get("/api/rooms")
    def list_rooms(participants: Annotated[int, Query(ge=1, le=MAX_PARTICIPANTS)] = 1):
        return service.list_rooms(db_path, participants)

    @app.get("/api/rooms/available")
    def list_available_rooms(slot: Annotated[SlotQuery, Query()]):
        return service.list_available_rooms(
            db_path, slot.date, slot.start_time, slot.end_time, slot.participants
        )

    @app.get("/api/orders")
    def list_orders(date: DateText):
        return service.list_orders(db_path, date)

    @app.post("/api/orders", status_code=201)
    def create_order(order: OrderCreate):
        return service.create_order(db_path, order, clock())

    @app.delete("/api/orders/{order_id}", status_code=204)
    def cancel_order(order_id: Annotated[int, Path(ge=1, le=MAX_ID)]):
        service.cancel_order(db_path, order_id)

    @app.get("/api/dashboard")
    def dashboard(date: DateText):
        return service.get_dashboard(db_path, date)

    if frontend_dir.is_dir():
        app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")

    return app


def _describe(error):
    """Turn a validation error into a short message, e.g. 'title: ...'."""
    message = error["msg"].removeprefix("Value error, ")
    field = error["loc"][-1]
    if field in ("body", "query"):
        return message
    return f"{str(field).replace('_', ' ').capitalize()}: {message}"


app = create_app()
