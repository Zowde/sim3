from concurrent.futures import ThreadPoolExecutor

import pytest

from .conftest import FREE_DAY, TODAY


def test_starter_orders_are_valid(client, orders_on):
    days = [TODAY, "2030-05-15", "2030-05-16"]
    orders = [o for day in days for o in orders_on(day)]
    capacity = {r["id"]: r["capacity"] for r in client.get("/api/rooms").json()}
    assert len(orders) >= 6
    assert all(o["participants"] <= capacity[o["room_id"]] for o in orders)


def test_create_order_trims_text_and_appears_on_its_date(order, orders_on):
    response = order(title="  Team sync  ")
    assert response.status_code == 201
    created = response.json()
    assert created["title"] == "Team sync"
    assert created["room_name"] == "Jerusalem"
    assert orders_on() == [created]
    assert orders_on("2030-06-02") == []


def test_orders_are_sorted_by_start_time(order, orders_on):
    order(start_time="15:00", end_time="16:00")
    order(start_time="08:00", end_time="09:00")
    assert [o["start_time"] for o in orders_on()] == ["08:00", "15:00"]


@pytest.mark.parametrize("start, end", [
    ("10:00", "11:00"), ("09:30", "10:30"), ("10:30", "11:30"),
    ("10:15", "10:45"), ("09:00", "12:00"), ("10:59", "11:30"),
])
def test_overlap_is_rejected_and_changes_nothing(order, orders_on, start, end):
    order()
    before = orders_on()
    response = order(start_time=start, end_time=end)
    assert response.status_code == 409
    assert "10:00" in response.json()["detail"]
    assert orders_on() == before


@pytest.mark.parametrize("changes", [
    {"start_time": "11:00", "end_time": "12:00"},
    {"start_time": "09:00", "end_time": "10:00"},
    {"room_id": 2},
    {"date": "2030-06-02"},
])
def test_non_overlapping_orders_are_allowed(order, changes):
    order()
    assert order(**changes).status_code == 201


@pytest.mark.parametrize("changes", [
    {"participants": 0}, {"participants": -2}, {"participants": 5},
    {"participants": 1.5}, {"participants": "3"}, {"participants": True},
    {"title": ""}, {"title": "   "}, {"title": "x" * 101}, {"title": None},
    {"organizer": ""}, {"organizer": "   "},
    {"end_time": "10:00"}, {"end_time": "09:00"},
    {"start_time": "9:00"}, {"end_time": "24:00"},
    {"date": "2030-02-30"}, {"date": "01/06/2030"},
    {"unknown_field": 1},
])
def test_invalid_order_is_rejected_and_changes_nothing(order, orders_on, changes):
    response = order(**changes)
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)
    assert orders_on() == []


def test_full_capacity_is_allowed(order):
    assert order(participants=4).status_code == 201


def test_unknown_room_is_rejected(order, orders_on):
    assert order(room_id=999).status_code == 404
    assert orders_on() == []


def test_order_cannot_start_in_the_past(order):
    # The test clock says 08:00.
    assert order(date="2030-05-13").status_code == 422
    assert order(date=TODAY, start_time="07:59", end_time="08:30").status_code == 422
    assert order(date=TODAY, start_time="08:00", end_time="08:30").status_code == 201


def test_cancel_removes_the_order_and_frees_the_slot(client, order, orders_on):
    order_id = order().json()["id"]
    assert client.delete(f"/api/orders/{order_id}").status_code == 204
    assert orders_on() == []
    assert client.delete(f"/api/orders/{order_id}").status_code == 404
    assert order().status_code == 201


def test_cancel_unknown_order_changes_nothing(client, orders_on):
    before = orders_on(TODAY)
    assert client.delete("/api/orders/999").status_code == 404
    assert orders_on(TODAY) == before


def test_simultaneous_requests_create_only_one_order(order, orders_on):
    with ThreadPoolExecutor(max_workers=8) as pool:
        codes = list(pool.map(lambda _: order().status_code, range(8)))
    assert sorted(codes) == [201] + [409] * 7
    assert len(orders_on()) == 1


def test_data_survives_a_restart(open_client):
    with open_client() as client:
        for item in client.get("/api/orders", params={"date": TODAY}).json():
            client.delete(f"/api/orders/{item['id']}")
        client.post("/api/orders", json={
            "room_id": 1, "title": "Kept", "organizer": "Dana", "participants": 2,
            "date": FREE_DAY, "start_time": "10:00", "end_time": "11:00"})
        rooms = client.get("/api/rooms").json()

    with open_client() as client:
        kept = client.get("/api/orders", params={"date": FREE_DAY}).json()
        assert [o["title"] for o in kept] == ["Kept"]
        assert client.get("/api/orders", params={"date": TODAY}).json() == []
        assert client.get("/api/rooms").json() == rooms
