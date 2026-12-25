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
import { LoadingBlock, ErrorRetryCard } from '../components/common/QueryState';
import { CreateGroupModal } from '../components/modals/CreateGroupModal';
import { AddMemberModal } from '../components/modals/AddMemberModal';
import { ExpenseModal } from '../components/modals/ExpenseModal';
import { ExpenseDetailModal } from '../components/modals/ExpenseDetailModal';
import { BudgetModal } from '../components/modals/BudgetModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import {
  computeInitials,
  formatCurrency,
  formatDate,
  formatRoleLabel,
  formatSplitMethodLabel,
  getAvatarToneClass,
  getCategoryIcon,
} from '../lib/formatters';
import { invalidateLedgerQueries } from '../lib/queryInvalidation';
import { Group, GroupMember, Expense, Balance, GroupInvitation, GroupRole } from '../types';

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
  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [openMenuGroupId, setOpenMenuGroupId] = useState<string | null>(null);

  // Confirmation modal states
  const [deleteExpenseId, setDeleteExpenseId] = useState<string | null>(null);
  const [removeMemberTarget, setRemoveMemberTarget] = useState<GroupMember | null>(null);
  const [leaveGroupConfirm, setLeaveGroupConfirm] = useState(false);
  const [archiveGroupConfirm, setArchiveGroupConfirm] = useState(false);

  // Group settings panel toggle
  const [showSettings, setShowSettings] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editEmoji, setEditEmoji] = useState('👥');

  const {
    data: groups = [],
    isLoading: groupsLoading,
    isError: groupsError,
    refetch: refetchGroups,
  } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const { data: archivedGroups = [] } = useQuery<Group[]>({
    queryKey: ['archived-groups'],
    queryFn: () => groupService.listArchivedGroups().catch(() => []),
    enabled: !groupId,
  });

  const activeGroup = groups.find((g) => g.id === groupId);

  const {
    data: members = [],
    isLoading: membersLoading,
    isError: membersError,
    refetch: refetchMembers,
  } = useQuery<GroupMember[]>({
    queryKey: ['group-members', groupId],
    queryFn: () => (groupId ? groupService.getMembers(groupId) : Promise.resolve([])),
    enabled: !!groupId && !!activeGroup,
  });

  const {
    data: expenses = [],
    isLoading: expensesLoading,
    isError: expensesError,
    refetch: refetchExpenses,
  } = useQuery<Expense[]>({
    queryKey: ['expenses', groupId],
    queryFn: () => (groupId ? expenseService.getGroupExpenses(groupId) : Promise.resolve([])),
    enabled: !!groupId && !!activeGroup,
  });

  const { data: balances = [] } = useQuery<Balance[]>({
    queryKey: ['balances', groupId],
    queryFn: () => (groupId ? settlementService.getBalances(groupId) : Promise.resolve([])),
    enabled: !!groupId && !!activeGroup,
  });

  const { data: budget } = useQuery({
    queryKey: ['budget', groupId],
    queryFn: () => (groupId ? budgetService.getGroupBudget(groupId) : Promise.resolve(null)),
    enabled: !!groupId && !!activeGroup,
  });

  const { data: invitations = [] } = useQuery<GroupInvitation[]>({
    queryKey: ['group-invitations', groupId],
    queryFn: () => (groupId ? groupService.getGroupInvitations(groupId) : Promise.resolve([])),
    enabled: !!groupId && !!activeGroup,
  });

  const totalSpendPaise = expenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const myBalance = balances.find((b) => b.userId === user?.id);
  const netPaise = myBalance?.netBalancePaise || 0;

  const isOwner = activeGroup?.currentUserRole === 'OWNER';
  const isAdminOrOwner = isOwner || activeGroup?.currentUserRole === 'ADMIN';
  const myMember = members.find((m) => m.userId === user?.id);

  const canModifyExpense = (exp: Expense): boolean => {
    const isCreator = Boolean(user?.id && exp.createdById === user.id);
    const isPayer = Boolean(user?.id && exp.paidByUserId === user.id);
    return isAdminOrOwner || isCreator || isPayer;
  };

  const handleCopyInviteLink = async (gid: string) => {
    try {
      const link = await groupService.getInviteLink(gid);
      const url = `${window.location.origin}/join/${link.code}`;
      await navigator.clipboard?.writeText(url);
      showToast('Invite link copied', 'Share this link to invite people to the group.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Could not copy invite link', 'error');
    }
  };

  const handleDeleteExpense = async () => {
    if (!groupId || !deleteExpenseId) return;
    try {
      await expenseService.deleteExpense(groupId, deleteExpenseId);
      invalidateLedgerQueries(queryClient, groupId);
      showToast('Expense removed', 'The expense was removed from the group.', 'info');
      setDeleteExpenseId(null);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to remove expense', 'error');
    }
  };

  const handleRemoveMember = async () => {
    if (!groupId || !removeMemberTarget) return;
    try {
      await groupService.removeMember(groupId, removeMemberTarget.id);
      invalidateLedgerQueries(queryClient, groupId);
      showToast('Member removed', `${removeMemberTarget.name} was removed from this group.`, 'info');
      setRemoveMemberTarget(null);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to remove member', 'error');
    }
  };

  const handleLeaveGroup = async () => {
    if (!groupId || !myMember) return;
    try {
      await groupService.removeMember(groupId, myMember.id);
      invalidateLedgerQueries(queryClient, groupId);
      showToast('Left group', `You left ${activeGroup?.name || 'this group'}.`, 'info');
      setLeaveGroupConfirm(false);
      navigate('/groups');
    } catch (err: any) {
      showToast('Unable to leave group', err?.message || 'Settle up or transfer ownership first.', 'error');
    }
  };

  const handleRoleChange = async (memberId: string, role: GroupRole) => {
    if (!groupId) return;
    try {
      await groupService.updateMemberRole(groupId, memberId, role);
      invalidateLedgerQueries(queryClient, groupId);
      showToast('Role updated', `Member role changed to ${formatRoleLabel(role)}.`, 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Could not update role', 'error');
    }
  };

  const handleArchiveGroup = async () => {
    if (!groupId) return;
    try {
      await groupService.archiveGroup(groupId);
      invalidateLedgerQueries(queryClient, groupId);
      showToast('Group archived', 'Group moved to archived spaces.', 'info');
      setArchiveGroupConfirm(false);
      navigate('/groups');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to archive group', 'error');
    }
  };

  const handleRestoreGroup = async (gid: string) => {
    try {
      await groupService.restoreGroup(gid);
      invalidateLedgerQueries(queryClient, gid);
      showToast('Group restored', 'Group is active again.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to restore group', 'error');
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
      invalidateLedgerQueries(queryClient, groupId);
      showToast('Group updated', 'Group details saved.', 'success');
      setShowSettings(false);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to update group', 'error');
    }
  };

  if (groupsError) {
    return (
      <section className="card">
        <ErrorRetryCard title="Couldn't load your groups" onRetry={refetchGroups} />
      </section>
    );
  }

  // GROUP LIST VIEW
  if (!groupId) {
    return (
      <>
        <div className="page-heading">
          <div>
            <p className="page-eyebrow">ALL TOGETHER NOW</p>
            <h1 className="page-title">Your groups</h1>
            <p className="page-subtitle">
              A place for every trip, flat, project, and shared plan.
            </p>
          </div>
          <div className="heading-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => setCreateGroupOpen(true)}
            >
              <Icon name="plus" /> New group
            </button>
          </div>
        </div>

        {groupsLoading ? (
          <section className="card" style={{ padding: 20 }}>
            <LoadingBlock label="Loading groups" />
          </section>
        ) : (
          <div className="group-grid">
            {groups.map((group) => (
              <article key={group.id} className="card group-card" style={{ position: 'relative' }}>
                <div className="group-card-top">
                  <button
                    type="button"
                    className="group-card-title-wrap group-card-link"
                    onClick={() => navigate(`/groups/${group.id}`)}
                  >
                    <span className="group-emoji" style={{ background: '#e5f4eb' }}>
                      {group.emoji}
                    </span>
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <h3>{group.name}</h3>
                      <div className="group-card-subtitle">
                        {group.memberCount || 1} members · {formatRoleLabel(group.currentUserRole)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`More actions for ${group.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuGroupId((prev) => (prev === group.id ? null : group.id));
                    }}
                  >
                    <Icon name="more-horizontal" />
                  </button>
                </div>

                {openMenuGroupId === group.id && (
                  <div className="card-overflow-menu" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuGroupId(null);
                        navigate(`/groups/${group.id}`);
                      }}
                    >
                      Open group
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuGroupId(null);
                        navigate(`/settlements?groupId=${group.id}`);
                      }}
                    >
                      Settle balances
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuGroupId(null);
                        handleCopyInviteLink(group.id);
                      }}
                    >
                      Copy invite link
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="group-card-body-btn"
                  onClick={() => navigate(`/groups/${group.id}`)}
                >
                  <p className="group-card-desc">
                    {group.description || 'A shared space for the expenses that belong together.'}
                  </p>
                  <div className="group-card-members" style={{ marginTop: 'auto' }}>
                    <span className="muted" style={{ fontSize: '12px' }}>
                      Started {formatDate(group.createdAt)}
                    </span>
                    <span className="group-open-label">
                      Open group <Icon name="arrow-up-right" />
                    </span>
                  </div>
                </button>
              </article>
            ))}

            <button
              type="button"
              className="create-group-card"
              onClick={() => setCreateGroupOpen(true)}
            >
              <span className="create-plus">+</span>
              <strong>Create a new group</strong>
              <p>Start a shared space for your next plan.</p>
            </button>
          </div>
        )}

        {archivedGroups.length > 0 && (
          <section className="card section-gap">
            <div className="card-header">
              <div>
                <h2 className="card-title">Archived groups</h2>
                <p className="card-description">Restore any archived group anytime</p>
              </div>
              <span className="pill pill-gray">{archivedGroups.length}</span>
            </div>
            <div className="card-body">
              {archivedGroups.map((ag) => (
                <div key={ag.id} className="member-row">
                  <span className="group-emoji" style={{ background: '#f0f4f2' }}>
                    {ag.emoji}
                  </span>
                  <div className="member-copy">
                    <strong>{ag.name}</strong>
                    <small>Archived {formatDate(ag.archivedAt)}</small>
                  </div>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => handleRestoreGroup(ag.id)}
                  >
                    Restore group
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <CreateGroupModal
          isOpen={createGroupOpen}
          onClose={() => setCreateGroupOpen(false)}
          onSuccess={(newId) => navigate(`/groups/${newId}`)}
        />
      </>
    );
  }

  // Invalid / inaccessible group route state
  if (!groupsLoading && !activeGroup) {
    return (
      <section className="card">
        <div className="empty-state" style={{ padding: '48px 20px' }}>
          <div className="empty-state-icon">
            <Icon name="groups" />
          </div>
          <h3>Group not found</h3>
          <p>
            This group may have been archived, you may have left it, or the link is no longer valid.
          </p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => navigate('/groups')}
          >
            Back to your groups
          </button>
        </div>
      </section>
    );
  }

  const removeMemberBalance =
    removeMemberTarget &&
    balances.find((b) => b.memberId === removeMemberTarget.id)?.netBalancePaise;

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
            {activeGroup?.description || 'Keep expenses, members, and balances for this group in one place.'}
          </p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="button button-outline"
            onClick={() => handleCopyInviteLink(groupId)}
          >
            <Icon name="link" /> Invite link
          </button>
          {isAdminOrOwner && (
            <button
              type="button"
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
              type="button"
              className="button button-outline"
              onClick={() => setAddMemberOpen(true)}
            >
              <Icon name="friends" /> Add member
            </button>
          )}
          <button
            type="button"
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

      {showSettings && (
        <section className="card section-gap" style={{ animation: 'toast-in 0.2s ease-out' }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Group Settings</h2>
              <p className="card-description">Edit details, set a budget, or archive this group</p>
            </div>
            <button type="button" className="icon-button" onClick={() => setShowSettings(false)} aria-label="Close group settings">
              &times;
            </button>
          </div>
          <form onSubmit={handleSaveSettings} className="card-body">
            <div className="form-grid">
              <div className="form-field">
                <label className="form-label" htmlFor="edit-group-name">Name</label>
                <input
                  id="edit-group-name"
                  className="field"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="edit-group-emoji">Icon</label>
                <select
                  id="edit-group-emoji"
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
                <label className="form-label" htmlFor="edit-group-desc">Description</label>
                <input
                  id="edit-group-desc"
                  className="field"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
              <button type="submit" className="button button-primary">
                Save details
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() => setBudgetModalOpen(true)}
              >
                <Icon name="chart" /> {budget ? 'Edit budget' : 'Set budget'}
              </button>
              {isOwner && (
                <button
                  type="button"
                  className="button button-danger"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setArchiveGroupConfirm(true)}
                >
                  <Icon name="trash" /> Archive group
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="card group-detail-hero">
        <div className="group-detail-title">
          <span className="group-emoji" style={{ background: '#e5f4eb' }}>
            {activeGroup?.emoji}
          </span>
          <div>
            <h2>{activeGroup?.name}</h2>
            <p>
              {members.length} members · Started {formatDate(activeGroup?.createdAt)}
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

      <div className="detail-content-grid section-gap">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Expenses in this group</h2>
              <p className="card-description">Click any row to view shares and comments</p>
            </div>
            <button
              type="button"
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
            {expensesLoading ? (
              <div style={{ padding: 20 }}>
                <LoadingBlock label="Loading group expenses" />
              </div>
            ) : expensesError ? (
              <ErrorRetryCard title="Couldn't load expenses" onRetry={refetchExpenses} />
            ) : expenses.length > 0 ? (
              <div className="expense-table-wrap">
                <table className="table data-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Paid by</th>
                      <th>Date</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                      <th style={{ width: '80px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((exp) => {
                      const payer = members.find((m) => m.id === exp.paidByMemberId);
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
                                <small>
                                  {formatSplitMethodLabel(exp.splitMethod)} · {exp.shares?.length || 0} people
                                </small>
                              </div>
                            </div>
                          </td>
                          <td>{payer?.name || payer?.displayName || exp.paidByName || 'Member'}</td>
                          <td>{formatDate(exp.expenseDate)}</td>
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
                                    setSelectedExpense(exp);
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
                                  onClick={() => setDeleteExpenseId(exp.id)}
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
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Icon name="receipt" />
                </div>
                <h3>No expenses yet</h3>
                <p>Click “Add expense” to record the first shared cost.</p>
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Member balances</h2>
              <p className="card-description">Current net position per member</p>
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => navigate(`/settlements?groupId=${groupId}`)}
            >
              Settle up <span>↗</span>
            </button>
          </div>
          <div className="card-body">
            {membersLoading ? (
              <LoadingBlock label="Loading members" />
            ) : membersError ? (
              <ErrorRetryCard title="Couldn't load members" onRetry={refetchMembers} />
            ) : (
              <>
                {members.map((m) => {
                  const bal = balances.find((b) => b.memberId === m.id || b.userId === m.userId);
                  const net = bal?.netBalancePaise || 0;
                  const isYou = m.userId === user?.id;

                  return (
                    <div key={m.id} className="member-row">
                      <span className={`avatar ${getAvatarToneClass(m.id)}`}>
                        {computeInitials(m.name || m.displayName)}
                      </span>
                      <div className="member-copy">
                        <strong>
                          {m.name || m.displayName}{' '}
                          {isYou && <span className="muted" style={{ fontWeight: 500 }}>(you)</span>}
                        </strong>
                        {isOwner && !isYou && m.role !== 'OWNER' ? (
                          <select
                            className="inline-select"
                            aria-label={`Change role for ${m.name}`}
                            value={m.role}
                            onChange={(e) => handleRoleChange(m.id, e.target.value as GroupRole)}
                            style={{ marginTop: 4, padding: '3px 6px' }}
                          >
                            <option value="MEMBER">Member</option>
                            <option value="ADMIN">Admin</option>
                          </select>
                        ) : (
                          <small>{formatRoleLabel(m.role)}</small>
                        )}
                      </div>
                      <div className="member-balance" style={{ textAlign: 'right' }}>
                        <strong className={net > 0 ? 'money-positive' : net < 0 ? 'money-negative' : ''}>
                          {net > 0 ? '+' : net < 0 ? '−' : ''}
                          {formatCurrency(Math.abs(net))}
                        </strong>
                        <small style={{ display: 'block' }}>
                          {net > 0 ? 'gets back' : net < 0 ? 'owes' : 'settled'}
                        </small>
                      </div>
                      {isAdminOrOwner && !isYou && m.role !== 'OWNER' && (
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => setRemoveMemberTarget(m)}
                          title="Remove member"
                          aria-label={`Remove ${m.name}`}
                          style={{ color: '#c25042', marginLeft: '4px' }}
                        >
                          &times;
                        </button>
                      )}
                    </div>
                  );
                })}

                {invitations.length > 0 && (
                  <div style={{ marginTop: '20px', borderTop: '1px solid #edf2ee', paddingTop: '14px' }}>
                    <span className="card-description" style={{ display: 'block', marginBottom: '8px', fontWeight: 700 }}>
                      PENDING INVITATIONS ({invitations.length})
                    </span>
                    {invitations.map((inv) => (
                      <div key={inv.id} className="member-row" style={{ opacity: 0.85 }}>
                        <span className="avatar avatar-sm">⏳</span>
                        <div className="member-copy">
                          <strong>{inv.inviteeName}</strong>
                          <small>Invited by {inv.inviterName}</small>
                        </div>
                        <span className="pill pill-amber">Pending</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="divider" />
          <div className="card-body" style={{ paddingTop: '13px', display: 'grid', gap: '8px' }}>
            {isAdminOrOwner && (
              <button
                type="button"
                className="button button-outline"
                style={{ width: '100%' }}
                onClick={() => setAddMemberOpen(true)}
              >
                <Icon name="plus" /> Add someone to this group
              </button>
            )}
            {(!isOwner || members.length <= 1) && myMember && (
              <button
                type="button"
                className="button button-quiet"
                style={{ width: '100%', color: '#c04c4c' }}
                onClick={() => setLeaveGroupConfirm(true)}
              >
                Leave group
              </button>
            )}
          </div>
        </section>
      </div>

      <CreateGroupModal
        isOpen={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onSuccess={(newId) => navigate(`/groups/${newId}`)}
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

      <ExpenseDetailModal
        isOpen={!!detailExpense}
        expense={detailExpense}
        group={activeGroup}
        members={members}
        canModify={detailExpense ? canModifyExpense(detailExpense) : false}
        onEdit={(exp) => {
          setSelectedExpense(exp);
          setExpenseModalOpen(true);
        }}
        onDelete={(exp) => setDeleteExpenseId(exp.id)}
        onClose={() => setDetailExpense(null)}
      />

      <BudgetModal
        isOpen={budgetModalOpen}
        groupId={groupId}
        groupName={activeGroup?.name || 'Group'}
        initialAmountPaise={budget?.amountPaise}
        initialPeriod={budget?.period}
        onClose={() => setBudgetModalOpen(false)}
      />

      <ConfirmModal
        isOpen={!!deleteExpenseId}
        title="Remove this expense?"
        description="This will remove the expense from the group ledger and recalculate balances."
        confirmText="Remove expense"
        isDanger
        onConfirm={handleDeleteExpense}
        onClose={() => setDeleteExpenseId(null)}
      />

      <ConfirmModal
        isOpen={!!removeMemberTarget}
        title={`Remove ${removeMemberTarget?.name || 'member'}?`}
        description={
          removeMemberBalance && removeMemberBalance !== 0
            ? `Heads up: ${removeMemberTarget?.name} still has a balance of ${formatCurrency(Math.abs(removeMemberBalance))}. Settle up first if you want clear books.`
            : 'Are you sure you want to remove this member from the group?'
        }
        confirmText="Remove member"
        isDanger
        onConfirm={handleRemoveMember}
        onClose={() => setRemoveMemberTarget(null)}
      />

      <ConfirmModal
        isOpen={leaveGroupConfirm}
        title={`Leave ${activeGroup?.name || 'this group'}?`}
        description={
          netPaise !== 0
            ? `You still have a balance of ${formatCurrency(Math.abs(netPaise))} in this group. Consider settling up before leaving.`
            : 'You will no longer see expenses or updates for this group.'
        }
        confirmText="Leave group"
        isDanger
        onConfirm={handleLeaveGroup}
        onClose={() => setLeaveGroupConfirm(false)}
      />

      <ConfirmModal
        isOpen={archiveGroupConfirm}
        title="Archive this group?"
        description="This group will be moved out of your active spaces. You can restore it anytime."
        confirmText="Archive group"
        isDanger
        onConfirm={handleArchiveGroup}
        onClose={() => setArchiveGroupConfirm(false)}
      />
    </>
  );
};
