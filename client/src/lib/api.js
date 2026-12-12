import axios from 'axios';
import { store } from './store.js';

export const API_BASE = import.meta.env.VITE_API_URL || '';
const api = axios.create({ baseURL: `${API_BASE}/api` });
// Demo build (npm run build:demo): no server, answers come from recorded data
if (import.meta.env.VITE_DEMO) api.defaults.adapter = (cfg) => import('../demo/adapter.js').then((m) => m.default({ ...cfg, url: cfg.url }));

api.interceptors.request.use((cfg) => {
  const t = store.get('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
api.interceptors.response.use(
  (r) => r.data,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes('/auth/login')) {
      store.remove('token');
      if (!import.meta.env.VITE_DEMO && !location.pathname.startsWith('/login')) location.href = '/login';
    }
    const e = new Error(err.response?.data?.message || err.message || 'Something went wrong');
    e.data = err.response?.data; e.status = err.response?.status;
    return Promise.reject(e);
  },
);
export default api;

export const fileUrl = (p) => (!p ? '' : p.startsWith('http') ? p : `${API_BASE}${p}`);
export const upload = (url, field, file) => { const fd = new FormData(); fd.append(field, file); return api.post(url, fd); };
