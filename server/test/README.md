# Server tests

Run them from the repo root or from `server/`:

```bash
npm test
```

Tests use Node's built-in runner (`node:test`) and [Supertest](https://github.com/ladjs/supertest). No server needs to be running.

## Writing a test

Name the file `<area>.test.js` and build a fresh app in it. The helpers below come from `helpers.js`.

```js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, slot, roomByName } = require('./helpers');

test('a student can book a free classroom', async () => {
  const { api, db } = createTestContext();
  const token = await loginAs(api, 'student');
  const room = roomByName(db, 'A-101');

  const res = await api
    .post('/api/bookings')
    .set('Authorization', bearer(token))
    .send({ roomId: room.id, title: 'Study group', attendees: 5, ...slot(7, '10:00', '11:00') });

  assert.equal(res.status, 201);
});
```

| Helper | What it gives you |
|---|---|
| `createTestContext()` | `{ api, db, app }`: the app on a new in-memory SQLite database, seeded with the 3 demo users and 8 rooms |
| `loginAs(api, role)` | A JWT for the `student`, `staff` or `admin` demo account |
| `bearer(token)` | The `Authorization` header value |
| `demoUser(role)` | The demo account's `{ name, email, password, role }` |
| `futureDay(n)` | `YYYY-MM-DD`, n days from today |
| `slot(n, '10:00', '11:00')` | `{ start, end }` on that future day, ready to spread into a booking body |
| `roomByName(db, name)` | The seeded room row, e.g. `'A-101'` or `'Main Hall'` |

Each `createTestContext()` call has its own database, so tests can create and cancel bookings without cleaning up. Use `slot()` rather than fixed dates; a fixed date eventually becomes "in the past" and the test breaks.
