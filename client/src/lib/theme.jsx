import { useEffect, useState } from 'react';
import { store } from './store.js';
export function useTheme() {
  const [theme, setTheme] = useState(() => store.get('theme') || 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    store.set('theme', theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}
