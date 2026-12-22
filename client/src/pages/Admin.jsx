import { useCallback, useEffect, useRef, useState } from 'react';
import { api, fmtDate, fmtTime } from '../api';
import StatusBadge from '../components/StatusBadge';
import AdminReports from '../components/AdminReports';

const EMPTY_ROOM = { name: '', building: '', capacity: 20, type: 'classroom', equipment: '' };
const when = b => fmtDate(b.start) + ' · ' + fmtTime(b.start) + '–' + fmtTime(b.end);

export default function Admin() {
  const [data, setData] = useState(null);
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const lock = useRef(false);
  const load = useCallback(async () => {
    const [stats, pending, all, rooms] = await Promise.all([
      api('/bookings/stats/summary'), api('/bookings?status=pending'), api('/bookings'), api('/rooms?includeInactive=true'),
    ]);
    setData({ stats, pending: pending.bookings, all: all.bookings.slice(0, 20), rooms: rooms.rooms });
  }, []);
  const act = useCallback(async fn => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { if (fn) await fn(); await load(); }
    catch (e) { setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  }, [load]);
  useEffect(() => { act(); }, [act]);
  const review = (b, status) => act(() => api('/bookings/' + b.id + '/status', { method: 'PATCH', body: { status } }));
  const saveRoom = e => {
    e.preventDefault();
    act(async () => {
      const body = { ...roomForm, capacity: Number(roomForm.capacity) };
      if (editingId) await api('/rooms/' + editingId, { method: 'PUT', body });
      else await api('/rooms', { method: 'POST', body });
      setRoomForm(EMPTY_ROOM);
      setEditingId(null);
    });
  };
  const set = key => e => setRoomForm(previous => ({ ...previous, [key]: e.target.value }));
  const editRoom = r => { setEditingId(r.id); setRoomForm({ ...r, equipment: r.equipment.join(', ') }); document.getElementById('room-editor')?.focus(); };
  const toggleRoom = r => act(() => api('/rooms/' + r.id, { method: 'PUT', body: { isActive: !r.isActive } }));
  const cancelBooking = b => { if (confirm('Cancel "' + b.title + '" in ' + b.roomName + '?')) act(() => api('/bookings/' + b.id + '/cancel', { method: 'PATCH' })); };

  return <>
    <header className="page-intro"><h1>Administration</h1><p className="muted">Review booking requests and manage campus room availability.</p></header>
    <div className="row between admin-tools"><nav aria-label="Administration sections"><a href="#requests">Requests</a><a href="#inventory">Room management</a><a href="#recent">Recent bookings</a><a href="#reports">Room reports</a></nav><button className="btn ghost small" disabled={busy} onClick={() => act()}>Refresh overview</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    {busy && <p className="muted" role="status">Updating administration data…</p>}
    {data && <>
      <div className="stats"><div className="card stat"><b>{data.stats.rooms}</b><span>active rooms</span></div><div className="card stat"><b>{data.stats.today}</b><span>bookings today</span></div><div className="card stat"><b>{data.stats.pending}</b><span>awaiting approval</span></div><div className="card stat"><b>{data.stats.users}</b><span>user records</span></div></div>
      <section className="card" id="requests" aria-busy={busy}><div className="row between"><h2>Pending requests</h2><span className="badge pending">{data.pending.length} pending</span></div>
        {data.pending.length === 0 ? <p className="muted">Nothing to review.</p> : <table><thead><tr><th>When</th><th>Room</th><th>Requested by</th><th>Purpose</th><th>Review</th></tr></thead><tbody>{data.pending.map(b => <tr key={b.id}><td>{when(b)}</td><td>{b.roomName}</td><td>{b.userName}<br/><span className="muted small">{b.userEmail}</span></td><td>{b.title} <span className="muted small">({b.attendees} ppl)</span></td><td className="nowrap"><button className="btn small" disabled={busy} onClick={() => review(b, 'approved')}>Approve</button>{' '}<button className="btn ghost small" disabled={busy} onClick={() => review(b, 'rejected')}>Reject</button></td></tr>)}</tbody></table>}
      </section>
      <section className="card" id="inventory" aria-busy={busy}><h2>Room management</h2>
        <form onSubmit={saveRoom} className="admin-room-form"><fieldset disabled={busy} className="row wrap"><legend>{editingId ? 'Edit room' : 'Add a room'}</legend>
          <label>Name<input id="room-editor" value={roomForm.name} onChange={set('name')} required/></label><label>Building<input value={roomForm.building} onChange={set('building')} required/></label><label>Seats<input type="number" min={1} value={roomForm.capacity} onChange={set('capacity')} required/></label>
          <label>Type<select value={roomForm.type} onChange={set('type')}>{['classroom', 'lab', 'meeting', 'hall'].map(t => <option key={t}>{t}</option>)}</select></label><label className="grow">Equipment (comma separated)<input value={roomForm.equipment} onChange={set('equipment')}/></label>
          <div className="row end">{editingId && <button type="button" className="btn ghost" onClick={() => { setEditingId(null); setRoomForm(EMPTY_ROOM); }}>Cancel edit</button>}<button className="btn">{editingId ? 'Save room' : 'Add room'}</button></div></fieldset></form>
        {data.rooms.length ? <table><thead><tr><th>Room</th><th>Building</th><th>Type</th><th>Seats</th><th>Status</th><th>Actions</th></tr></thead><tbody>{data.rooms.map(r => <tr key={r.id} className={r.isActive ? '' : 'inactive'}><td>{r.name}</td><td>{r.building}</td><td>{r.type}</td><td>{r.capacity}</td><td><span className={'badge ' + (r.isActive ? 'approved' : 'cancelled')}>{r.isActive ? 'Active' : 'Disabled'}</span></td><td className="nowrap"><button className="btn ghost small" disabled={busy} onClick={() => editRoom(r)}>Edit</button>{' '}<button className="btn ghost small" disabled={busy} onClick={() => toggleRoom(r)}>{r.isActive ? 'Disable' : 'Enable'}</button></td></tr>)}</tbody></table> : <p className="muted">No rooms have been added.</p>}
      </section>
      <section className="card" id="recent" aria-busy={busy}><h2>Recent bookings</h2>{data.all.length ? <table><thead><tr><th>When</th><th>Room</th><th>By</th><th>Purpose</th><th>Status</th><th>Actions</th></tr></thead><tbody>{data.all.map(b => <tr key={b.id}><td>{when(b)}</td><td>{b.roomName}</td><td>{b.userName}</td><td>{b.title}</td><td><StatusBadge status={b.status}/></td><td>{['pending', 'approved'].includes(b.status) && <button className="btn ghost small" disabled={busy} onClick={() => cancelBooking(b)}>Cancel</button>}</td></tr>)}</tbody></table> : <p className="muted">No recent bookings.</p>}</section>
      <AdminReports />
    </>}
  </>;
}
