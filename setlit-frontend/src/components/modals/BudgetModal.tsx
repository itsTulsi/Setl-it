import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { budgetService } from '../../lib/api/budgetService';
import { useToast } from '../../hooks/useToast';
import { BudgetPeriod } from '../../types';
import { parseRupeesToPaise, formatRupees } from '../../lib/formatters';
import { invalidateLedgerQueries } from '../../lib/queryInvalidation';
import { ModalShell } from '../common/ModalShell';

interface BudgetModalProps {
  isOpen: boolean;
  groupId: string;
  groupName: string;
  initialAmountPaise?: number;
  initialPeriod?: BudgetPeriod;
  onClose: () => void;
}

const BudgetForm: React.FC<Omit<BudgetModalProps, 'isOpen'>> = ({
  groupId,
  groupName,
  initialAmountPaise,
  initialPeriod = 'MONTHLY',
  onClose,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [amountRupees, setAmountRupees] = useState(
    initialAmountPaise ? formatRupees(initialAmountPaise) : ''
  );
  const [period, setPeriod] = useState<BudgetPeriod>(initialPeriod);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = parseRupeesToPaise(amountRupees);
    if (paise <= 0) {
      setError('Please enter a budget amount greater than ₹0.00.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await budgetService.setGroupBudget(groupId, {
        amountPaise: paise,
        period,
      });

      invalidateLedgerQueries(queryClient, groupId);
      showToast('Budget saved', `Group budget updated for ${groupName}.`, 'success');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save budget');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="modal-body">
      <div className="form-grid">
        <div className="form-field full">
          <label className="form-label" htmlFor="budget-amount">Budget amount (₹)</label>
          <input
            className="field"
            id="budget-amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            placeholder="15000.00"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
        </div>

        <div className="form-field full">
          <label className="form-label" htmlFor="budget-period">Period</label>
          <select
            className="field"
            id="budget-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as BudgetPeriod)}
          >
            <option value="MONTHLY">Monthly (this calendar month)</option>
            <option value="WEEKLY">Weekly (last 7 days)</option>
            <option value="TOTAL">Total Trip / Project</option>
          </select>
        </div>
      </div>

      {error && <div className="form-error show">{error}</div>}

      <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
        <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="button button-primary" disabled={loading}>
          {loading ? 'Saving…' : 'Save budget'}
        </button>
      </div>
    </form>
  );
};

export const BudgetModal: React.FC<BudgetModalProps> = ({
  isOpen,
  groupId,
  groupName,
  initialAmountPaise,
  initialPeriod = 'MONTHLY',
  onClose,
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      title="Set Group Budget"
      subtitle={`Set a spending target for ${groupName}.`}
      onClose={onClose}
    >
      {isOpen && (
        <BudgetForm
          key={`${groupId}-${initialAmountPaise || 0}-${initialPeriod}`}
          groupId={groupId}
          groupName={groupName}
          initialAmountPaise={initialAmountPaise}
          initialPeriod={initialPeriod}
          onClose={onClose}
        />
      )}
    </ModalShell>
  );
};
