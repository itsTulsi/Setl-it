import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { settlementService } from '../lib/api/settlementService';
import { budgetService } from '../lib/api/budgetService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { CreateGroupModal } from '../components/modals/CreateGroupModal';
import { AddMemberModal } from '../components/modals/AddMemberModal';
import { ExpenseModal } from '../components/modals/ExpenseModal';
import { BudgetModal } from '../components/modals/BudgetModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import {
  formatCurrency,
  formatDate,
  computeInitials,
  getCategoryIcon,
} from '../lib/formatters';
import { Group, GroupMember, Expense, Balance, GroupInvitation } from '../types';

export const GroupsPage: React.FC = () => {
  const { groupId } = useParams<{ groupId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  // Confirmation modal states
  const [deleteExpenseId, setDeleteExpenseId] = useState<string | null>(null);
  const [removeMemberId, setRemoveMemberId] = useState<string | null>(null);
  const [archiveGroupConfirm, setArchiveGroupConfirm] = useState(false);

  // Group settings panel toggle
  const [showSettings, setShowSettings] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editEmoji, setEditEmoji] = useState('👥');

  const { data: groups = [], isLoading: groupsLoading } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const activeGroup = groups.find((g) => g.id === groupId);

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', groupId],
    queryFn: () => (groupId ? groupService.getMembers(groupId) : Promise.resolve([])),
    enabled: !!groupId,
  });

  const { data: expenses = [] } = useQuery<Expense[]>({
    queryKey: ['expenses', groupId],
    queryFn: () => (groupId ? expenseService.getGroupExpenses(groupId) : Promise.resolve([])),
    enabled: !!groupId,
  });

  const { data: balances = [] } = useQuery<Balance[]>({
    queryKey: ['balances', groupId],
    queryFn: () => (groupId ? settlementService.getBalances(groupId) : Promise.resolve([])),
    enabled: !!groupId,
  });

  const { data: budget } = useQuery({
    queryKey: ['budget', groupId],
    queryFn: () => (groupId ? budgetService.getGroupBudget(groupId) : Promise.resolve(null)),
    enabled: !!groupId,
  });

  const { data: invitations = [] } = useQuery<GroupInvitation[]>({
    queryKey: ['group-invitations', groupId],
    queryFn: () => (groupId ? groupService.getGroupInvitations(groupId).catch(() => []) : Promise.resolve([])),
    enabled: !!groupId,
  });

  const totalSpendPaise = (Array.isArray(expenses) ? expenses : []).reduce(
    (s, e) => s + (e.amountPaise || 0),
    0
  );
  const myBalance = (Array.isArray(balances) ? balances : []).find((b) => b.userId === user?.id);
  const netPaise = myBalance?.netBalancePaise || 0;

  const isOwner = activeGroup?.currentUserRole === 'OWNER';
  const isAdminOrOwner = isOwner || activeGroup?.currentUserRole === 'ADMIN';

  const handleDeleteExpense = async () => {
    if (!groupId || !deleteExpenseId) return;
    try {
      await expenseService.deleteExpense(groupId, deleteExpenseId);
      queryClient.invalidateQueries({ queryKey: ['expenses', groupId] });
      queryClient.invalidateQueries({ queryKey: ['balances', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      showToast('Expense removed', 'The expense was permanently deleted.', 'info');
      setDeleteExpenseId(null);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to remove expense', 'error');
    }
  };

  const handleRemoveMember = async () => {
    if (!groupId || !removeMemberId) return;
    try {
      await groupService.removeMember(groupId, removeMemberId);
      queryClient.invalidateQueries({ queryKey: ['group-members', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      showToast('Member removed', 'Member was removed from this group.', 'info');
      setRemoveMemberId(null);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to remove member', 'error');
    }
  };

  const handleArchiveGroup = async () => {
    if (!groupId) return;
    try {
      await groupService.archiveGroup(groupId);
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      showToast('Group archived', 'Group was successfully archived.', 'info');
      setArchiveGroupConfirm(false);
      navigate('/groups');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to archive group', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId || !editName.trim()) return;
    try {
      await groupService.updateGroup(groupId, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        emoji: editEmoji,
      });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      showToast('Group updated', 'Group settings saved.', 'success');
      setShowSettings(false);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to update group', 'error');
    }
  };

  // If no group is selected, show list of all groups
  if (!groupId) {
    return (
      <>
        <div className="page-heading">
          <div>
            <p className="page-eyebrow">ALL TOGETHER NOW</p>
            <h1 className="page-title">Your groups</h1>
            <p className="page-subtitle">
              A place for every trip, flat, project, and spontaneous plan.
            </p>
          </div>
          <div className="heading-actions">
            <button
              className="button button-primary"
              onClick={() => setCreateGroupOpen(true)}
            >
              <Icon name="plus" /> New group
            </button>
          </div>
        </div>

        <div className="group-grid">
          {groups.map((group) => {
            return (
              <article
                key={group.id}
                className="card group-card"
                onClick={() => navigate(`/groups/${group.id}`)}
                role="button"
                tabIndex={0}
                style={{ cursor: 'pointer' }}
              >
                <div className="group-card-top">
                  <div className="group-card-title-wrap">
                    <span className="group-emoji" style={{ background: '#e5f4eb' }}>
                      {group.emoji}
                    </span>
                    <div>
                      <h3>{group.name}</h3>
                      <div className="group-card-subtitle">
                        {group.memberCount || 1} members · {group.currentUserRole || 'MEMBER'}
                      </div>
                    </div>
                  </div>
                  <Icon name="more-horizontal" style={{ color: '#a0aca8' }} />
                </div>
                <p className="group-card-desc">
                  {group.description || 'A shared space for the expenses that belong together.'}
                </p>
                <div className="group-card-members" style={{ marginTop: 'auto' }}>
                  <span style={{ fontSize: '11px', color: '#95a39d' }}>
                    Started {formatDate(group.createdAt)}
                  </span>
                  <span className="group-open-label">
                    Open group <Icon name="arrow-up-right" />
                  </span>
                </div>
              </article>
            );
          })}

          <button
            className="create-group-card"
            onClick={() => setCreateGroupOpen(true)}
          >
            <span className="create-plus">+</span>
            <strong>Create a new group</strong>
            <p>Start a shared space for your next plan.</p>
          </button>
        </div>

        <CreateGroupModal
          isOpen={createGroupOpen}
          onClose={() => setCreateGroupOpen(false)}
        />
      </>
    );
  }

  // GROUP DETAIL VIEW
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">YOUR SPACE</p>
          <h1 className="page-title">
            {activeGroup?.emoji} {activeGroup?.name || 'Group Details'}
          </h1>
          <p className="page-subtitle">
            {activeGroup?.description || 'Keep the expenses and balances for this group in one place.'}
          </p>
        </div>
        <div className="heading-actions">
          {isAdminOrOwner && (
            <button
              className="button button-outline"
              onClick={() => {
                setEditName(activeGroup?.name || '');
                setEditDesc(activeGroup?.description || '');
                setEditEmoji(activeGroup?.emoji || '👥');
                setShowSettings((p) => !p);
              }}
            >
              <Icon name="settings" /> Settings
            </button>
          )}
          {isAdminOrOwner && (
            <button
              className="button button-outline"
              onClick={() => setAddMemberOpen(true)}
            >
              <Icon name="users" /> Add member
            </button>
          )}
          <button
            className="button button-primary"
            onClick={() => {
              setSelectedExpense(null);
              setExpenseModalOpen(true);
            }}
          >
            <Icon name="plus" /> Add expense
          </button>
        </div>
      </div>

      {/* Quick Settings Panel if toggled */}
      {showSettings && (
        <section className="card section-gap" style={{ animation: 'toast-in 0.2s ease-out' }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Group Settings</h2>
              <p className="card-description">Edit details, budget, or archive this space</p>
            </div>
            <button className="icon-button" onClick={() => setShowSettings(false)}>
              &times;
            </button>
          </div>
          <form onSubmit={handleSaveSettings} className="card-body">
            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Name</label>
                <input
                  className="field"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label">Icon</label>
                <select
                  className="field"
                  value={editEmoji}
                  onChange={(e) => setEditEmoji(e.target.value)}
                >
                  <option value="✈️">✈️ Travel</option>
                  <option value="🏖️">🏖️ Weekend away</option>
                  <option value="🏠">🏠 Flat / hostel</option>
                  <option value="🍲">🍲 Food plans</option>
                  <option value="💡">💡 Project</option>
                  <option value="🎟️">🎟️ Event</option>
                  <option value="👥">👥 Group</option>
                </select>
              </div>
              <div className="form-field full">
                <label className="form-label">Description</label>
                <input
                  className="field"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
              <button type="submit" className="button button-primary">
                Save Details
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() => setBudgetModalOpen(true)}
              >
                <Icon name="chart" /> {budget ? 'Edit Budget' : 'Set Budget'}
              </button>
              {isOwner && (
                <button
                  type="button"
                  className="button button-danger"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setArchiveGroupConfirm(true)}
                >
                  <Icon name="trash" /> Archive Group
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Hero Stat Box */}
      <section className="card group-detail-hero">
        <div className="group-detail-title">
          <span className="group-emoji" style={{ background: '#e5f4eb' }}>
            {activeGroup?.emoji}
          </span>
          <div>
            <h2>{activeGroup?.name}</h2>
            <p>
              {members.length} members <span style={{ padding: '0 4px', color: '#c0cbc5' }}>·</span>{' '}
              Started {formatDate(activeGroup?.createdAt)}
            </p>
          </div>
        </div>
        <div className="detail-stat-line">
          <div>
            <small>Group spend</small>
            <strong>{formatCurrency(totalSpendPaise)}</strong>
          </div>
          <div>
            <small>Budget</small>
            <strong>{budget ? formatCurrency(budget.amountPaise) : 'Not set'}</strong>
          </div>
          <div>
            <small>Your position</small>
            <strong className={netPaise > 0 ? 'money-positive' : netPaise < 0 ? 'money-negative' : ''}>
              {netPaise > 0 ? '+' : netPaise < 0 ? '−' : ''}
              {formatCurrency(Math.abs(netPaise))}
            </strong>
          </div>
        </div>
      </section>

      {/* Detail 2-column Grid */}
      <div className="detail-content-grid section-gap">
        {/* Expenses List */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Expenses in this group</h2>
              <p className="card-description">Most recent activity first</p>
            </div>
            <button
              className="text-link"
              onClick={() => {
                setSelectedExpense(null);
                setExpenseModalOpen(true);
              }}
            >
              Add new <span>+</span>
            </button>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {expenses.length > 0 ? (
              <table className="data-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Paid by</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ width: '50px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((exp) => {
                    const payer = members.find((m) => m.id === exp.paidByMemberId);
                    return (
                      <tr key={exp.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="category-pill">
                              <Icon name={getCategoryIcon(exp.category)} />
                            </span>
                            <div>
                              <strong>{exp.description}</strong>
                              <small style={{ display: 'block', color: '#8d9c96', fontSize: '10px' }}>
                                {exp.splitMethod} · {exp.shares?.length || 0} participants
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>{payer?.name || payer?.displayName || 'Member'}</td>
                        <td>{formatDate(exp.expenseDate)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {formatCurrency(exp.amountPaise)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="icon-button"
                            onClick={() => {
                              setSelectedExpense(exp);
                              setExpenseModalOpen(true);
                            }}
                            title="Edit expense"
                          >
                            <Icon name="edit" />
                          </button>
                          <button
                            className="icon-button"
                            onClick={() => setDeleteExpenseId(exp.id)}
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
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Icon name="receipt" />
                </div>
                <h3>No expenses yet</h3>
                <p>Click "Add expense" to record the first shared cost.</p>
              </div>
            )}
          </div>
        </section>

        {/* Member Balances */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Member balances</h2>
              <p className="card-description">Net balances calculated by backend</p>
            </div>
            <button className="text-link" onClick={() => navigate('/settlements')}>
              Settle up <span>↗</span>
            </button>
          </div>
          <div className="card-body">
            {members.map((m) => {
              const bal = balances.find((b) => b.memberId === m.id || b.userId === m.userId);
              const net = bal?.netBalancePaise || 0;
              const isYou = m.userId === user?.id;

              return (
                <div key={m.id} className="member-row">
                  <span className="avatar avatar-sab">{computeInitials(m.name || m.displayName)}</span>
                  <div className="member-copy">
                    <strong>
                      {m.name || m.displayName}{' '}
                      {isYou && <span style={{ color: '#99a8a3', fontWeight: 500 }}>(you)</span>}
                    </strong>
                    <small>Role: {m.role}</small>
                  </div>
                  <div className="member-balance" style={{ textAlign: 'right' }}>
                    <strong
                      className={net > 0 ? 'money-positive' : net < 0 ? 'money-negative' : ''}
                    >
                      {net > 0 ? '+' : net < 0 ? '−' : ''}
                      {formatCurrency(Math.abs(net))}
                    </strong>
                    <small style={{ display: 'block' }}>
                      {net > 0 ? 'to receive' : net < 0 ? 'to pay' : 'settled'}
                    </small>
                  </div>
                  {isAdminOrOwner && !isYou && m.role !== 'OWNER' && (
                    <button
                      className="icon-button"
                      onClick={() => setRemoveMemberId(m.id)}
                      title="Remove member"
                      style={{ color: '#c25042', marginLeft: '8px' }}
                    >
                      &times;
                    </button>
                  )}
                </div>
              );
            })}

            {/* Pending Invitations */}
            {invitations.length > 0 && (
              <div style={{ marginTop: '20px', borderTop: '1px solid #edf2ee', paddingTop: '14px' }}>
                <span className="card-description" style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
                  PENDING INVITATIONS ({invitations.length})
                </span>
                {invitations.map((inv) => (
                  <div key={inv.id} className="member-row" style={{ opacity: 0.8 }}>
                    <span className="avatar avatar-sm">⏳</span>
                    <div className="member-copy">
                      <strong>{inv.inviteeName}</strong>
                      <small>Invited by {inv.inviterName}</small>
                    </div>
                    <span className="tag" style={{ fontSize: '10px' }}>Pending</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="divider" />
          <div className="card-body" style={{ paddingTop: '13px' }}>
            <button
              className="button button-outline"
              style={{ width: '100%' }}
              onClick={() => setAddMemberOpen(true)}
            >
              <Icon name="plus" /> Add someone to this group
            </button>
          </div>
        </section>
      </div>

      <CreateGroupModal
        isOpen={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
      />

      <AddMemberModal
        isOpen={addMemberOpen}
        groupId={groupId}
        onClose={() => setAddMemberOpen(false)}
      />

      <ExpenseModal
        isOpen={expenseModalOpen}
        groupId={groupId}
        expense={selectedExpense}
        onClose={() => {
          setExpenseModalOpen(false);
          setSelectedExpense(null);
        }}
      />

      {budgetModalOpen && (
        <BudgetModal
          isOpen={budgetModalOpen}
          groupId={groupId}
          groupName={activeGroup?.name || 'Group'}
          initialAmountPaise={budget?.amountPaise}
          initialPeriod={budget?.period}
          onClose={() => setBudgetModalOpen(false)}
        />
      )}

      {/* Delete Expense Confirm */}
      <ConfirmModal
        isOpen={!!deleteExpenseId}
        title="Remove this expense?"
        description="This will permanently remove the expense from the group ledger and recalculate balances."
        confirmText="Remove expense"
        isDanger
        onConfirm={handleDeleteExpense}
        onClose={() => setDeleteExpenseId(null)}
      />

      {/* Remove Member Confirm */}
      <ConfirmModal
        isOpen={!!removeMemberId}
        title="Remove member?"
        description="Are you sure you want to remove this member from the group?"
        confirmText="Remove member"
        isDanger
        onConfirm={handleRemoveMember}
        onClose={() => setRemoveMemberId(null)}
      />

      {/* Archive Group Confirm */}
      <ConfirmModal
        isOpen={archiveGroupConfirm}
        title="Archive this group?"
        description="This group will no longer be active. Past records and expenses are archived."
        confirmText="Archive group"
        isDanger
        onConfirm={handleArchiveGroup}
        onClose={() => setArchiveGroupConfirm(false)}
      />
    </>
  );
};
