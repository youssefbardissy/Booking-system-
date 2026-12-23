import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import '../components/reports.css';

const LABELS = { equipment: 'Equipment', cleanliness: 'Cleanliness', furniture: 'Furniture', other: 'Other' };

export default function MyReports() {
  const [reports, setReports] = useState(null);

  useEffect(() => {
    let active = true;
    api('/reports/mine').then(d => { if (active) setReports(d.reports); });
    return () => { active = false; };
  }, []);

  return <>
    <header className="page-intro"><h1>My reports</h1><p className="muted">Problems you reported and whether the campus team has fixed them.</p></header>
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
              </div>
              <span className={'badge ' + r.status}>{r.status}</span>
            </li>
          ))}
        </ul>
      </section>
    )}
  </>;
}
