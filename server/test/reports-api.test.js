const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, roomByName } = require('./helpers');

async function setup(t) {
  const { api, db } = createTestContext();
  t.after(() => db.close());
  const student = await loginAs(api, 'student');
  const admin = await loginAs(api, 'admin');
  const as = (token) => ({
    get: (path) => api.get('/api/reports' + path).set('Authorization', bearer(token)),
    post: (body) => api.post('/api/reports').set('Authorization', bearer(token)).send(body),
    patch: (path) => api.patch('/api/reports' + path).set('Authorization', bearer(token)),
  });
  const room = roomByName(db, 'A-101');
  const report = { roomId: room.id, category: 'equipment', description: 'Projector does not turn on' };
  return { api, db, room, report, student: as(student), admin: as(admin) };
}

test('a student report is saved as open with the room and reporter', async (t) => {
  const { student, report, room } = await setup(t);
  const { body } = await student.post(report).expect(201);
  assert.equal(body.report.status, 'open');
  assert.equal(body.report.roomId, room.id);
  assert.equal(body.report.roomName, 'A-101');
  assert.equal(body.report.userName, 'Student Demo');
});

test('the description is trimmed before saving', async (t) => {
  const { student, report } = await setup(t);
  const { body } = await student.post({ ...report, description: '  Broken chair in row 3  ' }).expect(201);
  assert.equal(body.report.description, 'Broken chair in row 3');
});

test('invalid reports return 400 and save nothing', async (t) => {
  const { db, student, report } = await setup(t);
  await student.post({ ...report, category: 'noise' }).expect(400);
  await student.post({ ...report, description: 'bad' }).expect(400);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM room_reports').get().n, 0);
});

test('unknown and disabled rooms cannot be reported', async (t) => {
  const { db, student, report, room } = await setup(t);
  await student.post({ ...report, roomId: 9999 }).expect(404);
  db.prepare('UPDATE rooms SET is_active = 0 WHERE id = ?').run(room.id);
  await student.post(report).expect(404);
});

test('reporting needs a signed-in user', async (t) => {
  const { api, report } = await setup(t);
  await api.post('/api/reports').send(report).expect(401);
});

test("users see only their own reports, newest first", async (t) => {
  const { student, admin, report } = await setup(t);
  await student.post(report).expect(201);
  await student.post({ ...report, category: 'cleanliness', description: 'Floor needs cleaning' }).expect(201);
  await admin.post({ ...report, description: 'Admin noticed a loose cable' }).expect(201);
  const { body } = await student.get('/mine').expect(200);
  assert.deepEqual(body.reports.map((r) => r.category), ['cleanliness', 'equipment']);
});

test('the room count includes only open reports', async (t) => {
  const { db, student, report, room } = await setup(t);
  await student.post(report).expect(201);
  await student.post(report).expect(201);
  db.prepare("UPDATE room_reports SET status = 'resolved' WHERE id = 1").run();
  const { body } = await student.get(`/room/${room.id}`).expect(200);
  assert.equal(body.open, 1);
});

test('admins list all reports and can filter by status', async (t) => {
  const { db, student, admin, report } = await setup(t);
  await student.post(report).expect(201);
  await student.post(report).expect(201);
  db.prepare("UPDATE room_reports SET status = 'resolved' WHERE id = 1").run();
  assert.equal((await admin.get('').expect(200)).body.reports.length, 2);
  const open = (await admin.get('?status=open').expect(200)).body.reports;
  assert.deepEqual(open.map((r) => r.id), [2]);
});

test('students cannot list every report', async (t) => {
  const { student } = await setup(t);
  await student.get('').expect(403);
});

test('an admin resolves an open report once', async (t) => {
  const { student, admin, report } = await setup(t);
  const { body } = await student.post(report).expect(201);
  const resolved = (await admin.patch(`/${body.report.id}/resolve`).expect(200)).body.report;
  assert.equal(resolved.status, 'resolved');
  assert.ok(resolved.resolvedAt);
  await admin.patch(`/${body.report.id}/resolve`).expect(400);
});

test('students cannot resolve and missing reports return 404', async (t) => {
  const { student, admin, report } = await setup(t);
  const { body } = await student.post(report).expect(201);
  await student.patch(`/${body.report.id}/resolve`).expect(403);
  await admin.patch('/9999/resolve').expect(404);
});
