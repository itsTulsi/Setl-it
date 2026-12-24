import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { exportService } from '../lib/api/exportService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { ExpenseModal } from '../components/modals/ExpenseModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { formatCurrency, formatDate, getCategoryIcon } from '../lib/formatters';
import { Group, Expense } from '../types';

export const ExpensesPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [selectedGroupFilter, setSelectedGroupFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deleteExpenseId, setDeleteExpenseId] = useState<string | null>(null);
  const [deleteExpenseGroupId, setDeleteExpenseGroupId] = useState<string | null>(null);

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const { data: allExpenses = [] } = useQuery<Expense[]>({
    queryKey: ['all-expenses', groups.map((g) => g.id)],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const promises = groups.map((g) =>
        expenseService.getGroupExpenses(g.id).catch(() => [])
      );
      const results = await Promise.all(promises);
      return results.flat().sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''));
    },
    enabled: groups.length > 0,
  });

  // Filtered expenses
  const filteredExpenses = allExpenses.filter((e) => {
    if (selectedGroupFilter !== 'all' && e.groupId !== selectedGroupFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const descMatch = e.description.toLowerCase().includes(q);
      const catMatch = e.category.toLowerCase().includes(q);
      return descMatch || catMatch;
    }
    return true;
  });

  const totalPaise = allExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const myPaidPaise = allExpenses
    .filter((e) => (e.paidByUserId ?? e.createdById) === user?.id)
    .reduce((s, e) => s + (e.amountPaise || 0), 0);
  const categoriesCount = new Set(allExpenses.map((e) => e.category)).size;

  const handleExportCsv = async () => {
    const targetGroupId = selectedGroupFilter !== 'all' ? selectedGroupFilter : groups[0]?.id;
    if (!targetGroupId) {
      showToast('Export', 'Please select a group first to export CSV.', 'warn');
      return;
    }
    try {
      const csv = await exportService.exportGroupExpensesCsv(targetGroupId);
      const grp = groups.find((g) => g.id === targetGroupId);
      exportService.downloadCsv(csv, `${grp?.name || 'group'}-expenses.csv`);
      showToast('Export successful', 'CSV file downloaded.', 'success');
    } catch (err: any) {
      showToast('Export failed', err?.message || 'Could not export CSV', 'error');
    }
  };

  const handleDeleteExpense = async () => {
    if (!deleteExpenseId || !deleteExpenseGroupId) return;
    try {
      await expenseService.deleteExpense(deleteExpenseGroupId, deleteExpenseId);
      queryClient.invalidateQueries({ queryKey: ['expenses', deleteExpenseGroupId] });
      queryClient.invalidateQueries({ queryKey: ['all-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['balances', deleteExpenseGroupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      showToast('Expense removed', 'Expense was permanently deleted.', 'info');
      setDeleteExpenseId(null);
      setDeleteExpenseGroupId(null);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to remove expense', 'error');
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">THE LEDGER</p>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">
            Every shared cost, with the person who paid and the people included.
          </p>
        </div>
        <div className="heading-actions">
          <button
            className="button button-primary"
            onClick={() => {
              setEditingExpense(null);
              setExpenseModalOpen(true);
            }}
          >
            <Icon name="plus" /> Add expense
          </button>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <section className="stats-grid" style={{ marginBottom: '18px' }}>
        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Recorded expenses</span>
            <span className="stat-icon green">
              <Icon name="receipt" />
            </span>
          </div>
          <div className="stat-value">{allExpenses.length}</div>
          <div className="stat-foot">Across {groups.length} groups</div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Total amount</span>
            <span className="stat-icon blue">
              <Icon name="wallet" />
            </span>
          </div>
          <div className="stat-value">{formatCurrency(totalPaise)}</div>
          <div className="stat-foot">Stored in integer paise</div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Your payments</span>
            <span className="stat-icon amber">
              <Icon name="arrow-up-right" />
            </span>
          </div>
          <div className="stat-value">{formatCurrency(myPaidPaise)}</div>
          <div className="stat-foot">Expenses you created / paid</div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Categories</span>
            <span className="stat-icon purple">
              <Icon name="layers" />
            </span>
          </div>
          <div className="stat-value">{categoriesCount}</div>
          <div className="stat-foot">Types of shared costs</div>
        </article>
      </section>

      {/* Main Expenses Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">All expenses</h2>
            <p className="card-description">
              {searchQuery
                ? `Search results for "${searchQuery}"`
                : 'Search, review, edit, or remove a recorded expense.'}
            </p>
          </div>
          <div className="heading-actions" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              className="field"
              style={{ width: '180px', padding: '6px 10px', fontSize: '11px' }}
              placeholder="Search expenses…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="inline-select"
              value={selectedGroupFilter}
              onChange={(e) => setSelectedGroupFilter(e.target.value)}
              aria-label="Filter by group"
            >
              <option value="all">All groups</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.name}
                </option>
              ))}
            </select>
            <button
              className="button button-outline button-small"
              onClick={handleExportCsv}
            >
              <Icon name="download" /> Export CSV
            </button>
          </div>
        </div>

        <div className="card-body" style={{ padding: 0 }}>
          {filteredExpenses.length > 0 ? (
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Group</th>
                  <th>Date</th>
                  <th>Method</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ width: '60px' }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.map((exp) => {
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
                      <td>
                        <span className="tag">{exp.category}</span>
                      </td>
                      <td>{grp?.name || 'Group'}</td>
                      <td>{formatDate(exp.expenseDate)}</td>
                      <td>
                        <small style={{ color: '#889893' }}>{exp.splitMethod}</small>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatCurrency(exp.amountPaise)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="icon-button"
                          onClick={() => {
                            setEditingExpense(exp);
                            setExpenseModalOpen(true);
                          }}
                          title="Edit expense"
                        >
                          <Icon name="edit" />
                        </button>
                        <button
                          className="icon-button"
                          onClick={() => {
                            setDeleteExpenseId(exp.id);
                            setDeleteExpenseGroupId(exp.groupId);
                          }}
                          title="Delete expense"
                          style={{ color: '#c25042', marginLeft: '4px' }}
                        >
                          <Icon name="trash" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty-state" style={{ padding: '40px 15px' }}>
              <div className="empty-state-icon">
                <Icon name="receipt" />
              </div>
              <h3>No expenses found</h3>
              <p>
                {searchQuery || selectedGroupFilter !== 'all'
                  ? 'Try adjusting your search or group filter.'
                  : 'Add an expense to start building your ledger.'}
              </p>
            </div>
          )}
        </div>
      </section>

      <ExpenseModal
        isOpen={expenseModalOpen}
        groupId={editingExpense?.groupId || (selectedGroupFilter !== 'all' ? selectedGroupFilter : undefined)}
        expense={editingExpense}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
      />

      <ConfirmModal
        isOpen={!!deleteExpenseId}
        title="Remove this expense?"
        description="This will permanently remove the expense from the group ledger and recalculate balances."
        confirmText="Remove expense"
        isDanger
        onConfirm={handleDeleteExpense}
        onClose={() => {
          setDeleteExpenseId(null);
          setDeleteExpenseGroupId(null);
        }}
      />
    </>
  );
};
