import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { ToastStack } from '../common/ToastStack';
import { CreateGroupModal } from '../modals/CreateGroupModal';
import { ExpenseModal } from '../modals/ExpenseModal';
import { useAuth } from '../../hooks/useAuth';
import { useEventStream } from '../../hooks/useEventStream';

export const AppShell: React.FC = () => {
  const { isDemoMode } = useAuth();
  const { isConnected } = useEventStream();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        onOpenCreateGroup={() => setCreateGroupOpen(true)}
      />

      <div className="main-shell">
        <Topbar
          onToggleSidebar={() => setSidebarCollapsed((p) => !p)}
          onOpenAddExpense={() => setAddExpenseOpen(true)}
        />

        <main className="page-content" id="page-content" tabIndex={-1}>
          <Outlet context={{ openAddExpense: () => setAddExpenseOpen(true) }} />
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

      <ToastStack />

      <CreateGroupModal
        isOpen={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
      />

      <ExpenseModal
        isOpen={addExpenseOpen}
        onClose={() => setAddExpenseOpen(false)}
      />
    </div>
  );
};
