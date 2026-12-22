const bcrypt = require('bcryptjs');

const ROOMS = [
  ['A-101', 'Building A', 40, 'classroom', 'projector,whiteboard'],
  ['A-102', 'Building A', 30, 'classroom', 'whiteboard'],
  ['A-201', 'Building A', 8, 'meeting', 'screen,whiteboard'],
  ['B-Lab1', 'Building B', 25, 'lab', 'computers,projector'],
  ['B-Lab2', 'Building B', 25, 'lab', 'computers'],
  ['B-301', 'Building B', 12, 'meeting', 'screen,video-conference'],
  ['Main Hall', 'Main Building', 250, 'hall', 'stage,sound-system,projector'],
  ['Library Study Room 1', 'Library', 6, 'meeting', 'whiteboard'],
];

const USERS = [
  ['Admin User', 'admin@nu.edu.eg', 'admin123', 'admin'],
  ['Staff Member', 'staff@nu.edu.eg', 'staff123', 'staff'],
  ['Student Demo', 'student@nu.edu.eg', 'student123', 'student'],
];

function seed(db) {
  if (!db.memory) throw new Error('Demo fixtures are restricted to isolated in-memory tests.');
  const hasUsers = db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0;
  if (hasUsers) return false;

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
  );
  const insertRoom = db.prepare(
    'INSERT INTO rooms (name, building, capacity, type, equipment) VALUES (?, ?, ?, ?, ?)'
  );

  db.transaction(() => {
    for (const [name, email, pw, role] of USERS) {
      insertUser.run(name, email, bcrypt.hashSync(pw, 10), role);
    }
    for (const r of ROOMS) insertRoom.run(...r);
  })();
  return true;
}

module.exports = { seed, USERS };

if (require.main === module) {
  const { openDb } = require('./db');
  const created = seed(openDb());
  console.log(created ? 'Seeded demo users and rooms.' : 'Database already has data; skipped.');
}
