import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { groupService } from '../../lib/api/groupService';
import { friendService } from '../../lib/api/friendService';
import { useAuth } from '../../hooks/useAuth';
import { Icon } from '../common/Icon';
import { computeInitials, getAvatarToneClass } from '../../lib/formatters';
import { Group, Friend } from '../../types';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onOpenCreateGroup: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onOpenCreateGroup,
}) => {
  const { user, isDemoMode, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const { data: friends = [] } = useQuery<Friend[]>({
    queryKey: ['friends'],
    queryFn: () => friendService.getFriends(),
  });

  const initials = computeInitials(user?.name || user?.displayName);
  const avatarTone = getAvatarToneClass(user?.id || user?.name);

  const handleNavClick = () => {
    if (mobileOpen) onCloseMobile();
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside
      className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
      id="sidebar"
      aria-label="Primary Sidebar"
    >
      <div className="brand-row">
        <div className="brand-mark">
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <path
              d="M8 18.5 14.1 24.5 28 10.8"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M18 3.5a14.5 14.5 0 1 0 14.5 14.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity=".7"
            />
          </svg>
        </div>
        <div className="brand-copy">
          <span className="brand-name">
            Setl-it<span>.</span>
          </span>
          <small>Split fair. Settle fast.</small>
        </div>
        <button
          type="button"
          className="sidebar-collapse icon-button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <Icon name="chevrons" />
        </button>
      </div>

      <div className="workspace-label">WORKSPACE</div>
      <nav className="main-nav" aria-label="Main navigation">
        <NavLink
          to="/overview"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="grid" className="nav-icon" />
          <span>Overview</span>
        </NavLink>

        <NavLink
          to="/groups"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="groups" className="nav-icon" />
          <span>My groups</span>
          <span className="nav-count" id="nav-group-count">
            {groups.length}
          </span>
        </NavLink>

        <NavLink
          to="/friends"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="friends" className="nav-icon" />
          <span>Friends &amp; discover</span>
          <span className="nav-count" id="nav-friend-count">
            {friends.length}
          </span>
        </NavLink>

        <NavLink
          to="/expenses"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="receipt" className="nav-icon" />
          <span>Expenses</span>
        </NavLink>

        <NavLink
          to="/simulator"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="scale" className="nav-icon" />
          <span>Fairness simulator</span>
          <span className="nav-new">TRY</span>
        </NavLink>

        <NavLink
          to="/settlements"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="exchange" className="nav-icon" />
          <span>Settle up</span>
        </NavLink>

        <NavLink
          to="/activity"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="clock" className="nav-icon" />
          <span>Activity</span>
        </NavLink>

        <NavLink
          to="/budget"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="chart" className="nav-icon" />
          <span>Budget &amp; insights</span>
        </NavLink>

        <NavLink
          to="/settings"
          onClick={handleNavClick}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon name="settings" className="nav-icon" />
          <span>Settings</span>
        </NavLink>
      </nav>

      <div className="sidebar-section-heading">
        <span>YOUR SPACES</span>
        <button
          type="button"
          className="tiny-plus"
          onClick={onOpenCreateGroup}
          aria-label="Create a group"
          title="Create a group"
        >
          +
        </button>
      </div>

      <div className="space-list" id="sidebar-groups">
        {groups.map((g) => {
          const isActiveGroup = location.pathname === `/groups/${g.id}`;
          return (
            <button
              type="button"
              key={g.id}
              className={`space-item ${isActiveGroup ? 'active' : ''}`}
              onClick={() => {
                handleNavClick();
                navigate(`/groups/${g.id}`);
              }}
            >
              <span className="space-emoji">{g.emoji || '👥'}</span>
              <span className="space-name">{g.name}</span>
              <span className="space-count">{g.memberCount || 1}</span>
            </button>
          );
        })}
        {groups.length === 0 && (
          <div style={{ padding: '8px 12px', fontSize: '12px', color: '#aec0c3' }}>
            No groups yet. Click + to create one!
          </div>
        )}
      </div>

      <div className="sidebar-bottom">
        <div className="tip-card">
          <div className="tip-icon">
            <Icon name="spark" />
          </div>
          <div>
            <strong>Keep it fair.</strong>
            <p>Try a different split before changing the real numbers.</p>
          </div>
          <button
            type="button"
            className="tip-link"
            onClick={() => {
              handleNavClick();
              navigate('/simulator');
            }}
          >
            Open simulator <span>↗</span>
          </button>
        </div>

        <div className="profile-mini-row">
          <button
            type="button"
            className="profile-mini"
            onClick={() => {
              handleNavClick();
              navigate('/settings');
            }}
          >
            <span className={`avatar ${avatarTone}`}>{initials}</span>
            <span className="profile-mini-copy">
              <strong>{user?.name || user?.displayName || 'My Account'}</strong>
              <small>{isDemoMode ? 'Demo workspace' : 'Setl-it Account'}</small>
            </span>
          </button>
          <button
            type="button"
            className="icon-button sidebar-signout"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <Icon name="log-out" />
          </button>
        </div>
      </div>
    </aside>
  );
};
