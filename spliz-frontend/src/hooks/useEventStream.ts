import { useEffect, useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { fetchEventSource } from '@microsoft/fetch-event-source';
import { useAuth } from './useAuth';
import { useToast } from './useToast';
import { getStoredToken, API_BASE_URL } from '../lib/api/client';

export function useEventStream() {
  const { isAuthenticated, isDemoMode, user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isAuthenticated || isDemoMode) {
      setIsConnected(false);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      return;
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const token = getStoredToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const sseUrl = `${API_BASE_URL.startsWith('http') ? API_BASE_URL : window.location.origin + API_BASE_URL}/events`;

    fetchEventSource(sseUrl, {
      method: 'GET',
      headers,
      credentials: 'include',
      signal: abortController.signal,
      async onopen(response) {
        if (response.ok) {
          setIsConnected(true);
        } else if (response.status === 401 || response.status === 403) {
          setIsConnected(false);
          abortController.abort();
        }
      },
      onmessage(ev) {
        if (!ev.data || ev.event === 'ping') return;

        let eventPayload: any = null;
        try {
          eventPayload = JSON.parse(ev.data);
        } catch {
          eventPayload = ev.data;
        }

        const type = ev.event || eventPayload?.type;
        const groupId = eventPayload?.groupId;
        const actorId = eventPayload?.actorId;
        const isFromSelf = actorId && user?.id && actorId === user.id;

        // Invalidate appropriate TanStack Query caches based on event type
        if (type.startsWith('friend_request.') || type === 'friend.removed') {
          queryClient.invalidateQueries({ queryKey: ['friends'] });
          queryClient.invalidateQueries({ queryKey: ['friend-requests'] });

          if (!isFromSelf) {
            if (type === 'friend_request.created') {
              showToast('Friend Request', 'You have received a new friend request!', 'info');
            } else if (type === 'friend_request.accepted') {
              showToast('Friend Request Accepted', 'Your friend request was accepted!', 'success');
            }
          }
        } else if (type.startsWith('group.invitation.')) {
          queryClient.invalidateQueries({ queryKey: ['group-invitations'] });
          queryClient.invalidateQueries({ queryKey: ['groups'] });
          if (groupId) {
            queryClient.invalidateQueries({ queryKey: ['group', groupId] });
            queryClient.invalidateQueries({ queryKey: ['group-members', groupId] });
          }

          if (!isFromSelf && type === 'group.invitation.created') {
            showToast('Group Invitation', 'You were invited to join a group!', 'info');
          }
        } else if (type.startsWith('group.member.')) {
          queryClient.invalidateQueries({ queryKey: ['groups'] });
          if (groupId) {
            queryClient.invalidateQueries({ queryKey: ['group', groupId] });
            queryClient.invalidateQueries({ queryKey: ['group-members', groupId] });
            queryClient.invalidateQueries({ queryKey: ['balances', groupId] });
            queryClient.invalidateQueries({ queryKey: ['settlement-suggestions', groupId] });
          }
        } else if (type.startsWith('expense.')) {
          if (groupId) {
            queryClient.invalidateQueries({ queryKey: ['expenses', groupId] });
            queryClient.invalidateQueries({ queryKey: ['balances', groupId] });
            queryClient.invalidateQueries({ queryKey: ['settlement-suggestions', groupId] });
            queryClient.invalidateQueries({ queryKey: ['activity', groupId] });
            queryClient.invalidateQueries({ queryKey: ['budget', groupId] });
          }
          queryClient.invalidateQueries({ queryKey: ['groups'] });
          queryClient.invalidateQueries({ queryKey: ['activity'] });

          if (!isFromSelf) {
            if (type === 'expense.created') {
              showToast('New Expense', 'A new expense was added to your group', 'info');
            } else if (type === 'expense.updated') {
              showToast('Expense Updated', 'An expense in your group was updated', 'info');
            } else if (type === 'expense.deleted') {
              showToast('Expense Deleted', 'An expense in your group was deleted', 'info');
            }
          }
        } else if (type.startsWith('settlement.')) {
          if (groupId) {
            queryClient.invalidateQueries({ queryKey: ['settlements', groupId] });
            queryClient.invalidateQueries({ queryKey: ['balances', groupId] });
            queryClient.invalidateQueries({ queryKey: ['settlement-suggestions', groupId] });
            queryClient.invalidateQueries({ queryKey: ['activity', groupId] });
          }
          queryClient.invalidateQueries({ queryKey: ['activity'] });

          if (!isFromSelf && type === 'settlement.created') {
            showToast('Settlement Recorded', 'A payment settlement was recorded', 'success');
          }
        } else if (type === 'balance.updated') {
          if (groupId) {
            queryClient.invalidateQueries({ queryKey: ['balances', groupId] });
            queryClient.invalidateQueries({ queryKey: ['settlement-suggestions', groupId] });
          }
        } else if (type === 'budget.updated') {
          if (groupId) {
            queryClient.invalidateQueries({ queryKey: ['budget', groupId] });
          }
        } else if (type.startsWith('group.')) {
          queryClient.invalidateQueries({ queryKey: ['groups'] });
          if (groupId) {
            queryClient.invalidateQueries({ queryKey: ['group', groupId] });
          }
        }
      },
      onerror(err) {
        setIsConnected(false);
        // Let it retry automatically unless aborted
      },
      onclose() {
        setIsConnected(false);
      },
    }).catch(() => {
      setIsConnected(false);
    });

    return () => {
      setIsConnected(false);
      abortController.abort();
    };
  }, [isAuthenticated, isDemoMode, user?.id, queryClient, showToast]);

  return { isConnected };
}
