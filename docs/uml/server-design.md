# Server design: class and sequence diagrams

Both diagrams are written in [Mermaid](https://mermaid.js.org/). GitHub renders the `.mmd` files directly, and the PNGs are for slides and the report. To change a diagram, edit the `.mmd` file, then re-export the PNG at [mermaid.live](https://mermaid.live) or with `npx @mermaid-js/mermaid-cli -i <file>.mmd -o <file>.png`.

## Class diagram

![Server class diagram](class-diagram.png)

[Source](class-diagram.mmd)

- **Data** holds the three tables from [`server/src/db.js`](../../server/src/db.js). A user makes 0..* bookings, a room holds 0..* bookings, and every booking belongs to exactly one user and one room.
- **Server** holds the modules, each drawn as a class because each exports one cohesive set of functions. The routers depend on the auth middleware for `requireAuth` and `requireRole`. The bookings and rooms routers depend on `bookingRules`, which is plain JavaScript with no Express in it, so it can be unit tested on its own.

## Sequence: creating a booking

![Create booking sequence](sequence-create-booking.png)

[Source](sequence-create-booking.mmd)

Each check that can stop the request is drawn with the status code it returns:

| Check | Status |
|---|---|
| Missing or invalid token | 401 |
| Missing room or title, or invalid slot (format, past, hours, 30-minute steps, more than 4 hours) | 400 |
| Room doesn't exist or is disabled | 404 |
| More attendees than seats | 400 |
| Overlaps a pending or approved booking | 409 |

The shaded block is the double-booking guard. `db.transaction(...).immediate()` opens the transaction with `BEGIN IMMEDIATE`, which takes SQLite's write lock straight away. A second request for the same slot waits until the first one commits, then sees its row in `findConflicts` and gets a 409. Without the lock, both requests could pass the conflict check before either inserted.
