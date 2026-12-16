import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { SettingsService } from '@services/SettingsService';
import { applyTheme } from '@utils/theme';
import './index.css';

applyTheme(SettingsService.getSettings().theme);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
