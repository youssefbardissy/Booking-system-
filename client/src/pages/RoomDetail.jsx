import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, fmtTime, todayStr } from '../api';
import BookingForm from '../components/BookingForm';
import StatusBadge from '../components/StatusBadge';

const DAY_START = 8 * 60;
const DAY_LEN = 14 * 60; // 08:00 - 22:00
const pct = (t) => ((Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16)) - DAY_START) / DAY_LEN) * 100;

export default function RoomDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [date, setDate] = useState(params.get('date') || todayStr());
  const [room, setRoom] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState('');

  const loadSchedule = useCallback(
    () => api(`/rooms/${id}/schedule?date=${date}`).then((d) => setSchedule(d.schedule)),
    [id, date]
  );

  useEffect(() => {
    api(`/rooms/${id}`).then((d) => setRoom(d.room)).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    loadSchedule().catch((e) => setError(e.message));
  }, [loadSchedule]);

  if (error) return <p className="error">{error}</p>;
  if (!room) return <p className="muted">Loading…</p>;

  return (
    <>
      <p><Link to="/">← All rooms</Link></p>
      <h1>{room.name}</h1>
      <p className="muted">
        {room.building} · {room.type} · {room.capacity} seats · {room.equipment.join(', ') || 'no equipment listed'}
      </p>

      <div className="card">
        <div className="row between">
          <h2>Schedule</h2>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="timeline">
          {[8, 10, 12, 14, 16, 18, 20, 22].map((h) => (
            <span key={h} className="tick" style={{ left: `${((h * 60 - DAY_START) / DAY_LEN) * 100}%` }}>
              {h}:00
            </span>
          ))}
          {schedule.map((b) => (
            <div
              key={b.id}
              className={`slot ${b.status} ${b.mine ? 'mine' : ''}`}
              style={{ left: `${pct(b.start)}%`, width: `${pct(b.end) - pct(b.start)}%` }}
              title={`${b.title} ${fmtTime(b.start)}–${fmtTime(b.end)}`}
            >
              {b.title}
            </div>
          ))}
        </div>
        {schedule.length === 0 ? (
          <p className="muted small">Free all day.</p>
        ) : (
          <ul className="plain small">
            {schedule.map((b) => (
              <li key={b.id}>
                {fmtTime(b.start)}–{fmtTime(b.end)} · {b.title} {b.bookedBy && `(${b.bookedBy})`}{' '}
                <StatusBadge status={b.status} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2>Book this room</h2>
        {success ? (
          <div className="stack">
            <p className="success">
              {success.status === 'pending'
                ? 'Request sent. An admin will review it.'
                : `Booked ${room.name} on ${success.start.slice(0, 10)}, ${fmtTime(success.start)}–${fmtTime(success.end)}.`}
            </p>
            <div className="row">
              <button className="btn ghost" onClick={() => setSuccess(null)}>Book another slot</button>
              <Link className="btn" to="/bookings">My bookings</Link>
            </div>
          </div>
        ) : (
          <BookingForm
            key={date}
            room={room}
            initial={{ date, start: params.get('start'), end: params.get('end') }}
            onBooked={(b) => {
              setSuccess(b);
              if (b.start.slice(0, 10) !== date) setDate(b.start.slice(0, 10));
              else loadSchedule();
            }}
          />
        )}
      </div>
    </>
  );
}
