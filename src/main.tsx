import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './register-sw.ts';
import { App } from './ui/App.tsx';
import './ui/styles.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Element #root fehlt in index.html');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
