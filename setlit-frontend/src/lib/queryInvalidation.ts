import { QueryClient } from '@tanstack/react-query';

export function invalidateLedgerQueries(queryClient: QueryClient, groupId?: string): void {
  if (groupId) {
    queryClient.invalidateQueries({ queryKey: ['group', groupId] });
    queryClient.invalidateQueries({ queryKey: ['group-members', groupId] });
    queryClient.invalidateQueries({ queryKey: ['expenses', groupId] });
    queryClient.invalidateQueries({ queryKey: ['balances', groupId] });
    queryClient.invalidateQueries({ queryKey: ['settlement-suggestions', groupId] });
    queryClient.invalidateQueries({ queryKey: ['settlements', groupId] });
    queryClient.invalidateQueries({ queryKey: ['budget', groupId] });
    queryClient.invalidateQueries({ queryKey: ['activity', groupId] });
    queryClient.invalidateQueries({ queryKey: ['group-invitations', groupId] });
  }
  queryClient.invalidateQueries({ queryKey: ['groups'] });
  queryClient.invalidateQueries({ queryKey: ['archived-groups'] });
  queryClient.invalidateQueries({ queryKey: ['all-expenses'] });
  queryClient.invalidateQueries({ queryKey: ['all-recent-expenses'] });
  queryClient.invalidateQueries({ queryKey: ['all-group-balances'] });
  queryClient.invalidateQueries({ queryKey: ['all-settlement-suggestions'] });
  queryClient.invalidateQueries({ queryKey: ['activity'] });
}
