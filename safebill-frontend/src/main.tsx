import './lib/wagmi';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './App.css';
import App from './App.tsx';
import { showErr } from './lib/debug';

// TEMPORARY: surface uncaught errors on screen (remove after debugging)
window.addEventListener('unhandledrejection', (e) =>
  showErr('unhandledrejection', e.reason),
);
window.addEventListener('error', (e) => showErr('error', e.error ?? e.message));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);