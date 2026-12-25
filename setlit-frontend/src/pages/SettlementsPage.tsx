import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { groupService } from '../lib/api/groupService';
import { settlementService } from '../lib/api/settlementService';
import { exportService } from '../lib/api/exportService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { LoadingBlock, ErrorRetryCard } from '../components/common/QueryState';
import { SettlementModal } from '../components/modals/SettlementModal';
import {
  computeInitials,
  formatCurrency,
  formatDate,
  getAvatarToneClass,
} from '../lib/formatters';
import { invalidateLedgerQueries } from '../lib/queryInvalidation';
import { Group, Balance, SettlementSuggestion, Settlement, GroupMember } from '../types';

export const SettlementsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    data: groups = [],
    isLoading: groupsLoading,
    isError: groupsError,
    refetch: refetchGroups,
  } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState(searchParams.get('groupId') || '');

  useEffect(() => {
    const paramGroup = searchParams.get('groupId');
    if (paramGroup) setSelectedGroupId(paramGroup);
  }, [searchParams]);

  const activeGroupId =
    (selectedGroupId && groups.some((g) => g.id === selectedGroupId) ? selectedGroupId : '') ||
    groups[0]?.id ||
    '';
  const activeGroup = groups.find((g) => g.id === activeGroupId);

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const {
    data: balances = [],
    isLoading: balancesLoading,
    isError: balancesError,
    refetch: refetchBalances,
  } = useQuery<Balance[]>({
    queryKey: ['balances', activeGroupId],
    queryFn: () => (activeGroupId ? settlementService.getBalances(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const {
    data: suggestions = [],
    isLoading: suggestionsLoading,
    isError: suggestionsError,
    refetch: refetchSuggestions,
  } = useQuery<SettlementSuggestion[]>({
    queryKey: ['settlement-suggestions', activeGroupId],
    queryFn: () => (activeGroupId ? settlementService.getSettlementSuggestions(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const {
    data: settlements = [],
    isLoading: settlementsLoading,
    isError: settlementsError,
    refetch: refetchSettlements,
  } = useQuery<Settlement[]>({
    queryKey: ['settlements', activeGroupId],
    queryFn: () => (activeGroupId ? settlementService.getGroupSettlements(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [modalFromId, setModalFromId] = useState<string | undefined>();
  const [modalToId, setModalToId] = useState<string | undefined>();
  const [modalAmount, setModalAmount] = useState<number | undefined>();
  const [modalUpiId, setModalUpiId] = useState<string | undefined>();
  const [remindingIdx, setRemindingIdx] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const openSettleModal = (fromId?: string, toId?: string, amount?: number, toUpi?: string) => {
    setModalFromId(fromId);
    setModalToId(toId);
    setModalAmount(amount);
    setModalUpiId(toUpi);
    setSettlementModalOpen(true);
  };

  // Prioritize "You pay" first, then "You get", then other group transfers
  const prioritizedSuggestions = [...suggestions].sort((a, b) => {
    const score = (s: SettlementSuggestion) =>
      s.fromUserId === user?.id ? 0 : s.toUserId === user?.id ? 1 : 2;
    return score(a) - score(b) || b.amountPaise - a.amountPaise;
  });

  const totalToSettlePaise = suggestions.reduce((s, t) => s + (t.amountPaise || 0), 0);
  const settledCount = balances.filter((b) => b.netBalancePaise === 0).length;

  const handleSendReminder = async (s: SettlementSuggestion, idx: number) => {
    if (!activeGroupId || !s.fromUserId) return;
    setRemindingIdx(idx);
    try {
      await settlementService.sendReminder({
        groupId: activeGroupId,
        toUserId: s.fromUserId,
        toName: s.fromName,
        amountPaise: s.amountPaise,
      });
      showToast('Reminder sent', `Reminded ${s.fromName} about ${formatCurrency(s.amountPaise)}.`, 'success');
    } catch (err: any) {
      showToast('Could not send reminder', err?.message || 'Try again in a moment', 'error');
    } finally {
      setRemindingIdx(null);
    }
  };

  const handleConfirmReceived = async (settlementId: string) => {
    if (!activeGroupId) return;
    setConfirmingId(settlementId);
    try {
      await settlementService.confirmSettlement(activeGroupId, settlementId);
      invalidateLedgerQueries(queryClient, activeGroupId);
      showToast('Payment confirmed', 'Marked payment as received.', 'success');
    } catch (err: any) {
      showToast('Confirmation failed', err?.message || 'Could not confirm receipt', 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  const handleExportCsv = async () => {
    if (!activeGroupId) return;
    try {
      const csv = await exportService.exportGroupSettlementsCsv(activeGroupId);
      exportService.downloadCsv(csv, `${activeGroup?.name || 'group'}-settlements.csv`);
      showToast('Export successful', 'Settlements CSV downloaded.', 'success');
    } catch (err: any) {
      showToast('Export failed', err?.message || 'Could not export settlements CSV', 'error');
    }
  };

  if (groupsError) {
    return (
      <section className="card">
        <ErrorRetryCard title="Couldn't load groups" onRetry={refetchGroups} />
      </section>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">BALANCES, WITHOUT THE GUESSWORK</p>
          <h1 className="page-title">Settle up</h1>
          <p className="page-subtitle">
            Simplified payments so your group settles all balances in as few transfers as possible.
          </p>
        </div>
        <div className="heading-actions">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#4c5f63', fontSize: '12px', fontWeight: 700 }}>
            GROUP{' '}
            <select
              className="inline-select"
              value={activeGroupId}
              onChange={(e) => {
                setSelectedGroupId(e.target.value);
                setSearchParams({ groupId: e.target.value });
              }}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="button button-primary"
            disabled={!activeGroupId}
            onClick={() => openSettleModal()}
          >
            <Icon name="exchange" /> Record payment
          </button>
        </div>
      </div>

      <section className="stats-grid" style={{ marginBottom: '18px' }}>
        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Suggested to settle</span>
            <span className="stat-icon green">
              <Icon name="coin" />
            </span>
          </div>
          <div className="stat-value">{formatCurrency(totalToSettlePaise)}</div>
          <div className="stat-foot">
            {suggestions.length} {suggestions.length === 1 ? 'transfer' : 'transfers'} to clear all debts
          </div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Group members</span>
            <span className="stat-icon blue">
              <Icon name="users" />
            </span>
          </div>
          <div className="stat-value">{balances.length}</div>
          <div className="stat-foot">{settledCount} members already settled</div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Payments recorded</span>
            <span className="stat-icon purple">
              <Icon name="check-circle" />
            </span>
          </div>
          <div className="stat-value">{settlements.length}</div>
          <div className="stat-foot">Completed transfers</div>
        </article>
      </section>

      <div className="overview-main-grid section-gap">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Suggested payments</h2>
              <p className="card-description">
                Your payments and receipts are listed first
              </p>
            </div>
            <span className="pill pill-green">Simplified</span>
          </div>
          <div className="card-body">
            {groupsLoading || suggestionsLoading ? (
              <LoadingBlock label="Loading payment suggestions" />
            ) : suggestionsError ? (
              <ErrorRetryCard title="Couldn't load suggestions" onRetry={refetchSuggestions} />
            ) : prioritizedSuggestions.length > 0 ? (
              <div className="settlement-list">
                {prioritizedSuggestions.map((s, idx) => {
                  const youPay = s.fromUserId === user?.id;
                  const youGet = s.toUserId === user?.id;
                  return (
                    <div key={idx} className="settlement-row" style={{ padding: '14px 0' }}>
                      <div className="settlement-avatars">
                        <span className={`avatar avatar-sm ${getAvatarToneClass(s.fromMemberId)}`}>
                          {computeInitials(s.fromName)}
                        </span>
                        <span className={`avatar avatar-sm ${getAvatarToneClass(s.toMemberId)}`}>
                          {computeInitials(s.toName)}
                        </span>
                      </div>
                      <div className="settlement-person-copy">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          {youPay && <span className="pill pill-amber">You pay</span>}
                          {youGet && <span className="pill pill-green">You get</span>}
                          <strong>
                            {youPay ? 'You' : s.fromName}{' '}
                            <span style={{ fontWeight: 400, color: '#586b6e' }}>pay</span>{' '}
                            {youGet ? 'you' : s.toName}
                          </strong>
                        </div>
                        <small>
                          {s.toUpiId ? `UPI ID: ${s.toUpiId}` : 'Direct payment or cash'}
                        </small>
                      </div>
                      <div className="settlement-amount" style={{ textAlign: 'right' }}>
                        <strong style={{ display: 'block', marginBottom: 6 }}>{formatCurrency(s.amountPaise)}</strong>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {youGet && s.fromUserId && (
                            <button
                              type="button"
                              className="button button-outline button-small"
                              disabled={remindingIdx === idx}
                              onClick={() => handleSendReminder(s, idx)}
                            >
                              {remindingIdx === idx ? 'Sending…' : 'Remind'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="button button-primary button-small"
                            onClick={() =>
                              openSettleModal(s.fromMemberId, s.toMemberId, s.amountPaise, s.toUpiId)
                            }
                          >
                            {youPay && s.toUpiId ? 'Pay via UPI' : 'Settle up'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Icon name="check-circle" />
                </div>
                <h3>All balances are settled</h3>
                <p>No transfers are needed in this group.</p>
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Member positions</h2>
              <p className="card-description">Net balance per person in {activeGroup?.name || 'this group'}</p>
            </div>
          </div>
          <div className="card-body">
            {balancesLoading ? (
              <LoadingBlock label="Loading member balances" />
            ) : balancesError ? (
              <ErrorRetryCard title="Couldn't load member positions" onRetry={refetchBalances} />
            ) : (
              balances.map((b) => {
                const m = members.find((mem) => mem.id === b.memberId || mem.userId === b.userId);
                const name = b.memberName || m?.name || m?.displayName || 'Member';
                const isYou = b.userId === user?.id || m?.userId === user?.id;
                const net = b.netBalancePaise;

                return (
                  <div key={b.memberId} className="member-row">
                    <span className={`avatar ${getAvatarToneClass(b.memberId)}`}>
                      {computeInitials(name)}
                    </span>
                    <div className="member-copy">
                      <strong>
                        {name} {isYou && <span className="muted" style={{ fontWeight: 500 }}>(you)</span>}
                      </strong>
                      <small>
                        {net > 0 ? 'Gets back' : net < 0 ? 'Owes' : 'All square'}
                      </small>
                    </div>
                    <div className="member-balance" style={{ textAlign: 'right' }}>
                      <strong className={net > 0 ? 'money-positive' : net < 0 ? 'money-negative' : ''}>
                        {net > 0 ? '+' : net < 0 ? '−' : ''}
                        {formatCurrency(Math.abs(net))}
                      </strong>
                      <small style={{ display: 'block' }}>
                        {net > 0 ? 'to receive' : net < 0 ? 'to pay' : 'settled'}
                      </small>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <section className="card section-gap" style={{ marginTop: '24px' }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Settlement history</h2>
            <p className="card-description">Payments recorded in this group</p>
          </div>
          <button type="button" className="button button-outline button-small" onClick={handleExportCsv}>
            <Icon name="download" /> Export settlements CSV
          </button>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {settlementsLoading ? (
            <div style={{ padding: 20 }}>
              <LoadingBlock label="Loading settlement history" />
            </div>
          ) : settlementsError ? (
            <ErrorRetryCard title="Couldn't load settlement history" onRetry={refetchSettlements} />
          ) : settlements.length > 0 ? (
            <div className="expense-table-wrap">
              <table className="table data-table">
                <thead>
                  <tr>
                    <th>Paid by</th>
                    <th>Paid to</th>
                    <th>Date</th>
                    <th>Status / Note</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((set) => {
                    const fromM = members.find((m) => m.id === set.paidByMemberId);
                    const toM = members.find((m) => m.id === set.paidToMemberId);
                    const isReceiver = (set.paidToUserId || toM?.userId) === user?.id;
                    return (
                      <tr key={set.id}>
                        <td>
                          <strong>{set.paidByName || fromM?.name || 'Member'}</strong>
                        </td>
                        <td>
                          <strong>{set.paidToName || toM?.name || 'Member'}</strong>
                        </td>
                        <td>{formatDate(set.settlementDate)}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {set.confirmedByReceiver ? (
                              <span className="pill pill-green">Confirmed</span>
                            ) : isReceiver ? (
                              <button
                                type="button"
                                className="button button-outline button-small"
                                disabled={confirmingId === set.id}
                                onClick={() => handleConfirmReceived(set.id)}
                              >
                                {confirmingId === set.id ? 'Confirming…' : 'Confirm received'}
                              </button>
                            ) : (
                              <span className="pill pill-gray">Recorded</span>
                            )}
                            {set.note && <small className="muted">{set.note}</small>}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>
                          {formatCurrency(set.amountPaise)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '30px 15px' }}>
              <p>No payments recorded yet in this group.</p>
            </div>
          )}
        </div>
      </section>

      <SettlementModal
        isOpen={settlementModalOpen}
        groupId={activeGroupId}
        fromMemberId={modalFromId}
        toMemberId={modalToId}
        amountPaise={modalAmount}
        toUpiId={modalUpiId}
        onClose={() => setSettlementModalOpen(false)}
      />
    </>
  );
};
