/// <reference types="vite/client" />
import React from 'react';
import ReactDOM from 'react-dom/client';

// Self-hosted woff2 fonts (100% identical typography, zero Google Fonts external blocking in China)
import './caption-font.css';
import '@fontsource/crimson-text/400.css';
import '@fontsource/crimson-text/600.css';
import '@fontsource/crimson-text/700.css';
import '@fontsource/crimson-text/400-italic.css';
import '@fontsource/dancing-script/500.css';
import '@fontsource/dancing-script/700.css';
import './index.css';

import { IntroCurtain } from './components/IntroCurtain';
import { soundEngine } from './utils/soundEngine';
const App = React.lazy(() => import('./App'));
const Inbox = React.lazy(() => import('./components/Inbox'));
import './mobile.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

// The invitation and the user's first audio gesture do not depend on Three.js.
function InvitationPage() {
  const [opened, setOpened] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const onReady = React.useCallback(() => setReady(true), []);
  const start = () => {
    setOpened(true);
    soundEngine.playChime();
  };

  return (
    <>
      <React.Suspense fallback={null}>
        <App hasStarted={opened && ready} onReady={onReady} />
      </React.Suspense>
      {!(opened && ready) && <IntroCurtain onStart={start} />}
    </>
  );
}

class PageBoundary extends React.Component<React.PropsWithChildren, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="fixed inset-0 flex items-center justify-center text-[#F5E6BF]">
        <button onClick={() => location.reload()}>页面加载失败，点击重试</button>
      </div>
    );
  }
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <PageBoundary>
      {['/inbox','/inbox/'].includes(location.pathname)
        ? <React.Suspense fallback={null}><Inbox /></React.Suspense>
        : <InvitationPage />}
    </PageBoundary>
  </React.StrictMode>
);
