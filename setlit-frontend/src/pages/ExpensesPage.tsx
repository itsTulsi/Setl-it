import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { exportService } from '../lib/api/exportService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { LoadingBlock, ErrorRetryCard } from '../components/common/QueryState';
import { ExpenseModal } from '../components/modals/ExpenseModal';
import { ExpenseDetailModal } from '../components/modals/ExpenseDetailModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import {
  formatCurrency,
  formatDate,
  formatSplitMethodLabel,
  getCategoryIcon,
} from '../lib/formatters';
import { invalidateLedgerQueries } from '../lib/queryInvalidation';
import { Group, Expense } from '../types';

export const ExpensesPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [selectedGroupFilter, setSelectedGroupFilter] = useState(searchParams.get('groupId') || 'all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);
  const [deleteExpenseId, setDeleteExpenseId] = useState<string | null>(null);
  const [deleteExpenseGroupId, setDeleteExpenseGroupId] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get('q');
    const gid = searchParams.get('groupId');
    if (q !== null) setSearchQuery(q);
    if (gid !== null) setSelectedGroupFilter(gid);
  }, [searchParams]);

  const {
    data: groups = [],
    isLoading: groupsLoading,
    isError: groupsError,
    refetch: refetchGroups,
  } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const groupIdsKey = groups.map((g) => g.id).join(',');

  const {
    data: allExpenses = [],
    isLoading: expensesLoading,
    isError: expensesError,
    refetch: refetchExpenses,
  } = useQuery<Expense[]>({
    queryKey: ['all-expenses', groupIdsKey],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const results = await Promise.all(groups.map((g) => expenseService.getGroupExpenses(g.id)));
      return results.flat().sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''));
    },
    enabled: groups.length > 0,
  });

  const canModifyExpense = (exp: Expense): boolean => {
    const grp = groups.find((g) => g.id === exp.groupId);
    const isPrivileged = grp?.currentUserRole === 'OWNER' || grp?.currentUserRole === 'ADMIN';
    const isCreator = Boolean(user?.id && exp.createdById === user.id);
    const isPayer = Boolean(user?.id && exp.paidByUserId === user.id);
    return isPrivileged || isCreator || isPayer;
  };

  const getMySharePaise = (exp: Expense): number | null => {
    const match = (exp.shares || []).find((s) => s.userId === user?.id);
    return match ? match.sharePaise : null;
  };

  const filteredExpenses = allExpenses.filter((e) => {
    if (selectedGroupFilter !== 'all' && e.groupId !== selectedGroupFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.paidByName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPaise = filteredExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const myPaidPaise = filteredExpenses
    .filter((e) => (e.paidByUserId ?? e.createdById) === user?.id)
    .reduce((s, e) => s + (e.amountPaise || 0), 0);
  const myShareTotalPaise = filteredExpenses.reduce((s, e) => s + (getMySharePaise(e) ?? 0), 0);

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
      invalidateLedgerQueries(queryClient, deleteExpenseGroupId);
      showToast('Expense removed', 'Expense was removed from the ledger.', 'info');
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
            Every shared cost, who paid for it, and what each person owes.
          </p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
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

      <section className="stats-grid" style={{ marginBottom: '18px' }}>
        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Recorded expenses</span>
            <span className="stat-icon green">
              <Icon name="receipt" />
            </span>
          </div>
          <div className="stat-value">{filteredExpenses.length}</div>
          <div className="stat-foot">Across {groups.length} groups</div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Total group spend</span>
            <span className="stat-icon blue">
              <Icon name="wallet" />
            </span>
          </div>
          <div className="stat-value">{formatCurrency(totalPaise)}</div>
          <div className="stat-foot">Combined bill value</div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">You paid</span>
            <span className="stat-icon amber">
              <Icon name="arrow-up-right" />
            </span>
          </div>
          <div className="stat-value">{formatCurrency(myPaidPaise)}</div>
          <div className="stat-foot">Bills you covered upfront</div>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Your total share</span>
            <span className="stat-icon purple">
              <Icon name="layers" />
            </span>
          </div>
          <div className="stat-value">{formatCurrency(myShareTotalPaise)}</div>
          <div className="stat-foot">Your part across filtered expenses</div>
        </article>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">All expenses</h2>
            <p className="card-description">
              {searchQuery
                ? `Showing matches for "${searchQuery}"`
                : 'Click any expense to inspect individual shares or leave a comment.'}
            </p>
          </div>
          <div className="heading-actions">
            <input
              className="field"
              style={{ width: '190px', minHeight: '36px', padding: '6px 10px', fontSize: '12px' }}
              placeholder="Search description or payer…"
              aria-label="Filter expenses"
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
              type="button"
              className="button button-outline button-small"
              onClick={handleExportCsv}
            >
              <Icon name="download" /> Export CSV
            </button>
          </div>
        </div>

        <div className="card-body" style={{ padding: 0 }}>
          {groupsLoading || expensesLoading ? (
            <div style={{ padding: 20 }}>
              <LoadingBlock label="Loading expenses" />
            </div>
          ) : groupsError || expensesError ? (
            <ErrorRetryCard
              title="Couldn't load expenses"
              onRetry={() => {
                refetchGroups();
                refetchExpenses();
              }}
            />
          ) : filteredExpenses.length > 0 ? (
            <>
              <div className="expense-table-wrap desktop-only-table">
                <table className="table data-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th>Group</th>
                      <th>Date</th>
                      <th>Split</th>
                      <th>Your share</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                      <th style={{ width: '92px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpenses.map((exp) => {
                      const grp = groups.find((g) => g.id === exp.groupId);
                      const mySharePaise = getMySharePaise(exp);
                      const modifiable = canModifyExpense(exp);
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
                                {exp.paidByName && <small>Paid by {exp.paidByName}</small>}
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="pill pill-gray tag">{exp.category}</span>
                          </td>
                          <td>{grp?.name || 'Group'}</td>
                          <td>{formatDate(exp.expenseDate)}</td>
                          <td>{formatSplitMethodLabel(exp.splitMethod)}</td>
                          <td>
                            {mySharePaise != null ? (
                              <strong className="money-neutral">{formatCurrency(mySharePaise)}</strong>
                            ) : (
                              <span className="muted">Not included</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>
                            {formatCurrency(exp.amountPaise)}
                          </td>
                          <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                            {modifiable && (
                              <div className="table-actions" style={{ justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  className="icon-button"
                                  onClick={() => {
                                    setEditingExpense(exp);
                                    setExpenseModalOpen(true);
                                  }}
                                  title="Edit expense"
                                  aria-label={`Edit ${exp.description}`}
                                >
                                  <Icon name="edit" />
                                </button>
                                <button
                                  type="button"
                                  className="icon-button"
                                  onClick={() => {
                                    setDeleteExpenseId(exp.id);
                                    setDeleteExpenseGroupId(exp.groupId);
                                  }}
                                  title="Delete expense"
                                  aria-label={`Delete ${exp.description}`}
                                  style={{ color: '#c25042' }}
                                >
                                  <Icon name="trash" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mobile-expense-cards">
                {filteredExpenses.map((exp) => {
                  const grp = groups.find((g) => g.id === exp.groupId);
                  const mySharePaise = getMySharePaise(exp);
                  const modifiable = canModifyExpense(exp);
                  return (
                    <article
                      key={exp.id}
                      className="mobile-expense-card"
                      onClick={() => setDetailExpense(exp)}
                    >
                      <div className="mobile-expense-top">
                        <span className="expense-category-icon category-pill">
                          <Icon name={getCategoryIcon(exp.category)} />
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <strong>{exp.description}</strong>
                          <small>
                            {grp?.name || 'Group'} · {formatDate(exp.expenseDate)}
                          </small>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <strong>{formatCurrency(exp.amountPaise)}</strong>
                          {mySharePaise != null && (
                            <small>Your share: {formatCurrency(mySharePaise)}</small>
                          )}
                        </div>
                      </div>
                      <div className="mobile-expense-foot">
                        <span className="pill pill-gray">
                          {exp.category} · {formatSplitMethodLabel(exp.splitMethod)}
                        </span>
                        {modifiable && (
                          <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="button button-outline button-small"
                              onClick={() => {
                                setEditingExpense(exp);
                                setExpenseModalOpen(true);
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="button button-danger button-small"
                              onClick={() => {
                                setDeleteExpenseId(exp.id);
                                setDeleteExpenseGroupId(exp.groupId);
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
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

      <ExpenseDetailModal
        isOpen={!!detailExpense}
        expense={detailExpense}
        group={groups.find((g) => g.id === detailExpense?.groupId)}
        canModify={detailExpense ? canModifyExpense(detailExpense) : false}
        onEdit={(exp) => {
          setEditingExpense(exp);
          setExpenseModalOpen(true);
        }}
        onDelete={(exp) => {
          setDeleteExpenseId(exp.id);
          setDeleteExpenseGroupId(exp.groupId);
        }}
        onClose={() => setDetailExpense(null)}
      />

      <ConfirmModal
        isOpen={!!deleteExpenseId}
        title="Remove this expense?"
        description="This will remove the expense from the group ledger and recalculate balances."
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
