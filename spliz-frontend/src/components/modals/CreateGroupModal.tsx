import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { groupService } from '../../lib/api/groupService';
import { budgetService } from '../../lib/api/budgetService';
import { useToast } from '../../hooks/useToast';
import { parseRupeesToPaise } from '../../lib/formatters';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (groupId: string) => void;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [emoji, setEmoji] = useState('✈️');
  const [budgetRupees, setBudgetRupees] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please give this group a name.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const created = await groupService.createGroup({
        name: name.trim(),
        description: description.trim() || undefined,
        emoji,
      });

      const budgetPaise = parseRupeesToPaise(budgetRupees);
      if (budgetPaise > 0) {
        try {
          await budgetService.setGroupBudget(created.id, {
            amountPaise: budgetPaise,
            period: 'MONTHLY',
          });
        } catch (budgetErr: any) {
          showToast('Budget not saved', budgetErr?.message || 'Group was created, but setting the initial budget failed.', 'warn');
        }
      }

      queryClient.invalidateQueries({ queryKey: ['groups'] });
      showToast('Group created', `${name} is ready for its first expense.`, 'success');
      onSuccess?.(created.id);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create group');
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
            <h2>Create a group</h2>
            <p>A separate space for one shared plan or set of expenses.</p>
          </div>
          <button className="icon-button modal-close" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="group-name">Group name</label>
              <input
                className="field"
                id="group-name"
                name="name"
                maxLength={80}
                required
                placeholder="e.g. Jaipur trip, Flat 302"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="group-description">Short description (optional)</label>
              <input
                className="field"
                id="group-description"
                name="description"
                maxLength={180}
                placeholder="What is this group for?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="group-emoji">Group icon</label>
              <select
                className="field"
                id="group-emoji"
                name="emoji"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
              >
                <option value="✈️">✈️ Travel</option>
                <option value="🏖️">🏖️ Weekend away</option>
                <option value="🏠">🏠 Flat / hostel</option>
                <option value="🍲">🍲 Food plans</option>
                <option value="💡">💡 Project</option>
                <option value="🎟️">🎟️ Event</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="group-budget">Budget (₹, optional)</label>
              <input
                className="field"
                id="group-budget"
                name="budget"
                type="number"
                min="0"
                step="0.01"
                placeholder="15000.00"
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(e.target.value)}
              />
            </div>
          </div>

          {error && <div className="form-error" style={{ display: 'block' }}>{error}</div>}

          <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
            <button type="button" className="button button-outline" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={loading}>
              {loading ? 'Creating…' : 'Create group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
