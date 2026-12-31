import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import Join from './pages/Join';
import LiveQuiz from './pages/LiveQuiz';

// Host screens load on demand, so a phone in the hall never downloads them.
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const EventDetails = lazy(() => import('./pages/EventDetails'));
const HostLive = lazy(() => import('./pages/HostLive'));
const ActivityLogs = lazy(() => import('./pages/ActivityLogs'));
const Hosts = lazy(() => import('./pages/Hosts'));

const HostOnly = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        {/* Dialogs lift this into the top layer with them, or they would hide the messages. */}
        <div id="toasts" popover="manual" className="z-50 block size-0 border-0 p-0">
          <Toaster
            position="top-center"
            toastOptions={{
              style: { borderRadius: '999px', padding: '0.75rem 1.1rem', color: '#14272b', fontWeight: 500 },
            }}
          />
        </div>
        <BrowserRouter>
          <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
            <Routes>
              <Route path="/" element={<Join />} />
              <Route path="/live/:roomCode" element={<LiveQuiz />} />
              <Route path="/login" element={<Login />} />
              <Route path="/dashboard" element={<HostOnly><Dashboard /></HostOnly>} />
              <Route path="/events/:id" element={<HostOnly><EventDetails /></HostOnly>} />
              <Route path="/host/live/:id" element={<HostOnly><HostLive /></HostOnly>} />
              <Route path="/admin/hosts" element={<HostOnly><Hosts /></HostOnly>} />
              <Route path="/admin/logs" element={<HostOnly><ActivityLogs /></HostOnly>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
