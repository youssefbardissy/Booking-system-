const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { TIME_RE, findConflicts } = require('../services/bookingRules');

const TYPES = ['classroom', 'lab', 'meeting', 'hall'];

function toRoom(r) {
  return {
    id: r.id,
    name: r.name,
    building: r.building,
    capacity: r.capacity,
    type: r.type,
    equipment: r.equipment ? r.equipment.split(',').filter(Boolean) : [],
    isActive: !!r.is_active,
  };
}

function validateRoom(body) {
  const { name, building, capacity, type } = body || {};
  if (!name || !building) return 'Name and building are required';
  if (!Number.isInteger(Number(capacity)) || Number(capacity) <= 0) {
    return 'Capacity must be a positive whole number';
  }
  if (!TYPES.includes(type)) return `Type must be one of: ${TYPES.join(', ')}`;
  return null;
}

const equipmentString = (eq) =>
  (Array.isArray(eq) ? eq : String(eq || '').split(','))
    .map((s) => s.trim())
    .filter(Boolean)
    .join(',');

module.exports = function roomRoutes(db) {
  const router = express.Router();
  router.use(requireAuth);

  // List rooms, with optional filters and availability for a slot.
  router.get('/', (req, res) => {
    const { building, type, minCapacity, start, end, includeInactive, favorites } = req.query;
    const where = [];
    const args = [];
    if (!(includeInactive === 'true' && req.user.role === 'admin')) where.push('is_active = 1');
    if (building) {
      where.push('building = ?');
      args.push(building);
    }
    if (type) {
      where.push('type = ?');
      args.push(type);
    }
    if (minCapacity) {
      where.push('capacity >= ?');
      args.push(Number(minCapacity));
    }
    if (favorites === 'true') {
      where.push('id IN (SELECT room_id FROM favorites WHERE user_id = ?)');
      args.push(req.user.id);
    }
    const sql = `SELECT * FROM rooms ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY building, name`;
    const mine = db.prepare('SELECT room_id FROM favorites WHERE user_id = ?').all(req.user.id);
    const favoriteIds = new Set(mine.map((f) => f.room_id));
    let rooms = db.prepare(sql).all(...args).map((r) => ({ ...toRoom(r), isFavorite: favoriteIds.has(r.id) }));

    if (start && end && TIME_RE.test(start) && TIME_RE.test(end)) {
      rooms = rooms.map((r) => ({ ...r, available: findConflicts(db, r.id, start, end).length === 0 }));
    }
    res.json({ rooms });
  });

  router.get('/buildings', (req, res) => {
    const rows = db.prepare('SELECT DISTINCT building FROM rooms WHERE is_active = 1 ORDER BY building').all();
    res.json({ buildings: rows.map((r) => r.building) });
  });

  router.get('/:id', (req, res) => {
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ room: toRoom(room) });
  });

  // Day schedule for a room (who booked is hidden from non-admins).
  router.get('/:id/schedule', (req, res) => {
    const date = req.query.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
    }
    const rows = db
      .prepare(
        `SELECT b.id, b.title, b.start_time, b.end_time, b.status, b.user_id, u.name AS user_name
         FROM bookings b JOIN users u ON u.id = b.user_id
         WHERE b.room_id = ? AND b.status IN ('pending', 'approved') AND substr(b.start_time, 1, 10) = ?
         ORDER BY b.start_time`
      )
      .all(req.params.id, date);
    const isAdmin = req.user.role === 'admin';
    res.json({
      schedule: rows.map((b) => ({
        id: b.id,
        start: b.start_time,
        end: b.end_time,
        status: b.status,
        title: isAdmin || b.user_id === req.user.id ? b.title : 'Booked',
        bookedBy: isAdmin ? b.user_name : undefined,
        mine: b.user_id === req.user.id,
      })),
    });
  });

  router.post('/', requireRole('admin'), (req, res) => {
    const err = validateRoom(req.body);
    if (err) return res.status(400).json({ error: err });
    const { name, building, capacity, type, equipment } = req.body;
    try {
      const info = db
        .prepare('INSERT INTO rooms (name, building, capacity, type, equipment) VALUES (?, ?, ?, ?, ?)')
        .run(name.trim(), building.trim(), Number(capacity), type, equipmentString(equipment));
      res.status(201).json({ room: toRoom(db.prepare('SELECT * FROM rooms WHERE id = ?').get(info.lastInsertRowid)) });
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'A room with that name exists' });
      throw e;
    }
  });

  router.put('/:id', requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Room not found' });
    const merged = { ...toRoom(existing), ...req.body };
    const err = validateRoom(merged);
    if (err) return res.status(400).json({ error: err });
    try {
      db.prepare(
        'UPDATE rooms SET name = ?, building = ?, capacity = ?, type = ?, equipment = ?, is_active = ? WHERE id = ?'
      ).run(
        merged.name.trim(),
        merged.building.trim(),
        Number(merged.capacity),
        merged.type,
        equipmentString(merged.equipment),
        merged.isActive ? 1 : 0,
        existing.id
      );
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'A room with that name exists' });
      throw e;
    }
    res.json({ room: toRoom(db.prepare('SELECT * FROM rooms WHERE id = ?').get(existing.id)) });
  });

  // Soft delete: keep history, hide from booking.
  router.delete('/:id', requireRole('admin'), (req, res) => {
    const info = db.prepare('UPDATE rooms SET is_active = 0 WHERE id = ?').run(req.params.id);
    if (!info.changes) return res.status(404).json({ error: 'Room not found' });
    res.status(204).end();
  });

  return router;
};
