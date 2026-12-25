import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { friendService } from '../lib/api/friendService';
import { groupService } from '../lib/api/groupService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { QrCodeDisplay } from '../components/common/QrCodeDisplay';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { computeInitials, getAvatarToneClass } from '../lib/formatters';
import { Friend, FriendRequest, GroupInvitation, DiscoveredUser } from '../types';

export const FriendsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const initialTab: 'friends' | 'requests' | 'find' | 'qr' =
    rawTab === 'requests' || rawTab === 'find' || rawTab === 'qr' || rawTab === 'friends'
      ? rawTab
      : rawTab === 'discover'
      ? 'find'
      : 'friends';
  const initialQuery = searchParams.get('q') || '';

  const [activeTab, setActiveTab] = useState<'friends' | 'requests' | 'find' | 'qr'>(initialTab);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searchType, setSearchType] = useState<'name' | 'mobile' | 'upi'>('name');
  const [searchResults, setSearchResults] = useState<DiscoveredUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    const t = searchParams.get('tab');
    const q = searchParams.get('q') || '';
    if (t === 'requests' || t === 'find' || t === 'qr' || t === 'friends') {
      setActiveTab(t);
    } else if (t === 'discover') {
      setActiveTab('find');
    }
    if (q) {
      setSearchQuery(q);
      setIsSearching(true);
      setSearchError(null);
      friendService
        .searchUsers(q, 'name')
        .then(setSearchResults)
        .catch((err: any) => setSearchError(err?.message || 'Search failed'))
        .finally(() => setIsSearching(false));
    }
  }, [searchParams]);

  // QR scanner / lookup state
  const [tokenInput, setTokenInput] = useState('');
  const [lookupResult, setLookupResult] = useState<DiscoveredUser | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [removeFriendTarget, setRemoveFriendTarget] = useState<Friend | null>(null);
  const [rotateQrConfirm, setRotateQrConfirm] = useState(false);

  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: friends = [] } = useQuery<Friend[]>({
    queryKey: ['friends'],
    queryFn: () => friendService.getFriends(),
  });

  const { data: incomingFriendRequests = [] } = useQuery<FriendRequest[]>({
    queryKey: ['friend-requests', 'incoming'],
    queryFn: () => friendService.getFriendRequests('incoming'),
  });

  const { data: outgoingFriendRequests = [] } = useQuery<FriendRequest[]>({
    queryKey: ['friend-requests', 'outgoing'],
    queryFn: () => friendService.getFriendRequests('outgoing'),
  });

  const { data: incomingGroupInvites = [] } = useQuery<GroupInvitation[]>({
    queryKey: ['group-invitations', 'incoming'],
    queryFn: () => groupService.getUserInvitations('incoming'),
  });

  const { data: outgoingGroupInvites = [] } = useQuery<GroupInvitation[]>({
    queryKey: ['group-invitations', 'outgoing'],
    queryFn: () => groupService.getUserInvitations('outgoing'),
  });

  const { data: profileQr } = useQuery({
    queryKey: ['profile-qr'],
    queryFn: () => friendService.getProfileQr(),
  });

  const totalRequestsCount =
    incomingFriendRequests.length + incomingGroupInvites.length;

  const handleTabChange = (tab: 'friends' | 'requests' | 'find' | 'qr') => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    try {
      const results = await friendService.searchUsers(searchQuery.trim(), searchType);
      setSearchResults(results);
    } catch (err: any) {
      setSearchError(err?.message || 'Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendFriendRequest = async (userId: string) => {
    try {
      await friendService.sendFriendRequest(userId);
      queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
      showToast('Friend request sent', 'Recipient must accept before connection is established.', 'info');
      // Update local search results state
      setSearchResults((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, hasPendingRequest: true } : u))
      );
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to send friend request', 'error');
    }
  };

  const handleAcceptFriendRequest = async (requestId: string) => {
    try {
      await friendService.acceptFriendRequest(requestId);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
      showToast('Friend request accepted', 'You are now friends!', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to accept friend request', 'error');
    }
  };

  const handleDeclineFriendRequest = async (requestId: string) => {
    try {
      await friendService.declineFriendRequest(requestId);
      queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
      showToast('Request declined', 'Friend request declined.', 'info');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to decline friend request', 'error');
    }
  };

  const handleCancelFriendRequest = async (requestId: string) => {
    try {
      await friendService.cancelFriendRequest(requestId);
      queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
      showToast('Request cancelled', 'Friend request was cancelled.', 'info');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to cancel request', 'error');
    }
  };

  const handleRemoveFriend = async () => {
    if (!removeFriendTarget) return;
    try {
      await friendService.removeFriend(removeFriendTarget.id);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast('Friend removed', `${removeFriendTarget.name} was removed from your friends list.`, 'info');
      setRemoveFriendTarget(null);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to remove friend', 'error');
    }
  };

  const handleAcceptGroupInvite = async (inviteId: string) => {
    try {
      await groupService.acceptInvitation(inviteId);
      queryClient.invalidateQueries({ queryKey: ['group-invitations'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      showToast('Invitation accepted', 'You have joined the group!', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to accept invitation', 'error');
    }
  };

  const handleDeclineGroupInvite = async (inviteId: string) => {
    try {
      await groupService.declineInvitation(inviteId);
      queryClient.invalidateQueries({ queryKey: ['group-invitations'] });
      showToast('Invitation declined', 'Group invitation declined.', 'info');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to decline invitation', 'error');
    }
  };

  const handleCancelGroupInvite = async (inviteId: string) => {
    try {
      await groupService.cancelInvitation(inviteId);
      queryClient.invalidateQueries({ queryKey: ['group-invitations'] });
      showToast('Invitation cancelled', 'Group invitation cancelled.', 'info');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to cancel invitation', 'error');
    }
  };

  const handleRotateQr = async () => {
    try {
      await friendService.rotateProfileQr();
      queryClient.invalidateQueries({ queryKey: ['profile-qr'] });
      setRotateQrConfirm(false);
      showToast('QR code refreshed', 'Your previous QR code has been deactivated.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to refresh QR code', 'error');
    }
  };

  const handleLookupToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;

    setIsLookingUp(true);
    setLookupError(null);
    setLookupResult(null);

    try {
      const res = await friendService.resolveProfileToken(tokenInput.trim());
      setLookupResult(res);
    } catch (err: any) {
      setLookupError(err?.message || 'Profile token is unknown or has been revoked.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast('Copied', `${label} copied to clipboard.`, 'info');
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">YOUR PEOPLE, YOUR CALL</p>
          <h1 className="page-title">Friends & discover</h1>
          <p className="page-subtitle">
            Connect by choice. Requests are never accepted automatically.
          </p>
        </div>
        <div className="heading-actions">
          <button
            className="button button-primary"
            onClick={() => handleTabChange('find')}
          >
            <Icon name="search" /> Find people
          </button>
          <button
            className="button button-outline"
            onClick={() => handleTabChange('qr')}
          >
            My profile QR
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="social-tabs">
        <button
          className={`social-tab ${activeTab === 'friends' ? 'active' : ''}`}
          onClick={() => handleTabChange('friends')}
        >
          My friends <span>{friends.length}</span>
        </button>
        <button
          className={`social-tab ${activeTab === 'requests' ? 'active' : ''}`}
          onClick={() => handleTabChange('requests')}
        >
          Requests {totalRequestsCount > 0 && <span>{totalRequestsCount}</span>}
        </button>
        <button
          className={`social-tab ${activeTab === 'find' ? 'active' : ''}`}
          onClick={() => handleTabChange('find')}
        >
          Find people
        </button>
        <button
          className={`social-tab ${activeTab === 'qr' ? 'active' : ''}`}
          onClick={() => handleTabChange('qr')}
        >
          My QR
        </button>
      </div>

      {/* TAB 1: FRIENDS */}
      {activeTab === 'friends' && (
        <div className="social-layout">
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Your friends</h2>
                <p className="card-description">Only accepted connections appear here.</p>
              </div>
              <span className="pill pill-gray">{friends.length} friends</span>
            </div>
            <div className="social-card-list">
              {friends.length > 0 ? (
                friends.map((friend) => (
                  <article key={friend.id} className="social-person-card">
                    <span className={`avatar social-avatar ${getAvatarToneClass(friend.id)}`}>{friend.initials}</span>
                    <div className="social-person-copy">
                      <strong>{friend.name}</strong>
                      <small>
                        Connected on Setl-it · {friend.email || 'Email hidden'}
                      </small>
                      <div className="social-contact-hint">
                        {friend.mobile ? `Mobile ${friend.mobile}` : 'Friend'}
                      </div>
                    </div>
                    <div className="social-person-actions">
                      <span className="social-status good">
                        <span>✓</span> Friends
                      </span>
                      <button
                        type="button"
                        className="button button-quiet button-small"
                        onClick={() => setRemoveFriendTarget(friend)}
                        title="Remove friend"
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="empty-state">
                  <h3>Your circle starts here</h3>
                  <p>Search for someone by name, mobile number or UPI ID and send a request.</p>
                  <button
                    className="button button-primary"
                    onClick={() => handleTabChange('find')}
                  >
                    Find people
                  </button>
                </div>
              )}
            </div>
          </section>

          <aside className="card profile-qr-mini">
            <div className="card-header">
              <div>
                <h2 className="card-title">Your Setl-it profile</h2>
                <p className="card-description">Scan to connect in person.</p>
              </div>
              <span className="pill pill-green">Active QR</span>
            </div>
            <div className="mini-qr-frame">
              <QrCodeDisplay
                value={
                  profileQr?.token
                    ? `${window.location.origin}/friends?tab=qr&token=${encodeURIComponent(profileQr.token)}`
                    : ''
                }
                size={142}
                alt="Your Setl-it profile QR code"
              />
            </div>
            <h3 style={{ marginTop: '10px' }}>{user?.name || user?.displayName}</h3>
            <p>
              Share your private invite link or QR code.
            </p>
            <button
              type="button"
              className="button button-outline"
              style={{ width: '100%', marginTop: '12px' }}
              onClick={() => handleTabChange('qr')}
            >
              Open QR &amp; details
            </button>
          </aside>
        </div>
      )}

      {/* TAB 2: REQUESTS */}
      {activeTab === 'requests' && (
        <div className="social-section-stack">
          {/* Incoming Friend Requests */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Friend requests received</h2>
                <p className="card-description">Accept to establish a verified mutual connection.</p>
              </div>
              <span className="pill pill-gray">{incomingFriendRequests.length} pending</span>
            </div>
            <div className="social-card-list">
              {incomingFriendRequests.length > 0 ? (
                incomingFriendRequests.map((req) => (
                  <article key={req.id} className="social-request-card">
                    <span className="avatar avatar-dev social-avatar">
                      {computeInitials(req.senderName)}
                    </span>
                    <div className="social-person-copy">
                      <strong>{req.senderName}</strong>
                      <small>Wants to connect with you</small>
                    </div>
                    <div className="social-person-actions">
                      <button
                        className="button button-primary button-small"
                        onClick={() => handleAcceptFriendRequest(req.id)}
                      >
                        Accept
                      </button>
                      <button
                        className="button button-outline button-small"
                        onClick={() => handleDeclineFriendRequest(req.id)}
                      >
                        Decline
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="social-empty-line">No incoming friend requests.</div>
              )}
            </div>
          </section>

          {/* Outgoing Friend Requests */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Friend requests sent</h2>
                <p className="card-description">Cancel a request any time before it is accepted.</p>
              </div>
            </div>
            <div className="social-card-list">
              {outgoingFriendRequests.length > 0 ? (
                outgoingFriendRequests.map((req) => (
                  <article key={req.id} className="social-request-card">
                    <span className="avatar avatar-dev social-avatar">
                      {computeInitials(req.recipientName)}
                    </span>
                    <div className="social-person-copy">
                      <strong>{req.recipientName}</strong>
                      <small>Friend request sent · Waiting for acceptance</small>
                    </div>
                    <div className="social-person-actions">
                      <button
                        className="button button-quiet button-small"
                        onClick={() => handleCancelFriendRequest(req.id)}
                      >
                        Cancel request
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="social-empty-line">No outgoing friend requests.</div>
              )}
            </div>
          </section>

          {/* Incoming Group Invites */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Group invitations received</h2>
                <p className="card-description">
                  Accept to join the group; declining leaves your account out.
                </p>
              </div>
              <span className="pill pill-gray">{incomingGroupInvites.length} pending</span>
            </div>
            <div className="social-card-list">
              {incomingGroupInvites.length > 0 ? (
                incomingGroupInvites.map((inv) => (
                  <article key={inv.id} className="social-request-card">
                    <span className="social-emoji-avatar">{inv.groupEmoji || '👥'}</span>
                    <div className="social-person-copy">
                      <strong>{inv.groupName}</strong>
                      <small>{inv.inviterName} invited you to join</small>
                    </div>
                    <div className="social-person-actions">
                      <button
                        className="button button-primary button-small"
                        onClick={() => handleAcceptGroupInvite(inv.id)}
                      >
                        Accept & join
                      </button>
                      <button
                        className="button button-quiet button-small"
                        onClick={() => handleDeclineGroupInvite(inv.id)}
                      >
                        Decline
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="social-empty-line">No incoming group invitations.</div>
              )}
            </div>
          </section>

          {/* Outgoing Group Invites */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Group invitations sent</h2>
                <p className="card-description">
                  Non-friends are not added to a group until they accept.
                </p>
              </div>
            </div>
            <div className="social-card-list">
              {outgoingGroupInvites.length > 0 ? (
                outgoingGroupInvites.map((inv) => (
                  <article key={inv.id} className="social-request-card">
                    <span className="social-emoji-avatar">{inv.groupEmoji || '👥'}</span>
                    <div className="social-person-copy">
                      <strong>{inv.inviteeName}</strong>
                      <small>Invited to {inv.groupName} · Waiting for acceptance</small>
                    </div>
                    <div className="social-person-actions">
                      <span className="social-status pending">Pending</span>
                      <button
                        className="button button-quiet button-small"
                        onClick={() => handleCancelGroupInvite(inv.id)}
                      >
                        Cancel
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="social-empty-line">No outgoing group invitations.</div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: FIND PEOPLE */}
      {activeTab === 'find' && (
        <>
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Find someone on Setl-it</h2>
                <p className="card-description">Search people who have opted in to be discoverable.</p>
              </div>
              <span className="pill pill-green">Privacy-aware</span>
            </div>

            <form onSubmit={handleSearch} className="people-search-form">
              <div className="form-field">
                <label className="form-label" htmlFor="people-search-type">
                  Search using
                </label>
                <select
                  className="field"
                  id="people-search-type"
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value as any)}
                >
                  <option value="name">Name · partial match</option>
                  <option value="mobile">Mobile number · exact match</option>
                  <option value="upi">UPI ID · exact match</option>
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="people-search">
                  {searchType === 'name'
                    ? 'Person’s name'
                    : searchType === 'mobile'
                    ? 'Full mobile number (e.g. +919876543210)'
                    : 'Full UPI ID (e.g. name@bank)'}
                </label>
                <input
                  className="field"
                  id="people-search"
                  placeholder={
                    searchType === 'name'
                      ? 'Enter a name to search'
                      : searchType === 'mobile'
                      ? '+919876543210'
                      : 'name@bank'
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoComplete="off"
                />
                <p className="field-hint">
                  Names support partial matching. Mobile numbers and UPI IDs require an exact match.
                  Private users do not appear in search.
                </p>
              </div>

              <button type="submit" className="button button-primary" disabled={isSearching}>
                <Icon name="search" /> {isSearching ? 'Searching…' : 'Search'}
              </button>
            </form>

            {searchError && (
              <div className="form-error" style={{ display: 'block', margin: '0 20px 14px' }}>
                {searchError}
              </div>
            )}

            {/* Search Results */}
            <div className="social-card-list">
              {searchResults.length > 0 ? (
                searchResults.map((person) => {
                  const isSelf = person.id === user?.id;
                  const isAlreadyFriend =
                    friends.some((f) => f.id === person.id) ||
                    person.friendshipStatus === 'FRIENDS';
                  const isPending =
                    person.hasPendingRequest || person.friendshipStatus === 'PENDING_SENT';
                  const isReceived = person.friendshipStatus === 'PENDING_RECEIVED';

                  return (
                    <article key={person.id} className="social-person-card">
                      <span className="avatar avatar-dev social-avatar">{person.initials}</span>
                      <div className="social-person-copy">
                        <strong>
                          {person.displayName} {isSelf && '(you)'}
                        </strong>
                        <small>
                          {person.maskedMobile ? `Mobile ${person.maskedMobile}` : 'Discoverable user'} ·{' '}
                          {person.maskedUpi ? `UPI ${person.maskedUpi}` : 'Setl-it user'}
                        </small>
                      </div>
                      <div className="social-person-actions">
                        {isSelf ? (
                          <span className="tag">You</span>
                        ) : isAlreadyFriend ? (
                          <span className="social-status good">
                            <span>✓</span> Friends
                          </span>
                        ) : isPending ? (
                          <span className="social-status pending">Request pending</span>
                        ) : isReceived ? (
                          <button
                            type="button"
                            className="button button-primary button-small"
                            onClick={() => handleTabChange('requests')}
                          >
                            Respond
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="button button-primary button-small"
                            onClick={() => handleSendFriendRequest(person.id)}
                          >
                            <span>+</span> Add friend
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              ) : searchQuery && !isSearching ? (
                <div className="social-empty-line">
                  No discoverable users found matching "{searchQuery}".
                </div>
              ) : (
                <div className="social-search-empty">
                  <Icon name="search" />
                  <strong>Search the Setl-it directory</strong>
                  <p>Enter a query above to find people registered on the backend.</p>
                </div>
              )}
            </div>
          </section>

          <section className="card social-privacy-strip" style={{ marginTop: '16px' }}>
            <div className="social-privacy-icon">🛡️</div>
            <div>
              <strong>You control how people find you</strong>
              <p>Change name, mobile and UPI discoverability in Settings → Privacy.</p>
            </div>
            <button
              className="button button-outline button-small"
              onClick={() => handleTabChange('qr')}
            >
              My QR Profile
            </button>
          </section>
        </>
      )}

      {/* TAB 4: MY QR */}
      {activeTab === 'qr' && (
        <div className="qr-page-grid">
          <section className="card qr-profile-card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Your Profile QR &amp; Link</h2>
                <p className="card-description">Let friends scan this to send you a connection request.</p>
              </div>
              <span className="pill pill-green">Private link</span>
            </div>
            <div className="qr-profile-content">
              <div className="large-qr-frame">
                <QrCodeDisplay
                  value={
                    profileQr?.token
                      ? `${window.location.origin}/friends?tab=qr&token=${encodeURIComponent(profileQr.token)}`
                      : ''
                  }
                  size={200}
                  alt="Your profile QR code"
                />
              </div>

              <h3>{user?.name || user?.displayName}</h3>
              <p className="qr-handle">{user?.email || 'Setl-it Account'}</p>

              <div className="qr-action-row" style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '14px' }}>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() =>
                    copyToClipboard(
                      profileQr?.token
                        ? `${window.location.origin}/friends?tab=qr&token=${encodeURIComponent(profileQr.token)}`
                        : window.location.href,
                      'Profile link'
                    )
                  }
                >
                  <span>↗</span> Copy profile link
                </button>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => setRotateQrConfirm(true)}
                >
                  Refresh QR
                </button>
              </div>

              <div className="qr-token-copy" style={{ marginTop: '16px' }}>
                <code>{profileQr?.token || 'Loading token…'}</code>
                <button
                  type="button"
                  className="button button-quiet button-small"
                  onClick={() => copyToClipboard(profileQr?.token || '', 'Invite code')}
                >
                  Copy code
                </button>
              </div>

              <p className="field-hint" style={{ marginTop: '14px' }}>
                Refreshing your QR disables previous links and codes immediately.
              </p>
            </div>
          </section>

          <section className="card qr-scanner-card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Resolve a profile token</h2>
                <p className="card-description">Look up someone's public profile using their token.</p>
              </div>
              <span className="stat-icon green">⌗</span>
            </div>
            <form onSubmit={handleLookupToken} className="card-body">
              <div className="form-field full">
                <label className="form-label" htmlFor="manual-profile-token">
                  Paste profile token
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    className="field"
                    id="manual-profile-token"
                    placeholder="Paste opaque profile token"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    required
                  />
                  <button type="submit" className="button button-outline" disabled={isLookingUp}>
                    {isLookingUp ? 'Resolving…' : 'Find profile'}
                  </button>
                </div>
              </div>

              {lookupError && (
                <div className="settings-note" style={{ color: '#c25042', marginTop: '14px' }}>
                  <strong>Profile not found:</strong> {lookupError}
                </div>
              )}

              {lookupResult && (
                <div style={{ marginTop: '16px' }}>
                  <article className="social-person-card">
                    <span className="avatar avatar-dev social-avatar">{lookupResult.initials}</span>
                    <div className="social-person-copy">
                      <strong>{lookupResult.displayName}</strong>
                      <small>{lookupResult.email || 'Limited public profile'}</small>
                      <div className="social-contact-hint">
                        {lookupResult.maskedMobile ? `Mobile ${lookupResult.maskedMobile}` : 'Profile token verified'}
                      </div>
                    </div>
                    <div className="social-person-actions">
                      <button
                        type="button"
                        className="button button-primary button-small"
                        onClick={() => handleSendFriendRequest(lookupResult.id)}
                      >
                        + Add friend
                      </button>
                    </div>
                  </article>
                </div>
              )}
            </form>
          </section>
        </div>
      )}

      <ConfirmModal
        isOpen={!!removeFriendTarget}
        title={`Remove ${removeFriendTarget?.name || 'friend'}?`}
        description="They will be removed from your friends list. Shared group history stays intact."
        confirmText="Remove friend"
        isDanger
        onConfirm={handleRemoveFriend}
        onClose={() => setRemoveFriendTarget(null)}
      />

      <ConfirmModal
        isOpen={rotateQrConfirm}
        title="Refresh profile QR code?"
        description="Your previous QR code and profile link will stop working immediately."
        confirmText="Refresh QR"
        onConfirm={handleRotateQr}
        onClose={() => setRotateQrConfirm(false)}
      />
    </>
  );
};
