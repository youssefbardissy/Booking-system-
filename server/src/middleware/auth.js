const jwt = require('jsonwebtoken');

const DEV_SECRET = 'dev-only-secret-change-me';

function resolveSecret(env = process.env) {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  if (env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set when NODE_ENV=production');
  return DEV_SECRET;
}

const JWT_SECRET = resolveSecret();

function signToken(user, version) {
  return jwt.sign({ id: user.id, role: user.role, name: user.name, version }, JWT_SECRET, { expiresIn: '8h' });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not signed in' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    const campus = req.app.locals.campus;
    if (campus && !campus.session(req.user)) return res.status(401).json({ error: 'Please sign in again' });
  } catch {
    return res.status(401).json({ error: 'Session expired, please sign in again' });
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do that' });
    }
    next();
  };
}

module.exports = { signToken, requireAuth, requireRole, resolveSecret, DEV_SECRET };
