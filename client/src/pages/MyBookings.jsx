import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate, fmtTime, nowLocal } from '../api';
import StatusBadge from '../components/StatusBadge';
import { downloadICS } from '../calendar';

export default function MyBookings() {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api('/bookings/mine').then(d => { if (active) { setBookings(d.bookings); setError(''); } })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [revision]);
  const cancel = async b => {
    if (busy || !confirm('Cancel "' + b.title + '" in ' + b.roomName + '?')) return;
    setBusy(true);
    setError('');
    try {
      await api('/bookings/' + b.id + '/cancel', { method: 'PATCH' });
      setBookings(null);
      setRevision(n => n + 1);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const now = nowLocal();
  const upcoming = (bookings || []).filter(b => b.end >= now && ['pending', 'approved'].includes(b.status));
  const past = (bookings || []).filter(b => !upcoming.includes(b));
  const list = (items, canCancel) => <ul className="booking-list plain">{items.map(b => <li key={b.id} className="booking-item"><div><strong>{fmtDate(b.start)}</strong><p className="muted small">{fmtTime(b.start)}–{fmtTime(b.end)}</p></div><div><Link to={'/rooms/' + b.roomId}>{b.roomName}</Link><p className="muted small">{b.building}</p></div><div><strong>{b.title}</strong><p><StatusBadge status={b.status}/></p></div>{canCancel && <div className="row"><button className="btn ghost small" onClick={() => downloadICS(b)} aria-label={'Add ' + b.title + ' to calendar'}>Add to calendar</button><button className="btn ghost small" disabled={busy} onClick={() => cancel(b)}>Cancel</button></div>}</li>)}</ul>;
  return <>
    <header className="page-intro"><h1>My bookings</h1><p className="muted">Check your upcoming reservations and booking history.</p></header>
    {error && <div className="card stack"><p className="error" role="alert">{error}</p><button className="btn ghost small" onClick={() => { setBookings(null); setError(''); setRevision(n => n + 1); }}>Refresh bookings</button></div>}
    {!bookings ? !error && <p className="muted" role="status">Loading bookings…</p> : <>
      <div className="stats"><div className="card stat"><b>{upcoming.length}</b><span>upcoming reservations</span></div><div className="card stat"><b>{upcoming.filter(b => b.status === 'pending').length}</b><span>awaiting approval</span></div><div className="card stat"><b>{past.length}</b><span>history</span></div></div>
      <section className="card"><h2>Upcoming</h2>{upcoming.length ? list(upcoming, true) : <p className="muted">Nothing booked. <Link to="/">Find a room</Link></p>}</section>
      {past.length > 0 && <section className="card"><h2>History</h2>{list(past, false)}</section>}
    </>}
  </>;
}
