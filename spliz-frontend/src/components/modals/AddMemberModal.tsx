import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../../lib/api/groupService';
import { friendService } from '../../lib/api/friendService';
import { useToast } from '../../hooks/useToast';
import { Group } from '../../types';

interface AddMemberModalProps {
  isOpen: boolean;
  groupId?: string;
  onClose: () => void;
}

export const AddMemberModal: React.FC<AddMemberModalProps> = ({ isOpen, groupId: initialGroupId, onClose }) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
    enabled: isOpen,
  });

  const [selectedGroupId, setSelectedGroupId] = useState<string>(initialGroupId || (groups[0]?.id ?? ''));
  const activeGroupId = selectedGroupId || initialGroupId || groups[0]?.id;

  const { data: groupMembers = [] } = useQuery({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: isOpen && !!activeGroupId,
  });

  const { data: friends = [] } = useQuery({
    queryKey: ['friends'],
    queryFn: () => friendService.getFriends(),
    enabled: isOpen,
  });

  const [memberType, setMemberType] = useState<'friend' | 'email'>('friend');
  const [selectedFriendId, setSelectedFriendId] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentMemberUserIds = new Set(groupMembers.map((m) => m.userId || m.id));
  const availableFriends = friends.filter((f) => !currentMemberUserIds.has(f.id));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupId) {
      setError('Please select a group.');
      return;
    }

    if (memberType === 'friend' && !selectedFriendId && availableFriends.length > 0) {
      setSelectedFriendId(availableFriends[0].id);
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

      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['group-members', activeGroupId] });

      const isInvitation =
        res?.pendingInvite === true ||
        res?.invitationStatus === 'PENDING' ||
        Boolean(res?.invitationId);

      if (isInvitation) {
        showToast('Group invitation sent', 'A pending invitation was sent to this user.', 'info');
      } else {
        showToast('Member added', 'Member added successfully.', 'success');
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to add member to group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-layer open" aria-hidden="false">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2>Add someone to group</h2>
            <p>Friends can be added directly. Others will receive a pending invitation to join.</p>
          </div>
          <button className="icon-button modal-close" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="member-group">Group</label>
              <select
                className="field"
                id="member-group"
                value={activeGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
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
                onChange={(e) => setMemberType(e.target.value as 'friend' | 'email')}
              >
                <option value="friend">From friends list</option>
                <option value="email">By email address</option>
              </select>
            </div>

            {memberType === 'friend' ? (
              <div className="form-field full">
                <label className="form-label" htmlFor="member-friend">Select an accepted friend</label>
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
                    <option value="">No additional friends available</option>
                  )}
                </select>
              </div>
            ) : (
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
          </div>

          <div className="settings-note">
            <strong>{memberType === 'friend' ? 'Direct add.' : 'Invitation.'}</strong>{' '}
            {memberType === 'friend'
              ? 'Accepted friends are added to the group immediately.'
              : 'The user will receive a group invitation they can accept or decline.'}
          </div>

          {error && <div className="form-error" style={{ display: 'block' }}>{error}</div>}

          <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
            <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button
              type="submit"
              className="button button-primary"
              disabled={loading || (memberType === 'friend' && availableFriends.length === 0)}
            >
              {loading ? 'Adding…' : 'Add member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
