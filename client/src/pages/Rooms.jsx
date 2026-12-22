import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, TIME_SLOTS, todayStr } from '../api';
import FavoriteButton from '../components/FavoriteButton';

const TYPES = ['classroom', 'lab', 'meeting', 'hall'];
const TYPE_LABELS = { classroom: 'Classroom', lab: 'Laboratory', meeting: 'Meeting room', hall: 'Hall' };
const initialFilters = () => ({ building: '', type: '', minCapacity: '', date: todayStr(), start: '10:00', end: '11:00', favorites: false });

export default function Rooms() {
  const [buildings, setBuildings] = useState([]);
  const [buildingError, setBuildingError] = useState('');
  const [result, setResult] = useState(null);
  const [f, setF] = useState(initialFilters);
  const [attempt, setAttempt] = useState(0);
  const set = key => e => setF(previous => ({ ...previous, [key]: e.target.value }));
  const validSlot = Boolean(f.date && f.date >= todayStr() && f.start < f.end);
  const query = new URLSearchParams({ start: f.date + 'T' + f.start, end: f.date + 'T' + f.end });
  if (f.building) query.set('building', f.building);
  if (f.type) query.set('type', f.type);
  if (f.minCapacity) query.set('minCapacity', f.minCapacity);
  if (f.favorites) query.set('favorites', 'true');
  const url = '/rooms?' + query;
  const key = url + '/' + attempt;

  useEffect(() => {
    let active = true;
    api('/rooms/buildings').then(d => { if (active) setBuildings(d.buildings); })
      .catch(() => { if (active) setBuildingError('Building list unavailable. You can still search all buildings.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!validSlot) return;
    let active = true;
    api(url).then(d => { if (active) setResult({ key, rooms: d.rooms }); })
      .catch(e => { if (active) setResult({ key, error: e.message }); });
    return () => { active = false; };
  }, [url, key, validSlot]);

  const current = result?.key === key ? result : null;
  const rooms = validSlot ? current?.rooms : null;
  const slotQuery = '?' + new URLSearchParams({ date: f.date, start: f.start, end: f.end });
  return (
    <>
      <header className="page-intro">
        <h1>Find a room</h1>
        <p className="muted">Choose a date and time to discover campus spaces available for your session.</p>
      </header>
      <section className="card search-panel" aria-label="Room filters">
        <div className="row between"><h2>Refine your search</h2><button type="button" className="btn ghost small" onClick={() => setF(initialFilters())}>Reset filters</button></div>
        <div className="filters">
          <label>Date<input type="date" value={f.date} min={todayStr()} onChange={set('date')} /></label>
          <label>From<select value={f.start} onChange={set('start')}>{TIME_SLOTS.slice(0, -1).map(t => <option key={t}>{t}</option>)}</select></label>
          <label>To<select value={f.end} onChange={set('end')}>{TIME_SLOTS.slice(1).map(t => <option key={t}>{t}</option>)}</select></label>
          <label>Building<select value={f.building} onChange={set('building')}><option value="">All buildings</option>{buildings.map(b => <option key={b}>{b}</option>)}</select></label>
          <label>Type<select value={f.type} onChange={set('type')}><option value="">All types</option>{TYPES.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select></label>
          <label>Min. seats<input type="number" min={1} value={f.minCapacity} onChange={set('minCapacity')} placeholder="Any" /></label>
        </div>
        <label className="check"><input type="checkbox" checked={f.favorites} onChange={e => setF(previous => ({ ...previous, favorites: e.target.checked }))} />Favorites only</label>
        {buildingError && <p className="muted small" role="status">{buildingError}</p>}
      </section>
      {!validSlot ? <p className="error" role="alert">Choose a current or future date and an end time after the start time.</p> : current?.error ? (
        <div className="card stack"><p className="error" role="alert">{current.error}</p><button className="btn ghost" onClick={() => setAttempt(n => n + 1)}>Retry search</button></div>
      ) : !rooms ? <p className="muted" role="status">Checking room availability…</p> : (
        <>
          <div className="result-heading"><h2>Campus spaces</h2><p className="muted small" role="status">{rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} · {rooms.filter(r => r.available === true).length} available</p></div>
          {rooms.length === 0 ? <div className="card"><p>No rooms match these filters.</p><button className="btn ghost" onClick={() => setF(initialFilters())}>Clear filters</button></div> : (
            <div className="grid">
              {rooms.map(r => (
                <article key={r.id} className="card room discovery-room">
                  <div className={'room-illustration room-illustration--' + r.type} aria-hidden="true"><span className="room-shape"/><span className="room-caption">{TYPE_LABELS[r.type] || r.type}</span></div>
                  <div className="room-head"><h3><Link to={'/rooms/' + r.id + slotQuery}>{r.name}</Link></h3>{r.available !== undefined && <span className={'badge ' + (r.available ? 'approved' : 'rejected')}>{r.available ? 'Available' : 'Reserved'}</span>}<FavoriteButton room={r} onChange={() => setAttempt(n => n + 1)} /></div>
                  <p className="muted small">{r.building} · {r.capacity} seats</p>
                  <div className="tags">{r.equipment.map(e => <span key={e} className="tag">{e}</span>)}</div>
                  <Link className={'btn small ' + (r.available === false ? 'ghost' : '')} to={'/rooms/' + r.id + slotQuery}>{r.available === false ? 'View schedule' : 'View & book'}</Link>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
