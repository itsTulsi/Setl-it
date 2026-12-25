import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../../lib/api/groupService';
import { friendService } from '../../lib/api/friendService';
import { useToast } from '../../hooks/useToast';
import { invalidateLedgerQueries } from '../../lib/queryInvalidation';
import { Group } from '../../types';
import { ModalShell } from '../common/ModalShell';
import { Icon } from '../common/Icon';

interface AddMemberModalProps {
  isOpen: boolean;
  groupId?: string;
  onClose: () => void;
}

const AddMemberForm: React.FC<{ groupId?: string; onClose: () => void }> = ({
  groupId: initialGroupId,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState<string>(initialGroupId || '');
  const activeGroupId = selectedGroupId || initialGroupId || groups[0]?.id || '';

  const { data: groupMembers = [] } = useQuery({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: friends = [] } = useQuery({
    queryKey: ['friends'],
    queryFn: () => friendService.getFriends(),
  });

  const [memberType, setMemberType] = useState<'friend' | 'email' | 'link'>('friend');
  const [selectedFriendId, setSelectedFriendId] = useState('');
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [generatingLink, setGeneratingLink] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentMemberUserIds = new Set(groupMembers.map((m) => m.userId || m.id));
  const availableFriends = friends.filter((f) => !currentMemberUserIds.has(f.id));

  const handleGenerateInviteLink = async () => {
    if (!activeGroupId) return;
    setGeneratingLink(true);
    setError(null);
    try {
      const res = await groupService.getInviteLink(activeGroupId);
      const url = `${window.location.origin}/join/${res.code}`;
      setInviteUrl(url);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url).catch(() => {});
      }
      showToast('Invite link ready', 'Shareable group invite link copied to clipboard.', 'success');
    } catch (err: any) {
      setError(err?.message || 'Could not generate invite link');
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupId) {
      setError('Please select a group.');
      return;
    }

    if (memberType === 'link') {
      await handleGenerateInviteLink();
      return;
    }

    const friendIdToUse = selectedFriendId || (availableFriends[0]?.id ?? '');

    if (memberType === 'friend' && !friendIdToUse) {
      setError('Select a friend to add.');
      return;
    }

    if (memberType === 'email' && !email.trim()) {
      setError('Enter an email address to invite.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload =
        memberType === 'friend'
          ? { userId: friendIdToUse, role: 'MEMBER' as const }
          : { email: email.trim(), role: 'MEMBER' as const };

      const res = await groupService.addMember(activeGroupId, payload);

      invalidateLedgerQueries(queryClient, activeGroupId);

      const isInvitation =
        res?.pendingInvite === true ||
        res?.invitationStatus === 'PENDING' ||
        Boolean(res?.invitationId);

      if (isInvitation) {
        showToast('Group invitation sent', 'A pending invitation was sent to this user.', 'info');
      } else {
        showToast('Member added', 'Member added to the group.', 'success');
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to add member to group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="modal-body">
      <div className="form-grid">
        <div className="form-field full">
          <label className="form-label" htmlFor="member-group">Group</label>
          <select
            className="field"
            id="member-group"
            value={activeGroupId}
            onChange={(e) => {
              setSelectedGroupId(e.target.value);
              setInviteUrl('');
            }}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.emoji} {g.name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field full">
          <label className="form-label" htmlFor="member-type">Adding method</label>
          <select
            className="field"
            id="member-type"
            value={memberType}
            onChange={(e) => {
              setMemberType(e.target.value as 'friend' | 'email' | 'link');
              setError(null);
            }}
          >
            <option value="friend">From friends list</option>
            <option value="email">By email address</option>
            <option value="link">Shareable invite link</option>
          </select>
        </div>

        {memberType === 'friend' && (
          <div className="form-field full">
            <label className="form-label" htmlFor="member-friend">Select a friend</label>
            <select
              className="field"
              id="member-friend"
              value={selectedFriendId || (availableFriends[0]?.id ?? '')}
              onChange={(e) => setSelectedFriendId(e.target.value)}
              disabled={availableFriends.length === 0}
            >
              {availableFriends.length > 0 ? (
                availableFriends.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} {f.email ? `(${f.email})` : ''}
                  </option>
                ))
              ) : (
                <option value="">All friends are already in this group</option>
              )}
            </select>
          </div>
        )}

        {memberType === 'email' && (
          <div className="form-field full">
            <label className="form-label" htmlFor="member-email">User email</label>
            <input
              className="field"
              id="member-email"
              type="email"
              placeholder="friend@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        )}

        {memberType === 'link' && (
          <div className="form-field full">
            <label className="form-label">Group invite link</label>
            {inviteUrl ? (
              <div className="inline-token-field">
                <input className="field" readOnly value={inviteUrl} aria-label="Shareable invite URL" />
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => {
                    navigator.clipboard?.writeText(inviteUrl);
                    showToast('Copied', 'Invite link copied to clipboard.', 'success');
                  }}
                >
                  <Icon name="copy" /> Copy
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="button button-outline"
                onClick={handleGenerateInviteLink}
                disabled={generatingLink}
              >
                <Icon name="link" /> {generatingLink ? 'Creating link…' : 'Create shareable invite link'}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="settings-note" style={{ marginTop: '14px' }}>
        <strong>
          {memberType === 'friend'
            ? 'Direct add.'
            : memberType === 'email'
            ? 'Email invitation.'
            : 'Invite link.'}
        </strong>{' '}
        {memberType === 'friend'
          ? 'Friends are added to the group right away.'
          : memberType === 'email'
          ? 'They will receive a group invitation they can accept or decline.'
          : 'Anyone signed into Setl-it with this link can join the group.'}
      </div>

      {error && <div className="form-error show">{error}</div>}

      <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
        <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
          Close
        </button>
        {memberType !== 'link' && (
          <button
            type="submit"
            className="button button-primary"
            disabled={loading || (memberType === 'friend' && availableFriends.length === 0)}
          >
            {loading ? 'Adding…' : 'Add member'}
          </button>
        )}
      </div>
    </form>
  );
};

export const AddMemberModal: React.FC<AddMemberModalProps> = ({ isOpen, groupId, onClose }) => {
  return (
    <ModalShell
      isOpen={isOpen}
      title="Add someone to group"
      subtitle="Add a friend directly, invite by email, or share a group link."
      onClose={onClose}
    >
      {isOpen && <AddMemberForm key={groupId || 'default'} groupId={groupId} onClose={onClose} />}
    </ModalShell>
  );
};
