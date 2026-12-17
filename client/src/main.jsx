import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { applyHashOverride, BugProvider } from './bugs.jsx';
import Hub from './pages/Hub.jsx';

applyHashOverride();

const pages = { shop: lazy(() => import('./pages/Shop.jsx')), account: lazy(() => import('./pages/Account.jsx')), booking: lazy(() => import('./pages/Booking.jsx')), tasks: lazy(() => import('./pages/Tasks.jsx')), quote: lazy(() => import('./pages/Quote.jsx')) };

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <BugProvider>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Hub />} />
          {Object.entries(pages).map(([name, Page]) => (
            <Route key={name} path={`/${name}`} element={<Page />} />
          ))}
          {/* links to the old static files keep working */}
          {['index', ...Object.keys(pages)].map((name) => (
            <Route key={name} path={`/${name}.html`} element={<Navigate to={name === 'index' ? '/' : `/${name}`} replace />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BugProvider>
  </BrowserRouter>,
);
