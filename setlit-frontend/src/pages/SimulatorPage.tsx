import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import {
  computeInitials,
  formatCurrency,
  formatRupees,
  formatSplitMethodLabel,
  getAvatarToneClass,
  parseRupeesToPaise,
} from '../lib/formatters';
import { invalidateLedgerQueries } from '../lib/queryInvalidation';
import { Group, GroupMember, Expense, SplitMethod } from '../types';

export const SimulatorPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState('');
  const activeGroupId = selectedGroupId || groups[0]?.id;

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const { data: expenses = [] } = useQuery<Expense[]>({
    queryKey: ['expenses', activeGroupId],
    queryFn: () => (activeGroupId ? expenseService.getGroupExpenses(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const [selectedExpenseId, setSelectedExpenseId] = useState('');
  const activeExpense = expenses.find((e) => e.id === selectedExpenseId) || expenses[0];

  const [simMethod, setSimMethod] = useState<SplitMethod>('EQUAL');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [isApplying, setIsApplying] = useState(false);

  // Initialize selected expense and participants
  useEffect(() => {
    if (activeExpense) {
      setSelectedExpenseId(activeExpense.id);
      setSimMethod(activeExpense.splitMethod || 'EQUAL');
      const pIds = activeExpense.shares?.map((s) => s.memberId) || members.map((m) => m.id);
      setSelectedParticipantIds(pIds);

      const vals: Record<string, string> = {};
      if (activeExpense.shares) {
        for (const s of activeExpense.shares) {
          if (activeExpense.splitMethod === 'EXACT') {
            vals[s.memberId] = formatRupees(s.sharePaise);
          } else if (activeExpense.splitMethod === 'PERCENTAGE') {
            const bps = s.percentageBasisPoints ?? s.basisPoints;
            vals[s.memberId] = bps != null ? (bps / 100).toFixed(2) : '';
          } else if (activeExpense.splitMethod === 'BY_SHARES') {
            vals[s.memberId] = String(s.shareUnits ?? 1);
          }
        }
      }
      setCustomValues(vals);
    }
  }, [activeExpense?.id]);

  const toggleParticipant = (memberId: string) => {
    setSelectedParticipantIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleCustomValueChange = (memberId: string, val: string) => {
    setCustomValues((prev) => ({ ...prev, [memberId]: val }));
  };

  // Calculate proposed shares
  const calculateProposed = () => {
    if (!activeExpense || selectedParticipantIds.length === 0) {
      return { shares: {} as Record<string, number>, valid: false, error: 'Choose an expense and participants.' };
    }

    const totalPaise = activeExpense.amountPaise;
    const n = selectedParticipantIds.length;
    const shares: Record<string, number> = {};

    if (simMethod === 'EQUAL') {
      const baseShare = Math.floor(totalPaise / n);
      const remainder = totalPaise % n;
      selectedParticipantIds.forEach((mId, index) => {
        shares[mId] = baseShare + (index < remainder ? 1 : 0);
      });
      return { shares, valid: true, error: null };
    } else if (simMethod === 'EXACT') {
      let sum = 0;
      for (const mId of selectedParticipantIds) {
        const p = parseRupeesToPaise(customValues[mId] || '0');
        shares[mId] = p;
        sum += p;
      }
      const valid = sum === totalPaise;
      const error = valid
        ? null
        : `Sum of shares (${formatCurrency(sum)}) must equal total (${formatCurrency(totalPaise)}).`;
      return { shares, valid, error };
    } else if (simMethod === 'PERCENTAGE') {
      let sumBps = 0;
      for (const mId of selectedParticipantIds) {
        const pct = parseFloat(customValues[mId] || '0');
        const bps = Math.round(pct * 100);
        sumBps += bps;
        shares[mId] = Math.round((totalPaise * bps) / 10000);
      }
      const valid = sumBps === 10000;
      const error = valid
        ? null
        : `Sum of percentages (${(sumBps / 100).toFixed(2)}%) must equal 100%.`;
      return { shares, valid, error };
    } else if (simMethod === 'BY_SHARES') {
      const totalUnits = selectedParticipantIds.reduce(
        (s, id) => s + Math.max(1, parseInt(customValues[id] || '1', 10) || 1),
        0
      );
      let allocated = 0;
      selectedParticipantIds.forEach((mId, index) => {
        const units = Math.max(1, parseInt(customValues[mId] || '1', 10) || 1);
        const amt =
          index === selectedParticipantIds.length - 1
            ? totalPaise - allocated
            : Math.floor((totalPaise * units) / Math.max(1, totalUnits));
        allocated += amt;
        shares[mId] = amt;
      });
      return { shares, valid: true, error: null };
    }

    return { shares, valid: false, error: 'Unknown split method' };
  };

  const { shares: proposedShares, valid: isValid, error: validationError } = calculateProposed();

  // Current shares map
  const currentSharesMap: Record<string, number> = {};
  if (activeExpense?.shares) {
    for (const s of activeExpense.shares) {
      currentSharesMap[s.memberId] = s.sharePaise;
    }
  }

  const handleApplySplit = async () => {
    if (!activeExpense || !isValid || !activeGroupId) return;

    setIsApplying(true);
    try {
      const participants = selectedParticipantIds.map((mId) => {
        if (simMethod === 'EXACT') {
          return {
            memberId: mId,
            sharePaise: proposedShares[mId] || 0,
          };
        } else if (simMethod === 'PERCENTAGE') {
          return {
            memberId: mId,
            percentageBasisPoints: Math.round(parseFloat(customValues[mId] || '0') * 100),
          };
        } else if (simMethod === 'BY_SHARES') {
          return {
            memberId: mId,
            shareUnits: Math.max(1, parseInt(customValues[mId] || '1', 10) || 1),
          };
        } else {
          return { memberId: mId };
        }
      });

      await expenseService.updateExpense(activeGroupId, activeExpense.id, {
        description: activeExpense.description,
        amountPaise: activeExpense.amountPaise,
        category: activeExpense.category,
        expenseDate: activeExpense.expenseDate,
        paidByMemberId: activeExpense.paidByMemberId,
        splitMethod: simMethod,
        participants,
      });

      invalidateLedgerQueries(queryClient, activeGroupId);
      showToast('Split applied', 'Updated split saved to the group.', 'success');
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to apply split', 'error');
    } finally {
      setIsApplying(false);
    }
  };

  const handleReset = () => {
    if (activeExpense) {
      setSimMethod(activeExpense.splitMethod || 'EQUAL');
      const pIds = activeExpense.shares?.map((s) => s.memberId) || members.map((m) => m.id);
      setSelectedParticipantIds(pIds);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">TRY BEFORE YOU CHANGE IT</p>
          <h1 className="page-title">Fairness simulator</h1>
          <p className="page-subtitle">
            Compare a different participant list or split rule before updating the saved expense.
          </p>
        </div>
        <div className="heading-actions">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#85948f', fontSize: '10px', fontWeight: 700 }}>
            GROUP{' '}
            <select
              className="inline-select"
              value={activeGroupId}
              onChange={(e) => {
                setSelectedGroupId(e.target.value);
                setSelectedExpenseId('');
              }}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="simulator-layout">
        {/* Left config step column */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="sim-step-label">
                <span className="step-number">01</span> Choose the expense
              </div>
              <p className="card-description">
                Start with an existing expense from this group.
              </p>
            </div>
          </div>
          <div className="card-body">
            <select
              className="field"
              value={activeExpense?.id || ''}
              onChange={(e) => setSelectedExpenseId(e.target.value)}
              disabled={expenses.length === 0}
            >
              {expenses.length > 0 ? (
                expenses.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.description} · {formatCurrency(e.amountPaise)}
                  </option>
                ))
              ) : (
                <option value="">No expenses in this group</option>
              )}
            </select>

            {activeExpense && (
              <div className="sim-expense-card" style={{ marginTop: '14px' }}>
                <div className="sim-expense-main">
                  <div>
                    <strong>{activeExpense.description}</strong>
                    <small style={{ display: 'block', color: '#889893' }}>
                      Current split: {formatSplitMethodLabel(activeExpense.splitMethod)} · {activeExpense.shares?.length || 0} participants
                    </small>
                  </div>
                  <div className="sim-expense-amount">
                    {formatCurrency(activeExpense.amountPaise)}
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Who should share it? */}
            <div className="sim-field-row" style={{ marginTop: '20px' }}>
              <div className="sim-step-label">
                <span className="step-number">02</span> Who should share it?
              </div>
              <p className="card-description" style={{ margin: '7px 0 11px' }}>
                Uncheck anyone who did not take part.
              </p>
              <div className="participant-grid">
                {members.map((m) => {
                  const isChecked = selectedParticipantIds.includes(m.id);
                  return (
                    <div key={m.id} className="participant-option">
                      <input
                        type="checkbox"
                        id={`sim-part-${m.id}`}
                        checked={isChecked}
                        onChange={() => toggleParticipant(m.id)}
                      />
                      <label htmlFor={`sim-part-${m.id}`}>
                        <span className="avatar avatar-sm">{computeInitials(m.name || m.displayName)}</span>
                        <span>
                          <strong>{m.name || m.displayName}</strong>
                          <small>{isChecked ? 'Included' : 'Excluded'}</small>
                        </span>
                        <span className="participant-check">{isChecked ? '✓' : ''}</span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Choose a rule */}
            <div className="sim-field-row" style={{ marginTop: '20px' }}>
              <div className="sim-step-label">
                <span className="step-number">03</span> Choose a rule
              </div>
              <p className="card-description" style={{ margin: '7px 0 10px' }}>
                Use an even split, assign exact shares, or divide by percentage.
              </p>
              <div className="form-grid">
                <div className="form-field full">
                  <label className="form-label" htmlFor="sim-method">
                    Split method
                  </label>
                  <select
                    id="sim-method"
                    className="field"
                    value={simMethod}
                    onChange={(e) => setSimMethod(e.target.value as SplitMethod)}
                  >
                    <option value="EQUAL">Equal split</option>
                    <option value="EXACT">Exact amounts</option>
                    <option value="PERCENTAGE">Percentage split</option>
                    <option value="BY_SHARES">By shares (1x, 2x…)</option>
                  </select>
                </div>
              </div>

              {simMethod !== 'EQUAL' && (
                <div style={{ marginTop: '14px' }}>
                  <p className="field-hint" style={{ marginBottom: '8px' }}>
                    {simMethod === 'EXACT'
                      ? 'Enter each person’s share in rupees. The sum must match the expense total.'
                      : simMethod === 'PERCENTAGE'
                      ? 'Percentages must add up to exactly 100%.'
                      : 'Assign share weights (1x, 2x, etc.).'}
                  </p>
                  <div className="sim-custom-rows">
                    {members
                      .filter((m) => selectedParticipantIds.includes(m.id))
                      .map((m) => (
                        <div key={m.id} className="sim-custom-row">
                          <span className={`avatar avatar-sm ${getAvatarToneClass(m.id)}`}>
                            {computeInitials(m.name || m.displayName)}
                          </span>
                          <span className="custom-name">{m.name || m.displayName}</span>
                          <span className="custom-field-wrap">
                            <span className="custom-prefix">
                              {simMethod === 'EXACT' ? '₹' : simMethod === 'PERCENTAGE' ? '%' : '×'}
                            </span>
                            <input
                              className="sim-share-input"
                              type="number"
                              min={simMethod === 'BY_SHARES' ? '1' : '0'}
                              step={simMethod === 'BY_SHARES' ? '1' : '0.01'}
                              value={customValues[m.id] ?? (simMethod === 'BY_SHARES' ? '1' : '')}
                              onChange={(e) => handleCustomValueChange(m.id, e.target.value)}
                            />
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Preview Panel */}
        <section className="card sim-result-panel">
          <div className="sim-result-banner">
            <p className="page-eyebrow">LOCAL PREVIEW ONLY</p>
            <h3>{isValid ? 'Here’s the proposed version.' : 'One quick fix first.'}</h3>
            <p>
              {isValid
                ? 'Just a preview for now. Nothing changes until you confirm the new split.'
                : 'Make sure the shares add up before applying this change.'}
            </p>
          </div>

          <div className="sim-result-body">
            <div className="sim-compare-head">
              <span>Member</span>
              <span style={{ textAlign: 'right' }}>Current</span>
              <span style={{ textAlign: 'right' }}>Proposed</span>
            </div>

            {selectedParticipantIds.map((mId) => {
              const m = members.find((mem) => mem.id === mId);
              const before = currentSharesMap[mId] || 0;
              const proposed = isValid ? proposedShares[mId] || 0 : 0;
              const diff = proposed - before;

              return (
                <div key={mId} className="sim-share-row">
                  <div className="sim-share-person">
                    <span className="avatar avatar-xs">{computeInitials(m?.name || m?.displayName)}</span>
                    <strong>{m?.name || m?.displayName}</strong>
                  </div>
                  <div className="sim-current">{formatCurrency(before)}</div>
                  <div className="sim-proposed">
                    {isValid ? formatCurrency(proposed) : '—'}
                    {isValid && diff !== 0 && (
                      <span className={`sim-diff ${diff < 0 ? 'negative' : ''}`}>
                        {diff > 0 ? '+' : '−'}
                        {formatCurrency(Math.abs(diff))}
                      </span>
                    )}
                    {isValid && diff === 0 && (
                      <span className="sim-diff">No change</span>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="sim-total-row">
              <span>Share total</span>
              <strong>{formatCurrency(activeExpense ? activeExpense.amountPaise : 0)}</strong>
            </div>

            <div className={`sim-validation ${isValid ? 'valid' : 'invalid'}`}>
              {isValid ? (
                <>
                  <Icon name="check-circle" /> This split adds up to{' '}
                  {formatCurrency(activeExpense?.amountPaise)} exactly.
                </>
              ) : (
                validationError || 'The proposed shares must equal the expense total.'
              )}
            </div>

            <div className="sim-footnote">
              This is a preview. Confirming saves the updated split for everyone in the group.
            </div>

            <div className="sim-actions">
              <button className="button button-outline" onClick={handleReset}>
                Discard preview
              </button>
              <button
                className="button button-primary"
                onClick={handleApplySplit}
                disabled={!isValid || isApplying}
              >
                {isApplying ? 'Applying…' : 'Confirm new split'} <Icon name="arrow" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};
