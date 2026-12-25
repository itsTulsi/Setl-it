import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { useAuth } from './hooks/useAuth';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { GroupsPage } from './pages/GroupsPage';
import { FriendsPage } from './pages/FriendsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { SettlementsPage } from './pages/SettlementsPage';
import { ActivityPage } from './pages/ActivityPage';
import { BudgetPage } from './pages/BudgetPage';
import { SettingsPage } from './pages/SettingsPage';
import { SearchPage } from './pages/SearchPage';
import { JoinGroupPage } from './pages/JoinGroupPage';
import { NotFoundPage } from './pages/NotFoundPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 30, // 30 seconds
      retry: 1,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isDemoMode, loading, authError, refreshUser, logout } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100vh', background: '#f6f9f7', color: '#688279' }}>
        <p>Loading Setl-it…</p>
      </div>
    );
  }

  if (authError && !isAuthenticated && !isDemoMode) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100vh', background: '#f6f9f7', padding: '24px' }}>
        <div className="card" style={{ maxWidth: '420px', width: '100%', padding: '24px', textAlign: 'center' }}>
          <h2 style={{ marginBottom: '8px' }}>Unable to reach Setl-it Backend</h2>
          <p style={{ color: '#688279', marginBottom: '16px', fontSize: '13px' }}>{authError}</p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button type="button" className="button button-primary" onClick={() => refreshUser()}>
              Retry connection
            </button>
            <button type="button" className="button button-outline" onClick={() => logout()}>
              Back to sign in
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated && !isDemoMode) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isDemoMode, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (isAuthenticated || isDemoMode) {
    return <Navigate to="/overview" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
              {/* Public Login Route */}
              <Route
                path="/login"
                element={
                  <PublicRoute>
                    <LoginPage />
                  </PublicRoute>
                }
              />

              {/* Protected App Routes */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/overview" replace />} />
                <Route path="overview" element={<OverviewPage />} />
                <Route path="groups" element={<GroupsPage />} />
                <Route path="groups/:groupId" element={<GroupsPage />} />
                <Route path="friends" element={<FriendsPage />} />
                <Route path="expenses" element={<ExpensesPage />} />
                <Route path="simulator" element={<SimulatorPage />} />
                <Route path="settlements" element={<SettlementsPage />} />
                <Route path="activity" element={<ActivityPage />} />
                <Route path="budget" element={<BudgetPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="search" element={<SearchPage />} />
                <Route path="join/:code" element={<JoinGroupPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);
};

export default App;
