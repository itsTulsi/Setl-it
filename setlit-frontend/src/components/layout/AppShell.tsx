import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { ToastStack } from '../common/ToastStack';
import { Icon } from '../common/Icon';
import { CreateGroupModal } from '../modals/CreateGroupModal';
import { ExpenseModal } from '../modals/ExpenseModal';
import { useAuth } from '../../hooks/useAuth';
import { useEventStream } from '../../hooks/useEventStream';
import { applyThemePreference } from '../../lib/formatters';

export const AppShell: React.FC = () => {
  const { isDemoMode } = useAuth();
  const { isConnected } = useEventStream();
  const location = useLocation();
  const navigate = useNavigate();

  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);

  const matchGroup = location.pathname.match(/^\/groups\/([^/]+)/);
  const currentGroupId = matchGroup?.[1];

  useEffect(() => {
    applyThemePreference();
  }, []);

  useEffect(() => {
    document.body.classList.toggle('sidebar-collapsed', desktopCollapsed);
    return () => {
      document.body.classList.remove('sidebar-collapsed');
    };
  }, [desktopCollapsed]);

  // Close mobile drawer whenever route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  // Escape closes mobile drawer
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  return (
    <div className="app-shell">
      {mobileOpen && (
        <div
          className="mobile-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        collapsed={desktopCollapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={() => setDesktopCollapsed((p) => !p)}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenCreateGroup={() => {
          setMobileOpen(false);
          setCreateGroupOpen(true);
        }}
      />

      <div className="main-shell">
        <Topbar
          onToggleMobileSidebar={() => setMobileOpen((p) => !p)}
          onOpenAddExpense={() => setAddExpenseOpen(true)}
        />

        <main className="page-content" id="page-content" tabIndex={-1}>
          <Outlet context={{ openAddExpense: () => setAddExpenseOpen(true), openCreateGroup: () => setCreateGroupOpen(true) }} />
        </main>

        <footer className="app-footer">
          <span>
            Setl-it <span className="footer-dot">•</span> Split fair. Settle fast.
          </span>
          <span className="demo-indicator">
            {isDemoMode ? (
              <>
                <i style={{ background: '#e8a765' }} /> Demo data stays in this browser
              </>
            ) : isConnected ? (
              <>
                <i style={{ background: '#32a879' }} /> Live updates connected
              </>
            ) : (
              <>
                <i style={{ background: '#8c9c96' }} /> Connecting live stream…
              </>
            )}
          </span>
        </footer>
      </div>

      {/* Mobile bottom bar + quick + expense button */}
      <nav className="mobile-bottom-nav" aria-label="Quick mobile navigation">
        <NavLink to="/overview" className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
          <Icon name="grid" />
          <span>Overview</span>
        </NavLink>
        <NavLink to="/groups" className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
          <Icon name="groups" />
          <span>Groups</span>
        </NavLink>
        <button
          type="button"
          className="mobile-fab"
          onClick={() => setAddExpenseOpen(true)}
          aria-label="Add expense"
        >
          <Icon name="plus" />
        </button>
        <NavLink to="/settlements" className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
          <Icon name="exchange" />
          <span>Settle</span>
        </NavLink>
        <NavLink to="/activity" className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
          <Icon name="clock" />
          <span>Activity</span>
        </NavLink>
      </nav>

      <ToastStack />

      <CreateGroupModal
        key={createGroupOpen ? 'shell-create-group-open' : 'shell-create-group-closed'}
        isOpen={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onSuccess={(newId) => navigate(`/groups/${newId}`)}
      />

      <ExpenseModal
        key={addExpenseOpen ? `shell-expense-${currentGroupId || 'default'}` : 'shell-expense-closed'}
        isOpen={addExpenseOpen}
        groupId={currentGroupId}
        onClose={() => setAddExpenseOpen(false)}
      />
    </div>
  );
};
