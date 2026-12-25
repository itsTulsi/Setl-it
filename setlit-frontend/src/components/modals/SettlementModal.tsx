import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../../lib/api/groupService';
import { settlementService } from '../../lib/api/settlementService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { Group, GroupMember } from '../../types';
import {
  buildUpiPaymentLink,
  formatCurrency,
  formatRupees,
  localIsoDate,
  parseRupeesToPaise,
} from '../../lib/formatters';
import { invalidateLedgerQueries } from '../../lib/queryInvalidation';
import { ModalShell } from '../common/ModalShell';
import { QrCodeDisplay } from '../common/QrCodeDisplay';

interface SettlementModalProps {
  isOpen: boolean;
  groupId?: string;
  fromMemberId?: string;
  toMemberId?: string;
  amountPaise?: number;
  toUpiId?: string;
  onClose: () => void;
}

const SettlementForm: React.FC<Omit<SettlementModalProps, 'isOpen'>> = ({
  groupId: initialGroupId,
  fromMemberId: initialFromId,
  toMemberId: initialToId,
  amountPaise: initialAmountPaise,
  toUpiId: initialToUpiId,
  onClose,
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const [selectedGroupId, setSelectedGroupId] = useState<string>(initialGroupId || '');
  const activeGroupId = selectedGroupId || initialGroupId || groups[0]?.id || '';

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: !!activeGroupId,
  });

  const [paidByMemberId, setPaidByMemberId] = useState(initialFromId || '');
  const [paidToMemberId, setPaidToMemberId] = useState(initialToId || '');
  const [amountRupees, setAmountRupees] = useState(
    initialAmountPaise ? formatRupees(initialAmountPaise) : ''
  );
  const [settlementDate, setSettlementDate] = useState(localIsoDate());
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CASH' | 'BANK_TRANSFER'>('UPI');
  const [note, setNote] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (members.length === 0) return;

    const myMember = members.find((m) => m.userId === user?.id);
    const nextFrom =
      initialFromId && members.some((m) => m.id === initialFromId)
        ? initialFromId
        : paidByMemberId && members.some((m) => m.id === paidByMemberId)
        ? paidByMemberId
        : myMember?.id || members[0].id;

    const nextTo =
      initialToId && members.some((m) => m.id === initialToId)
        ? initialToId
        : paidToMemberId && members.some((m) => m.id === paidToMemberId && m.id !== nextFrom)
        ? paidToMemberId
        : members.find((m) => m.id !== nextFrom)?.id || members[0].id;

    if (nextFrom !== paidByMemberId) setPaidByMemberId(nextFrom);
    if (nextTo !== paidToMemberId) setPaidToMemberId(nextTo);
  }, [members, initialFromId, initialToId, paidByMemberId, paidToMemberId, user?.id]);

  const toMember = members.find((m) => m.id === paidToMemberId);
  const effectiveUpiId =
    (initialToId && paidToMemberId === initialToId ? initialToUpiId : undefined) || toMember?.upiId;
  const totalPaise = parseRupeesToPaise(amountRupees);
  const upiLink =
    effectiveUpiId && totalPaise > 0
      ? buildUpiPaymentLink({
          upiId: effectiveUpiId,
          payeeName: toMember?.name || toMember?.displayName || 'Setl-it Member',
          amountPaise: totalPaise,
          note: note.trim() || 'Setl-it group settlement',
        })
      : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupId) {
      setError('Please select a group.');
      return;
    }

    if (paidByMemberId === paidToMemberId) {
      setError('The paying and receiving members must be different.');
      return;
    }

    if (totalPaise <= 0) {
      setError('Please enter an amount greater than ₹0.00.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await settlementService.recordSettlement(activeGroupId, {
        paidByMemberId,
        paidToMemberId,
        amountPaise: totalPaise,
        settlementDate,
        paymentMethod,
        note: note.trim() || undefined,
      });

      invalidateLedgerQueries(queryClient, activeGroupId);
      showToast('Payment recorded', `Recorded ${formatCurrency(totalPaise)} settlement.`, 'success');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="modal-body">
      <div className="form-grid">
        <div className="form-field full">
          <label className="form-label" htmlFor="settlement-group">Group</label>
          <select
            className="field"
            id="settlement-group"
            value={activeGroupId}
            onChange={(e) => {
              setSelectedGroupId(e.target.value);
              setPaidByMemberId('');
              setPaidToMemberId('');
            }}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.emoji} {g.name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="settlement-from">Paid by</label>
          <select
            className="field"
            id="settlement-from"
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
          <label className="form-label" htmlFor="settlement-to">Paid to</label>
          <select
            className="field"
            id="settlement-to"
            value={paidToMemberId}
            onChange={(e) => setPaidToMemberId(e.target.value)}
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
          <label className="form-label" htmlFor="settlement-amount">Amount (₹)</label>
          <input
            className="field"
            id="settlement-amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            placeholder="400.00"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="settlement-date">Date</label>
          <input
            className="field"
            id="settlement-date"
            type="date"
            required
            value={settlementDate}
            onChange={(e) => setSettlementDate(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="settlement-method">Payment mode</label>
          <select
            className="field"
            id="settlement-method"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as 'UPI' | 'CASH' | 'BANK_TRANSFER')}
          >
            <option value="UPI">UPI</option>
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank transfer</option>
          </select>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="settlement-note">Note (optional)</label>
          <input
            className="field"
            id="settlement-note"
            maxLength={120}
            placeholder="e.g. GPay ref #4921"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </div>

      {paymentMethod === 'UPI' && effectiveUpiId && totalPaise > 0 && (
        <div className="upi-pay-box">
          <div className="upi-pay-header">
            <div>
              <strong>Pay via UPI ({effectiveUpiId})</strong>
              <p>Pay {formatCurrency(totalPaise)} first in your UPI app, then click Mark as paid.</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a className="button button-outline button-small" href={upiLink}>
                Open UPI app ↗
              </a>
              <button
                type="button"
                className="button button-outline button-small"
                onClick={() => setShowQr((p) => !p)}
              >
                {showQr ? 'Hide QR' : 'Show QR'}
              </button>
            </div>
          </div>
          {showQr && (
            <div className="upi-qr-preview">
              <div style={{ width: 150, height: 150, background: '#fff', padding: 8, borderRadius: 10 }}>
                <QrCodeDisplay value={upiLink} size={134} alt={`UPI QR for ${toMember?.name || 'payee'}`} />
              </div>
              <small>Scan with any UPI app to pay {formatCurrency(totalPaise)}</small>
            </div>
          )}
        </div>
      )}

      {error && <div className="form-error show">{error}</div>}

      <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
        <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="button button-primary" disabled={loading}>
          {loading ? 'Recording…' : paymentMethod === 'UPI' && effectiveUpiId ? 'Mark as paid' : 'Record payment'}
        </button>
      </div>
    </form>
  );
};

export const SettlementModal: React.FC<SettlementModalProps> = ({
  isOpen,
  groupId,
  fromMemberId,
  toMemberId,
  amountPaise,
  toUpiId,
  onClose,
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      title="Record a payment"
      subtitle="Pay directly or record a payment after it has been sent."
      onClose={onClose}
    >
      {isOpen && (
        <SettlementForm
          key={`${groupId || 'auto'}-${fromMemberId || ''}-${toMemberId || ''}-${amountPaise || 0}`}
          groupId={groupId}
          fromMemberId={fromMemberId}
          toMemberId={toMemberId}
          amountPaise={amountPaise}
          toUpiId={toUpiId}
          onClose={onClose}
        />
      )}
    </ModalShell>
  );
};
