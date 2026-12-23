import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import './reports.css';

const CATEGORIES = { equipment: 'Equipment', cleanliness: 'Cleanliness', furniture: 'Furniture', other: 'Other' };
const EMPTY = { category: 'equipment', description: '' };

export default function ReportIssue({ room }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(0);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    api('/reports/room/' + room.id).then(d => { if (active) setOpen(d.open || 0); }).catch(() => {});
    return () => { active = false; };
  }, [room.id, revision]);

  const set = key => e => setForm(previous => ({ ...previous, [key]: e.target.value }));
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/reports', { method: 'POST', body: { roomId: room.id, ...form } });
      setForm(EMPTY);
      setSent(true);
      setRevision(n => n + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card report-card" aria-label="Report a problem">
      <h2>Report a problem</h2>
      {open > 0 && <p className="report-note" role="status">{open} open {open === 1 ? 'problem has' : 'problems have'} been reported for this room.</p>}
      {sent ? <div className="stack"><p className="success" role="status">Thanks, the campus team will look at it. Follow it in <Link to="/reports">My reports</Link>.</p><button type="button" className="btn ghost small" onClick={() => setSent(false)}>Report another problem</button></div> : (
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="stack">
            <label>Category<select value={form.category} onChange={set('category')}>{Object.entries(CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>What is wrong?<textarea value={form.description} onChange={set('description')} minLength={5} maxLength={500} required placeholder="e.g. The projector does not turn on" /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row end"><button className="btn">{busy ? 'Sending…' : 'Send report'}</button></div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
