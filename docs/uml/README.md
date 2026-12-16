# UML diagrams

Keep the editable source and PNG together. For the database diagram, open the
.drawio file in diagrams.net, edit the cells, then export the page as a PNG.
The class and sequence diagrams are Mermaid (`.mmd`); see
[server-design.md](server-design.md) for how to edit and re-export them.

Check table definitions against [the SQLite schema](../../server/src/db.js).

## Database relationships

![Nile Rooms ER diagram](er-diagram.png)

[Editable source](er-diagram.drawio) · [Full-size PNG](er-diagram.png)

Each booking references exactly one user and one room. A user or room can
have zero or more bookings (`0..*`). The two links are
`bookings.user_id → users.id` and `bookings.room_id → rooms.id`.

## Server design

The [class diagram](class-diagram.png) and the
[create-booking sequence diagram](sequence-create-booking.png) are explained in
[server-design.md](server-design.md).
