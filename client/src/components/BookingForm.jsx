import { useState } from 'react';
import { api, TIME_SLOTS, todayStr } from '../api';

export default function BookingForm({ room, initial = {}, onBooked, onCancel }) {
  const [form, setForm] = useState({
    title: '',
    attendees: 1,
    date: initial.date || todayStr(),
    start: initial.start || '10:00',
    end: initial.end || '11:00',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { booking } = await api('/bookings', {
        method: 'POST',
        body: {
          roomId: room.id,
          title: form.title,
          attendees: Number(form.attendees),
          start: `${form.date}T${form.start}`,
          end: `${form.date}T${form.end}`,
        },
      });
      onBooked?.(booking);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} aria-busy={busy} className="stack">
      <label>
        What is it for?
        <input value={form.title} onChange={set('title')} placeholder="e.g. CSCI313 study group" required />
      </label>
      <div className="row">
        <label>
          Date
          <input type="date" value={form.date} min={todayStr()} onChange={set('date')} required />
        </label>
        <label>
          From
          <select value={form.start} onChange={set('start')}>
            {TIME_SLOTS.slice(0, -1).map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          To
          <select value={form.end} onChange={set('end')}>
            {TIME_SLOTS.slice(1).map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          People
          <input type="number" min={1} max={room.capacity} value={form.attendees} onChange={set('attendees')} />
        </label>
      </div>
      {room.type === 'hall' && <p className="note small">Hall bookings need admin approval.</p>}
      {error && <p className="error" role="alert" aria-live="polite">{error}</p>}
      <div className="row end">
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>}
        <button className="btn" disabled={busy}>{busy ? 'Booking...' : 'Book room'}</button>
      </div>
    </form>
  );
}




