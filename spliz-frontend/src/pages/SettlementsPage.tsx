import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { settlementService } from '../lib/api/settlementService';
import { exportService } from '../lib/api/exportService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { SettlementModal } from '../components/modals/SettlementModal';
import { formatCurrency, formatDate, computeInitials } from '../lib/formatters';
import { Group, Balance, SettlementSuggestion, Settlement, GroupMember } from '../types';

export const SettlementsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState('');
  const activeGroupId = selectedGroupId || groups[0]?.id;
  const activeGroup = groups.find((g) => g.id === activeGroupId);

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: balances = [] } = useQuery<Balance[]>({
    queryKey: ['balances', activeGroupId],
    queryFn: () => (activeGroupId ? settlementService.getBalances(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: suggestions = [] } = useQuery<SettlementSuggestion[]>({
    queryKey: ['settlement-suggestions', activeGroupId],
    queryFn: () => (activeGroupId ? settlementService.getSettlementSuggestions(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: settlements = [] } = useQuery<Settlement[]>({
    queryKey: ['settlements', activeGroupId],
    queryFn: () => (activeGroupId ? settlementService.getGroupSettlements(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  // Settlement modal state
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [modalFromId, setModalFromId] = useState<string | undefined>();
  const [modalToId, setModalToId] = useState<string | undefined>();
  const [modalAmount, setModalAmount] = useState<number | undefined>();

  const openSettleModal = (fromId?: string, toId?: string, amount?: number) => {
    setModalFromId(fromId);
    setModalToId(toId);
    setModalAmount(amount);
    setSettlementModalOpen(true);
  };

  const totalToSettlePaise = (Array.isArray(suggestions) ? suggestions : []).reduce(
    (s, t) => s + (t.amountPaise || 0),
    0
  );
  const settledCount = (Array.isArray(balances) ? balances : []).filter(
    (b) => b.netBalancePaise === 0
  ).length;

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

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">BALANCES, WITHOUT THE GUESSWORK</p>
          <h1 className="page-title">Settle up</h1>
          <p className="page-subtitle">
            Optimized settlement suggestions bring the remaining balances together with fewest transfers.
          </p>
        </div>
        <div className="heading-actions">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#85948f', fontSize: '10px', fontWeight: 700 }}>
            GROUP{' '}
            <select
              className="inline-select"
              value={activeGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button button-primary"
            onClick={() => openSettleModal()}
          >
            <Icon name="exchange" /> Record payment
          </button>
        </div>
      </div>

      {/* 3 Stat Cards */}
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
            {suggestions.length} transfers needed to clear all debts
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
            <span className="stat-label">Settlements recorded</span>
            <span className="stat-icon purple">
              <Icon name="check-circle" />
            </span>
          </div>
          <div className="stat-value">{settlements.length}</div>
          <div className="stat-foot">Historical completed transfers</div>
        </article>
      </section>

      {/* Two Column Section: Suggestions & Member Balances */}
      <div className="overview-main-grid section-gap">
        {/* Suggested Transfers */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Optimized suggestions</h2>
              <p className="card-description">
                Fewer transfers between members to settle all group debts
              </p>
            </div>
            <span className="pill pill-green">Backend Calculated</span>
          </div>
          <div className="card-body">
            {suggestions.length > 0 ? (
              <div className="settlement-list">
                {suggestions.map((s, idx) => (
                  <div key={idx} className="settlement-row" style={{ padding: '12px 0' }}>
                    <div className="settlement-avatars">
                      <span className="avatar avatar-sm">{computeInitials(s.fromName)}</span>
                      <span className="avatar avatar-sm">{computeInitials(s.toName)}</span>
                    </div>
                    <div className="settlement-person-copy">
                      <strong>
                        {s.fromName} <span style={{ fontWeight: 400, color: '#9ba7a4' }}>pays</span> {s.toName}
                      </strong>
                      <small>
                        {s.toUpiId ? `UPI: ${s.toUpiId}` : 'Direct payment'}
                      </small>
                    </div>
                    <div className="settlement-amount" style={{ textAlign: 'right' }}>
                      <strong style={{ display: 'block' }}>{formatCurrency(s.amountPaise)}</strong>
                      <button
                        className="button button-primary button-small"
                        style={{ marginTop: '4px' }}
                        onClick={() => openSettleModal(s.fromMemberId, s.toMemberId, s.amountPaise)}
                      >
                        Settle up
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Icon name="check-circle" />
                </div>
                <h3>All balances are settled</h3>
                <p>No remaining transfers are required in this group.</p>
              </div>
            )}
          </div>
        </section>

        {/* Member Net Balances */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Member positions</h2>
              <p className="card-description">Authoritative net balances from group ledger</p>
            </div>
          </div>
          <div className="card-body">
            {balances.map((b) => {
              const m = members.find((mem) => mem.id === b.memberId || mem.userId === b.userId);
              const name = b.memberName || m?.name || m?.displayName || 'Member';
              const isYou = b.userId === user?.id || m?.userId === user?.id;
              const net = b.netBalancePaise;

              return (
                <div key={b.memberId} className="member-row">
                  <span className="avatar avatar-sab">{computeInitials(name)}</span>
                  <div className="member-copy">
                    <strong>
                      {name} {isYou && <span style={{ color: '#99a8a3', fontWeight: 500 }}>(you)</span>}
                    </strong>
                    <small>
                      {net > 0 ? 'Should receive' : net < 0 ? 'Needs to pay' : 'All square'}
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
            })}
          </div>
        </section>
      </div>

      {/* Historical Settlements Section */}
      <section className="card section-gap" style={{ marginTop: '24px' }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Settlement history</h2>
            <p className="card-description">Payments previously recorded in this group</p>
          </div>
          <button className="button button-outline button-small" onClick={handleExportCsv}>
            <Icon name="download" /> Export settlements CSV
          </button>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {settlements.length > 0 ? (
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Paid by</th>
                  <th>Paid to</th>
                  <th>Date</th>
                  <th>Note</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {settlements.map((set) => {
                  const fromM = members.find((m) => m.id === set.paidByMemberId);
                  const toM = members.find((m) => m.id === set.paidToMemberId);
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
                        <small style={{ color: '#889893' }}>{set.note || '—'}</small>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatCurrency(set.amountPaise)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty-state" style={{ padding: '30px 15px' }}>
              <p>No settlements recorded yet in this group.</p>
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
        onClose={() => setSettlementModalOpen(false)}
      />
    </>
  );
};
