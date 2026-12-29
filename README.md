# Smart Meeting Room

A web app where workers find meeting rooms, check when they are free, order
them and manage existing orders.

Built with Python, FastAPI, Uvicorn, SQLite and React (Vite).

## Install

You need Python 3.10 or newer and Node.js 22.12 or newer.

**1. Backend**, from the project folder:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

**2. Frontend**, from the project folder:

```bash
cd frontend
npm install          # downloads React, Vite and the other packages
npm run build        # runs "vite build": translates React into HTML, CSS and JS
```

The build result is saved in `frontend/dist/`, and Uvicorn sends those files to
the browser. Run `npm run build` again whenever you change the React code.

## Run

From the `backend` folder, with the virtual environment active:

```bash
uvicorn app.main:app
```

Open http://127.0.0.1:8000. Uvicorn serves both the page and the API.
If you build the frontend for the first time while the server is running,
restart the server.

### Development

Use two terminals, so changes appear immediately:

```bash
# Terminal 1, in backend, with the virtual environment active
uvicorn app.main:app --reload

# Terminal 2, in frontend
npm run dev
```

Open http://localhost:5173. Interactive API docs are at http://127.0.0.1:8000/docs.

## Test

```bash
# In backend, with the virtual environment active
python -m pytest

# In frontend
npm test
npm run lint
```

Tests use temporary databases and never touch your real data.

## Data

Data is saved in `backend/meeting_rooms.db`. The first start creates it with
8 rooms and 8 orders for today and the next two days. Restarting keeps all
changes. To start over, stop the server, delete that file and start again.

## Business rules

- Orders of the same room cannot overlap. Back-to-back orders, such as
  10:00–11:00 and 11:00–12:00, are allowed.
- Participants must be a positive whole number, up to the room's capacity.
- The end time must be later than the start time, on the same date.
- The meeting title and organizer name cannot be empty.
- A meeting cannot start in the past, according to the server's clock.
- A failed action changes nothing. The checks and the save run in one database
  transaction, so two people cannot order the same slot at the same moment.
- Cancelling asks for confirmation and deletes the order.

## Security

| Risk | Protection |
|---|---|
| SQL injection | Every value is passed to SQLite as a `?` parameter, never joined into the SQL text |
| Script injection (XSS) | React shows user text as plain text, and a Content-Security-Policy blocks foreign scripts |
| Bad input | The server checks types, formats and lengths, and rejects unknown fields |
| Requests from other sites | No CORS access, and only known host names are accepted |
| Framing and content sniffing | `X-Frame-Options` and `X-Content-Type-Options` headers |
| Information leaks | Unexpected errors return a general message; details go only to the server log |

**Limits:** there is no login, so anyone who can open the app can cancel any
order. The app listens only on your own computer by default. Before using it on
a network, add login and HTTPS, and add the server's name to `ALLOWED_HOSTS` in
`backend/app/security.py`.

## API

| Method | Path | Query or body |
|---|---|---|
| GET | `/api/rooms` | `?participants=` (optional) |
| GET | `/api/rooms/available` | `?date=&start_time=&end_time=`, `&participants=` (optional) |
| GET | `/api/orders` | `?date=` |
| POST | `/api/orders` | `{"room_id", "title", "organizer", "participants", "date", "start_time", "end_time"}` |
| DELETE | `/api/orders/{id}` | |
| GET | `/api/dashboard` | `?date=` |

Dates are `YYYY-MM-DD` and times are 24-hour `HH:MM`.

Errors: `422` invalid input, `404` unknown room or order, `409` the room is
already ordered, `500` unexpected error.

## Architecture

```mermaid
flowchart TD
    subgraph Browser
        UI["React page<br/>App.jsx and components"] --> Client["api.js"]
    end
    subgraph Server["Python server (Uvicorn runs FastAPI)"]
        Security["security.py<br/>host check, security headers"] --> Routes["main.py<br/>routes"]
        Routes -. "checks input with" .-> Schemas["schemas.py"]
        Routes --> Service["service.py<br/>business rules"]
        Service --> Database["database.py<br/>connections, transactions"]
        Routes --> Files["frontend/dist<br/>built page"]
    end
    Client -- "/api requests, JSON" --> Security
    Browser -- "opens the page" --> Security
    Database --> DB[("SQLite<br/>meeting_rooms.db")]
```

**One server.** `npm run build` translates the React code into plain HTML, CSS
and JavaScript in `frontend/dist/`. Uvicorn sends those files to the browser and
also answers the API calls. The Vite server is used only during development.

**Each backend file has one job.** Routes know about HTTP but not about SQL.
The business rules know nothing about HTTP, so they stay in one place and are
easy to change and test.

**What happens when a user creates an order:**

1. `OrderForm` checks the fields and `api.js` sends `POST /api/orders`.
2. `schemas.py` checks types, formats and lengths. Invalid input gets `422`.
3. `service.py` starts a transaction that locks the database for writing, then
   checks the room, its capacity and overlapping orders.
4. If a rule is broken, nothing is saved and the form shows the reason.
   Otherwise the order is saved and the server answers `201`.
5. The page loads the orders, rooms and dashboard again, without a refresh.

The browser checks are only for quick feedback. The server always checks again,
because requests can be sent without using the page.

## Structure

| Path | Purpose |
|---|---|
| `backend/app/main.py` | Routes and error responses |
| `backend/app/schemas.py` | Input validation |
| `backend/app/service.py` | Business rules |
| `backend/app/database.py` | Connections, transactions, tables |
| `backend/app/seed.py` | Starter rooms and orders |
| `backend/app/security.py` | Security headers, allowed hosts, hidden error details |
| `backend/tests/` | Backend tests |
| `frontend/src/api.js` | All calls to the server |
| `frontend/src/hooks/` | Loading data, current time |
| `frontend/src/components/` | Parts of the page |
| `frontend/src/App.jsx` | Page state and layout |
| `frontend/src/App.test.jsx` | Frontend tests |
