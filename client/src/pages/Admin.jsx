import { useEffect, useState } from 'react';
import { api, fmtDate, fmtTime } from '../api';
import StatusBadge from '../components/StatusBadge';

const EMPTY_ROOM = { name: '', building: '', capacity: 20, type: 'classroom', equipment: '' };

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [pending, setPending] = useState([]);
  const [all, setAll] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [s, p, a, r] = await Promise.all([
        api('/bookings/stats/summary'),
        api('/bookings?status=pending'),
        api('/bookings'),
        api('/rooms?includeInactive=true'),
      ]);
      setStats(s);
      setPending(p.bookings);
      setAll(a.bookings.slice(0, 20));
      setRooms(r.rooms);
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const act = async (fn) => {
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const review = (b, status) => act(() => api(`/bookings/${b.id}/status`, { method: 'PATCH', body: { status } }));

  const saveRoom = (e) => {
    e.preventDefault();
    act(async () => {
      const body = { ...roomForm, capacity: Number(roomForm.capacity) };
      if (editingId) await api(`/rooms/${editingId}`, { method: 'PUT', body });
      else await api('/rooms', { method: 'POST', body });
      setRoomForm(EMPTY_ROOM);
      setEditingId(null);
    });
  };

  const editRoom = (r) => {
    setEditingId(r.id);
    setRoomForm({ ...r, equipment: r.equipment.join(', ') });
  };

  const toggleRoom = (r) =>
    act(() => api(`/rooms/${r.id}`, { method: 'PUT', body: { isActive: !r.isActive } }));

  const set = (k) => (e) => setRoomForm({ ...roomForm, [k]: e.target.value });

  return (
    <>
      <h1>Admin</h1>
      {error && <p className="error">{error}</p>}

      {stats && (
        <div className="stats">
          <div className="card stat"><b>{stats.rooms}</b><span>active rooms</span></div>
          <div className="card stat"><b>{stats.today}</b><span>bookings today</span></div>
          <div className="card stat"><b>{stats.pending}</b><span>awaiting approval</span></div>
          <div className="card stat"><b>{stats.users}</b><span>users</span></div>
        </div>
      )}

      <div className="card">
        <h2>Pending requests</h2>
        {pending.length === 0 ? (
          <p className="muted">Nothing to review.</p>
        ) : (
          <table>
            <thead><tr><th>When</th><th>Room</th><th>Requested by</th><th>Purpose</th><th /></tr></thead>
            <tbody>
              {pending.map((b) => (
                <tr key={b.id}>
                  <td>{fmtDate(b.start)} {fmtTime(b.start)}–{fmtTime(b.end)}</td>
                  <td>{b.roomName}</td>
                  <td>{b.userName}<br /><span className="muted small">{b.userEmail}</span></td>
                  <td>{b.title} <span className="muted small">({b.attendees} ppl)</span></td>
                  <td className="nowrap">
                    <button className="btn small" onClick={() => review(b, 'approved')}>Approve</button>{' '}
                    <button className="btn ghost small" onClick={() => review(b, 'rejected')}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h2>{editingId ? 'Edit room' : 'Add a room'}</h2>
        <form onSubmit={saveRoom} className="row wrap">
          <label>Name<input value={roomForm.name} onChange={set('name')} required /></label>
          <label>Building<input value={roomForm.building} onChange={set('building')} required /></label>
          <label>Seats<input type="number" min={1} value={roomForm.capacity} onChange={set('capacity')} required /></label>
          <label>
            Type
            <select value={roomForm.type} onChange={set('type')}>
              {['classroom', 'lab', 'meeting', 'hall'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="grow">Equipment (comma separated)<input value={roomForm.equipment} onChange={set('equipment')} /></label>
          <div className="row end">
            {editingId && (
              <button type="button" className="btn ghost" onClick={() => { setEditingId(null); setRoomForm(EMPTY_ROOM); }}>
                Cancel
              </button>
            )}
            <button className="btn">{editingId ? 'Save' : 'Add room'}</button>
          </div>
        </form>
        <table>
          <thead><tr><th>Room</th><th>Building</th><th>Type</th><th>Seats</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rooms.map((r) => (
              <tr key={r.id} className={r.isActive ? '' : 'inactive'}>
                <td>{r.name}</td>
                <td>{r.building}</td>
                <td>{r.type}</td>
                <td>{r.capacity}</td>
                <td>{r.isActive ? 'Active' : 'Disabled'}</td>
                <td className="nowrap">
                  <button className="btn ghost small" onClick={() => editRoom(r)}>Edit</button>{' '}
                  <button className="btn ghost small" onClick={() => toggleRoom(r)}>{r.isActive ? 'Disable' : 'Enable'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2>Recent bookings</h2>
        <table>
          <thead><tr><th>When</th><th>Room</th><th>By</th><th>Purpose</th><th>Status</th><th /></tr></thead>
          <tbody>
            {all.map((b) => (
              <tr key={b.id}>
                <td>{fmtDate(b.start)} {fmtTime(b.start)}–{fmtTime(b.end)}</td>
                <td>{b.roomName}</td>
                <td>{b.userName}</td>
                <td>{b.title}</td>
                <td><StatusBadge status={b.status} /></td>
                <td>
                  {['pending', 'approved'].includes(b.status) && (
                    <button className="btn ghost small" onClick={() => act(() => api(`/bookings/${b.id}/cancel`, { method: 'PATCH' }))}>
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
