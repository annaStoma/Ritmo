import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import '@fontsource-variable/onest';
// Раньше своих стилей, чтобы свои были важнее
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import './styles/variables.scss';
import './styles/base.scss';
import { App } from './App';
import { ThemeProvider } from './components/ThemeProvider';
import { useAppStore } from './store/useAppStore';
import { startSync } from './sync/useSync';

const root = document.getElementById('root');
if (!root) throw new Error('Не найден элемент #root');

void useAppStore.getState().load().then(startSync);

createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </ThemeProvider>
  </StrictMode>,
);
