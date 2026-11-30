import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, TIME_SLOTS, todayStr } from '../api';

const TYPES = ['classroom', 'lab', 'meeting', 'hall'];

export default function Rooms() {
  const navigate = useNavigate();
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({ building: '', type: '', minCapacity: '', date: todayStr(), start: '10:00', end: '11:00' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    api('/rooms/buildings').then((d) => setBuildings(d.buildings)).catch(() => {});
  }, []);

  useEffect(() => {
    const q = new URLSearchParams();
    if (f.building) q.set('building', f.building);
    if (f.type) q.set('type', f.type);
    if (f.minCapacity) q.set('minCapacity', f.minCapacity);
    if (f.start < f.end) {
      q.set('start', `${f.date}T${f.start}`);
      q.set('end', `${f.date}T${f.end}`);
    }
    api(`/rooms?${q}`)
      .then((d) => setRooms(d.rooms))
      .catch((e) => setError(e.message));
  }, [f]);

  const slotQuery = `?date=${f.date}&start=${f.start}&end=${f.end}`;

  return (
    <>
      <h1>Find a room</h1>
      <div className="card filters">
        <label>
          Date
          <input type="date" value={f.date} min={todayStr()} onChange={set('date')} />
        </label>
        <label>
          From
          <select value={f.start} onChange={set('start')}>
            {TIME_SLOTS.slice(0, -1).map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          To
          <select value={f.end} onChange={set('end')}>
            {TIME_SLOTS.slice(1).map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          Building
          <select value={f.building} onChange={set('building')}>
            <option value="">Any</option>
            {buildings.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label>
          Type
          <select value={f.type} onChange={set('type')}>
            <option value="">Any</option>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          Min. seats
          <input type="number" min={1} value={f.minCapacity} onChange={set('minCapacity')} placeholder="Any" />
        </label>
      </div>

      {error && <p className="error">{error}</p>}
      {!rooms ? (
        <p className="muted">Loading rooms…</p>
      ) : rooms.length === 0 ? (
        <p className="muted">No rooms match these filters.</p>
      ) : (
        <div className="grid">
          {rooms.map((r) => (
            <div key={r.id} className="card room">
              <div className="room-head">
                <h3>
                  <Link to={`/rooms/${r.id}${slotQuery}`}>{r.name}</Link>
                </h3>
                {r.available !== undefined && (
                  <span className={`badge ${r.available ? 'approved' : 'rejected'}`}>
                    {r.available ? 'Free' : 'Taken'}
                  </span>
                )}
              </div>
              <p className="muted small">
                {r.building} · {r.type} · {r.capacity} seats
              </p>
              <div className="tags">
                {r.equipment.map((e) => <span key={e} className="tag">{e}</span>)}
              </div>
              <button
                className="btn small"
                disabled={r.available === false}
                onClick={() => navigate(`/rooms/${r.id}${slotQuery}`)}
              >
                {r.available === false ? 'View schedule' : 'Book'}
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
