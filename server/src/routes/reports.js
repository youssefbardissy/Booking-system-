const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validateReport } = require('../services/reportRules');

const SELECT = `
  SELECT p.*, r.name AS room_name, r.building, u.name AS user_name
  FROM room_reports p
  JOIN rooms r ON r.id = p.room_id
  JOIN users u ON u.id = p.user_id`;

function toReport(p) {
  return {
    id: p.id,
    roomId: p.room_id,
    roomName: p.room_name,
    building: p.building,
    userName: p.user_name,
    category: p.category,
    description: p.description,
    status: p.status,
    createdAt: p.created_at,
    resolvedAt: p.resolved_at,
  };
}

module.exports = function reportRoutes(db) {
  const router = express.Router();
  router.use(requireAuth);

  const getReport = (id) => db.prepare(`${SELECT} WHERE p.id = ?`).get(id);

  // Number of open reports for one room, shown on the room page.
  router.get('/room/:roomId', (req, res) => {
    const { n } = db
      .prepare("SELECT COUNT(*) n FROM room_reports WHERE room_id = ? AND status = 'open'")
      .get(req.params.roomId);
    res.json({ open: n });
  });

  // The signed-in user's own reports, newest first.
  router.get('/mine', (req, res) => {
    const rows = db.prepare(`${SELECT} WHERE p.user_id = ? ORDER BY p.id DESC`).all(req.user.id);
    res.json({ reports: rows.map(toReport) });
  });

  router.post('/', (req, res) => {
    const { roomId, category, description } = req.body || {};
    const error = validateReport({ category, description });
    if (error) return res.status(400).json({ error });
    const room = db.prepare('SELECT id FROM rooms WHERE id = ? AND is_active = 1').get(roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    const info = db
      .prepare('INSERT INTO room_reports (room_id, user_id, category, description) VALUES (?, ?, ?, ?)')
      .run(room.id, req.user.id, category, String(description).trim());
    res.status(201).json({ report: toReport(getReport(info.lastInsertRowid)) });
  });

  // ---- Admin ----
  router.get('/', requireRole('admin'), (req, res) => {
    const { status } = req.query;
    const rows = status
      ? db.prepare(`${SELECT} WHERE p.status = ? ORDER BY p.id DESC`).all(status)
      : db.prepare(`${SELECT} ORDER BY p.id DESC`).all();
    res.json({ reports: rows.map(toReport) });
  });

  router.patch('/:id/resolve', requireRole('admin'), (req, res) => {
    const report = getReport(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (report.status !== 'open') return res.status(400).json({ error: 'Only open reports can be resolved' });
    db.prepare("UPDATE room_reports SET status = 'resolved', resolved_at = datetime('now') WHERE id = ?").run(report.id);
    res.json({ report: toReport(getReport(report.id)) });
  });

  return router;
};
