import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { budgetService } from '../lib/api/budgetService';
import { Icon } from '../components/common/Icon';
import { BudgetModal } from '../components/modals/BudgetModal';
import { formatCurrency, getCategoryIcon } from '../lib/formatters';
import { Group, Expense, GroupMember } from '../types';

export const BudgetPage: React.FC = () => {
  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState('');
  const activeGroupId = selectedGroupId || groups[0]?.id;
  const activeGroup = groups.find((g) => g.id === activeGroupId);

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const { data: expenses = [] } = useQuery<Expense[]>({
    queryKey: ['expenses', activeGroupId],
    queryFn: () => (activeGroupId ? expenseService.getGroupExpenses(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: budget } = useQuery({
    queryKey: ['budget', activeGroupId],
    queryFn: () => (activeGroupId ? budgetService.getGroupBudget(activeGroupId) : Promise.resolve(null)),
    enabled: !!activeGroupId,
  });

  const spendPaise = expenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const budgetPaise = budget?.amountPaise || 0;
  const pct = budgetPaise > 0 ? Math.round((spendPaise / budgetPaise) * 100) : 0;

  // Group by category
  const byCategory: Record<string, number> = {};
  expenses.forEach((e) => {
    const cat = e.category || 'Other';
    byCategory[cat] = (byCategory[cat] || 0) + e.amountPaise;
  });

  const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const maxCatPaise = Math.max(1, ...categories.map((c) => c[1]));

  const avgExpense = expenses.length > 0 ? Math.round(spendPaise / expenses.length) : 0;
  const largestExpense = expenses.length > 0 ? Math.max(...expenses.map((e) => e.amountPaise)) : 0;

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">SPEND WITH A LITTLE MORE CLARITY</p>
          <h1 className="page-title">Budget & insights</h1>
          <p className="page-subtitle">
            Group spending targets tracked in backend integer paise.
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
            onClick={() => setBudgetModalOpen(true)}
          >
            <Icon name="target" /> {budget ? 'Edit budget' : 'Set budget'}
          </button>
        </div>
      </div>

      <div className="budget-layout">
        {/* Main Budget Card */}
        <section className="card budget-main-card">
          <div className="budget-head">
            <div>
              <p className="page-eyebrow">{activeGroup?.name || 'Your group'}</p>
              <h2 className="card-title" style={{ fontSize: '16px' }}>
                Budget check-in
              </h2>
              <p className="card-description">
                {budgetPaise > 0
                  ? 'Recorded group expenses compared with your target.'
                  : 'Set a target to track spending.'}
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
                <small>of {formatCurrency(budgetPaise)} ({budget?.period})</small>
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
                    <strong>Budget reached:</strong> spending is at or above the group target.
                  </>
                ) : pct >= 80 ? (
                  <>
                    <strong>Getting close:</strong> the group has crossed 80% of its budget.
                  </>
                ) : (
                  <>
                    <strong>Room left:</strong> this group has used {pct}% of its target so far.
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
              <p>Choose a target amount to start tracking the group’s recorded spending.</p>
              <button
                className="button button-primary"
                onClick={() => setBudgetModalOpen(true)}
              >
                <Icon name="plus" /> Set a budget
              </button>
            </div>
          )}
        </section>

        {/* Spend by Category Card */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Spend by category</h2>
              <p className="card-description">Based on expenses recorded in this group.</p>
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
              <p className="muted" style={{ fontSize: '11px' }}>
                Once expenses are recorded, the category breakdown will appear here.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* 3 Insight Metric Cards */}
      <div className="insight-grid section-gap">
        <article className="card insight-card">
          <div className="insight-label">Average expense</div>
          <div className="insight-value">{formatCurrency(avgExpense)}</div>
          <div className="insight-meta">Per recorded expense</div>
        </article>

        <article className="card insight-card">
          <div className="insight-label">Largest expense</div>
          <div className="insight-value">{formatCurrency(largestExpense)}</div>
          <div className="insight-meta">Highest single entry</div>
        </article>

        <article className="card insight-card">
          <div className="insight-label">People in the group</div>
          <div className="insight-value">{members.length}</div>
          <div className="insight-meta">Selected group members</div>
        </article>
      </div>

      {budgetModalOpen && (
        <BudgetModal
          isOpen={budgetModalOpen}
          groupId={activeGroupId}
          groupName={activeGroup?.name || 'Group'}
          initialAmountPaise={budget?.amountPaise}
          initialPeriod={budget?.period}
          onClose={() => setBudgetModalOpen(false)}
        />
      )}
    </>
  );
};
