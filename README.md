# Nile Rooms

A room booking system for Nile University. Students and staff find a free classroom, lab, meeting room or hall, book it in a few clicks, and manage their bookings. Admins manage rooms and approve hall requests.

**Team:** Youssef Bardissy (lead) · Ahmed Tamer · Omar Afifi · Youssef Sameh

## Features (Phase 1)

| Area | What it does |
|---|---|
| Accounts | Register, sign in (JWT), roles: `student`, `staff`, `admin` |
| Find a room | Filter by date/time, building, type and minimum seats; each room shows **Free / Taken** for the chosen slot |
| Favorites | Save rooms with a star and search only those |
| Room page | Day timeline of existing bookings + booking form |
| Booking rules | 08:00–22:00 only, 30-minute steps, max 4 hours, no past times, attendees ≤ capacity, **no overlapping bookings** (checked inside a DB transaction) |
| Calendar | **Add to calendar** on an upcoming booking downloads an `.ics` file for Google Calendar, Outlook or Apple Calendar |
| Approval | Hall bookings start as `pending` until an admin approves or rejects; other rooms are confirmed instantly |
| My bookings | Upcoming and past bookings, cancel upcoming ones |
| My reports | Students follow the problems they reported and see when they are resolved |
| Room reports | Report a broken projector, dirty room or damaged furniture; admins see and resolve reports |
| Dark mode | ☾ / ☀ button in the header; remembers the choice and follows the device setting by default |
| Admin | Stats, pending requests, add/edit/disable rooms, cancel any booking |

## Tech stack

- **Client:** React 19 + Vite + React Router
- **Server:** Node.js + Express 5
- **Database:** SQLite (`better-sqlite3`)
- **Auth:** bcrypt password hashing + JSON Web Tokens

```
Booking-system-/
├── client/                 React app (Vite)
│   └── src/
│       ├── pages/          Login, Register, Rooms, RoomDetail, MyBookings, Admin
│       ├── components/     BookingForm, StatusBadge
│       ├── api.js          fetch wrapper + date helpers
│       └── auth.jsx        auth context
└── server/                 Express API
    └── src/
        ├── routes/         auth, rooms, bookings
        ├── services/       bookingRules.js (validation + conflict detection)
        ├── middleware/     auth.js (JWT, role checks)
        ├── db.js           schema
        ├── seed.js         demo users + rooms
        ├── app.js          Express app (exported for tests)
        └── index.js        entry point
```

## Run it locally

Requires Node.js 22+ (the `better-sqlite3` package has no prebuilt binaries for older versions; on Node 20 the install fails asking for Visual Studio). Check with `node -v`.

```bash
# 1. install
npm run install:all

# 2. start API (port 4000) and client (port 5173) in two terminals
npm run dev:server
npm run dev:client
```

Open http://localhost:5173. The database is created and seeded on first start.

| Demo account | Password | Role |
|---|---|---|
| student@nu.edu.eg | student123 | student |
| staff@nu.edu.eg | staff123 | staff |
| admin@nu.edu.eg | admin123 | admin |

To run as a single app (API serves the built client): `npm run build && npm start`, then open http://localhost:4000.

### Environment variables (server)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `DB_PATH` | `server/data/nilerooms.db` | SQLite file (`:memory:` for tests) |
| `JWT_SECRET` | dev value | **Required when `NODE_ENV=production`**: the server refuses to start without it. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `NODE_ENV` | unset | Set to `production` on the deployed server |
| `TZ` | system | Set to `Africa/Cairo` so "past time" checks use campus time |

## Tests

```bash
npm test
```

The server tests run with Node's built-in runner and Supertest, each test file on its own in-memory database. No server needs to be running. They cover the booking rules (`server/test/booking-rules.test.js`), the auth secret, the test setup itself, and regression tests for fixed bugs. See [server/test/README.md](server/test/README.md) to write one.

**Live site QA:** the manual checklist ([docs/qa-checklist.md](docs/qa-checklist.md)) passed 25/25 on the deployed site on 21 Dec 2026, see [the results](docs/qa-results-2026-12-21.md).

## API

All routes except register/login need `Authorization: Bearer <token>`. [docs/uml/server-design.md](docs/uml/server-design.md) has the class diagram and the step-by-step flow of creating a booking.

| Method | Route | Who | Description |
|---|---|---|---|
| POST | `/api/auth/register` | anyone | Create student account |
| POST | `/api/auth/login` | anyone | Returns `{ token, user }` |
| GET | `/api/auth/me` | signed in | Current user |
| GET | `/api/rooms` | signed in | List rooms. Query: `building`, `type`, `minCapacity`, `start`, `end` (adds `available`) |
| GET | `/api/rooms/buildings` | signed in | Distinct buildings |
| GET | `/api/rooms/:id` | signed in | One room |
| GET | `/api/rooms/:id/schedule?date=YYYY-MM-DD` | signed in | Bookings that day |
| POST / PUT / DELETE | `/api/rooms[/:id]` | admin | Create / update / disable room |
| GET | `/api/favorites` | signed in | My favorite room IDs |
| PUT / DELETE | `/api/favorites/:roomId` | signed in | Save / remove a favorite |
| GET | `/api/bookings/mine` | signed in | My bookings |
| POST | `/api/bookings` | signed in | `{ roomId, title, attendees, start, end }` (times `YYYY-MM-DDTHH:MM`) |
| PATCH | `/api/bookings/:id/cancel` | owner / admin | Cancel |
| GET | `/api/bookings?status=` | admin | All bookings |
| PATCH | `/api/bookings/:id/status` | admin | `{ status: "approved" \| "rejected" }` for pending |
| GET | `/api/bookings/stats/summary` | admin | Dashboard numbers |
| POST | `/api/reports` | signed in | `{ roomId, category, description }`, category is `equipment`, `cleanliness`, `furniture` or `other` |
| GET | `/api/reports/mine` | signed in | My reports |
| GET | `/api/reports/room/:roomId` | signed in | `{ open }` number of open reports for a room |
| GET | `/api/reports?status=` | admin | All reports |
| PATCH | `/api/reports/:id/resolve` | admin | Mark an open report resolved |

Errors always return `{ "error": "message" }` with a matching HTTP status (400 validation, 401 auth, 403 role, 404, 409 conflict).

## Data model

```
users     (id, name, email UNIQUE, password_hash, role, created_at)
rooms     (id, name UNIQUE, building, capacity, type, equipment, is_active)
room_reports (id, room_id → rooms, user_id → users, category, description,
           status open|resolved, created_at, resolved_at)
bookings  (id, room_id → rooms, user_id → users, title, attendees,
           start_time, end_time, status, created_at)
favorites (user_id → users, room_id → rooms, created_at)
```

Two bookings conflict when they are in the same room, both `pending`/`approved`, and `a.start < b.end AND a.end > b.start`.

## Diagrams

| Diagram | Image | Source |
|---|---|---|
| Database (ER) | [er-diagram.png](docs/uml/er-diagram.png) | [er-diagram.drawio](docs/uml/er-diagram.drawio) |
| Server classes | [class-diagram.png](docs/uml/class-diagram.png) | [class-diagram.mmd](docs/uml/class-diagram.mmd) |
| Creating a booking (sequence) | [sequence-create-booking.png](docs/uml/sequence-create-booking.png) | [sequence-create-booking.mmd](docs/uml/sequence-create-booking.mmd) |
| Use cases (student, staff, admin) | [use-case.png](docs/uml/use-case.png) | [use-case.puml](docs/uml/use-case.puml) |
| Booking a room (activity) | [booking-activity.png](docs/uml/booking-activity.png) | [booking-activity.puml](docs/uml/booking-activity.puml) |
| Deployment | [deployment-diagram.png](docs/uml/deployment-diagram.png) | [deployment-diagram.mmd](docs/uml/deployment-diagram.mmd) |
| Booking status (state) | [booking-states.png](docs/uml/booking-states.png) | [booking-states.mmd](docs/uml/booking-states.mmd) |

Reading guides: [docs/uml/README.md](docs/uml/README.md) for the database, [docs/uml/server-design.md](docs/uml/server-design.md) for the class and sequence diagrams.

## Roadmap

- **Phase 1:** working demo + GitHub workflow ✅
- **Phase 2:** automated tests (unit + API), UML diagrams, CI/CD with GitHub Actions, deployment

See [CONTRIBUTING.md](CONTRIBUTING.md) for how we work on GitHub.
