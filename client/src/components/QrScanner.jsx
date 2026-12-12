import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { CameraOff } from 'lucide-react';

export default function QrScanner({ onScan, active = true, className = '' }) {
  const id = useRef(`qr-${Math.random().toString(36).slice(2)}`).current;
  const last = useRef({ code: '', at: 0 });
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!active) return;
    const qr = new Html5Qrcode(id, { verbose: false });
    let started = false;
    qr.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } }, (text) => {
      const now = Date.now();
      if (text === last.current.code && now - last.current.at < 5000) return; // debounce repeats
      last.current = { code: text, at: now };
      onScan(text.trim());
    }).then(() => { started = true; }).catch(() => setErr('Camera not available. Allow camera access or type the member code.'));
    return () => { if (started) qr.stop().then(() => qr.clear()).catch(() => {}); };
  }, [active, id, onScan]);
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-ink-950 ${className}`}>
      <div id={id} className="h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />
      {err && <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-ink-300"><div><CameraOff className="mx-auto mb-2 h-8 w-8" />{err}</div></div>}
    </div>
  );
}
