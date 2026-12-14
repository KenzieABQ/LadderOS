import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { useGame } from './store/game';
import { useOS } from './store/os';
import * as engine from './engine';
import { probeHostDownloads } from './os/hostDownloads';

// Test hooks for the automated browser checks (dev server only).
if (import.meta.env.DEV) Object.assign(window, { __game: useGame, __os: useOS, __engine: engine });

// ?league=CODE opens the public standings of an online match instead of the game. A query string
// rather than a path, because the game is built with relative asset paths.
const league = new URLSearchParams(location.search).get('league');
const Spectator = lazy(() => import('./online/Spectator'));

if (league === null) probeHostDownloads();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {league !== null ? <Suspense fallback={null}><Spectator code={league} /></Suspense> : <App />}
  </StrictMode>,
);
