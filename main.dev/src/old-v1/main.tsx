import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[60] w-max max-w-[calc(100vw-6rem)] rounded-full border border-yellow-500/40 bg-black/90 px-4 py-1.5 text-center font-mono text-[10px] sm:text-xs text-yellow-300">
      Old version (v1), kept as an archive.{" "}
      <a href="/" className="underline text-green-400">
        Open the new site →
      </a>
    </div>
    <App />
  </StrictMode>
);
