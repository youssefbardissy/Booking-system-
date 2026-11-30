const { openDb } = require('./db');
const { seed } = require('./seed');
const { createApp } = require('./app');

const PORT = process.env.PORT || 4000;
const db = openDb();
if (seed(db)) console.log('Seeded demo data (admin@nu.edu.eg / admin123, student@nu.edu.eg / student123)');

createApp(db).listen(PORT, () => console.log(`Nile Rooms API running on http://localhost:${PORT}`));
