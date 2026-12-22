const express = require('express');
const { requireAuth } = require('../middleware/auth');

module.exports = function favoriteRoutes(db) {
  const router = express.Router();
  router.use(requireAuth);

  // IDs of the signed-in user's favorite rooms.
  router.get('/', (req, res) => {
    const rows = db.prepare('SELECT room_id FROM favorites WHERE user_id = ? ORDER BY room_id').all(req.user.id);
    res.json({ roomIds: rows.map((r) => r.room_id) });
  });

  router.put('/:roomId', (req, res) => {
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, room_id) VALUES (?, ?)').run(req.user.id, req.params.roomId);
    res.status(204).end();
  });

  return router;
};
