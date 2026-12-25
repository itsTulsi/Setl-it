import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { useToast } from '../hooks/useToast';
import { invalidateLedgerQueries } from '../lib/queryInvalidation';
import { LoadingBlock, ErrorRetryCard } from '../components/common/QueryState';

export const JoinGroupPage: React.FC = () => {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [joining, setJoining] = useState(false);

  const { data: preview, isLoading, isError, refetch } = useQuery({
    queryKey: ['group-invite-preview', code],
    queryFn: () => groupService.previewInviteLink(code),
    enabled: !!code,
  });

  const handleJoin = async () => {
    setJoining(true);
    try {
      const grp = await groupService.joinByInviteLink(code);
      invalidateLedgerQueries(queryClient, grp.id);
      showToast('Joined group', `Welcome to ${grp.name}!`, 'success');
      navigate(`/groups/${grp.id}`);
    } catch (err: any) {
      showToast('Could not join', err?.message || 'Invite link may have expired.', 'error');
    } finally {
      setJoining(false);
    }
  };

  return (
    <section className="card" style={{ maxWidth: 480, margin: '36px auto', padding: 24 }}>
      {isLoading ? (
        <LoadingBlock label="Checking invite link" />
      ) : isError || !preview ? (
        <ErrorRetryCard
          title="Invite link not found"
          message="This invite link may be expired or revoked."
          onRetry={refetch}
        />
      ) : (
        <div className="empty-state" style={{ padding: '16px 8px' }}>
          <div style={{ fontSize: 44, marginBottom: 12 }}>{preview.groupEmoji || '👥'}</div>
          <h2 style={{ margin: '0 0 8px' }}>Join {preview.groupName || 'Group'}</h2>
          <p>
            {preview.memberCount ? `${preview.memberCount} members · ` : ''}Invite code:{' '}
            <code>{preview.code}</code>
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 16 }}>
            <button
              type="button"
              className="button button-outline"
              onClick={() => navigate('/groups')}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={joining}
              onClick={handleJoin}
            >
              {joining ? 'Joining…' : 'Join group'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
