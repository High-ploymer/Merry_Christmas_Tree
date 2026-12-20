import React from 'react';
import ReactDOM from 'react-dom/client';

// Self-hosted woff2 fonts (100% identical typography, zero Google Fonts external blocking in China)
import '@fontsource/ma-shan-zheng';
import '@fontsource/crimson-text/400.css';
import '@fontsource/crimson-text/600.css';
import '@fontsource/crimson-text/700.css';
import '@fontsource/crimson-text/400-italic.css';
import '@fontsource/dancing-script/500.css';
import '@fontsource/dancing-script/700.css';
import './index.css';

import App from './App';
const Inbox = React.lazy(() => import('./components/Inbox'));
import './mobile.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    {['/inbox','/inbox/'].includes(location.pathname)
      ? <React.Suspense fallback={null}><Inbox /></React.Suspense>
      : <App />}
  </React.StrictMode>
);
