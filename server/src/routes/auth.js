const express = require('express');
const bcrypt = require('bcryptjs');
const { signToken, requireAuth } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = function authRoutes(db) {
  const router = express.Router();

  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

  router.post('/verification', (req, res) => {
    if (!req.app.locals.campus) return res.sendStatus(503);
    return req.app.locals.campus.request(req, res);
  });

  router.post('/register', (req, res) => {
    const campus = req.app.locals.campus;
    if (campus) {
      const created = campus.register(req, res);
      if (res.headersSent) return;
      return res.status(201).json({ token: signToken(created, campus.login(created)), user: publicUser(created) });
    }
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Invalid email' });
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const normalized = email.trim().toLowerCase();
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(normalized)) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    // Self-registration always creates students; admins promote staff manually.
    const info = db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(name.trim(), normalized, bcrypt.hashSync(password, 10), 'student');
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    const user = email
      ? db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase())
      : null;
    if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }
    const campus = req.app.locals.campus;
    const version = campus?.login(user);
    if (campus && !version) return res.status(403).json({ error: 'Verified NU access required.' });
    res.json({ token: signToken(user, version), user: publicUser(user) });
  });

  router.get('/me', requireAuth, (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: publicUser(user) });
  });

  return router;
};
