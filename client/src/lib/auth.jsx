import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from './api';
import { store } from './store.js';

const AuthCtx = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!store.get('token'));
  useEffect(() => {
    if (!store.get('token')) return;
    api.get('/auth/me').then(setUser).catch(() => store.remove('token')).finally(() => setLoading(false));
  }, []);
  const login = useCallback(async (email, password) => {
    const r = await api.post('/auth/login', { email, password });
    store.set('token', r.token);
    setUser(r.user);
    return r.user;
  }, []);
  const logout = useCallback(() => { store.remove('token'); setUser(null); }, []);
  return <AuthCtx.Provider value={{ user, setUser, login, logout, loading }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);
export const can = (user, ...roles) => !!user && roles.includes(user.role);
