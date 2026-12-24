import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { groupService } from '../../lib/api/groupService';
import { settlementService } from '../../lib/api/settlementService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { Group, GroupMember } from '../../types';
import { parseRupeesToPaise, formatRupees } from '../../lib/formatters';

interface SettlementModalProps {
  isOpen: boolean;
  groupId?: string;
  fromMemberId?: string;
  toMemberId?: string;
  amountPaise?: number;
  onClose: () => void;
}

export const SettlementModal: React.FC<SettlementModalProps> = ({
  isOpen,
  groupId: initialGroupId,
  fromMemberId: initialFromId,
  toMemberId: initialToId,
  amountPaise: initialAmountPaise,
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
    initialGroupId || (groups[0]?.id ?? '')
  );
  const activeGroupId = selectedGroupId || initialGroupId || groups[0]?.id;

  const { data: members = [] } = useQuery<GroupMember[]>({
    queryKey: ['group-members', activeGroupId],
    queryFn: () => (activeGroupId ? groupService.getMembers(activeGroupId) : Promise.resolve([])),
    enabled: isOpen && !!activeGroupId,
  });

  const [paidByMemberId, setPaidByMemberId] = useState(initialFromId || '');
  const [paidToMemberId, setPaidToMemberId] = useState(initialToId || '');
  const [amountRupees, setAmountRupees] = useState(
    initialAmountPaise ? formatRupees(initialAmountPaise) : ''
  );
  const [settlementDate, setSettlementDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (members.length > 0) {
      if (initialFromId) setPaidByMemberId(initialFromId);
      else if (!paidByMemberId) {
        const myMember = members.find((m) => m.userId === user?.id);
        setPaidByMemberId(myMember ? myMember.id : members[0].id);
      }

      if (initialToId) setPaidToMemberId(initialToId);
      else if (!paidToMemberId) {
        const otherMember = members.find((m) => m.id !== paidByMemberId);
        setPaidToMemberId(otherMember ? otherMember.id : members[0].id);
      }
    }
  }, [members, initialFromId, initialToId, paidByMemberId, user?.id]);

  if (!isOpen) return null;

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

    const totalPaise = parseRupeesToPaise(amountRupees);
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
        note: note.trim() || undefined,
      });

      queryClient.invalidateQueries({ queryKey: ['settlements', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['balances', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['settlement-suggestions', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['activity', activeGroupId] });
      queryClient.invalidateQueries({ queryKey: ['activity'] });

      showToast('Settlement recorded', `Recorded payment of ₹${amountRupees}.`, 'success');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to record settlement');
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
            <h2>Record a payment</h2>
            <p>Use this after a real payment has happened.</p>
          </div>
          <button className="icon-button modal-close" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="settlement-group">Group</label>
              <select
                className="field"
                id="settlement-group"
                value={activeGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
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

            <div className="form-field full">
              <label className="form-label" htmlFor="settlement-note">Note (optional)</label>
              <input
                className="field"
                id="settlement-note"
                maxLength={120}
                placeholder="e.g. Paid via UPI, Google Pay"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          {error && <div className="form-error" style={{ display: 'block' }}>{error}</div>}

          <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
            <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={loading}>
              {loading ? 'Recording…' : 'Record payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
