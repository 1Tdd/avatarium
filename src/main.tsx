import React, {Suspense} from 'react';
import ReactDOM from 'react-dom/client';
import {BrowserRouter, Routes, Route, Link} from 'react-router-dom';
import {LibraryProvider} from './lib/data';
import {codeFor, fetchTheRest, pageFrom} from './lib/pagecode';
import {isMissingFile, retrySoon} from './lib/retry';
import {SelectionProvider} from './lib/selection';
import {CloudProvider} from './components/CloudDialog';
import {Layout} from './components/Layout';
import Home from './pages/Home';
import {PackPicks} from './components/PackPicks';
import '@fontsource-variable/inter';
import '@fontsource/instrument-serif/latin-400-italic.css';
import './styles.css';

const Catalog = pageFrom('packs', () => import('./pages/Catalog'));
const Avatars = pageFrom('avatars', () => import('./pages/Avatars'));
const PackPage = pageFrom('packs/:id', () => import('./pages/PackPage'));
const Selection = pageFrom('selection', () => import('./pages/Selection'));
const Downloads = pageFrom('downloads', () => import('./pages/Downloads'));
const Guide = pageFrom('guide', () => import('./pages/Guide'));
const Help = pageFrom('help', () => import('./pages/Help'));
const About = pageFrom('about', () => import('./pages/About'));
const Preview = pageFrom('preview', () => import('./pages/Preview'));
const Request = pageFrom('request', () => import('./pages/Request'));
const Jellyfin = pageFrom('jellyfin', () => import('./pages/Jellyfin'));
const News = pageFrom('new', () => import('./pages/News'));
const Privacy = pageFrom('privacy', () => import('./pages/Privacy'));

function NotFound() {
  React.useEffect(() => {
    document.title = 'Page not found — Avatarium';
  }, []);
  return (
    <section className="page">
      <header className="page-head">
        <p className="eyebrow">404</p>
        <h1>This page is off the map.</h1>
        <p className="page-intro">The pack or page may have moved.</p>
      </header>
      <div className="actions">
        <Link className="button" to="/packs">Explore packs</Link>
        <Link className="button ghost" to="/">Back to the start</Link>
      </div>
      <PackPicks title="While you are here" />
    </section>
  );
}

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {failed: boolean; again: boolean}> {
  state = {failed: false, again: false};
  static getDerivedStateFromError() {
    return {failed: true};
  }
  componentDidCatch(error: unknown) {
    if (isMissingFile(error) && retrySoon(error)) this.setState({again: true});
  }
  render() {
    if (this.state.again) return (
      <main className="startup" role="status">
        <h1>Avatarium is being updated.</h1>
        <p>This page opens by itself in a few seconds.</p>
      </main>
    );
    return this.state.failed ? (
      <main className="startup">
        <h1>Something interrupted the page.</h1>
        <p>Your files have not been changed. Reload to try again.</p>
        <button className="button" onClick={() => location.reload()}>Reload</button>
      </main>
    ) : (
      this.props.children
    );
  }
}

// Tells public/retry.js that the app is running.
document.documentElement.dataset.started = '';

const app = (
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <LibraryProvider>
          <SelectionProvider>
            <CloudProvider>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="packs" element={<Suspense fallback={<Loading />}><Catalog /></Suspense>} />
                  <Route path="avatars" element={<Suspense fallback={<Loading />}><Avatars /></Suspense>} />
                  <Route path="packs/:id" element={<Suspense fallback={<Loading />}><PackPage /></Suspense>} />
                  <Route path="selection" element={<Suspense fallback={<Loading />}><Selection /></Suspense>} />
                  <Route path="downloads" element={<Suspense fallback={<Loading />}><Downloads /></Suspense>} />
                  <Route path="guide" element={<Suspense fallback={<Loading />}><Guide /></Suspense>} />
                  <Route path="help" element={<Suspense fallback={<Loading />}><Help /></Suspense>} />
                  <Route path="about" element={<Suspense fallback={<Loading />}><About /></Suspense>} />
                  <Route path="preview" element={<Suspense fallback={<Loading />}><Preview /></Suspense>} />
                  <Route path="request" element={<Suspense fallback={<Loading />}><Request /></Suspense>} />
                  <Route path="jellyfin" element={<Suspense fallback={<Loading />}><Jellyfin /></Suspense>} />
                  <Route path="new" element={<Suspense fallback={<Loading />}><News /></Suspense>} />
                  <Route path="privacy" element={<Suspense fallback={<Loading />}><Privacy /></Suspense>} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </CloudProvider>
          </SelectionProvider>
        </LibraryProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);

codeFor(location.pathname).then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(app);
  fetchTheRest();
});

function Loading() {
  return <div className="page page-loading" role="status"><span className="sr-only">Opening this page…</span></div>;
}
