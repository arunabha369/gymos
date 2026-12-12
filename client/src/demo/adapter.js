// Demo mode: answers API calls from data recorded from a seeded GymOS, so the
// whole UI can be explored with no server. Changes are not saved.
import data from './data.json';

const LOGINS = { 'admin@gym.com': 'admin', 'staff@gym.com': 'staff', 'trainer@gym.com': 'trainer', 'member@gym.com': 'member' };
const ORDER = ['admin', 'staff', 'trainer', 'member', 'public'];
const ID = /[a-f0-9]{24}/g;

const roleOf = (cfg) => {
  const h = cfg.headers?.Authorization || cfg.headers?.authorization || '';
  return h.replace('Bearer demo-', '') || 'public';
};
const chain = (role) => [role, ...ORDER.filter((r) => r !== role)];
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

function keyOf(cfg) {
  let url = cfg.url || '';
  if (cfg.params) {
    const q = new URLSearchParams(Object.entries(cfg.params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
    if (q) url += (url.includes('?') ? '&' : '?') + q;
  }
  return url;
}

function lookup(role, key) {
  const roles = chain(role);
  if (key.split('?')[0] === '/auth/me') return data[role]?.['/auth/me'];
  for (const r of roles) if (data[r]?.[key] !== undefined) return data[r][key];
  const c = computed(key);
  if (c !== undefined) return c;
  const path = key.split('?')[0];
  for (const r of roles) for (const k in data[r] || {}) if (k.split('?')[0] === path) return data[r][k];
  const pat = path.replace(ID, ':id');
  for (const r of roles) for (const k in data[r] || {}) if (k.split('?')[0].replace(ID, ':id') === pat) return data[r][k];
  return undefined;
}

const reply = (cfg, body, status = 200) => ({ data: body, status, statusText: 'OK', headers: {}, config: cfg, request: {} });
const fail = (cfg, status, message) => {
  const e = new Error(message);
  e.config = cfg; e.response = { status, data: { message }, headers: {}, config: cfg };
  return Promise.reject(e);
};

const allMembers = () => (data.admin['/members?limit=500'] || data.admin['/members?limit=300'] || { items: [] }).items;
const rxOf = (q) => new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

// Searches and filtered member lists are worked out from the recorded member list
function computed(key) {
  const [path, qs = ''] = key.split('?');
  const p = Object.fromEntries(new URLSearchParams(qs));
  if (path === '/dashboard/search') {
    const rx = rxOf(p.q || '');
    const hit = (o, f) => f.some((k) => o[k] && rx.test(o[k]));
    const leads = (data.admin['/leads?limit=500']?.items || []).filter((l) => hit(l, ['name', 'phone'])).slice(0, 4);
    const staff = (data.admin['/staff?limit=100']?.items || []).filter((x) => hit(x, ['name'])).slice(0, 3);
    return { members: allMembers().filter((m) => hit(m, ['name', 'phone', 'memberCode', 'email'])).slice(0, 6), leads, staff };
  }
  if (path === '/members' && (p.q || p.trainer || p.status || p.expiring)) {
    let items = allMembers();
    if (p.q) { const rx = rxOf(p.q); items = items.filter((m) => [m.name, m.phone, m.memberCode, m.email].some((v) => v && rx.test(v))); }
    if (p.status) items = items.filter((m) => m.status === p.status);
    if (p.trainer) items = items.filter((m) => (m.trainer?._id || m.trainer) === p.trainer);
    if (p.expiring) { const end = Date.now() + Number(p.expiring) * 864e5; items = items.filter((m) => m.status === 'active' && m.expiryDate && new Date(m.expiryDate) <= end); }
    const base = data.admin['/members?limit=300'] || {};
    return { ...base, items, total: items.length, page: 1, pages: 1 };
  }
  return undefined;
}

export default async function demoAdapter(cfg) {
  await new Promise((r) => setTimeout(r, 120));
  const method = (cfg.method || 'get').toLowerCase();
  const key = keyOf(cfg);
  if (method === 'post' && key === '/auth/login') {
    const body = typeof cfg.data === 'string' ? JSON.parse(cfg.data) : cfg.data || {};
    const role = LOGINS[String(body.email || '').toLowerCase().trim()];
    if (!role) return fail(cfg, 401, 'This is a demo. Use one of the demo logins below.');
    return reply(cfg, { token: `demo-${role}`, user: clone(data[role]['/auth/me']) });
  }
  if (method === 'post' && key === '/public/enquiry') return reply(cfg, { ok: true });
  if (method !== 'get') return fail(cfg, 400, 'Demo mode: changes are not saved. Install GymOS to use it for real.');
  const role = roleOf(cfg);
  const v = lookup(role, key);
  if (v === undefined) return fail(cfg, 404, 'Not available in the demo');
  return reply(cfg, clone(v));
}
