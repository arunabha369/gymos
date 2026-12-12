import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X, Search, Loader2, Inbox, TrendingUp, TrendingDown } from 'lucide-react';
import { fileUrl } from '../lib/api';

export const cx = clsx;

export function Button({ variant = 'primary', size, loading, children, className, icon: Icon, ...p }) {
  return (
    <button className={cx(`btn-${variant}`, size === 'sm' && 'btn-sm', className)} disabled={loading || p.disabled} {...p}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} /> : null}
      {children}
    </button>
  );
}

export function Field({ label, children, hint, className }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs muted">{hint}</span>}
    </label>
  );
}
export const Input = ({ label, hint, className, ...p }) => <Field label={label} hint={hint} className={className}><input className="input" {...p} /></Field>;
export const Textarea = ({ label, className, ...p }) => <Field label={label} className={className}><textarea className="input min-h-[84px]" {...p} /></Field>;
export function Select({ label, options = [], className, placeholder, ...p }) {
  return (
    <Field label={label} className={className}>
      <select className="input pr-8" {...p}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </Field>
  );
}
export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3 text-sm">
      <span className={cx('relative h-6 w-11 rounded-full transition', checked ? 'bg-brand-400' : 'bg-ink-200 dark:bg-white/10')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
      {label}
    </button>
  );
}

export function Card({ title, action, children, className, pad = true, subtitle }) {
  return (
    <div className={cx('card animate-fade-in', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <div>
            {title && <h3 className="text-[15px] font-semibold">{title}</h3>}
            {subtitle && <p className="text-xs muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cx(pad && 'p-5', (title || action) && pad && 'pt-3')}>{children}</div>
    </div>
  );
}

const tones = {
  green: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
  red: 'bg-rose-500/12 text-rose-700 dark:text-rose-400',
  amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  blue: 'bg-sky-500/12 text-sky-700 dark:text-sky-400',
  violet: 'bg-violet-500/12 text-violet-700 dark:text-violet-400',
  gray: 'bg-ink-500/10 text-ink-600 dark:text-ink-300',
  lime: 'bg-brand-400/20 text-brand-800 dark:text-brand-300',
};
const statusTone = {
  active: 'green', paid: 'green', excellent: 'green', converted: 'green', attended: 'green', available: 'green', booked: 'blue',
  expired: 'red', lost: 'red', out_of_order: 'red', cancelled: 'red', no_show: 'red', overdue: 'red',
  frozen: 'blue', upcoming: 'violet', trial: 'violet', negotiation: 'amber', waitlist: 'amber', needs_service: 'amber', occupied: 'amber', due: 'amber', contacted: 'blue',
  new: 'lime', good: 'lime', inactive: 'gray', maintenance: 'gray',
};
export function Badge({ tone, children, status, className }) {
  const t = tone || statusTone[status] || 'gray';
  return <span className={cx('badge', tones[t], className)}>{children ?? String(status || '').replace(/_/g, ' ')}</span>;
}

export function Avatar({ src, name = '', size = 36, className }) {
  const [err, setErr] = useState(false);
  const initials = name.split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase();
  const hue = [...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  if (src && !err) return <img src={fileUrl(src)} onError={() => setErr(true)} alt={name} className={cx('shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-ink-900', className)} style={{ width: size, height: size }} />;
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-white dark:ring-ink-900', className)} style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${hue} 65% 55%), hsl(${(hue + 40) % 360} 70% 42%))` }}>
      {initials || '?'}
    </span>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  const w = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('card flex max-h-[92vh] w-full flex-col rounded-b-none sm:rounded-2xl animate-fade-in dark:bg-ink-900', w)}>
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4 dark:border-white/5">
          <h3 className="text-base font-semibold">{title}</h3>
          <button onClick={onClose} className="btn-ghost btn-sm !p-1.5" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-ink-100 px-5 py-3 dark:border-white/5">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ open, onClose, onConfirm, title = 'Are you sure?', message, confirmText = 'Delete', loading }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={loading} onClick={onConfirm}>{confirmText}</Button></>}>
      <p className="text-sm muted">{message || 'This cannot be undone.'}</p>
    </Modal>
  );
}

export function Spinner({ className }) { return <div className={cx('grid place-items-center py-16', className)}><Loader2 className="h-6 w-6 animate-spin text-brand-500" /></div>; }

export function Empty({ icon: Icon = Inbox, title = 'Nothing here yet', text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-ink-100 text-ink-400 dark:bg-white/5"><Icon className="h-6 w-6" /></div>
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, children }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm muted">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className }) {
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      <input className="input pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'lime', delta, hint, onClick }) {
  const bg = { lime: 'from-brand-400/25 text-brand-700 dark:text-brand-300', blue: 'from-sky-400/25 text-sky-600 dark:text-sky-300', violet: 'from-violet-400/25 text-violet-600 dark:text-violet-300', amber: 'from-amber-400/25 text-amber-600 dark:text-amber-300', rose: 'from-rose-400/25 text-rose-600 dark:text-rose-300', teal: 'from-teal-400/25 text-teal-600 dark:text-teal-300' }[tone];
  return (
    <div onClick={onClick} className={cx('card card-pad group relative overflow-hidden animate-fade-in', onClick && 'cursor-pointer hover:border-brand-400/40')}>
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide muted">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold sm:text-[26px]">{value}</p>
        </div>
        {Icon && <div className={cx('grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br to-transparent', bg)}><Icon className="h-5 w-5" /></div>}
      </div>
      {(delta !== undefined || hint) && (
        <div className="mt-2 flex items-center gap-2 text-xs">
          {delta !== undefined && delta !== null && (
            <span className={cx('inline-flex items-center gap-0.5 font-semibold', delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500')}>
              {delta >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}{Math.abs(delta)}%
            </span>
          )}
          {hint && <span className="muted">{hint}</span>}
        </div>
      )}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cx('flex gap-1 overflow-x-auto rounded-xl bg-ink-100 p-1 dark:bg-white/5', className)}>
      {tabs.map((t) => {
        const v = t.value ?? t; const l = t.label ?? t;
        return (
          <button key={v} onClick={() => onChange(v)} className={cx('whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition', value === v ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-800 dark:text-white' : 'text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-white')}>
            {l}{t.count !== undefined && <span className="ml-1.5 rounded-md bg-ink-200/70 px-1.5 text-[11px] dark:bg-white/10">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Progress({ value, max = 100, tone = 'bg-brand-400' }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-white/5"><div className={cx('h-full rounded-full transition-all', tone)} style={{ width: `${pct}%` }} /></div>;
}

export function Table({ columns, rows, empty, onRowClick, rowKey = '_id' }) {
  if (!rows?.length) return empty || <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead><tr>{columns.map((c) => <th key={c.key || c.label} className={c.className}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r[rowKey] || i} onClick={onRowClick ? () => onRowClick(r) : undefined} className={onRowClick ? 'cursor-pointer' : ''}>
              {columns.map((c) => <td key={c.key || c.label} className={c.className}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Drawer({ open, onClose, title, children, width = 'max-w-md' }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/50 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('flex h-full w-full flex-col bg-white shadow-2xl dark:bg-ink-900 animate-fade-in', width)}>
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4 dark:border-white/5">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} className="btn-ghost btn-sm !p-1.5"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
