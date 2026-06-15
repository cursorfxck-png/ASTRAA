import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { DataProvider } from './context/DataContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import './styles/global.css';

if (!window.location.hash && /\/admin\/?$/.test(window.location.pathname)) {
  const basePath = window.location.pathname.replace(/\/admin\/?$/, '/');
  window.location.replace(`${window.location.origin}${basePath}#/admin`);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <DataProvider>
          <CartProvider>
            <App />
          </CartProvider>
        </DataProvider>
      </ToastProvider>
    </HashRouter>
  </React.StrictMode>
);
