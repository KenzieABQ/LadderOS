import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { useGame } from './store/game';
import { useOS } from './store/os';
import * as engine from './engine';
import { probeHostDownloads } from './os/hostDownloads';

// Test hooks for the automated browser checks (dev server only).
if (import.meta.env.DEV) Object.assign(window, { __game: useGame, __os: useOS, __engine: engine });

probeHostDownloads();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
