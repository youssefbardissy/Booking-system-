import { useEffect, useState } from 'react';
import { api, fmtDate } from '../api';
import './reports.css';

const LABELS = { equipment: 'Equipment', cleanliness: 'Cleanliness', furniture: 'Furniture', other: 'Other' };

export default function AdminReports() {
  const [reports, setReports] = useState(null);
  const [status, setStatus] = useState('open');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    api('/reports' + (status ? '?status=' + status : ''))
      .then(d => { if (active) { setReports(d.reports || []); setError(''); } })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [status, revision]);

  const resolve = async report => {
    setBusyId(report.id);
    try {
      await api('/reports/' + report.id + '/resolve', { method: 'PATCH' });
      setRevision(n => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="card" id="reports" aria-label="Room reports">
      <div className="row between">
        <h2>Room reports</h2>
        <label>Show<select value={status} onChange={e => setStatus(e.target.value)}><option value="open">Open</option><option value="resolved">Resolved</option><option value="">All</option></select></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!reports ? !error && <p className="muted" role="status">Loading reports…</p> : reports.length === 0 ? <p className="muted">No reports to show.</p> : (
        <ul className="report-list">
          {reports.map(r => (
            <li key={r.id}>
              <div>
                <strong>{r.roomName}</strong> <span className="muted small">{r.building} · {LABELS[r.category] || r.category}</span>
                <p>{r.description}</p>
                <p className="muted small">Reported by {r.userName}{r.createdAt && ' on ' + fmtDate(r.createdAt)}</p>
              </div>
              <div className="stack">
                <span className={'badge ' + r.status}>{r.status}</span>
                {r.status === 'open' && <button className="btn small" disabled={busyId !== null} onClick={() => resolve(r)}>Mark resolved</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
