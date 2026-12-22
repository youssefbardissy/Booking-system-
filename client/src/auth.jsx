import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const signIn = async (email, password, adminOnly = false) => {
    const d = await api('/auth/login', { method: 'POST', body: { email, password } });
    if (adminOnly && d.user.role !== 'admin') {
      throw new Error('Administrator access is required.');
    }
    setToken(d.token);
    setUser(d.user);
  };

  const register = async (name, email, password, code) => {
    const d = await api('/auth/register', { method: 'POST', body: { name, email, password, code } });
    setToken(d.token);
    setUser(d.user);
  };

  const signOut = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, register, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
