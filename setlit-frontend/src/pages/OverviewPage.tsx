import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { settlementService } from '../lib/api/settlementService';
import { friendService } from '../lib/api/friendService';
import { useAuth } from '../hooks/useAuth';
import { Icon } from '../components/common/Icon';
import { LoadingBlock, ErrorRetryCard } from '../components/common/QueryState';
import { CreateGroupModal } from '../components/modals/CreateGroupModal';
import { ExpenseModal } from '../components/modals/ExpenseModal';
import { ExpenseDetailModal } from '../components/modals/ExpenseDetailModal';
import {
  formatCurrency,
  formatDate,
  computeInitials,
  getCategoryIcon,
  getAvatarToneClass,
  localIsoDate,
} from '../lib/formatters';
import { Group, Expense, Balance, SettlementSuggestion, Friend } from '../types';

export const OverviewPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);

  const {
    data: groups = [],
    isLoading: groupsLoading,
    isError: groupsError,
    refetch: refetchGroups,
  } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const { data: friends = [] } = useQuery<Friend[]>({
    queryKey: ['friends'],
    queryFn: () => friendService.getFriends(),
  });

  const groupIdsKey = groups.map((g) => g.id).join(',');

  const {
    data: allExpenses = [],
    isLoading: expensesLoading,
    isError: expensesError,
    refetch: refetchExpenses,
  } = useQuery<Expense[]>({
    queryKey: ['all-recent-expenses', groupIdsKey],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const results = await Promise.all(groups.map((g) => expenseService.getGroupExpenses(g.id)));
      return results.flat().sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''));
    },
    enabled: groups.length > 0,
  });

  const {
    data: allBalances = [],
    isLoading: balancesLoading,
    isError: balancesError,
    refetch: refetchBalances,
  } = useQuery<{ groupId: string; balances: Balance[] }[]>({
    queryKey: ['all-group-balances', groupIdsKey],
    queryFn: async () => {
      if (groups.length === 0) return [];
      return Promise.all(
        groups.map(async (g) => {
          const raw = await settlementService.getBalances(g.id);
          return { groupId: g.id, balances: Array.isArray(raw) ? raw : [] };
        })
      );
    },
    enabled: groups.length > 0,
  });

  const {
    data: allSuggestions = [],
    isLoading: suggestionsLoading,
    isError: suggestionsError,
    refetch: refetchSuggestions,
  } = useQuery<(SettlementSuggestion & { groupId: string })[]>({
    queryKey: ['all-settlement-suggestions', groupIdsKey],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const results = await Promise.all(
        groups.map(async (g) => {
          const list = await settlementService.getSettlementSuggestions(g.id);
          return (Array.isArray(list) ? list : []).map((s) => ({ ...s, groupId: g.id }));
        })
      );
      return results.flat();
    },
    enabled: groups.length > 0,
  });

  const totalSpendPaise = allExpenses.reduce((sum, e) => sum + (e.amountPaise || 0), 0);

  let totalOwedPaise = 0;
  let totalOwePaise = 0;
  for (const item of allBalances) {
    const myBalance = item.balances.find((b) => b.userId === user?.id);
    if (myBalance) {
      if (myBalance.netBalancePaise > 0) totalOwedPaise += myBalance.netBalancePaise;
      else if (myBalance.netBalancePaise < 0) totalOwePaise += Math.abs(myBalance.netBalancePaise);
    }
  }
  const overallNetPaise = totalOwedPaise - totalOwePaise;

  // Put user's own settlements first
  const sortedSuggestions = [...allSuggestions].sort((a, b) => {
    const aMine = a.fromUserId === user?.id || a.toUserId === user?.id ? 0 : 1;
    const bMine = b.fromUserId === user?.id || b.toUserId === user?.id ? 0 : 1;
    return aMine - bMine || b.amountPaise - a.amountPaise;
  });

  const totalToSettleAllPaise = allSuggestions.reduce((sum, t) => sum + t.amountPaise, 0);
  const topSuggestions = sortedSuggestions.slice(0, 4);
  const recentFiveExpenses = allExpenses.slice(0, 5);

  const sevenDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = localIsoDate(d);
    const dayTotal = allExpenses
      .filter((e) => (e.expenseDate || '').slice(0, 10) === iso)
      .reduce((s, e) => s + (e.amountPaise || 0), 0);
    return {
      iso,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      total: dayTotal,
    };
  });
  const maxSpend = Math.max(1, ...sevenDays.map((d) => d.total));

  const retryAll = () => {
    refetchGroups();
    refetchExpenses();
    refetchBalances();
    refetchSuggestions();
  };

  if (groupsError) {
    return (
      <section className="card">
        <ErrorRetryCard title="Couldn't load your workspace" onRetry={retryAll} />
      </section>
    );
  }

  const showOnboarding = !groupsLoading && (groups.length === 0 || allExpenses.length === 0);

  const topStats = [
    {
      label: 'You are owed',
      value: formatCurrency(totalOwedPaise),
      sub: totalOwedPaise > 0 ? 'Waiting to come back to you' : 'Nothing outstanding',
      icon: 'arrow-down-left',
      tone: 'blue',
      moneyClass: 'money-positive',
    },
    {
      label: 'You owe',
      value: formatCurrency(totalOwePaise),
      sub: totalOwePaise > 0 ? 'Ready when you are' : 'No pending amount',
      icon: 'arrow-up-right',
      tone: 'amber',
      moneyClass: 'money-negative',
    },
    {
      label: 'Total group spend',
      value: formatCurrency(totalSpendPaise),
      sub: `${allExpenses.length} recorded expenses`,
      icon: 'wallet',
      tone: 'green',
    },
    {
      label: 'Active groups',
      value: String(groups.length),
      sub: `${friends.length} friends connected`,
      icon: 'groups',
      tone: 'purple',
    },
  ];

  const getMyShare = (exp: Expense) => {
    const myShare = (exp.shares || []).find((s) => s.userId === user?.id);
    return myShare ? myShare.sharePaise : null;
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">YOUR MONEY, AT A GLANCE</p>
          <h1 className="page-title">
            {overallNetPaise > 0 ? (
              <>You’re ahead by <span className="money-positive">{formatCurrency(overallNetPaise)}</span></>
            ) : overallNetPaise < 0 ? (
              <>You owe <span className="money-negative">{formatCurrency(Math.abs(overallNetPaise))}</span> overall</>
            ) : (
              <>Welcome, {user?.name || user?.displayName || 'there'}</>
            )}
          </h1>
          <p className="page-subtitle">
            Track shared costs, see each person’s fair share, and settle balances quickly.
          </p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={() => setAddExpenseOpen(true)}
          >
            <Icon name="plus" /> Add expense
          </button>
          <button
            type="button"
            className="button button-outline"
            onClick={() => setCreateGroupOpen(true)}
          >
            <Icon name="groups" /> Create group
          </button>
        </div>
      </div>

      {showOnboarding && (
        <section className="card onboarding-guide" style={{ marginBottom: 18 }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Getting started with Setl-it</h2>
              <p className="card-description">Three quick steps to split your first bill</p>
            </div>
          </div>
          <div className="card-body">
            <div className="onboarding-steps">
              <div className={`onboarding-step ${groups.length > 0 ? 'done' : ''}`}>
                <span className="step-badge">{groups.length > 0 ? '✓' : '1'}</span>
                <div>
                  <strong>Create a group</strong>
                  <p>Make a space for a trip, flat, or regular lunch crew.</p>
                </div>
                {groups.length === 0 && (
                  <button type="button" className="button button-outline button-small" onClick={() => setCreateGroupOpen(true)}>
                    Create group
                  </button>
                )}
              </div>
              <div className={`onboarding-step ${friends.length > 0 ? 'done' : ''}`}>
                <span className="step-badge">{friends.length > 0 ? '✓' : '2'}</span>
                <div>
                  <strong>Invite your friends</strong>
                  <p>Find friends, scan their QR, or share a group invite link.</p>
                </div>
                <button type="button" className="button button-outline button-small" onClick={() => navigate('/friends')}>
                  Invite friends
                </button>
              </div>
              <div className={`onboarding-step ${allExpenses.length > 0 ? 'done' : ''}`}>
                <span className="step-badge">{allExpenses.length > 0 ? '✓' : '3'}</span>
                <div>
                  <strong>Add your first expense</strong>
                  <p>Split equally, by exact rupee amounts, percentages, or shares.</p>
                </div>
                {groups.length > 0 && (
                  <button type="button" className="button button-primary button-small" onClick={() => setAddExpenseOpen(true)}>
                    Add expense
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="welcome-band">
        <div className="welcome-copy">
          <h2>
            Shared plans. <span>Clear numbers.</span>
          </h2>
          <p>
            All your group expenses, splits, and settlements organized in one place.
            <br />
            Pick up right where your friends left off.
          </p>
        </div>
        <div className="welcome-meta">
          <span className="date-icon">
            <Icon name="calendar" />
          </span>
          <span>
            <strong>
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </strong>
            <span>Your latest snapshot</span>
          </span>
        </div>
      </section>

      <section className="stats-grid">
        {topStats.map((stat, idx) => (
          <article key={idx} className="card stat-card">
            <div className="stat-top">
              <span className="stat-label">{stat.label}</span>
              <span className={`stat-icon ${stat.tone}`}>
                <Icon name={stat.icon} />
              </span>
            </div>
            <div className={`stat-value ${stat.moneyClass || ''}`}>{stat.value}</div>
            <div className="stat-foot">
              <span>{stat.sub}</span>
            </div>
          </article>
        ))}
      </section>

      <div className="overview-main-grid section-gap">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Spending pulse</h2>
              <p className="card-description">Shared expenses over the last 7 days</p>
            </div>
            <div className="chart-legend">
              <span>
                <i className="legend-swatch" style={{ background: '#d7ece0' }} /> Earlier
              </span>
              <span>
                <i className="legend-swatch" style={{ background: '#1d9b72' }} /> Today
              </span>
            </div>
          </div>
          <div className="card-body">
            {expensesLoading ? (
              <LoadingBlock label="Loading spending chart" />
            ) : expensesError ? (
              <ErrorRetryCard title="Couldn't load spending" onRetry={refetchExpenses} />
            ) : (
              <>
                <svg
                  className="spend-chart"
                  viewBox="0 0 390 198"
                  role="img"
                  aria-label="Bar chart of expenses by day"
                >
                  <line x1="20" y1="30" x2="365" y2="30" stroke="#edf2ef" strokeDasharray="3 4" />
                  <line x1="20" y1="72" x2="365" y2="72" stroke="#edf2ef" strokeDasharray="3 4" />
                  <line x1="20" y1="114" x2="365" y2="114" stroke="#edf2ef" strokeDasharray="3 4" />
                  <line x1="20" y1="156" x2="365" y2="156" stroke="#edf2ef" />
                  {sevenDays.map((d, i) => {
                    const x = 35 + i * 48;
                    const h = Math.max(4, (d.total / maxSpend) * 114);
                    const y = 156 - h;
                    const shortAmt =
                      d.total > 0
                        ? d.total >= 100000
                          ? `₹${(d.total / 100000).toFixed(1)}k`
                          : `₹${Math.round(d.total / 100)}`
                        : '';
                    return (
                      <g key={d.iso}>
                        {shortAmt && (
                          <text
                            x={x + 11}
                            y={y - 5}
                            textAnchor="middle"
                            fill="#41585c"
                            fontSize={9}
                            fontWeight={700}
                          >
                            {shortAmt}
                          </text>
                        )}
                        <rect
                          x={x}
                          y={y}
                          width={22}
                          height={h}
                          rx={5}
                          fill={i === 6 ? '#1d9b72' : '#cbe6d6'}
                        />
                        <text
                          x={x + 11}
                          y={178}
                          textAnchor="middle"
                          fill="#5b6f72"
                          fontSize={10}
                          fontWeight={600}
                        >
                          {d.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <div className="chart-caption-row">
                  <span>Daily shared spend</span>
                  <span>
                    <strong style={{ color: '#2b454a' }}>
                      {formatCurrency(sevenDays.reduce((s, d) => s + d.total, 0))}
                    </strong>{' '}
                    last 7 days
                  </span>
                </div>
              </>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Settle-up snapshot</h2>
              <p className="card-description">Fewest transfers to square everything</p>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => navigate('/settlements')}
              aria-label="View all settlement suggestions"
            >
              <Icon name="arrow-up-right" />
            </button>
          </div>
          <div className="card-body">
            {suggestionsLoading || balancesLoading ? (
              <LoadingBlock label="Loading settlement snapshot" />
            ) : suggestionsError || balancesError ? (
              <ErrorRetryCard title="Couldn't load balances" onRetry={retryAll} />
            ) : (
              <div className="settlement-summary">
                <div className="settle-total-row">
                  <span className="settle-total-label">
                    Total to settle ({allSuggestions.length}{' '}
                    {allSuggestions.length === 1 ? 'transfer' : 'transfers'})
                  </span>
                  <span className="settle-total-amount">
                    {formatCurrency(totalToSettleAllPaise)}
                  </span>
                </div>
                <div className="settlement-list">
                  {topSuggestions.length > 0 ? (
                    topSuggestions.map((t, idx) => {
                      const grp = groups.find((g) => g.id === t.groupId);
                      const isYouPaying = t.fromUserId === user?.id;
                      const isYouGetting = t.toUserId === user?.id;
                      return (
                        <div key={idx} className="settlement-row">
                          <div className="settlement-avatars">
                            <span className={`avatar avatar-sm ${getAvatarToneClass(t.fromMemberId)}`}>
                              {computeInitials(t.fromName)}
                            </span>
                            <span className={`avatar avatar-sm ${getAvatarToneClass(t.toMemberId)}`}>
                              {computeInitials(t.toName)}
                            </span>
                          </div>
                          <div className="settlement-person-copy">
                            <strong>
                              {isYouPaying ? 'You' : t.fromName}{' '}
                              <span style={{ fontWeight: 400, color: '#5b6f72' }}>pay</span>{' '}
                              {isYouGetting ? 'you' : t.toName}
                            </strong>
                            <small>{grp?.name || 'Group'}</small>
                          </div>
                          <div className="settlement-amount">
                            {formatCurrency(t.amountPaise)}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="empty-state" style={{ padding: '20px 10px' }}>
                      <h3>Nothing to settle</h3>
                      <p>Everyone's balance is currently clear.</p>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="button button-outline"
                  style={{ width: '100%', marginTop: '9px' }}
                  onClick={() => navigate('/settlements')}
                >
                  Review all balances <Icon name="arrow" />
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="dashboard-bottom-grid section-gap">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Your spaces</h2>
              <p className="card-description">Groups you share expenses with</p>
            </div>
            <button type="button" className="text-link" onClick={() => navigate('/groups')}>
              See all groups <span>↗</span>
            </button>
          </div>
          <div className="card-body">
            {groupsLoading ? (
              <LoadingBlock label="Loading groups" />
            ) : (
              <div className="group-mini-grid">
                {groups.length > 0 ? (
                  groups.slice(0, 4).map((group) => {
                    const groupExpenses = allExpenses.filter((e) => e.groupId === group.id);
                    const groupTotalSpend = groupExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
                    const groupBalanceItem = allBalances.find((b) => b.groupId === group.id);
                    const myBal = groupBalanceItem?.balances.find((b) => b.userId === user?.id);
                    const netPaise = myBal?.netBalancePaise || 0;

                    return (
                      <button
                        type="button"
                        key={group.id}
                        className="group-mini-card"
                        onClick={() => navigate(`/groups/${group.id}`)}
                      >
                        <div className="group-mini-head">
                          <span className="group-emoji" style={{ background: '#e5f4eb' }}>
                            {group.emoji}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div className="group-mini-name">{group.name}</div>
                            <div className="group-mini-members">
                              {group.memberCount || 1} members · {groupExpenses.length} expenses
                            </div>
                          </div>
                        </div>
                        <div className="group-mini-bottom">
                          <div>
                            <small>Group spend</small>
                            <strong>{formatCurrency(groupTotalSpend)}</strong>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <small>Your balance</small>
                            <strong
                              className={
                                netPaise > 0
                                  ? 'money-positive'
                                  : netPaise < 0
                                  ? 'money-negative'
                                  : ''
                              }
                            >
                              {netPaise > 0 ? '+' : netPaise < 0 ? '−' : ''}
                              {formatCurrency(Math.abs(netPaise))}
                            </strong>
                          </div>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <p className="muted" style={{ padding: '15px' }}>
                    No groups yet. Click Create group to get started.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent expenses</h2>
              <p className="card-description">The latest shared purchases</p>
            </div>
            <button type="button" className="text-link" onClick={() => navigate('/expenses')}>
              All expenses <span>↗</span>
            </button>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {expensesLoading ? (
              <div style={{ padding: 20 }}>
                <LoadingBlock label="Loading recent expenses" />
              </div>
            ) : expensesError ? (
              <ErrorRetryCard title="Couldn't load expenses" onRetry={refetchExpenses} />
            ) : recentFiveExpenses.length > 0 ? (
              <div className="expense-table-wrap">
                <table className="table data-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Your share</th>
                      <th>Date</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentFiveExpenses.map((exp) => {
                      const grp = groups.find((g) => g.id === exp.groupId);
                      const mySharePaise = getMyShare(exp);
                      return (
                        <tr
                          key={exp.id}
                          onClick={() => setDetailExpense(exp)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <div className="expense-name-cell">
                              <span className="expense-category-icon category-pill">
                                <Icon name={getCategoryIcon(exp.category)} />
                              </span>
                              <div>
                                <strong>{exp.description}</strong>
                                <small>{grp?.name || 'Group'}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            {mySharePaise != null ? (
                              <span className="money-neutral">{formatCurrency(mySharePaise)}</span>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                          <td>{formatDate(exp.expenseDate)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>
                            {formatCurrency(exp.amountPaise)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state" style={{ padding: '30px 15px' }}>
                <div className="empty-state-icon">
                  <Icon name="receipt" />
                </div>
                <h3>No expenses recorded yet</h3>
                <p>Add an expense to start tracking group spending.</p>
              </div>
            )}
          </div>
        </section>
      </div>

      <CreateGroupModal
        isOpen={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onSuccess={(newId) => {
          queryClient.invalidateQueries({ queryKey: ['groups'] });
          navigate(`/groups/${newId}`);
        }}
      />

      <ExpenseModal
        isOpen={addExpenseOpen}
        onClose={() => setAddExpenseOpen(false)}
      />

      <ExpenseDetailModal
        isOpen={!!detailExpense}
        expense={detailExpense}
        group={groups.find((g) => g.id === detailExpense?.groupId)}
        onClose={() => setDetailExpense(null)}
      />
    </>
  );
};
