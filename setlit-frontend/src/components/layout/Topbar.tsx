import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { friendService } from '../../lib/api/friendService';
import { groupService } from '../../lib/api/groupService';
import { activityService } from '../../lib/api/activityService';
import { authService } from '../../lib/api/authService';
import { Icon } from '../common/Icon';
import {
  applyThemePreference,
  computeInitials,
  formatRelativeTime,
  getAvatarToneClass,
  getSavedTheme,
} from '../../lib/formatters';
import { ActivityLog, FriendRequest, Group, GroupInvitation } from '../../types';

interface TopbarProps {
  onToggleMobileSidebar: () => void;
  onOpenAddExpense: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onToggleMobileSidebar }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => getSavedTheme() === 'dark');
  const notifRef = useRef<HTMLDivElement>(null);

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const { data: incomingFriendRequests = [] } = useQuery<FriendRequest[]>({
    queryKey: ['friend-requests', 'incoming'],
    queryFn: () => friendService.getFriendRequests('incoming'),
  });

  const { data: incomingGroupInvites = [] } = useQuery<GroupInvitation[]>({
    queryKey: ['group-invitations', 'incoming'],
    queryFn: () => groupService.getUserInvitations('incoming'),
  });

  const { data: recentActivity = [] } = useQuery<ActivityLog[]>({
    queryKey: ['activity', groups.map((g) => g.id)],
    queryFn: () => activityService.getUserActivity(groups.map((g) => g.id)),
    enabled: groups.length > 0 && notifOpen,
  });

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
    search: 'Search',
    join: 'Join group',
  };
  const currentTitle = pageTitles[path] || 'Workspace';

  const initials = computeInitials(user?.name || user?.displayName);
  const avatarTone = getAvatarToneClass(user?.id || user?.name);
  const pendingCount = incomingFriendRequests.length + incomingGroupInvites.length;

  useEffect(() => {
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleToggleDarkMode = () => {
    const nextTheme = darkMode ? 'light' : 'dark';
    setDarkMode(!darkMode);
    applyThemePreference(nextTheme);
    authService.updatePreferences({ theme: nextTheme }).then(() => {
      queryClient.invalidateQueries({ queryKey: ['preferences'] });
    }).catch(() => {});
  };

  return (
    <header className="topbar">
      <button
        type="button"
        className="mobile-menu icon-button"
        onClick={onToggleMobileSidebar}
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
            placeholder="Search expenses, groups, people…"
            aria-label="Search expenses, groups, and people"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <kbd>↵</kbd>
        </form>

        <button
          type="button"
          className="icon-button"
          onClick={handleToggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <Icon name={darkMode ? 'sun' : 'moon'} />
        </button>

        <div className="notif-anchor" ref={notifRef}>
          <button
            type="button"
            className="icon-button notification-button"
            onClick={() => setNotifOpen((p) => !p)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Icon name="bell" />
            {pendingCount > 0 && <span className="notif-dot" aria-hidden="true" />}
          </button>

          {notifOpen && (
            <div className="notif-popover" role="region" aria-label="Notifications centre">
              <div className="notif-popover-head">
                <strong>Notifications</strong>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('/activity');
                  }}
                >
                  All activity
                </button>
              </div>
              <div className="notif-popover-body">
                {incomingFriendRequests.map((req) => (
                  <button
                    type="button"
                    key={req.id}
                    className="notif-item"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('/friends?tab=requests');
                    }}
                  >
                    <span className="pill pill-blue">Friend request</span>
                    <div>
                      <strong>{req.senderName}</strong> wants to connect
                    </div>
                  </button>
                ))}
                {incomingGroupInvites.map((inv) => (
                  <button
                    type="button"
                    key={inv.id}
                    className="notif-item"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('/friends?tab=requests');
                    }}
                  >
                    <span className="pill pill-green">Group invite</span>
                    <div>
                      <strong>{inv.inviterName}</strong> invited you to {inv.groupName}
                    </div>
                  </button>
                ))}
                {recentActivity.slice(0, 4).map((act) => (
                  <button
                    type="button"
                    key={act.id}
                    className="notif-item"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate(act.groupId ? `/groups/${act.groupId}` : '/activity');
                    }}
                  >
                    <div>{act.description}</div>
                    <small>{formatRelativeTime(act.createdAt)}</small>
                  </button>
                ))}
                {pendingCount === 0 && recentActivity.length === 0 && (
                  <div className="notif-empty">You’re all caught up!</div>
                )}
              </div>
            </div>
          )}
        </div>

        <span className="topbar-divider" />

        <button
          type="button"
          className="top-profile"
          onClick={() => navigate('/settings')}
        >
          <span className={`avatar ${avatarTone}`}>{initials}</span>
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
