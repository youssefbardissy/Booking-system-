const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const reportRoutes = require('./routes/reports');
const roomRoutes = require('./routes/rooms');
const bookingRoutes = require('./routes/bookings');
const favoriteRoutes = require('./routes/favorites');

function createApp(db) {
  const app = express();
  app.use((req, res, next) => {
    if (!db.memory && !app.locals.campus) return res.sendStatus(503);
    next();
  });
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes(db));
  app.use('/api/reports', reportRoutes(db));
  app.use('/api/rooms', roomRoutes(db));
  app.use('/api/bookings', bookingRoutes(db));
  app.use('/api/favorites', favoriteRoutes(db));

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Serve the built React app in production (single deployable).
  const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });

  return app;
}

module.exports = { createApp };
