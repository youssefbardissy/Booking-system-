import { useEffect, useState } from 'react';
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
    {reports && (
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
