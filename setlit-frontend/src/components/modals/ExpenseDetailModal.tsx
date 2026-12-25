import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Expense, ExpenseComment, Group, GroupMember } from '../../types';
import { expenseService } from '../../lib/api/expenseService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import {
  computeInitials,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  formatSplitMethodLabel,
  getAvatarToneClass,
} from '../../lib/formatters';
import { ModalShell } from '../common/ModalShell';
import { Icon } from '../common/Icon';

interface ExpenseDetailModalProps {
  isOpen: boolean;
  expense: Expense | null;
  group?: Group;
  members?: GroupMember[];
  canModify?: boolean;
  onEdit?: (expense: Expense) => void;
  onDelete?: (expense: Expense) => void;
  onClose: () => void;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  isOpen,
  expense,
  group,
  members = [],
  canModify = false,
  onEdit,
  onDelete,
  onClose,
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState('');
  const [localDemoComments, setLocalDemoComments] = useState<ExpenseComment[]>([]);
  const [posting, setPosting] = useState(false);

  const { data: comments = [] } = useQuery<ExpenseComment[]>({
    queryKey: ['expense-comments', expense?.groupId, expense?.id],
    queryFn: () =>
      expense ? expenseService.getComments(expense.groupId, expense.id) : Promise.resolve([]),
    enabled: isOpen && !!expense,
  });

  if (!isOpen || !expense) return null;

  const shares = expense.shares || expense.participants || [];
  const payerName =
    expense.paidByName ||
    members.find((m) => m.id === expense.paidByMemberId)?.name ||
    'Group member';

  const combinedComments = [...comments, ...localDemoComments];

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      const added = await expenseService.addComment(expense.groupId, expense.id, commentText.trim());
      setCommentText('');
      if (added.id.startsWith('cmt_')) {
        setLocalDemoComments((prev) => [...prev, added]);
      } else {
        queryClient.invalidateQueries({ queryKey: ['expense-comments', expense.groupId, expense.id] });
      }
    } catch (err: any) {
      showToast('Comment failed', err?.message || 'Could not post comment', 'error');
    } finally {
      setPosting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title={expense.description}
      subtitle={`${group?.emoji || '🧾'} ${group?.name || 'Group'} · ${formatDate(expense.expenseDate)}`}
      onClose={onClose}
      wide
    >
      <div className="modal-body">
        <div className="expense-detail-hero">
          <div>
            <small>Total bill</small>
            <strong>{formatCurrency(expense.amountPaise)}</strong>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="pill pill-green">{expense.category}</span>
            <span className="pill pill-gray">{formatSplitMethodLabel(expense.splitMethod)}</span>
            {expense.recurrenceInterval && expense.recurrenceInterval !== 'NONE' && (
              <span className="pill pill-blue">Repeats {expense.recurrenceInterval.toLowerCase()}</span>
            )}
          </div>
        </div>

        <div className="expense-detail-meta">
          <div>
            <strong>Paid by:</strong>{' '}
            {expense.payers && expense.payers.length > 1
              ? expense.payers
                  .map((p) => `${p.displayName || 'Member'} (${formatCurrency(p.amountPaise)})`)
                  .join(', ')
              : payerName}
          </div>
          {expense.createdByName && (
            <div>
              <strong>Added by:</strong> {expense.createdByName}
            </div>
          )}
          {expense.billNote && (
            <div>
              <strong>Note:</strong> {expense.billNote}
            </div>
          )}
        </div>

        {expense.billImageData && (
          <div style={{ marginTop: 14 }}>
            <strong style={{ display: 'block', fontSize: 12, marginBottom: 6 }}>Receipt attachment</strong>
            <img
              src={expense.billImageData}
              alt="Bill receipt"
              style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 10, border: '1px solid #dfe8e4' }}
            />
          </div>
        )}

        <div style={{ marginTop: 18 }}>
          <strong style={{ display: 'block', fontSize: 13, marginBottom: 8 }}>
            Individual shares ({shares.length})
          </strong>
          <div className="share-breakdown-list">
            {shares.map((s) => {
              const member = members.find((m) => m.id === s.memberId);
              const name = s.displayName || member?.name || member?.displayName || 'Member';
              const isYou = (s.userId || member?.userId) === user?.id;
              return (
                <div key={s.memberId} className="share-breakdown-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className={`avatar avatar-sm ${getAvatarToneClass(s.memberId)}`}>
                      {computeInitials(name)}
                    </span>
                    <span>
                      <strong>{name}</strong> {isYou && <span className="pill pill-green">You</span>}
                    </span>
                  </div>
                  <strong>{formatCurrency(s.sharePaise)}</strong>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ marginTop: 20 }}>
          <strong style={{ display: 'block', fontSize: 13, marginBottom: 8 }}>
            Comments ({combinedComments.length})
          </strong>
          {combinedComments.length > 0 ? (
            <div className="comment-list">
              {combinedComments.map((c) => (
                <div key={c.id} className="comment-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{c.authorName}</strong>
                    <small>{formatRelativeTime(c.createdAt)}</small>
                  </div>
                  <p>{c.body}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ fontSize: 12, margin: '4px 0 10px' }}>
              No comments yet. Ask a question or leave a quick note.
            </p>
          )}
          <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <input
              className="field"
              placeholder="Write a comment…"
              maxLength={300}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" className="button button-outline" disabled={posting || !commentText.trim()}>
              {posting ? 'Posting…' : 'Post'}
            </button>
          </form>
        </div>

        <div className="modal-footer" style={{ padding: '16px 0 0', marginTop: 20 }}>
          {canModify && onDelete && (
            <button
              type="button"
              className="button button-danger"
              onClick={() => {
                onClose();
                onDelete(expense);
              }}
            >
              <Icon name="trash" /> Delete
            </button>
          )}
          {canModify && onEdit && (
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                onClose();
                onEdit(expense);
              }}
            >
              <Icon name="edit" /> Edit
            </button>
          )}
          <button type="button" className="button button-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
