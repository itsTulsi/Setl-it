import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { groupService } from '../lib/api/groupService';
import { expenseService } from '../lib/api/expenseService';
import { friendService } from '../lib/api/friendService';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/common/Icon';
import { LoadingBlock } from '../components/common/QueryState';
import {
  computeInitials,
  formatCurrency,
  formatDate,
  getAvatarToneClass,
  getCategoryIcon,
} from '../lib/formatters';
import { DiscoveredUser, Expense, Group } from '../types';

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const q = (searchParams.get('q') || '').trim();
  const [localInput, setLocalInput] = useState(q);

  useEffect(() => {
    setLocalInput(q);
  }, [q]);

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const { data: allExpenses = [], isLoading: expLoading } = useQuery<Expense[]>({
    queryKey: ['all-expenses', groups.map((g) => g.id).join(',')],
    queryFn: async () => {
      if (groups.length === 0) return [];
      const res = await Promise.all(groups.map((g) => expenseService.getGroupExpenses(g.id)));
      return res.flat();
    },
    enabled: groups.length > 0,
  });

  const { data: people = [], isLoading: peopleLoading } = useQuery<DiscoveredUser[]>({
    queryKey: ['search-people', q],
    queryFn: () => (q ? friendService.searchUsers(q, 'name') : Promise.resolve([])),
    enabled: !!q,
  });

  const ql = q.toLowerCase();
  const matchingExpenses = q
    ? allExpenses.filter(
        (e) =>
          e.description.toLowerCase().includes(ql) ||
          e.category.toLowerCase().includes(ql) ||
          (e.paidByName || '').toLowerCase().includes(ql)
      )
    : [];

  const matchingGroups = q
    ? groups.filter(
        (g) =>
          g.name.toLowerCase().includes(ql) ||
          (g.description || '').toLowerCase().includes(ql)
      )
    : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(localInput.trim() ? { q: localInput.trim() } : {});
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">GLOBAL SEARCH</p>
          <h1 className="page-title">{q ? `Results for “${q}”` : 'Search workspace'}</h1>
          <p className="page-subtitle">
            Search across shared expenses, groups, and people on Setl-it.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="heading-actions">
          <input
            className="field"
            style={{ width: '240px', minHeight: '40px' }}
            placeholder="Search expenses, groups, people…"
            value={localInput}
            onChange={(e) => setLocalInput(e.target.value)}
          />
          <button type="submit" className="button button-primary">
            <Icon name="search" /> Search
          </button>
        </form>
      </div>

      {!q ? (
        <section className="card">
          <div className="empty-state">
            <div className="empty-state-icon">
              <Icon name="search" />
            </div>
            <h3>Type anything to search</h3>
            <p>Find a dinner bill, trip group, or friend by name.</p>
          </div>
        </section>
      ) : (
        <div className="social-section-stack">
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Expenses ({matchingExpenses.length})</h2>
                <p className="card-description">Matching items from your group ledgers</p>
              </div>
              <button
                type="button"
                className="text-link"
                onClick={() => navigate(`/expenses?q=${encodeURIComponent(q)}`)}
              >
                Open in Expenses <span>↗</span>
              </button>
            </div>
            <div className="card-body">
              {expLoading ? (
                <LoadingBlock label="Searching expenses" />
              ) : matchingExpenses.length > 0 ? (
                matchingExpenses.slice(0, 8).map((exp) => {
                  const grp = groups.find((g) => g.id === exp.groupId);
                  return (
                    <div
                      key={exp.id}
                      className="member-row"
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/groups/${exp.groupId}`)}
                    >
                      <span className="expense-category-icon category-pill">
                        <Icon name={getCategoryIcon(exp.category)} />
                      </span>
                      <div className="member-copy">
                        <strong>{exp.description}</strong>
                        <small>
                          {grp?.name || 'Group'} · {formatDate(exp.expenseDate)}
                        </small>
                      </div>
                      <strong>{formatCurrency(exp.amountPaise)}</strong>
                    </div>
                  );
                })
              ) : (
                <p className="muted" style={{ fontSize: 13 }}>No matching expenses found.</p>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Groups ({matchingGroups.length})</h2>
              </div>
            </div>
            <div className="card-body">
              {matchingGroups.length > 0 ? (
                matchingGroups.map((grp) => (
                  <div
                    key={grp.id}
                    className="member-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/groups/${grp.id}`)}
                  >
                    <span className="group-emoji" style={{ background: '#e5f4eb' }}>
                      {grp.emoji}
                    </span>
                    <div className="member-copy">
                      <strong>{grp.name}</strong>
                      <small>{grp.memberCount || 1} members</small>
                    </div>
                    <span className="text-link">Open ↗</span>
                  </div>
                ))
              ) : (
                <p className="muted" style={{ fontSize: 13 }}>No matching groups found.</p>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">People ({people.length})</h2>
                <p className="card-description">Setl-it users matching your query</p>
              </div>
              <button
                type="button"
                className="text-link"
                onClick={() => navigate(`/friends?tab=find&q=${encodeURIComponent(q)}`)}
              >
                Open in Discover <span>↗</span>
              </button>
            </div>
            <div className="card-body">
              {peopleLoading ? (
                <LoadingBlock label="Searching people" />
              ) : people.length > 0 ? (
                people.map((person) => (
                  <div key={person.id} className="member-row">
                    <span className={`avatar ${getAvatarToneClass(person.id)}`}>
                      {person.initials || computeInitials(person.displayName)}
                    </span>
                    <div className="member-copy">
                      <strong>{person.displayName}</strong>
                      <small>{person.maskedUpi || person.maskedMobile || 'Setl-it user'}</small>
                    </div>
                    <button
                      type="button"
                      className="button button-outline button-small"
                      onClick={async () => {
                        try {
                          await friendService.sendFriendRequest(person.id);
                          showToast('Friend request sent', `Sent request to ${person.displayName}.`, 'success');
                        } catch (err: any) {
                          showToast('Request failed', err?.message || 'Could not send request', 'error');
                        }
                      }}
                    >
                      + Add friend
                    </button>
                  </div>
                ))
              ) : (
                <p className="muted" style={{ fontSize: 13 }}>No matching people found.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
};
