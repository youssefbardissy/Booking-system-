import { useState } from 'react';
import { applyTheme, initialTheme } from '../theme';

export default function ThemeToggle() {
  const [theme, setTheme] = useState(initialTheme);
  const next = theme === 'dark' ? 'light' : 'dark';

  const toggle = () => {
    applyTheme(next);
    setTheme(next);
  };

  return (
    <button type="button" className="btn ghost small theme-toggle" aria-label={'Switch to ' + next + ' mode'} onClick={toggle}>
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );
}
