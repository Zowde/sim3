import pytest

from app import service

INJECTIONS = ["'; DROP TABLE orders; --", "' OR '1'='1", "x'); DELETE FROM rooms; --"]


@pytest.mark.parametrize("text", INJECTIONS)
def test_sql_in_text_fields_is_stored_as_plain_text(client, order, orders_on, text):
    created = order(title=text, organizer=text)
    assert created.status_code == 201
    assert orders_on()[0]["title"] == text
    assert orders_on()[0]["organizer"] == text
    assert len(client.get("/api/rooms").json()) == 8


@pytest.mark.parametrize("text", INJECTIONS)
def test_sql_in_parameters_is_rejected(client, text):
    slot = {"date": "2030-06-01", "start_time": "10:00", "end_time": "11:00"}
    assert client.get("/api/orders", params={"date": text}).status_code == 422
    assert client.get("/api/dashboard", params={"date": text}).status_code == 422
    assert client.get("/api/rooms", params={"participants": text}).status_code == 422
    for field in slot:
        response = client.get("/api/rooms/available", params={**slot, field: text})
        assert response.status_code == 422
    assert client.delete(f"/api/orders/{text}").status_code == 422


def test_security_headers(client):
    headers = client.get("/api/rooms").headers
    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["X-Frame-Options"] == "DENY"
    assert "default-src 'self'" in headers["Content-Security-Policy"]
    assert "unsafe" not in headers["Content-Security-Policy"]


def test_other_sites_get_no_cors_access(client):
    response = client.get("/api/rooms", headers={"Origin": "http://evil.example"})
    assert "Access-Control-Allow-Origin" not in response.headers


def test_unknown_host_is_rejected(client):
    assert client.get("/api/rooms", headers={"Host": "evil.example"}).status_code == 400


def test_unexpected_error_hides_details(client, monkeypatch):
    def fail(*_args):
        raise RuntimeError("secret table name")

    monkeypatch.setattr(service, "list_rooms", fail)
    response = client.get("/api/rooms")
    assert response.status_code == 500
    assert "secret" not in response.text
    assert response.headers["X-Content-Type-Options"] == "nosniff"
