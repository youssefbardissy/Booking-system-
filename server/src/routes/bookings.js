const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validateSlot, initialStatus, findConflicts, nowLocal } = require('../services/bookingRules');

const SELECT = `
  SELECT b.*, r.name AS room_name, r.building, u.name AS user_name, u.email AS user_email
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
  JOIN users u ON u.id = b.user_id`;

function toBooking(b) {
  return {
    id: b.id,
    roomId: b.room_id,
    roomName: b.room_name,
    building: b.building,
    userId: b.user_id,
    userName: b.user_name,
    userEmail: b.user_email,
    title: b.title,
    attendees: b.attendees,
    start: b.start_time,
    end: b.end_time,
    status: b.status,
    createdAt: b.created_at,
  };
}

module.exports = function bookingRoutes(db) {
  const router = express.Router();
  router.use(requireAuth);

  const getBooking = (id) => db.prepare(`${SELECT} WHERE b.id = ?`).get(id);

  router.get('/mine', (req, res) => {
    const rows = db.prepare(`${SELECT} WHERE b.user_id = ? ORDER BY b.start_time DESC`).all(req.user.id);
    res.json({ bookings: rows.map(toBooking) });
  });

  router.post('/', (req, res) => {
    const { roomId, title, start, end } = req.body || {};
    const attendees = Number(req.body?.attendees || 1);
    if (!roomId || !title || !String(title).trim()) {
      return res.status(400).json({ error: 'Room and title are required' });
    }
    const slotError = validateSlot(start, end, nowLocal());
    if (slotError) return res.status(400).json({ error: slotError });

    const room = db.prepare('SELECT * FROM rooms WHERE id = ? AND is_active = 1').get(roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (!Number.isInteger(attendees) || attendees < 1) {
      return res.status(400).json({ error: 'Attendees must be at least 1' });
    }
    if (attendees > room.capacity) {
      return res.status(400).json({ error: `${room.name} only fits ${room.capacity} people` });
    }

    // Check + insert inside one transaction so two requests can't double-book.
    const create = db.transaction(() => {
      if (findConflicts(db, room.id, start, end).length) return null;
      return db
        .prepare(
          'INSERT INTO bookings (room_id, user_id, title, attendees, start_time, end_time, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(room.id, req.user.id, String(title).trim(), attendees, start, end, initialStatus(room, req.user));
    });
    const info = create.immediate();
    if (!info) return res.status(409).json({ error: 'That room is already booked for part of this time' });
    res.status(201).json({ booking: toBooking(getBooking(info.lastInsertRowid)) });
  });

  router.patch('/:id/cancel', (req, res) => {
    const b = getBooking(req.params.id);
    if (!b) return res.status(404).json({ error: 'Booking not found' });
    if (b.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You can only cancel your own bookings' });
    }
    if (!['pending', 'approved'].includes(b.status)) {
      return res.status(400).json({ error: `Booking is already ${b.status}` });
    }
    if (b.start_time < nowLocal()) return res.status(400).json({ error: 'Past bookings cannot be cancelled' });
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(b.id);
    res.json({ booking: toBooking(getBooking(b.id)) });
  });

  // ---- Admin ----
  router.get('/', requireRole('admin'), (req, res) => {
    const { status } = req.query;
    const rows = status
      ? db.prepare(`${SELECT} WHERE b.status = ? ORDER BY b.start_time`).all(status)
      : db.prepare(`${SELECT} ORDER BY b.start_time DESC`).all();
    res.json({ bookings: rows.map(toBooking) });
  });

  router.patch('/:id/status', requireRole('admin'), (req, res) => {
    const { status } = req.body || {};
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }
    const b = getBooking(req.params.id);
    if (!b) return res.status(404).json({ error: 'Booking not found' });
    if (b.status !== 'pending') return res.status(400).json({ error: 'Only pending bookings can be reviewed' });
    db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, b.id);
    res.json({ booking: toBooking(getBooking(b.id)) });
  });

  router.get('/stats/summary', requireRole('admin'), (req, res) => {
    const today = nowLocal().slice(0, 10);
    const one = (sql, ...a) => db.prepare(sql).get(...a).n;
    res.json({
      rooms: one('SELECT COUNT(*) n FROM rooms WHERE is_active = 1'),
      users: one('SELECT COUNT(*) n FROM users'),
      pending: one("SELECT COUNT(*) n FROM bookings WHERE status = 'pending'"),
      today: one(
        "SELECT COUNT(*) n FROM bookings WHERE status = 'approved' AND substr(start_time, 1, 10) = ?",
        today
      ),
    });
  });

  return router;
};
