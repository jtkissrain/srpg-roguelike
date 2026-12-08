import React from 'react';
import ReactDOM from 'react-dom/client';
import { bootstrapGameData } from './data/bootstrap';
import App from './App';
import './index.css';

bootstrapGameData();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
