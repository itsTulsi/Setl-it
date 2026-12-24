import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../../lib/api/groupService';
import { expenseService } from '../../lib/api/expenseService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { Group, Expense, SplitMethod, GroupMember } from '../../types';
import { parseRupeesToPaise, formatRupees } from '../../lib/formatters';

interface ExpenseModalProps {
  isOpen: boolean;
  groupId?: string;
  expense?: Expense | null;
  onClose: () => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  groupId: initialGroupId,
  expense,
  onClose,
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
    enabled: isOpen,
  });

  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    expense?.groupId || initialGroupId || (groups[0]?.id ?? '')
  );
  const activeGroupId = selectedGroupId || expense?.groupId || initialGroupId || groups[0]?.id;

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: isOpen && !!activeGroupId,
  });

  const [description, setDescription] = useState(expense?.description || '');
  const [amountRupees, setAmountRupees] = useState(expense ? formatRupees(expense.amountPaise) : '');
  const [category, setCategory] = useState(expense?.category || 'Food');
  const [expenseDate, setExpenseDate] = useState(
    expense?.expenseDate || new Date().toISOString().split('T')[0]
  );
  const [paidByMemberId, setPaidByMemberId] = useState(expense?.paidByMemberId || '');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(expense?.splitMethod || 'EQUAL');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize participants and payer
  useEffect(() => {
    if (members.length > 0) {
      if (expense) {
        setPaidByMemberId(expense.paidByMemberId);
        const participantIds = expense.shares?.map((s) => s.memberId) || members.map((m) => m.id);
        setSelectedMemberIds(participantIds);

        const sharesMap: Record<string, string> = {};
        if (expense.shares) {
          for (const s of expense.shares) {
            if (expense.splitMethod === 'EXACT') {
              sharesMap[s.memberId] = formatRupees(s.sharePaise);
            } else if (expense.splitMethod === 'PERCENTAGE') {
              const bps = s.percentageBasisPoints ?? s.basisPoints;
              sharesMap[s.memberId] = bps != null ? (bps / 100).toFixed(2) : '';
            }
          }
        }
        setCustomShares(sharesMap);
      } else {
        const myMember = members.find((m) => m.userId === user?.id);
        setPaidByMemberId((prev) => prev || (myMember ? myMember.id : members[0].id));
        setSelectedMemberIds(members.map((m) => m.id));
      }
    }
  }, [members, expense, user?.id]);

  if (!isOpen) return null;

  const toggleParticipant = (memberId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleShareChange = (memberId: string, val: string) => {
    setCustomShares((prev) => ({ ...prev, [memberId]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please provide a description.');
      return;
    }

    const totalPaise = parseRupeesToPaise(amountRupees);
    if (totalPaise <= 0) {
      setError('Please enter an amount greater than ₹0.00.');
      return;
    }

    if (!paidByMemberId) {
      setError('Please select who paid.');
      return;
    }

    if (selectedMemberIds.length === 0) {
      setError('At least one member must be included in the expense.');
      return;
    }

    // Build participants array
    const participants = selectedMemberIds.map((mId) => {
      if (splitMethod === 'EXACT') {
        const val = customShares[mId] || '0';
        return {
          memberId: mId,
          sharePaise: parseRupeesToPaise(val),
        };
      } else if (splitMethod === 'PERCENTAGE') {
        const pct = parseFloat(customShares[mId] || '0');
        return {
          memberId: mId,
          percentageBasisPoints: Math.round(pct * 100),
        };
      } else {
        return { memberId: mId };
      }
    });

    if (splitMethod === 'EXACT') {
      const sum = participants.reduce((acc, p) => acc + (p.sharePaise || 0), 0);
      if (sum !== totalPaise) {
        setError(`Exact shares sum (₹${formatRupees(sum)}) must equal total amount (₹${formatRupees(totalPaise)}).`);
        return;
      }
    } else if (splitMethod === 'PERCENTAGE') {
      const sumBps = participants.reduce((acc, p) => acc + (p.percentageBasisPoints || 0), 0);
      if (sumBps !== 10000) {
        setError(`Percentage shares sum (${(sumBps / 100).toFixed(2)}%) must equal 100%.`);
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      if (expense) {
        await expenseService.updateExpense(activeGroupId, expense.id, {
          description: description.trim(),
          amountPaise: totalPaise,
          category,
          expenseDate,
          paidByMemberId,
          splitMethod,
          participants,
        });
        showToast('Expense updated', `Updated ${description.trim()}.`, 'success');
      } else {
        await expenseService.createExpense(activeGroupId, {
          description: description.trim(),
          amountPaise: totalPaise,
          category,
          expenseDate,
          paidByMemberId,
          splitMethod,
          participants,
        });
        showToast('Expense added', `Added ${description.trim()} to group ledger.`, 'success');
      }

      queryClient.invalidateQueries({ queryKey: ['expenses', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['balances', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['settlement-suggestions', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['budget', activeGroupId] });

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save expense');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-layer open" aria-hidden="false">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2>{expense ? 'Edit expense' : 'Add an expense'}</h2>
            <p>Every group member can see and verify this entry.</p>
          </div>
          <button className="icon-button modal-close" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="expense-description">Description</label>
              <input
                className="field"
                id="expense-description"
                maxLength={160}
                required
                placeholder="e.g. Dinner at the new place, Groceries"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="expense-amount">Amount (₹)</label>
              <input
                className="field"
                id="expense-amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="850.00"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="expense-group">Group</label>
              <select
                className="field"
                id="expense-group"
                value={activeGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                disabled={!!expense}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.emoji} {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="expense-payer">Paid by</label>
              <select
                className="field"
                id="expense-payer"
                value={paidByMemberId}
                onChange={(e) => setPaidByMemberId(e.target.value)}
              >
                {members.map((m) => {
                  const name = m.name || m.displayName || 'Member';
                  const isYou = m.userId === user?.id;
                  return (
                    <option key={m.id} value={m.id}>
                      {name} {isYou ? '(you)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="expense-category">Category</label>
              <select
                className="field"
                id="expense-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {['Food', 'Stay', 'Transport', 'Tickets', 'Groceries', 'Essentials', 'Supplies', 'Other'].map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="expense-date">Date</label>
              <input
                className="field"
                id="expense-date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="expense-method">Split method</label>
              <select
                className="field"
                id="expense-method"
                value={splitMethod}
                onChange={(e) => setSplitMethod(e.target.value as SplitMethod)}
              >
                <option value="EQUAL">Equal split</option>
                <option value="EXACT">Exact amounts</option>
                <option value="PERCENTAGE">Percentage split</option>
              </select>
            </div>

            <div className="form-field full">
              <label className="form-label">Who was included?</label>
              <div className="check-grid">
                {members.map((m) => {
                  const isChecked = selectedMemberIds.includes(m.id);
                  const name = m.name || m.displayName || 'Member';
                  const isYou = m.userId === user?.id;
                  return (
                    <label key={m.id} className="check-item">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleParticipant(m.id)}
                      />
                      <span>{name} {isYou ? '(you)' : ''}</span>
                    </label>
                  );
                })}
              </div>
              <div className="field-hint">Only checked members are assigned shares. The payer can be different.</div>
            </div>

            {/* Custom share inputs for EXACT or PERCENTAGE */}
            {splitMethod !== 'EQUAL' && (
              <div className="form-field full" style={{ marginTop: '10px' }}>
                <label className="form-label">
                  {splitMethod === 'EXACT' ? 'Individual Amounts (₹)' : 'Individual Percentages (%)'}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
                  {members
                    .filter((m) => selectedMemberIds.includes(m.id))
                    .map((m) => (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '11px', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.name || m.displayName}
                        </span>
                        <input
                          className="field"
                          style={{ width: '90px', padding: '6px 8px' }}
                          type="number"
                          step={splitMethod === 'EXACT' ? '0.01' : '0.1'}
                          placeholder={splitMethod === 'EXACT' ? '0.00' : '0%'}
                          value={customShares[m.id] || ''}
                          onChange={(e) => handleShareChange(m.id, e.target.value)}
                          required
                        />
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>

          {error && <div className="form-error" style={{ display: 'block' }}>{error}</div>}

          <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
            <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={loading}>
              {loading ? 'Saving…' : expense ? 'Save expense' : 'Add expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
