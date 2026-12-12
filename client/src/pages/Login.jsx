import { useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Dumbbell, ShieldCheck, UserCog, User, Users, ArrowRight, QrCode, BarChart3, Receipt } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button, Input } from '../components/ui';
import { APP_NAME, ThemeButton } from '../components/Layout';

const demos = [
  { role: 'Owner / Admin', email: 'admin@gym.com', password: 'admin123', icon: ShieldCheck },
  { role: 'Front desk', email: 'staff@gym.com', password: 'staff123', icon: UserCog },
  { role: 'Trainer', email: 'trainer@gym.com', password: 'trainer123', icon: Users },
  { role: 'Member', email: 'member@gym.com', password: 'member123', icon: User },
];

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  if (user) return <Navigate to={user.role === 'member' ? '/portal' : '/dashboard'} replace />;
  const submit = async (e, creds) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const u = await login((creds || f).email, (creds || f).password);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
      nav(u.role === 'member' ? '/portal' : '/dashboard');
    } catch (err) { toast.error(err.message); } finally { setLoading(false); }
  };
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-ink-950 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-400/25 blur-3xl" />
        <div className="absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full bg-sky-500/15 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.04)_1px,transparent_1px)] bg-[size:48px_48px]" />
        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-400"><Dumbbell className="h-5 w-5 text-ink-950" /></span>
          <span className="font-display text-xl font-bold">{APP_NAME}</span>
        </Link>
        <div className="relative mt-auto max-w-lg">
          <h1 className="text-5xl font-extrabold leading-[1.05]">Run your whole gym <span className="text-brand-400">from one screen.</span></h1>
          <p className="mt-5 text-lg text-ink-300">Members, renewals, GST invoices, QR check-ins, classes, trainers and reports — built for Indian gyms.</p>
          <div className="mt-10 grid grid-cols-3 gap-3">
            {[[QrCode, 'QR check-in'], [Receipt, 'GST billing'], [BarChart3, 'Live reports']].map(([I, t]) => (
              <div key={t} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur"><I className="h-5 w-5 text-brand-400" /><p className="mt-2 text-sm font-medium">{t}</p></div>
            ))}
          </div>
        </div>
      </div>
      <div className="relative flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="absolute right-4 top-4"><ThemeButton /></div>
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden"><span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-400"><Dumbbell className="h-5 w-5 text-ink-950" /></span></div>
          <h2 className="text-3xl font-bold">Sign in</h2>
          <p className="mt-1.5 text-sm muted">Use your gym email and password.</p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            <Input label="Email" type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@gym.com" />
            <Input label="Password" type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="••••••••" />
            <Button className="w-full" loading={loading}>Sign in <ArrowRight className="h-4 w-4" /></Button>
          </form>
          <div className="mt-10">
            <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider muted">Try the demo as</p>
            <div className="grid grid-cols-2 gap-2">
              {demos.map((d) => (
                <button key={d.email} disabled={loading} onClick={() => submit(null, d)} className="card flex items-center gap-2.5 p-3 text-left text-sm transition hover:border-brand-400/50 hover:shadow-glow">
                  <d.icon className="h-4 w-4 text-brand-600 dark:text-brand-400" /><span className="font-medium">{d.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
