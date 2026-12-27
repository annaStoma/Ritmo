import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import '@fontsource-variable/onest';
import './styles/variables.scss';
import './styles/base.scss';
import { App } from './App';
import { useAppStore } from './store/useAppStore';
import { startSync } from './sync/useSync';

const root = document.getElementById('root');
if (!root) throw new Error('Не найден элемент #root');

void useAppStore.getState().load().then(startSync);

createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
