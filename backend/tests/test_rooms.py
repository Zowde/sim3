import pytest

from .conftest import FREE_DAY


def available(client, start, end, **extra):
    return client.get("/api/rooms/available", params={
        "date": FREE_DAY, "start_time": start, "end_time": end, **extra})


def ids(response):
    assert response.status_code == 200
    return [room["id"] for room in response.json()]


def test_at_least_8_rooms_with_all_details(client):
    rooms = client.get("/api/rooms").json()
    assert len(rooms) >= 8
    for room in rooms:
        assert set(room) == {"id", "name", "capacity", "location", "equipment"}
        assert room["equipment"]


def test_filter_by_participants_includes_exact_capacity(client):
    everyone = client.get("/api/rooms").json()
    rooms = client.get("/api/rooms", params={"participants": 10}).json()
    assert [r["id"] for r in rooms] == [r["id"] for r in everyone if r["capacity"] >= 10]
    assert 10 in [r["capacity"] for r in rooms]


def test_filter_with_no_match_returns_empty_list(client):
    assert client.get("/api/rooms", params={"participants": 900}).json() == []


@pytest.mark.parametrize("value", ["0", "-1", "abc", "1.5"])
def test_invalid_participants_filter_is_rejected(client, value):
    assert client.get("/api/rooms", params={"participants": value}).status_code == 422


@pytest.mark.parametrize("start, end, is_free", [
    ("09:00", "10:00", True), ("11:00", "12:00", True), ("10:00", "11:00", False),
    ("10:30", "12:00", False), ("09:00", "12:00", False), ("10:15", "10:30", False),
])
def test_available_rooms_exclude_occupied_ones(client, order, start, end, is_free):
    assert order().status_code == 201
    result = ids(available(client, start, end))
    assert (1 in result) is is_free
    assert 2 in result


def test_available_search_also_filters_by_participants(client):
    assert 1 in ids(available(client, "10:00", "11:00", participants=4))
    assert 1 not in ids(available(client, "10:00", "11:00", participants=5))


@pytest.mark.parametrize("start, end", [("11:00", "10:00"), ("10:00", "10:00"), ("25:00", "26:00")])
def test_available_search_rejects_invalid_times(client, start, end):
    assert available(client, start, end).status_code == 422
