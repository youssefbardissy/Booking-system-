import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate, fmtTime, nowLocal } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function MyBookings() {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/bookings/mine').then((d) => setBookings(d.bookings)).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const cancel = async (b) => {
    if (!confirm(`Cancel "${b.title}" in ${b.roomName}?`)) return;
    try {
      await api(`/bookings/${b.id}/cancel`, { method: 'PATCH' });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!bookings) return <p className="muted">Loading…</p>;
  const now = nowLocal();
  const upcoming = bookings.filter((b) => b.end >= now && ['pending', 'approved'].includes(b.status));
  const past = bookings.filter((b) => !upcoming.includes(b));

  const table = (list, canCancel) => (
    <table>
      <thead>
        <tr><th>When</th><th>Room</th><th>Purpose</th><th>Status</th><th /></tr>
      </thead>
      <tbody>
        {list.map((b) => (
          <tr key={b.id}>
            <td>{fmtDate(b.start)}<br /><span className="muted small">{fmtTime(b.start)}–{fmtTime(b.end)}</span></td>
            <td><Link to={`/rooms/${b.roomId}`}>{b.roomName}</Link><br /><span className="muted small">{b.building}</span></td>
            <td>{b.title}</td>
            <td><StatusBadge status={b.status} /></td>
            <td>{canCancel && <button className="btn ghost small" onClick={() => cancel(b)}>Cancel</button>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <>
      <h1>My bookings</h1>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <h2>Upcoming</h2>
        {upcoming.length ? table(upcoming, true) : <p className="muted">Nothing booked. <Link to="/">Find a room</Link></p>}
      </div>
      {past.length > 0 && (
        <div className="card">
          <h2>History</h2>
          {table(past, false)}
        </div>
      )}
    </>
  );
}
