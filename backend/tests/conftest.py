from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

NOW = datetime(2030, 5, 14, 8, 0)
TODAY = "2030-05-14"
FREE_DAY = "2030-06-01"  # no starter orders on this date


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture
def open_client(db_path):
    """Start the app on the test database. Can be called again to 'restart' it."""

    def _open(now=NOW):
        app = create_app(db_path, clock=lambda: now)
        return TestClient(app, base_url="http://localhost")

    return _open


@pytest.fixture
def client(open_client):
    with open_client() as client:
        yield client


@pytest.fixture
def order(client):
    """Send an order request. Room 1 has a capacity of 4."""

    def _order(**changes):
        body = {
            "room_id": 1, "title": "Team sync", "organizer": "Dana", "participants": 3,
            "date": FREE_DAY, "start_time": "10:00", "end_time": "11:00", **changes,
        }
        return client.post("/api/orders", json=body)

    return _order


@pytest.fixture
def orders_on(client):
    def _orders_on(date=FREE_DAY):
        return client.get("/api/orders", params={"date": date}).json()

    return _orders_on
