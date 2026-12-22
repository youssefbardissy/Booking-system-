import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, fmtTime, todayStr } from '../api';
import BookingForm from '../components/BookingForm';
import FavoriteButton from '../components/FavoriteButton';
import StatusBadge from '../components/StatusBadge';
import ReportIssue from '../components/ReportIssue';

const DAY_START = 8 * 60;
const DAY_LEN = 14 * 60;
const pct = t => Math.max(0, Math.min(100, ((Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16)) - DAY_START) / DAY_LEN) * 100));

export default function RoomDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [date, setDate] = useState(params.get('date') || todayStr());
  const [roomResult, setRoomResult] = useState(null);
  const [dayResult, setDayResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [success, setSuccess] = useState(null);
  const [roomRetry, setRoomRetry] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState(null);
  const scheduleKey = id + '/' + date + '/' + attempt;

  useEffect(() => {
    let active = true;
    api('/rooms/' + id).then(d => { if (active) setRoomResult({ id, room: d.room }); })
      .catch(e => { if (active) setRoomResult({ id, error: e.message }); });
    return () => { active = false; };
  }, [id, roomRetry]);

  useEffect(() => {
    let active = true;
    api('/favorites').then(d => { if (active) setFavoriteIds(d.roomIds); })
      .catch(() => { if (active) setFavoriteIds([]); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!date) return;
    let active = true;
    api('/rooms/' + id + '/schedule?' + new URLSearchParams({ date })).then(d => { if (active) setDayResult({ key: scheduleKey, schedule: d.schedule }); })
      .catch(e => { if (active) setDayResult({ key: scheduleKey, error: e.message }); });
    return () => { active = false; };
  }, [id, date, scheduleKey]);

  const roomState = roomResult?.id === id ? roomResult : null;
  const room = roomState?.room;
  const day = dayResult?.key === scheduleKey ? dayResult : null;
  const schedule = day?.schedule;
  return (
    <>
      <p><Link to="/">← All rooms</Link></p>
      {roomState?.error ? <div className="card stack"><p role="alert" className="error">{roomState.error}</p><button className="btn ghost" onClick={() => { setRoomResult(null); setRoomRetry(n => n + 1); }}>Retry room</button></div> : !room ? <p className="muted" role="status">Loading room details…</p> : (
        <>
          <header className="page-intro"><h1>{room.name} {favoriteIds && <FavoriteButton room={{ ...room, isFavorite: favoriteIds.includes(room.id) }} />}</h1><p className="muted">{room.building} · {room.type} · {room.capacity} seats</p><div className="tags room-equipment">{room.equipment.map(e => <span key={e} className="tag">{e}</span>)}</div></header>
          <div className="booking-layout">
            <section className="card schedule-card" aria-label="Room schedule">
              <div className="row between"><h2>Daily schedule</h2><label>Schedule date<input type="date" min={todayStr()} value={date} onChange={e => { setDate(e.target.value); setSuccess(null); }} /></label></div>
              <div className="schedule-legend"><span><i className="legend-free"/>Free</span><span><i className="legend-reserved"/>Approved</span><span><i className="legend-pending"/>Pending</span></div>
              {!date ? <p className="error" role="alert">Choose a date.</p> : day?.error ? <div className="stack"><p className="error" role="alert">{day.error}</p><button className="btn ghost small" onClick={() => setAttempt(n => n + 1)}>Retry schedule</button></div> : !schedule ? <p className="muted" role="status">Checking the schedule…</p> : (
                <>
                  <div className="schedule-scroll" tabIndex={0} aria-label="Scrollable daily timeline"><div className="timeline" aria-hidden="true">
                    {[8, 10, 12, 14, 16, 18, 20, 22].map(h => <span key={h} className="tick" style={{ left: ((h * 60 - DAY_START) / DAY_LEN) * 100 + '%' }}>{h}:00</span>)}
                    {schedule.map(b => <div key={b.id} className={'slot ' + b.status + (b.mine ? ' mine' : '')} style={{ left: pct(b.start) + '%', width: Math.max(0, pct(b.end) - pct(b.start)) + '%' }} title={b.title + ' ' + fmtTime(b.start) + '–' + fmtTime(b.end)}>{b.title}</div>)}
                  </div></div>
                  {schedule.length === 0 ? <p className="muted" role="status">No reservations for this date.</p> : <ul className="plain schedule-list">{schedule.map(b => <li key={b.id}><div><strong>{fmtTime(b.start)}–{fmtTime(b.end)}</strong><p>{b.title} {b.bookedBy && '(' + b.bookedBy + ')'}</p></div><StatusBadge status={b.status}/></li>)}</ul>}
                </>
              )}
            </section>
            <section className="card reservation-card" aria-label="Book this room">
              <h2>Book this room</h2>
              {success ? <div className="stack"><p className="success" role="status">{success.status === 'pending' ? 'Request sent. An admin will review it.' : 'Booked ' + room.name + ' on ' + success.start.slice(0, 10) + ', ' + fmtTime(success.start) + '–' + fmtTime(success.end) + '.'}</p><button className="btn ghost" onClick={() => setSuccess(null)}>Book another slot</button><Link className="btn" to="/bookings">My bookings</Link></div> : date && <BookingForm key={id + '/' + date} room={room} initial={{ date, start: params.get('start'), end: params.get('end') }} onBooked={b => { setSuccess(b); setDate(b.start.slice(0, 10)); setAttempt(n => n + 1); }}/>}
            </section>
          </div>
          <ReportIssue room={room} />
        </>
      )}
    </>
  );
}
