import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '../lib/api/authService';
import { groupService } from '../lib/api/groupService';
import { exportService } from '../lib/api/exportService';
import { apiClient } from '../lib/api/client';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { UserPreferences, UserPrivacy, Group, SplitMethod } from '../types';
import { applyThemePreference } from '../lib/formatters';

export const SettingsPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [section, setSection] = useState<
    'profile' | 'preferences' | 'notifications' | 'security' | 'data' | 'about'
  >('profile');

  // Profile state
  const [displayName, setDisplayName] = useState(user?.name || user?.displayName || '');
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.name || user.displayName || '');
      setUpiId(user.upiId || '');
    }
  }, [user]);

  useEffect(() => {
    const verifyToken = searchParams.get('verifyToken');
    if (verifyToken) {
      authService
        .confirmEmailVerification(verifyToken)
        .then(async (res) => {
          showToast('Email verified', res.message, 'success');
          await refreshUser();
          searchParams.delete('verifyToken');
          setSearchParams(searchParams, { replace: true });
        })
        .catch((err: any) => {
          showToast('Verification failed', err?.message || 'Invalid or expired verification token.', 'error');
        });
    }
  }, [searchParams, setSearchParams, refreshUser, showToast]);

  // Password change state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Groups for CSV exports
  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });
  const [exportGroupId, setExportGroupId] = useState('');

  // Preferences query
  const {
    data: preferences,
    error: preferencesError,
  } = useQuery<UserPreferences>({
    queryKey: ['preferences'],
    queryFn: () => authService.getPreferences(),
  });
  const [defaultSplit, setDefaultSplit] = useState<SplitMethod>('EQUAL');
  const [prefTheme, setPrefTheme] = useState('system');
  const [prefDateFormat, setPrefDateFormat] = useState('YYYY-MM-DD');
  const [notifyExpenseChanges, setNotifyExpenseChanges] = useState(true);
  const [notifySettlements, setNotifySettlements] = useState(true);
  const [notifyFriendRequests, setNotifyFriendRequests] = useState(true);
  const [notifyGroupInvitations, setNotifyGroupInvitations] = useState(true);
  const [notifyBudgetAlerts, setNotifyBudgetAlerts] = useState(true);
  const [notifyEmailDigest, setNotifyEmailDigest] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    if (preferences) {
      setDefaultSplit(preferences.defaultSplitMethod || 'EQUAL');
      setPrefTheme(preferences.theme || 'system');
      setPrefDateFormat(preferences.dateFormat || 'YYYY-MM-DD');
      setNotifyExpenseChanges(preferences.notifyExpenseChanges ?? true);
      setNotifySettlements(preferences.notifySettlements ?? true);
      setNotifyFriendRequests(preferences.notifyFriendRequests ?? true);
      setNotifyGroupInvitations(preferences.notifyGroupInvitations ?? true);
      setNotifyBudgetAlerts(preferences.notifyBudgetAlerts ?? true);
      setNotifyEmailDigest(preferences.notifyEmailDigest ?? false);
    }
  }, [preferences]);

  // Privacy query
  const {
    data: privacy,
    error: privacyError,
  } = useQuery<UserPrivacy>({
    queryKey: ['privacy'],
    queryFn: () => authService.getPrivacy(),
  });
  const [discoverableByName, setDiscoverableByName] = useState(false);
  const [discoverableByMobile, setDiscoverableByMobile] = useState(false);
  const [discoverableByUpi, setDiscoverableByUpi] = useState(false);
  const [showEmailToFriends, setShowEmailToFriends] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  useEffect(() => {
    if (privacy) {
      setDiscoverableByName(privacy.discoverableByName ?? false);
      setDiscoverableByMobile(privacy.discoverableByMobile ?? false);
      setDiscoverableByUpi(privacy.discoverableByUpi ?? false);
      setShowEmailToFriends(privacy.friendsCanSeeEmail ?? privacy.showEmailToFriends ?? false);
    }
  }, [privacy]);

  // API connection test state
  const [apiStatus, setApiStatus] = useState<'idle' | 'checking' | 'connected' | 'error'>('idle');
  const [apiLatency, setApiLatency] = useState<number | null>(null);

  const navItems = [
    ['profile', 'Profile & account'],
    ['preferences', 'App preferences'],
    ['notifications', 'Notifications'],
    ['security', 'Security & privacy'],
    ['data', 'Data management'],
    ['about', 'About & connection'],
  ] as const;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await authService.updateProfile({
        name: displayName.trim(),
        upiId: upiId.trim(),
      });
      queryClient.invalidateQueries({ queryKey: ['current-user'] });
      showToast('Profile updated', 'Your profile details were saved.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) {
      showToast('Validation', 'Please enter current and new passwords.', 'warn');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({ oldPassword, newPassword });
      setOldPassword('');
      setNewPassword('');
      showToast('Password changed', 'Your password was successfully updated.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to change password', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrivacy(true);
    try {
      await authService.updatePrivacy({
        discoverableByName,
        discoverableByMobile,
        discoverableByUpi,
        friendsCanSeeEmail: showEmailToFriends,
      });
      queryClient.invalidateQueries({ queryKey: ['privacy'] });
      showToast('Privacy saved', 'Privacy settings updated.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to save privacy settings', 'error');
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await authService.updatePreferences({
        theme: prefTheme,
        dateFormat: prefDateFormat,
        defaultSplitMethod: defaultSplit,
        notifyExpenseChanges,
        notifySettlements,
        notifyFriendRequests,
        notifyGroupInvitations,
        notifyBudgetAlerts,
        notifyEmailDigest,
      });
      queryClient.invalidateQueries({ queryKey: ['preferences'] });
      showToast('Saved', 'Preferences updated on server.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to save preferences', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRequestEmailVerification = async () => {
    setVerifyingEmail(true);
    try {
      const res = await authService.requestEmailVerification();
      showToast('Verification sent', res.message, 'info');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to send verification link', 'error');
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleTestApi = async () => {
    setApiStatus('checking');
    const start = Date.now();
    try {
      const res = await apiClient<{ status?: string }>('/health');
      setApiLatency(Date.now() - start);
      setApiStatus('connected');
      showToast('API Reachable', `Backend responded with status: ${res?.status || 'UP'}`, 'success');
    } catch (err: any) {
      setApiStatus('error');
      showToast('Connection failed', err?.message || 'Cannot reach API', 'error');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">PREFERENCES &amp; IDENTITY</p>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Manage your profile, preferences, privacy controls, and account security.
          </p>
        </div>
      </div>

      <div className="settings-page-layout settings-layout">
        {/* Settings Navigation */}
        <aside className="card settings-nav" style={{ padding: '10px', display: 'grid', gap: '6px' }}>
          {navItems.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`settings-nav-item ${section === key ? 'active' : ''}`}
              onClick={() => setSection(key)}
            >
              {label}
            </button>
          ))}
        </aside>

        {/* Settings Main Content */}
        <section className="card settings-content">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                {navItems.find((n) => n[0] === section)?.[1] || 'Settings'}
              </h2>
            </div>
          </div>

          <div className="card-body">
            {/* SECTION: PROFILE */}
            {section === 'profile' && (
              <div>
                <form onSubmit={handleSaveProfile} className="settings-form">
                  <div className="form-grid">
                    <div className="form-field full">
                      <label className="form-label" htmlFor="profile-name">
                        Display name
                      </label>
                      <input
                        className="field"
                        id="profile-name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="profile-email">
                        Email address {user?.emailVerified ? '✓ Verified' : '(Unverified)'}
                      </label>
                      <input
                        className="field"
                        id="profile-email"
                        value={user?.email || ''}
                        readOnly
                        style={{ background: '#f4f7f5' }}
                      />
                      {!user?.emailVerified && (
                        <button
                          type="button"
                          className="button button-outline button-small"
                          style={{ marginTop: '6px' }}
                          onClick={handleRequestEmailVerification}
                          disabled={verifyingEmail}
                        >
                          {verifyingEmail ? 'Sending…' : 'Send verification link'}
                        </button>
                      )}
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="profile-mobile">
                        Mobile number
                      </label>
                      <input
                        className="field"
                        id="profile-mobile"
                        value={user?.mobile || user?.mobileE164 || ''}
                        readOnly
                        style={{ background: '#f4f7f5' }}
                      />
                    </div>

                    <div className="form-field full">
                      <label className="form-label" htmlFor="profile-upi">
                        UPI ID
                      </label>
                      <input
                        className="field"
                        id="profile-upi"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="name@bank"
                        required
                      />
                    </div>
                  </div>

                  <div className="settings-footer" style={{ marginTop: '16px' }}>
                    <button type="submit" className="button button-primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving…' : 'Save changes'}
                    </button>
                  </div>
                </form>

                <hr style={{ margin: '24px 0', border: 'none', borderTop: '1px solid #edf2ee' }} />

                {/* Password Change Sub-section */}
                <form onSubmit={handleChangePassword} className="settings-form">
                  <h3 style={{ fontSize: '14px', marginBottom: '12px' }}>Change Password</h3>
                  <div className="form-grid">
                    <div className="form-field">
                      <label className="form-label" htmlFor="old-password">
                        Current password
                      </label>
                      <input
                        className="field"
                        id="old-password"
                        type="password"
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor="new-password">
                        New password
                      </label>
                      <input
                        className="field"
                        id="new-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={8}
                      />
                    </div>
                  </div>
                  <div className="settings-footer" style={{ marginTop: '14px' }}>
                    <button type="submit" className="button button-outline" disabled={savingPassword}>
                      {savingPassword ? 'Updating…' : 'Update password'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* SECTION: PREFERENCES */}
            {section === 'preferences' && (
              <form className="settings-form" onSubmit={handleSavePreferences}>
                {preferencesError && (
                  <div className="form-error" style={{ display: 'block', marginBottom: '12px' }}>
                    {(preferencesError as Error).message || 'Failed to load preferences.'}
                  </div>
                )}
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="pref-split">
                      Default split method
                    </label>
                    <select
                      className="field"
                      id="pref-split"
                      value={defaultSplit}
                      onChange={(e) => setDefaultSplit(e.target.value as SplitMethod)}
                    >
                      <option value="EQUAL">Equal split</option>
                      <option value="EXACT">Exact amounts</option>
                      <option value="PERCENTAGE">Percentage split</option>
                      <option value="BY_SHARES">By shares (1x, 2x…)</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="pref-date-format">
                      Date format
                    </label>
                    <select
                      className="field"
                      id="pref-date-format"
                      value={prefDateFormat}
                      onChange={(e) => setPrefDateFormat(e.target.value)}
                    >
                      <option value="DD MMM YYYY">25 Dec 2026</option>
                      <option value="DD/MM/YYYY">25/12/2026 (DD/MM/YYYY)</option>
                      <option value="YYYY-MM-DD">2026-12-25 (YYYY-MM-DD)</option>
                      <option value="MM/DD/YYYY">12/25/2026 (MM/DD/YYYY)</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="pref-theme">
                      Theme
                    </label>
                    <select
                      className="field"
                      id="pref-theme"
                      value={prefTheme}
                      onChange={(e) => {
                        setPrefTheme(e.target.value);
                        applyThemePreference(e.target.value);
                      }}
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                      <option value="system">Match system</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="pref-currency">
                      Currency
                    </label>
                    <input
                      className="field"
                      id="pref-currency"
                      value="INR (₹)"
                      readOnly
                      style={{ background: '#f4f7f5' }}
                    />
                  </div>
                </div>

                <div className="settings-footer" style={{ marginTop: '16px' }}>
                  <button type="submit" className="button button-primary" disabled={savingPrefs}>
                    {savingPrefs ? 'Saving…' : 'Save preferences'}
                  </button>
                </div>
              </form>
            )}

            {/* SECTION: NOTIFICATIONS */}
            {section === 'notifications' && (
              <form className="settings-form" onSubmit={handleSavePreferences}>
                <div className="check-list">
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={notifyExpenseChanges}
                      onChange={(e) => setNotifyExpenseChanges(e.target.checked)}
                    />
                    <span>
                      <strong>Expense updates</strong>
                      <small>When someone in your group records or edits an expense.</small>
                    </span>
                  </label>
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={notifySettlements}
                      onChange={(e) => setNotifySettlements(e.target.checked)}
                    />
                    <span>
                      <strong>Settlement updates</strong>
                      <small>When someone acknowledges a payment in your group.</small>
                    </span>
                  </label>
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={notifyFriendRequests}
                      onChange={(e) => setNotifyFriendRequests(e.target.checked)}
                    />
                    <span>
                      <strong>Friend requests</strong>
                      <small>When someone sends you a friend request.</small>
                    </span>
                  </label>
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={notifyGroupInvitations}
                      onChange={(e) => setNotifyGroupInvitations(e.target.checked)}
                    />
                    <span>
                      <strong>Group invitations</strong>
                      <small>When someone invites you to join their space.</small>
                    </span>
                  </label>
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={notifyBudgetAlerts}
                      onChange={(e) => setNotifyBudgetAlerts(e.target.checked)}
                    />
                    <span>
                      <strong>Budget alerts</strong>
                      <small>When group spending approaches the configured target.</small>
                    </span>
                  </label>
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={notifyEmailDigest}
                      onChange={(e) => setNotifyEmailDigest(e.target.checked)}
                    />
                    <span>
                      <strong>Email digest</strong>
                      <small>Periodic summary when email delivery is enabled.</small>
                    </span>
                  </label>
                </div>

                <div className="settings-footer" style={{ marginTop: '16px' }}>
                  <button type="submit" className="button button-primary" disabled={savingPrefs}>
                    {savingPrefs ? 'Saving…' : 'Save notification settings'}
                  </button>
                </div>
              </form>
            )}

            {/* SECTION: SECURITY & PRIVACY */}
            {section === 'security' && (
              <form onSubmit={handleSavePrivacy} className="settings-form">
                {privacyError && (
                  <div className="form-error" style={{ display: 'block', marginBottom: '12px' }}>
                    {(privacyError as Error).message || 'Failed to load privacy settings.'}
                  </div>
                )}
                <div className="settings-note">
                  <strong>You control your visibility.</strong> Contact identifiers are never
                  revealed without your consent.
                </div>

                <div className="check-list" style={{ marginTop: '12px' }}>
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={discoverableByName}
                      onChange={(e) => setDiscoverableByName(e.target.checked)}
                    />
                    <span>
                      <strong>Allow name search</strong>
                      <small>People can find you by partial display name in the directory.</small>
                    </span>
                  </label>

                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={discoverableByMobile}
                      onChange={(e) => setDiscoverableByMobile(e.target.checked)}
                    />
                    <span>
                      <strong>Allow exact mobile search</strong>
                      <small>People who know your full mobile number can find your profile.</small>
                    </span>
                  </label>

                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={discoverableByUpi}
                      onChange={(e) => setDiscoverableByUpi(e.target.checked)}
                    />
                    <span>
                      <strong>Allow exact UPI ID search</strong>
                      <small>People who know your UPI ID can find your profile.</small>
                    </span>
                  </label>

                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={showEmailToFriends}
                      onChange={(e) => setShowEmailToFriends(e.target.checked)}
                    />
                    <span>
                      <strong>Show email to friends</strong>
                      <small>Your email will only be visible to accepted mutual friends.</small>
                    </span>
                  </label>
                </div>

                <div className="settings-footer" style={{ marginTop: '16px' }}>
                  <button type="submit" className="button button-primary" disabled={savingPrivacy}>
                    {savingPrivacy ? 'Saving…' : 'Save privacy settings'}
                  </button>
                </div>
              </form>
            )}

            {/* SECTION: DATA MANAGEMENT */}
            {section === 'data' && (
              <div className="settings-form">
                <div className="settings-note">
                  <strong>Download group records.</strong> Export data directly from the Spring
                  Boot backend with formula injection protection.
                </div>

                <div className="form-field" style={{ maxWidth: '300px', marginBottom: '14px' }}>
                  <label className="form-label">Select Group to export</label>
                  <select
                    className="field"
                    value={exportGroupId || groups[0]?.id || ''}
                    onChange={(e) => setExportGroupId(e.target.value)}
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.emoji} {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="data-actions-grid" style={{ display: 'flex', gap: '10px' }}>
                  <button
                    className="button button-outline"
                    onClick={async () => {
                      const gid = exportGroupId || groups[0]?.id;
                      if (!gid) {
                        showToast('Export', 'Create or join a group first.', 'warn');
                        return;
                      }
                      try {
                        const csv = await exportService.exportGroupExpensesCsv(gid);
                        exportService.downloadCsv(csv, `group-${gid}-expenses.csv`);
                        showToast('Export successful', 'Expenses CSV downloaded.', 'success');
                      } catch (err: any) {
                        showToast('Export failed', err?.message || 'Could not export expenses CSV', 'error');
                      }
                    }}
                  >
                    <Icon name="download" /> Export expenses CSV
                  </button>
                  <button
                    className="button button-outline"
                    onClick={async () => {
                      const gid = exportGroupId || groups[0]?.id;
                      if (!gid) {
                        showToast('Export', 'Create or join a group first.', 'warn');
                        return;
                      }
                      try {
                        const csv = await exportService.exportGroupSettlementsCsv(gid);
                        exportService.downloadCsv(csv, `group-${gid}-settlements.csv`);
                        showToast('Export successful', 'Settlements CSV downloaded.', 'success');
                      } catch (err: any) {
                        showToast('Export failed', err?.message || 'Could not export settlements CSV', 'error');
                      }
                    }}
                  >
                    <Icon name="download" /> Export settlements CSV
                  </button>
                </div>
              </div>
            )}

            {/* SECTION: ABOUT & CONNECTION */}
            {section === 'about' && (
              <div className="settings-form">
                <div className="form-field full">
                  <label className="form-label" htmlFor="settings-api-base">
                    Setl-it Service Status
                  </label>
                  <input
                    className="field"
                    id="settings-api-base"
                    value={window.location.origin}
                    readOnly
                    style={{ background: '#f4f7f5' }}
                  />
                  <p className="field-hint">Live synchronization endpoint for your groups</p>
                </div>

                <div className={`connection-status ${apiStatus === 'connected' ? 'connected' : ''}`}>
                  <i />
                  <span>
                    {apiStatus === 'idle'
                      ? 'Connection check ready'
                      : apiStatus === 'checking'
                      ? 'Checking service connection…'
                      : apiStatus === 'connected'
                      ? `Service connected (${apiLatency}ms)`
                      : 'Could not reach server'}
                  </span>
                </div>

                <div className="data-actions-grid" style={{ marginTop: '16px', display: 'flex', gap: '10px' }}>
                  <button className="button button-primary" onClick={handleTestApi}>
                    <Icon name="exchange" /> Test connection
                  </button>
                  <button className="button button-danger" onClick={handleLogout}>
                    Sign out of Setl-it
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};
