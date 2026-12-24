import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Icon } from '../common/Icon';
import { computeInitials } from '../../lib/formatters';

interface TopbarProps {
  onToggleSidebar: () => void;
  onOpenAddExpense: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onToggleSidebar }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');

  // Compute breadcrumb from current path
  const path = location.pathname.split('/')[1] || 'overview';
  const pageTitles: Record<string, string> = {
    overview: 'Overview',
    groups: 'My groups',
    friends: 'Friends & discover',
    expenses: 'Expenses',
    simulator: 'Fairness simulator',
    settlements: 'Settle up',
    activity: 'Activity',
    budget: 'Budget & insights',
    settings: 'Settings',
  };
  const currentTitle = pageTitles[path] || 'Workspace';

  const initials = computeInitials(user?.name || user?.displayName);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/friends?tab=find&q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="topbar">
      <button
        className="mobile-menu icon-button"
        onClick={onToggleSidebar}
        aria-label="Open navigation"
      >
        <Icon name="menu" />
      </button>

      <div className="breadcrumbs">
        <span>Workspace</span>
        <span className="crumb-slash">/</span>
        <strong id="breadcrumb-current">{currentTitle}</strong>
      </div>

      <div className="topbar-actions">
        <form onSubmit={handleSearch} className="search-wrap">
          <Icon name="search" />
          <input
            id="global-search"
            type="search"
            placeholder="Search expenses, people…"
            aria-label="Search expenses and people"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <kbd>↵</kbd>
        </form>

        <button
          className="icon-button notification-button"
          onClick={() => navigate('/activity')}
          aria-label="Activity & Notifications"
        >
          <Icon name="bell" />
          <i />
        </button>

        <span className="topbar-divider" />

        <button
          className="top-profile"
          onClick={() => navigate('/settings')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
        >
          <span className="avatar avatar-sab">{initials}</span>
          <span>
            <strong>{user?.name || user?.displayName || 'User'}</strong>
            <small>My account</small>
          </span>
          <Icon name="chevron-down" />
        </button>
      </div>
    </header>
  );
};
