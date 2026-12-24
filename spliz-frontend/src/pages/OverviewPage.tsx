import React, { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { settlementService } from '../lib/api/settlementService';
import { useAuth } from '../hooks/useAuth';
import { Icon } from '../components/common/Icon';
import { CreateGroupModal } from '../components/modals/CreateGroupModal';
import { ExpenseModal } from '../components/modals/ExpenseModal';
import { formatCurrency, formatRupees, formatDate, computeInitials, getCategoryIcon } from '../lib/formatters';
import { Group, Expense, Balance, SettlementSuggestion } from '../types';

export const OverviewPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);

  const { data: groups = [], isLoading: groupsLoading } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  // Query expenses across all groups
  const { data: allExpenses = [] } = useQuery<Expense[]>({
    queryKey: ['all-recent-expenses', groups.map((g) => g.id)],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const expensePromises = groups.map((g) =>
        expenseService.getGroupExpenses(g.id).catch(() => [])
      );
      const results = await Promise.all(expensePromises);
      return results.flat().sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''));
    },
    enabled: groups.length > 0,
  });

  // Query balances across all groups
  const { data: allBalances = [] } = useQuery<{ groupId: string; balances: Balance[] }[]>({
    queryKey: ['all-group-balances', groups.map((g) => g.id)],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const promises = groups.map(async (g) => {
        const raw = await settlementService.getBalances(g.id).catch(() => []);
        const balances = Array.isArray(raw) ? raw : [];
        return { groupId: g.id, balances };
      });
      return Promise.all(promises);
    },
    enabled: groups.length > 0,
  });

  // Query settlement suggestions across all groups
  const { data: allSuggestions = [] } = useQuery<(SettlementSuggestion & { groupId: string })[]>({
    queryKey: ['all-settlement-suggestions', groups.map((g) => g.id)],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const promises = groups.map(async (g) => {
        const suggs = await settlementService.getSettlementSuggestions(g.id).catch(() => []);
        const list = Array.isArray(suggs) ? suggs : [];
        return list.map((s) => ({ ...s, groupId: g.id }));
      });
      const results = await Promise.all(promises);
      return results.flat();
    },
    enabled: groups.length > 0,
  });

  // Calculate totals
  const totalSpendPaise = (Array.isArray(allExpenses) ? allExpenses : []).reduce(
    (sum, e) => sum + (e.amountPaise || 0),
    0
  );

  // Calculate personal owed and owe
  let totalOwedPaise = 0;
  let totalOwePaise = 0;

  for (const item of allBalances) {
    const list = Array.isArray(item?.balances) ? item.balances : [];
    const myBalance = list.find((b) => b.userId === user?.id);
    if (myBalance) {
      if (myBalance.netBalancePaise > 0) {
        totalOwedPaise += myBalance.netBalancePaise;
      } else if (myBalance.netBalancePaise < 0) {
        totalOwePaise += Math.abs(myBalance.netBalancePaise);
      }
    }
  }

  // 7-day spending pulse chart
  const sevenDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = d.toISOString().slice(0, 10);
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
  const recentFiveExpenses = allExpenses.slice(0, 5);
  const topSuggestions = allSuggestions.slice(0, 4);

  const topStats = [
    {
      label: 'Total group spend',
      value: formatCurrency(totalSpendPaise),
      sub: `${allExpenses.length} recorded expenses`,
      icon: 'wallet',
      tone: 'green',
    },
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
      label: 'Active groups',
      value: String(groups.length),
      sub: `${groups.reduce((sum, g) => sum + (g.memberCount || 1), 0)} memberships`,
      icon: 'users',
      tone: 'purple',
    },
  ];

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">YOUR MONEY, AT A GLANCE</p>
          <h1 className="page-title">
            Welcome, {user?.name || user?.displayName || 'User'} <span style={{ color: '#1d9b72' }}>✳</span>
          </h1>
          <p className="page-subtitle">
            A tidy view of the shared costs, the little balances, and what still needs settling.
          </p>
        </div>
        <div className="heading-actions">
          <button
            className="button button-primary"
            onClick={() => setAddExpenseOpen(true)}
          >
            <Icon name="plus" /> Add expense
          </button>
          <button
            className="button button-outline"
            onClick={() => setCreateGroupOpen(true)}
          >
            <Icon name="users" /> Create group
          </button>
        </div>
      </div>

      <section className="welcome-band">
        <div className="welcome-copy">
          <h2>
            Shared plans. <span>Clear numbers.</span>
          </h2>
          <p>
            Your groups are in one place, backed by the Setl-it PostgreSQL database.
            <br />
            Pick up right where your people left off.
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
            <span>Here's your latest snapshot</span>
          </span>
        </div>
      </section>

      {/* Top 4 Stat Cards */}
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

      {/* Spending Pulse & Settle-up snapshot */}
      <div className="overview-main-grid section-gap">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Spending pulse</h2>
              <p className="card-description">Group expenses over the last seven days</p>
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
            <svg
              className="spend-chart"
              viewBox="0 0 390 190"
              role="img"
              aria-label="Bar chart of expenses by day"
            >
              <line x1="20" y1="25" x2="365" y2="25" stroke="#edf2ef" strokeDasharray="3 4" />
              <line x1="20" y1="67" x2="365" y2="67" stroke="#edf2ef" strokeDasharray="3 4" />
              <line x1="20" y1="109" x2="365" y2="109" stroke="#edf2ef" strokeDasharray="3 4" />
              <line x1="20" y1="151" x2="365" y2="151" stroke="#edf2ef" />
              {sevenDays.map((d, i) => {
                const x = 35 + i * 48;
                const h = Math.max(3, (d.total / maxSpend) * 126);
                const y = 151 - h;
                return (
                  <g key={i}>
                    <rect
                      x={x}
                      y={y}
                      width={22}
                      height={h}
                      rx={5}
                      fill={i === 6 ? '#1d9b72' : '#d7ece0'}
                    />
                    <text
                      x={x + 11}
                      y={174}
                      textAnchor="middle"
                      fill="#9aa8a2"
                      fontSize={9}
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
                <strong style={{ color: '#3d5b50' }}>
                  {formatCurrency(sevenDays.reduce((s, d) => s + d.total, 0))}
                </strong>{' '}
                this week
              </span>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Settle-up snapshot</h2>
              <p className="card-description">Calculated by the backend balance engine</p>
            </div>
            <button
              className="icon-button"
              onClick={() => navigate('/settlements')}
              aria-label="View settlement suggestions"
            >
              <Icon name="arrow-up-right" />
            </button>
          </div>
          <div className="card-body">
            <div className="settlement-summary">
              <div className="settle-total-row">
                <span className="settle-total-label">Suggested to settle</span>
                <span className="settle-total-amount">
                  {formatCurrency(topSuggestions.reduce((sum, t) => sum + t.amountPaise, 0))}
                </span>
              </div>
              <div className="settlement-list">
                {topSuggestions.length > 0 ? (
                  topSuggestions.map((t, idx) => {
                    const grp = groups.find((g) => g.id === t.groupId);
                    return (
                      <div key={idx} className="settlement-row">
                        <div className="settlement-avatars">
                          <span className="avatar avatar-sm">{computeInitials(t.fromName)}</span>
                          <span className="avatar avatar-sm">{computeInitials(t.toName)}</span>
                        </div>
                        <div className="settlement-person-copy">
                          <strong>
                            {t.fromName}{' '}
                            <span style={{ fontWeight: 400, color: '#9ba7a4' }}>to</span>{' '}
                            {t.toName}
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
                className="button button-outline"
                style={{ width: '100%', marginTop: '9px' }}
                onClick={() => navigate('/settlements')}
              >
                Review all balances <Icon name="arrow" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Your spaces & Recent expenses */}
      <div className="dashboard-bottom-grid section-gap">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Your spaces</h2>
              <p className="card-description">The groups that keep the plans moving</p>
            </div>
            <button className="text-link" onClick={() => navigate('/groups')}>
              See all groups <span>↗</span>
            </button>
          </div>
          <div className="card-body">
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
                      key={group.id}
                      className="group-mini-card"
                      onClick={() => navigate(`/groups/${group.id}`)}
                      style={{ textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', width: '100%' }}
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
                  No groups yet. Click Create Group to get started.
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent expenses</h2>
              <p className="card-description">The latest things your group has paid for</p>
            </div>
            <button className="text-link" onClick={() => navigate('/expenses')}>
              All expenses <span>↗</span>
            </button>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {recentFiveExpenses.length > 0 ? (
              <table className="data-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Group</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recentFiveExpenses.map((exp) => {
                    const grp = groups.find((g) => g.id === exp.groupId);
                    return (
                      <tr key={exp.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="category-pill">
                              <Icon name={getCategoryIcon(exp.category)} />
                            </span>
                            <strong>{exp.description}</strong>
                          </div>
                        </td>
                        <td>{grp?.name || 'Group'}</td>
                        <td>{formatDate(exp.expenseDate)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {formatCurrency(exp.amountPaise)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
      />

      <ExpenseModal
        isOpen={addExpenseOpen}
        onClose={() => setAddExpenseOpen(false)}
      />
    </>
  );
};
