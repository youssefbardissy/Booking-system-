import { useState } from 'react';
import { api } from '../api';

export default function FavoriteButton({ room, onChange }) {
  const [saved, setSaved] = useState(Boolean(room.isFavorite));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      await api('/favorites/' + room.id, { method: saved ? 'DELETE' : 'PUT' });
      setSaved(!saved);
      onChange?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={'favorite' + (saved ? ' saved' : '')} aria-pressed={saved} aria-label={'Favorite ' + room.name} disabled={busy} onClick={toggle}>
        {saved ? '★' : '☆'}
      </button>
      {error && <span className="error small" role="alert">{error}</span>}
    </>
  );
}
