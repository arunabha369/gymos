import './demo/storage.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './lib/auth';
import App from './App';
import './index.css';

// The demo build runs inside framed pages, so it keeps routes in memory
const Router = import.meta.env.VITE_DEMO ? MemoryRouter : BrowserRouter;

const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 15_000 } } });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <Router>
        <AuthProvider>
          <App />
          {import.meta.env.VITE_DEMO && <div className="pointer-events-none fixed bottom-3 left-1/2 z-[100] -translate-x-1/2 rounded-full bg-ink-900/85 px-3 py-1 text-xs font-medium text-white shadow-lg backdrop-blur">Live demo · changes aren't saved</div>}
          <Toaster position="top-right" toastOptions={{ className: '!rounded-xl !text-sm dark:!bg-ink-800 dark:!text-white', duration: 3500 }} />
        </AuthProvider>
      </Router>
    </QueryClientProvider>
  </StrictMode>,
);
