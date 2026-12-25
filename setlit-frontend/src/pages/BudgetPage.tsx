import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { budgetService } from '../lib/api/budgetService';
import { Icon } from '../components/common/Icon';
import { LoadingBlock, ErrorRetryCard } from '../components/common/QueryState';
import { BudgetModal } from '../components/modals/BudgetModal';
import { formatBudgetPeriodLabel, formatCurrency, getCategoryIcon, localIsoDate } from '../lib/formatters';
import { Group, Expense, GroupMember, BudgetPeriod } from '../types';

function filterExpensesForPeriod(expenses: Expense[], period?: BudgetPeriod): Expense[] {
  if (!period || period === 'TOTAL') return expenses;
  const now = new Date();
  if (period === 'WEEKLY') {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    const startIso = localIsoDate(start);
    return expenses.filter((e) => (e.expenseDate || '').slice(0, 10) >= startIso);
  }
  // MONTHLY: current calendar month YYYY-MM
  const monthPrefix = localIsoDate(now).slice(0, 7);
  return expenses.filter((e) => (e.expenseDate || '').slice(0, 7) === monthPrefix);
}

export const BudgetPage: React.FC = () => {
  const {
    data: groups = [],
    isLoading: groupsLoading,
    isError: groupsError,
    refetch: refetchGroups,
  } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState('');
  const activeGroupId =
    (selectedGroupId && groups.some((g) => g.id === selectedGroupId) ? selectedGroupId : '') ||
    groups[0]?.id ||
    '';
  const activeGroup = groups.find((g) => g.id === activeGroupId);

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const {
    data: expenses = [],
    isLoading: expensesLoading,
    isError: expensesError,
    refetch: refetchExpenses,
  } = useQuery<Expense[]>({
    queryKey: ['expenses', activeGroupId],
    queryFn: () => (activeGroupId ? expenseService.getGroupExpenses(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const {
    data: budget,
    isError: budgetError,
    refetch: refetchBudget,
  } = useQuery({
    queryKey: ['budget', activeGroupId],
    queryFn: () => (activeGroupId ? budgetService.getGroupBudget(activeGroupId) : Promise.resolve(null)),
    enabled: !!activeGroupId,
  });

  const scopedExpenses = filterExpensesForPeriod(expenses, budget?.period);
  const spendPaise = scopedExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const budgetPaise = budget?.amountPaise || 0;
  const pct = budgetPaise > 0 ? Math.round((spendPaise / budgetPaise) * 100) : 0;

  const byCategory: Record<string, number> = {};
  scopedExpenses.forEach((e) => {
    const cat = e.category || 'Other';
    byCategory[cat] = (byCategory[cat] || 0) + e.amountPaise;
  });

  const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const maxCatPaise = Math.max(1, ...categories.map((c) => c[1]));

  const avgExpense = scopedExpenses.length > 0 ? Math.round(spendPaise / scopedExpenses.length) : 0;
  const largestExpense =
    scopedExpenses.length > 0 ? Math.max(...scopedExpenses.map((e) => e.amountPaise)) : 0;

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
          <p className="page-eyebrow">SPEND WITH A LITTLE MORE CLARITY</p>
          <h1 className="page-title">Budget &amp; insights</h1>
          <p className="page-subtitle">
            Track group spending against your weekly, monthly, or total trip target.
          </p>
        </div>
        <div className="heading-actions">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#4c5f63', fontSize: '12px', fontWeight: 700 }}>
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
            type="button"
            className="button button-primary"
            disabled={!activeGroupId}
            onClick={() => setBudgetModalOpen(true)}
          >
            <Icon name="target" /> {budget ? 'Edit budget' : 'Set budget'}
          </button>
        </div>
      </div>

      {groupsLoading || expensesLoading ? (
        <section className="card" style={{ padding: 20 }}>
          <LoadingBlock label="Loading budget insights" />
        </section>
      ) : expensesError || budgetError ? (
        <section className="card">
          <ErrorRetryCard
            title="Couldn't load budget data"
            onRetry={() => {
              refetchExpenses();
              refetchBudget();
            }}
          />
        </section>
      ) : (
        <>
          <div className="budget-layout">
            <section className="card budget-main-card">
              <div className="budget-head">
                <div>
                  <p className="page-eyebrow">{activeGroup?.name || 'Your group'}</p>
                  <h2 className="card-title" style={{ fontSize: '16px' }}>
                    Budget check-in
                  </h2>
                  <p className="card-description">
                    {budgetPaise > 0
                      ? `${formatBudgetPeriodLabel(budget?.period)} spending compared with your target.`
                      : 'Set a target to track group spending.'}
                  </p>
                </div>
                <span className="stat-icon green">
                  <Icon name="target" />
                </span>
              </div>

              {budgetPaise > 0 ? (
                <>
                  <div className="budget-amount" style={{ margin: '14px 0' }}>
                    {formatCurrency(spendPaise)}{' '}
                    <small>of {formatCurrency(budgetPaise)} ({formatBudgetPeriodLabel(budget?.period)})</small>
                  </div>

                  <div className={`budget-meter ${pct >= 100 ? 'over' : pct >= 80 ? 'warning' : ''}`}>
                    <span style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>

                  <div className="budget-meter-labels" style={{ marginTop: '8px' }}>
                    <span>{pct}% used</span>
                    <span>{formatCurrency(Math.max(0, budgetPaise - spendPaise))} remaining</span>
                  </div>

                  <div className="settings-note" style={{ marginTop: '18px', marginBottom: 0 }}>
                    {pct >= 100 ? (
                      <>
                        <strong>Budget reached:</strong> spending is at or above this {formatBudgetPeriodLabel(budget?.period).toLowerCase()} target.
                      </>
                    ) : pct >= 80 ? (
                      <>
                        <strong>Getting close:</strong> the group has used {pct}% of this target.
                      </>
                    ) : (
                      <>
                        <strong>On track:</strong> this group has used {pct}% of its {formatBudgetPeriodLabel(budget?.period).toLowerCase()} target.
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <Icon name="target" />
                  </div>
                  <h3>No budget set for this group</h3>
                  <p>Choose a target amount to track this group’s shared spending.</p>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => setBudgetModalOpen(true)}
                  >
                    <Icon name="plus" /> Set a budget
                  </button>
                </div>
              )}
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Spend by category</h2>
                  <p className="card-description">Breakdown for the active period</p>
                </div>
                <span className="pill pill-gray">{categories.length} categories</span>
              </div>

              <div className="card-body">
                {categories.length > 0 ? (
                  categories.map(([catName, amount]) => {
                    const catPct = spendPaise > 0 ? Math.round((amount / spendPaise) * 100) : 0;
                    const barWidth = Math.max(2, (amount / maxCatPaise) * 100);

                    return (
                      <div key={catName} className="budget-category-row">
                        <span className="budget-category-icon">
                          <Icon name={getCategoryIcon(catName)} />
                        </span>
                        <div className="budget-category-copy">
                          <strong>{catName}</strong>
                          <small>{catPct}% of total</small>
                          <div className="budget-category-bar">
                            <span style={{ width: `${barWidth}%` }} />
                          </div>
                        </div>
                        <div className="budget-category-value">{formatCurrency(amount)}</div>
                      </div>
                    );
                  })
                ) : (
                  <p className="muted" style={{ fontSize: '12px' }}>
                    Once expenses are recorded in this period, your category breakdown appears here.
                  </p>
                )}
              </div>
            </section>
          </div>

          <div className="insight-grid section-gap">
            <article className="card insight-card">
              <div className="insight-label">Average expense</div>
              <div className="insight-value">{formatCurrency(avgExpense)}</div>
              <div className="insight-meta">Per expense in period</div>
            </article>

            <article className="card insight-card">
              <div className="insight-label">Largest expense</div>
              <div className="insight-value">{formatCurrency(largestExpense)}</div>
              <div className="insight-meta">Highest single entry</div>
            </article>

            <article className="card insight-card">
              <div className="insight-label">People in the group</div>
              <div className="insight-value">{members.length}</div>
              <div className="insight-meta">Active group members</div>
            </article>
          </div>
        </>
      )}

      <BudgetModal
        isOpen={budgetModalOpen}
        groupId={activeGroupId}
        groupName={activeGroup?.name || 'Group'}
        initialAmountPaise={budget?.amountPaise}
        initialPeriod={budget?.period}
        onClose={() => setBudgetModalOpen(false)}
      />
    </>
  );
};
