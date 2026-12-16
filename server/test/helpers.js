// Shared helpers for server tests.
// Every test file builds its own app on a fresh in-memory SQLite database,
// so tests never touch server/data/nilerooms.db and never affect each other.

const request = require('supertest');
const { openDb } = require('../src/db');
const { seed, USERS } = require('../src/seed');
const { createApp } = require('../src/app');

/** A new app + database seeded with the demo users and rooms. */
function createTestContext() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db);
  return { db, app, api: request(app) };
}

/** Demo credentials by role: { name, email, password, role }. */
function demoUser(role) {
  const row = USERS.find((u) => u[3] === role);
  if (!row) throw new Error(`No demo user with role "${role}"`);
  const [name, email, password] = row;
  return { name, email, password, role };
}

/** Signs in as the demo user for a role and returns the JWT. */
async function loginAs(api, role) {
  const { email, password } = demoUser(role);
  const res = await api.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`Login as ${role} failed: ${res.status} ${res.text}`);
  return res.body.token;
}

/** Authorization header value for a token. */
const bearer = (token) => `Bearer ${token}`;

const pad = (n) => String(n).padStart(2, '0');

/** Local date `daysAhead` days from today, as YYYY-MM-DD (campus time, like the server). */
function futureDay(daysAhead = 7) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A { start, end } pair on a future day, e.g. slot(7, '10:00', '11:30'). */
function slot(daysAhead, from, to) {
  const day = futureDay(daysAhead);
  return { start: `${day}T${from}`, end: `${day}T${to}` };
}

/** Looks up a seeded room by name (e.g. 'A-101', 'Main Hall'). */
function roomByName(db, name) {
  const room = db.prepare('SELECT * FROM rooms WHERE name = ?').get(name);
  if (!room) throw new Error(`No room named "${name}"`);
  return room;
}

module.exports = { createTestContext, demoUser, loginAs, bearer, futureDay, slot, roomByName };
