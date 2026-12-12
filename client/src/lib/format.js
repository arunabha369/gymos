import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);
export { dayjs };

export const inr = (n, d = 0) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })}`;
export const compactInr = (n) => {
  n = Number(n || 0);
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (Math.abs(n) >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return `₹${Math.round(n)}`;
};
export const date = (d, f = 'DD MMM YYYY') => (d ? dayjs(d).format(f) : '—');
export const time = (d) => (d ? dayjs(d).format('hh:mm A') : '—');
export const ago = (d) => (d ? dayjs(d).fromNow() : 'never');
export const daysLeft = (d) => (d ? Math.ceil((new Date(d) - new Date()) / 86400000) : null);
export const title = (s = '') => String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const monthLabel = (k) => dayjs(`${k}-01`).format('MMM');
export const t12 = (hhmm) => (hhmm ? dayjs(`2000-01-01T${hhmm}`).format('h:mm A') : '');
export const todayKey = () => dayjs().format('YYYY-MM-DD');
export const age = (dob) => (dob ? dayjs().diff(dob, 'year') : null);

export function whatsappLink(phone, text) {
  let p = String(phone || '').replace(/\D/g, '');
  if (p.length === 10) p = `91${p}`;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}
export function fillTemplate(tpl, vars) { return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''); }

export function downloadCSV(filename, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename; a.click();
}
