import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate } from '../api';
import '../components/reports.css';

const LABELS = { equipment: 'Equipment', cleanliness: 'Cleanliness', furniture: 'Furniture', other: 'Other' };

export default function MyReports() {
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api('/reports/mine')
      .then(d => { if (active) { setReports(d.reports); setError(''); } })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [attempt]);

  return <>
    <header className="page-intro"><h1>My reports</h1><p className="muted">Problems you reported and whether the campus team has fixed them.</p></header>
    {error && <div className="row" role="alert"><p className="error">{error}</p><button className="btn ghost small" onClick={() => setAttempt(n => n + 1)}>Try again</button></div>}
    {!reports && !error && <p className="muted" role="status">Loading your reports…</p>}
    {reports && reports.length === 0 && (
      <section className="card"><p className="muted">You have not reported any problems.</p><Link to="/">Browse rooms</Link></section>
    )}
    {reports && reports.length > 0 && (
      <section className="card">
        <ul className="report-list">
          {reports.map(r => (
            <li key={r.id}>
              <div>
                <strong>{r.roomName}</strong> <span className="muted small">{r.building} · {LABELS[r.category] || r.category}</span>
                <p>{r.description}</p>
                <p className="muted small">Reported {fmtDate(r.createdAt)}{r.resolvedAt && ' · resolved ' + fmtDate(r.resolvedAt)}</p>
              </div>
              <span className={'badge ' + r.status}>{r.status}</span>
            </li>
          ))}
        </ul>
      </section>
    )}
  </>;
}
