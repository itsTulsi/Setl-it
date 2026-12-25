import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { groupService } from '../../lib/api/groupService';
import { expenseService } from '../../lib/api/expenseService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { Group, Expense, SplitMethod, GroupMember } from '../../types';
import {
  formatCurrency,
  formatRupees,
  getSavedDefaultSplit,
  localIsoDate,
  parseRupeesToPaise,
} from '../../lib/formatters';
import { invalidateLedgerQueries } from '../../lib/queryInvalidation';
import { ModalShell } from '../common/ModalShell';

interface ExpenseModalProps {
  isOpen: boolean;
  groupId?: string;
  expense?: Expense | null;
  onClose: () => void;
}

const ExpenseForm: React.FC<Omit<ExpenseModalProps, 'isOpen'>> = ({
  groupId: initialGroupId,
  expense,
  onClose,
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const { data: groups = [], isLoading: groupsLoading } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    expense?.groupId || initialGroupId || ''
  );
  const activeGroupId = expense?.groupId || selectedGroupId || initialGroupId || groups[0]?.id || '';

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const [description, setDescription] = useState(expense?.description || '');
  const [amountRupees, setAmountRupees] = useState(expense ? formatRupees(expense.amountPaise) : '');
  const [category, setCategory] = useState(expense?.category || 'Food');
  const [expenseDate, setExpenseDate] = useState(expense?.expenseDate || localIsoDate());
  const [paidByMemberId, setPaidByMemberId] = useState(expense?.paidByMemberId || '');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(
    expense?.splitMethod || getSavedDefaultSplit()
  );
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [customShares, setCustomShares] = useState<Record<string, string>>({});

  // Advanced / extra features
  const [showExtras, setShowExtras] = useState(
    Boolean(expense?.billNote || expense?.billImageData || (expense?.recurrenceInterval && expense.recurrenceInterval !== 'NONE') || (expense?.payers && expense.payers.length > 1))
  );
  const [multiPayerEnabled, setMultiPayerEnabled] = useState(
    Boolean(expense?.payers && expense.payers.length > 1)
  );
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    expense?.payers?.forEach((p) => {
      map[p.memberId] = formatRupees(p.amountPaise);
    });
    return map;
  });
  const [recurrenceInterval, setRecurrenceInterval] = useState(expense?.recurrenceInterval || 'NONE');
  const [billNote, setBillNote] = useState(expense?.billNote || '');
  const [billImageData, setBillImageData] = useState(expense?.billImageData || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (members.length === 0) return;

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
          } else if (expense.splitMethod === 'BY_SHARES') {
            sharesMap[s.memberId] = String(s.shareUnits ?? 1);
          }
        }
      }
      setCustomShares(sharesMap);
    } else {
      const myMember = members.find((m) => m.userId === user?.id);
      setPaidByMemberId((prev) =>
        prev && members.some((m) => m.id === prev) ? prev : myMember?.id || members[0].id
      );
      setSelectedMemberIds(members.map((m) => m.id));
    }
  }, [members, expense, user?.id]);

  if (!groupsLoading && groups.length === 0) {
    return (
      <div className="modal-body">
        <div className="empty-state" style={{ padding: '24px 12px' }}>
          <h3>Create a group first</h3>
          <p>Expenses belong to a group so Setl-it knows who is splitting the bill.</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              onClose();
              navigate('/groups');
            }}
          >
            Go to groups
          </button>
        </div>
      </div>
    );
  }

  const totalPaise = parseRupeesToPaise(amountRupees);

  const toggleParticipant = (memberId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleShareChange = (memberId: string, val: string) => {
    setCustomShares((prev) => ({ ...prev, [memberId]: val }));
  };

  const handleBillFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 450 * 1024) {
      setError('Please pick a bill photo under 450 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBillImageData(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // Live remaining indicators for Exact / Percentage / By Shares
  const exactEnteredPaise = selectedMemberIds.reduce(
    (s, id) => s + parseRupeesToPaise(customShares[id] || '0'),
    0
  );
  const exactRemainingPaise = totalPaise - exactEnteredPaise;

  const pctEnteredBps = selectedMemberIds.reduce(
    (s, id) => s + Math.round((parseFloat(customShares[id] || '0') || 0) * 100),
    0
  );
  const pctRemainingBps = 10000 - pctEnteredBps;

  const totalShareUnits = selectedMemberIds.reduce(
    (s, id) => s + Math.max(1, parseInt(customShares[id] || '1', 10) || 1),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupId) {
      setError('Please select a group.');
      return;
    }
    if (!description.trim()) {
      setError('Please provide a description.');
      return;
    }
    if (totalPaise <= 0) {
      setError('Please enter an amount greater than ₹0.00.');
      return;
    }
    if (!paidByMemberId && !multiPayerEnabled) {
      setError('Please select who paid.');
      return;
    }
    if (selectedMemberIds.length === 0) {
      setError('At least one member must be included in the expense.');
      return;
    }

    const participants = selectedMemberIds.map((mId) => {
      if (splitMethod === 'EXACT') {
        return { memberId: mId, sharePaise: parseRupeesToPaise(customShares[mId] || '0') };
      }
      if (splitMethod === 'PERCENTAGE') {
        const pct = parseFloat(customShares[mId] || '0') || 0;
        return { memberId: mId, percentageBasisPoints: Math.round(pct * 100) };
      }
      if (splitMethod === 'BY_SHARES') {
        const units = Math.max(1, parseInt(customShares[mId] || '1', 10) || 1);
        return { memberId: mId, shareUnits: units };
      }
      return { memberId: mId };
    });

    if (splitMethod === 'EXACT' && exactEnteredPaise !== totalPaise) {
      setError(
        `Exact shares total ${formatCurrency(exactEnteredPaise)}, which differs from ${formatCurrency(totalPaise)} by ${formatCurrency(Math.abs(exactRemainingPaise))}.`
      );
      return;
    }

    if (splitMethod === 'PERCENTAGE' && pctEnteredBps !== 10000) {
      setError(`Percentages total ${(pctEnteredBps / 100).toFixed(2)}% — must add up to 100%.`);
      return;
    }

    let payersPayload: { memberId: string; amountPaise: number }[] | undefined;
    let effectivePrimaryPayer = paidByMemberId;
    if (multiPayerEnabled) {
      payersPayload = members
        .map((m) => ({ memberId: m.id, amountPaise: parseRupeesToPaise(payerAmounts[m.id] || '0') }))
        .filter((p) => p.amountPaise > 0);
      const payerSum = payersPayload.reduce((s, p) => s + p.amountPaise, 0);
      if (payerSum !== totalPaise) {
        setError(
          `Multiple payer amounts total ${formatCurrency(payerSum)}, must equal ${formatCurrency(totalPaise)}.`
        );
        return;
      }
      effectivePrimaryPayer = payersPayload.sort((a, b) => b.amountPaise - a.amountPaise)[0].memberId;
    }

    setLoading(true);
    setError(null);

    try {
      const payload = {
        description: description.trim(),
        amountPaise: totalPaise,
        category,
        expenseDate,
        paidByMemberId: effectivePrimaryPayer,
        splitMethod,
        participants,
        payers: payersPayload,
        recurrenceInterval: recurrenceInterval !== 'NONE' ? recurrenceInterval : undefined,
        billNote: billNote.trim() || undefined,
        billImageData: billImageData || undefined,
      };

      if (expense) {
        await expenseService.updateExpense(activeGroupId, expense.id, payload);
        showToast('Expense updated', `Updated ${description.trim()}.`, 'success');
      } else {
        await expenseService.createExpense(activeGroupId, payload);
        showToast('Expense added', `Added ${description.trim()} to ledger.`, 'success');
      }

      invalidateLedgerQueries(queryClient, activeGroupId);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save expense');
    } finally {
      setLoading(false);
    }
  };

  return (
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
            onChange={(e) => {
              setSelectedGroupId(e.target.value);
              setPaidByMemberId('');
              setSelectedMemberIds([]);
            }}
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
            disabled={multiPayerEnabled}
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
            <option value="BY_SHARES">By shares (1x, 2x…)</option>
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
          <div className="field-hint">
            Only checked people get a share. Total stays divided fairly even when one person paid.
          </div>
        </div>

        {splitMethod !== 'EQUAL' && (
          <div className="form-field full" style={{ marginTop: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <label className="form-label" style={{ margin: 0 }}>
                {splitMethod === 'EXACT'
                  ? 'Individual amounts (₹)'
                  : splitMethod === 'PERCENTAGE'
                  ? 'Individual percentages (%)'
                  : 'Share weights (e.g. 1, 2, 3)'}
              </label>
              {splitMethod === 'EXACT' && (
                <span className={`pill ${exactRemainingPaise === 0 ? 'pill-green' : 'pill-amber'}`}>
                  {exactRemainingPaise === 0
                    ? 'Exact match'
                    : exactRemainingPaise > 0
                    ? `Left: ${formatCurrency(exactRemainingPaise)}`
                    : `Over by ${formatCurrency(Math.abs(exactRemainingPaise))}`}
                </span>
              )}
              {splitMethod === 'PERCENTAGE' && (
                <span className={`pill ${pctRemainingBps === 0 ? 'pill-green' : 'pill-amber'}`}>
                  {pctRemainingBps === 0
                    ? '100% allocated'
                    : `Left: ${(pctRemainingBps / 100).toFixed(2)}%`}
                </span>
              )}
              {splitMethod === 'BY_SHARES' && (
                <span className="pill pill-gray">{totalShareUnits} total shares</span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '10px' }}>
              {members
                .filter((m) => selectedMemberIds.includes(m.id))
                .map((m) => {
                  const units = Math.max(1, parseInt(customShares[m.id] || '1', 10) || 1);
                  const sharePreview =
                    splitMethod === 'BY_SHARES' && totalPaise > 0
                      ? Math.round((totalPaise * units) / Math.max(1, totalShareUnits))
                      : 0;
                  return (
                    <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {m.name || m.displayName}
                        {splitMethod === 'BY_SHARES' && totalPaise > 0 && (
                          <small style={{ display: 'block', color: '#586b6e' }}>
                            ~{formatCurrency(sharePreview)}
                          </small>
                        )}
                      </span>
                      <input
                        className="field"
                        style={{ width: '94px', padding: '7px 9px' }}
                        type="number"
                        min={splitMethod === 'BY_SHARES' ? '1' : '0'}
                        step={splitMethod === 'EXACT' ? '0.01' : splitMethod === 'PERCENTAGE' ? '0.1' : '1'}
                        placeholder={splitMethod === 'EXACT' ? '0.00' : splitMethod === 'PERCENTAGE' ? '0' : '1'}
                        value={customShares[m.id] ?? (splitMethod === 'BY_SHARES' ? '1' : '')}
                        onChange={(e) => handleShareChange(m.id, e.target.value)}
                        required
                      />
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        <div className="form-field full">
          <button
            type="button"
            className="text-link"
            onClick={() => setShowExtras((p) => !p)}
          >
            {showExtras ? 'Hide bill options ▴' : 'Add repeating schedule, multiple payers or receipt photo ▾'}
          </button>
        </div>

        {showExtras && (
          <>
            <div className="form-field">
              <label className="form-label" htmlFor="expense-recurrence">Repeat bill</label>
              <select
                className="field"
                id="expense-recurrence"
                value={recurrenceInterval}
                onChange={(e) => setRecurrenceInterval(e.target.value)}
              >
                <option value="NONE">One-time</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="expense-bill-photo">Receipt / bill photo (optional)</label>
              <input
                className="field"
                id="expense-bill-photo"
                type="file"
                accept="image/*"
                onChange={handleBillFile}
                style={{ padding: '7px 10px' }}
              />
            </div>

            <div className="form-field full">
              <label className="check-item">
                <input
                  type="checkbox"
                  checked={multiPayerEnabled}
                  onChange={(e) => setMultiPayerEnabled(e.target.checked)}
                />
                <span>Split payment across multiple payers</span>
              </label>
            </div>

            {multiPayerEnabled && (
              <div className="form-field full">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '8px' }}>
                  {members.map((m) => (
                    <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '12px', flex: 1 }}>{m.name || m.displayName}</span>
                      <input
                        className="field"
                        style={{ width: '94px', padding: '7px 9px' }}
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={payerAmounts[m.id] || ''}
                        onChange={(e) =>
                          setPayerAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="form-field full">
              <label className="form-label" htmlFor="expense-bill-note">Bill note (optional)</label>
              <input
                className="field"
                id="expense-bill-note"
                maxLength={240}
                placeholder="Any extra context or invoice number"
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
              />
            </div>
          </>
        )}
      </div>

      {error && <div className="form-error show">{error}</div>}

      <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
        <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="button button-primary" disabled={loading}>
          {loading ? 'Saving…' : expense ? 'Save expense' : 'Add expense'}
        </button>
      </div>
    </form>
  );
};

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  groupId,
  expense,
  onClose,
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      title={expense ? 'Edit expense' : 'Add an expense'}
      subtitle="Every group member can see and verify this entry."
      onClose={onClose}
    >
      {isOpen && (
        <ExpenseForm
          key={`${expense?.id || 'new'}-${groupId || 'auto'}`}
          groupId={groupId}
          expense={expense}
          onClose={onClose}
        />
      )}
    </ModalShell>
  );
};
