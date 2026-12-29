"""Starter rooms and orders, added only to an empty database."""

from datetime import timedelta

from .database import transaction

# name, capacity, location, equipment
ROOMS = [
    ("Jerusalem", 4, "Floor 1, East wing", ["TV screen", "Whiteboard"]),
    ("Haifa", 6, "Floor 1, West wing", ["TV screen", "Video conferencing"]),
    ("Eilat", 2, "Floor 1, Lobby", ["Phone"]),
    ("Tel Aviv", 10, "Floor 2, East wing", ["Projector", "Video conferencing", "Whiteboard"]),
    ("Galilee", 8, "Floor 2, West wing", ["TV screen", "Whiteboard"]),
    ("Negev", 14, "Floor 3, East wing", ["Projector", "Microphones", "Video conferencing"]),
    ("Carmel", 5, "Floor 3, West wing", ["TV screen", "Phone"]),
    ("Masada", 30, "Floor 4, Main hall", ["Microphones", "Projector", "Sound system"]),
]

# room name, title, organizer, participants, days from today, start, end
ORDERS = [
    ("Jerusalem", "Daily stand-up", "Noa Levi", 4, 0, "09:00", "09:30"),
    ("Tel Aviv", "Sprint planning", "Daniel Cohen", 9, 0, "10:00", "12:00"),
    ("Tel Aviv", "Design review", "Maya Friedman", 6, 0, "12:00", "13:00"),
    ("Negev", "Customer demo", "Omar Haddad", 12, 0, "14:00", "15:30"),
    ("Haifa", "Candidate interview", "Yael Mizrahi", 3, 1, "11:00", "12:00"),
    ("Masada", "Company update", "Ron Shapiro", 28, 1, "15:00", "16:30"),
    ("Galilee", "Budget review", "Lina Khoury", 7, 2, "09:30", "11:00"),
    ("Carmel", "Support sync", "Tom Azulay", 5, 2, "13:00", "13:45"),
]


def add_starter_data(db_path, today):
    """Do nothing if rooms exist, so cancelled orders never come back."""
    with transaction(db_path) as conn:
        if conn.execute("SELECT COUNT(*) FROM rooms").fetchone()[0] > 0:
            return
        room_ids = {}
        for name, capacity, location, equipment in ROOMS:
            cursor = conn.execute(
                "INSERT INTO rooms (name, capacity, location) VALUES (?, ?, ?)",
                (name, capacity, location),
            )
            room_ids[name] = cursor.lastrowid
            conn.executemany(
                "INSERT INTO room_equipment (room_id, name) VALUES (?, ?)",
                [(cursor.lastrowid, item) for item in equipment],
            )
        conn.executemany(
            "INSERT INTO orders (room_id, title, organizer, participants,"
            " date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                (room_ids[room], title, organizer, participants,
                 (today + timedelta(days=days)).isoformat(), start, end)
                for room, title, organizer, participants, days, start, end in ORDERS
            ],
        )
