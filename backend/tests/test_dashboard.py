from .conftest import FREE_DAY


def dashboard(client, date=FREE_DAY):
    return client.get("/api/dashboard", params={"date": date}).json()


def test_day_without_orders(client):
    assert dashboard(client) == {
        "date": FREE_DAY, "total_rooms": 8, "total_orders": 0,
        "rooms_with_orders": 0, "total_hours": 0,
    }


def test_metrics_follow_creating_and_cancelling(client, order):
    order()
    order(start_time="11:00", end_time="11:45")
    last = order(room_id=2, start_time="10:00", end_time="12:00").json()
    order(date="2030-06-02")

    result = dashboard(client)
    assert result["total_orders"] == 3
    assert result["rooms_with_orders"] == 2
    assert result["total_hours"] == 3.75

    client.delete(f"/api/orders/{last['id']}")
    result = dashboard(client)
    assert result["total_orders"] == 2
    assert result["rooms_with_orders"] == 1
    assert result["total_hours"] == 1.75


def test_invalid_date_is_rejected(client):
    assert client.get("/api/dashboard", params={"date": "tomorrow"}).status_code == 422
