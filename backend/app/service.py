"""Business rules. Nothing in this file knows about HTTP."""

from .database import connect, transaction


class NotFound(Exception):
    pass


class InvalidOrder(Exception):
    """The order breaks a rule that depends on the room or the current time."""


class RoomOccupied(Exception):
    pass


ORDER_QUERY = (
    "SELECT o.id, o.room_id, r.name AS room_name, o.title, o.organizer,"
    "       o.participants, o.date, o.start_time, o.end_time"
    " FROM orders o JOIN rooms r ON r.id = o.room_id"
)

# Two orders overlap when each one starts before the other ends. The strict
# comparison allows back-to-back orders such as 10:00-11:00 and 11:00-12:00.
OVERLAP = "date = ? AND start_time < ? AND end_time > ?"


def list_rooms(db_path, participants=1):
    with connect(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM rooms WHERE capacity >= ? ORDER BY id", (participants,)
        ).fetchall()
        return _with_equipment(conn, rows)


def list_available_rooms(db_path, date, start_time, end_time, participants=1):
    with connect(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM rooms WHERE capacity >= ?"
            f" AND id NOT IN (SELECT room_id FROM orders WHERE {OVERLAP})"
            " ORDER BY id",
            (participants, date, end_time, start_time),
        ).fetchall()
        return _with_equipment(conn, rows)


def list_orders(db_path, date):
    with connect(db_path) as conn:
        rows = conn.execute(
            ORDER_QUERY + " WHERE o.date = ? ORDER BY o.start_time, o.id", (date,)
        )
        return [dict(row) for row in rows]


def create_order(db_path, order, now):
    """Save the order, or raise and change nothing."""
    if f"{order.date} {order.start_time}" < now.strftime("%Y-%m-%d %H:%M"):
        raise InvalidOrder("The meeting cannot start in the past.")

    with transaction(db_path) as conn:
        room = conn.execute("SELECT * FROM rooms WHERE id = ?", (order.room_id,)).fetchone()
        if room is None:
            raise NotFound(f"Room {order.room_id} was not found.")
        if order.participants > room["capacity"]:
            raise InvalidOrder(
                f"{room['name']} has room for {room['capacity']} people,"
                f" not {order.participants}."
            )
        conflict = conn.execute(
            f"SELECT * FROM orders WHERE room_id = ? AND {OVERLAP} ORDER BY start_time",
            (order.room_id, order.date, order.end_time, order.start_time),
        ).fetchone()
        if conflict is not None:
            raise RoomOccupied(
                f"{room['name']} is already ordered from {conflict['start_time']}"
                f" to {conflict['end_time']}. Choose another time or room."
            )
        cursor = conn.execute(
            "INSERT INTO orders (room_id, title, organizer, participants,"
            " date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (order.room_id, order.title, order.organizer, order.participants,
             order.date, order.start_time, order.end_time),
        )
        created = conn.execute(ORDER_QUERY + " WHERE o.id = ?", (cursor.lastrowid,)).fetchone()
        return dict(created)


def cancel_order(db_path, order_id):
    with transaction(db_path) as conn:
        cursor = conn.execute("DELETE FROM orders WHERE id = ?", (order_id,))
        if cursor.rowcount == 0:
            raise NotFound("This order was not found. It may already be cancelled.")


def get_dashboard(db_path, date):
    with connect(db_path) as conn:
        total_rooms = conn.execute("SELECT COUNT(*) FROM rooms").fetchone()[0]
        orders = conn.execute(
            "SELECT room_id, start_time, end_time FROM orders WHERE date = ?", (date,)
        ).fetchall()
    minutes = sum(_minutes(o["end_time"]) - _minutes(o["start_time"]) for o in orders)
    return {
        "date": date,
        "total_rooms": total_rooms,
        "total_orders": len(orders),
        "rooms_with_orders": len({o["room_id"] for o in orders}),
        "total_hours": round(minutes / 60, 2),
    }


def _minutes(time_text):
    hours, minutes = time_text.split(":")
    return int(hours) * 60 + int(minutes)


def _with_equipment(conn, room_rows):
    equipment = {}
    for row in conn.execute("SELECT room_id, name FROM room_equipment ORDER BY name"):
        equipment.setdefault(row["room_id"], []).append(row["name"])
    return [{**dict(room), "equipment": equipment.get(room["id"], [])} for room in room_rows]
