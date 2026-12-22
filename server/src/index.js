const { randomInt, createHash, randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { openDb } = require('./db');
const { createApp } = require('./app');

const address = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const digest = value => createHash('sha256').update(value).digest('hex');
const reserved = new Set(['admin', 'staff', 'student', 'admin1'].map(name => name + '@nu.edu.eg'));
const valid = email => /^[a-z0-9_-]+(?:[.][a-z0-9_-]+)*@nu[.]edu[.]eg$/.test(email) && !reserved.has(email);

function createCampusApp(db, env = process.env, deliver, now = Date.now) {
  const admin = address(env.ADMIN_EMAIL);
  const secret = env.ADMIN_PASSWORD || '';
  const roster = new Set((env.NU_STUDENTS || '').split(',').map(address).filter(Boolean));
  if (admin !== 'admin1@nu.edu.eg' || secret.trim().length < 12 || Buffer.byteLength(secret) > 72 || !env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw Error('Configure the designated administrator, a strong password and JWT_SECRET.');
  }
  if (!roster.size || ![...roster].every(valid)) throw Error('Configure NU_STUDENTS with eligible NU student emails.');
  if (!deliver && (!env.RESEND_API_KEY || !env.EMAIL_FROM)) throw Error('Configure the verification sender.');
  const send = deliver || (async (email, code) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(10000), redirect: 'error',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [email], subject: 'Verify your Nile Rooms account',
        text: 'Your Nile Rooms code is ' + code + '. It expires in 10 minutes. If you did not request it, ignore this message.' }),
    });
    if (!response.ok) throw Error('Delivery failed');
  });

  const find = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE');
  db.transaction(() => {
    db.exec('CREATE TABLE IF NOT EXISTS campus_access (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, version TEXT NOT NULL)');
    const current = find.get(admin);
    if (current && (current.role !== 'admin' || current.email !== admin)) throw Error('Resolve administrator email collision manually.');
    if (!current) {
      db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)').run('Administrator', admin, bcrypt.hashSync(secret, 12), 'admin');
    } else if (!bcrypt.compareSync(secret, current.password_hash)) {
      db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(secret, 12), current.id);
      db.prepare('DELETE FROM campus_access WHERE user_id=?').run(current.id);
    }
    db.prepare('INSERT OR IGNORE INTO campus_access VALUES(?,?)').run(find.get(admin).id, randomUUID());
  }).immediate();

  const version = db.prepare('SELECT version FROM campus_access WHERE user_id=?');
  const byId = db.prepare('SELECT * FROM users WHERE id=?');
  const allowed = u => u && (u.role === 'admin' ? u.email === admin : u.role === 'student' && roster.has(u.email));
  const codes = new Map();
  const requests = new Map();
  let windowStart = now(), count = 0;
  const app = createApp(db);
  app.locals.campus = {
    session(user) {
      const current = byId.get(user.id);
      return allowed(current) && current.role === user.role && !!user.version && version.get(user.id)?.version === user.version;
    },
    login(user) { return allowed(user) && version.get(user.id)?.version; },
    async request(req, res) {
      const email = address(req.body?.email);
      if (!valid(email)) return res.status(400).json({ error: 'Use your NU student email.' });
      const time = now();
      if (time - windowStart >= 60000) { windowStart = time; count = 0; }
      for (const [key, sent] of requests) if (time - sent >= 60000) requests.delete(key);
      if (++count > 60 || requests.has(email)) {
        return res.status(429).json({ error: 'Wait one minute before requesting another code.' });
      }
      requests.set(email, time);
      if (roster.has(email)) {
        const code = String(randomInt(10000000, 100000000));
        const entry = { sent: time, attempts: 0, hash: digest(code), ready: false };
        codes.set(email, entry);
        try { await send(email, code); entry.ready = true; }
        catch { return res.status(503).json({ error: 'Email delivery unavailable. Try again later.' }); }
      }
      return res.sendStatus(202);
    },
    register(req, res) {
      const email = address(req.body?.email);
      const { name, password, code } = req.body || {};
      if (!valid(email) || typeof name !== 'string' || !name.trim() || typeof password !== 'string' || password.length < 6 || Buffer.byteLength(password) > 72) {
        return res.status(400).json({ error: 'Check your name, NU student email and password.' });
      }
      const entry = codes.get(email);
      if (!roster.has(email) || !entry?.ready || now() - entry.sent >= 600000 || typeof code !== 'string' || entry.attempts++ >= 5 || digest(code) !== entry.hash) {
        return res.status(400).json({ error: 'Invalid or expired verification code.' });
      }
      entry.ready = false;
      const existing = find.get(email);
      if (existing && (existing.role !== 'student' || version.get(existing.id) || !bcrypt.compareSync(password, existing.password_hash))) {
        return res.status(409).json({ error: 'Account already exists. Sign in or contact support.' });
      }
      return db.transaction(() => {
        const id = existing?.id ?? db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)').run(name.trim(), email, bcrypt.hashSync(password, 12), 'student').lastInsertRowid;
        db.prepare('INSERT INTO campus_access VALUES(?,?)').run(id, randomUUID());
        return byId.get(id);
      }).immediate();
    },
  };
  return app;
}

module.exports = { createCampusApp };
if (require.main === module) {
  createCampusApp(openDb()).listen(process.env.PORT || 4000, () => console.log('Nile Rooms ready'));
}
