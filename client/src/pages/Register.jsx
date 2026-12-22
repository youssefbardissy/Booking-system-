import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';

export default function Register() {
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function requestCode() {
    setBusy(true);
    setError('');
    try {
      await api('/auth/verification', { method: 'POST', body: { email } });
      setSent(true);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!sent) return requestCode();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await register(data.get('name'), email, data.get('password'), data.get('code'));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="auth-card card">
      <h1>Student registration</h1>
      <p>Use your current Nile University student address ending in @nu.edu.eg.</p>
      <form onSubmit={submit} className="stack">
        <label>University email
          <input type="email" autoComplete="email" required value={email} readOnly={sent || busy}
            pattern=".+@[nN][uU][.][eE][dD][uU][.][eE][gG]" onChange={e => setEmail(e.target.value)} />
        </label>
        {sent && <>
          <p role="status">If eligible, you’ll receive an eight-digit code. It expires in ten minutes.</p>
          <label>Verification code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" required /></label>
          <label>Full name<input name="name" autoComplete="name" required /></label>
          <label>Password<input type="password" name="password" autoComplete="new-password" minLength={6} required /></label>
          <p className="small muted">Verifying an existing student account? Use your original password.</p>
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : sent ? 'Verify and sign in' : 'Send verification code'}</button>
        {sent && <>
          <button type="button" className="btn ghost" disabled={busy} onClick={requestCode}>Resend code</button>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => { setSent(false); setError(''); }}>Change email</button>
        </>}
      </form>
      <p className="muted small">Already verified? <Link to="/login">Sign in</Link></p>
    </div>
  );
}
