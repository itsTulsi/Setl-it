import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { activityService } from '../lib/api/activityService';
import { groupService } from '../lib/api/groupService';
import { Icon } from '../components/common/Icon';
import { formatDate } from '../lib/formatters';
import { ActivityLog, Group } from '../types';

export const ActivityPage: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'expense' | 'settlement' | 'member'>('all');

  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => groupService.listGroups(),
  });

  const { data: activities = [] } = useQuery<ActivityLog[]>({
    queryKey: ['activity', groups.map((g) => g.id)],
    queryFn: () => activityService.getUserActivity(groups.map((g) => g.id)),
    enabled: groups.length > 0,
  });

  const filteredActivities = activities.filter((a) => {
    if (filter === 'all') return true;
    const type = a.eventType?.toLowerCase() || '';
    if (filter === 'expense') return type.includes('expense');
    if (filter === 'settlement') return type.includes('settlement');
    if (filter === 'member') return type.includes('member') || type.includes('invitation');
    return true;
  });

  // Group by date day
  const grouped: { day: string; items: ActivityLog[] }[] = [];
  filteredActivities.forEach((a) => {
    const day = formatDate(a.createdAt ? a.createdAt.slice(0, 10) : new Date().toISOString());
    let g = grouped[grouped.length - 1];
    if (!g || g.day !== day) {
      g = { day, items: [] };
      grouped.push(g);
    }
    g.items.push(a);
  });

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">THE PAPER TRAIL</p>
          <h1 className="page-title">Activity</h1>
          <p className="page-subtitle">
            Authoritative activity logs recorded by the Spring Boot backend.
          </p>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent activity</h2>
            <p className="card-description">
              Events written upon successful transaction completions
            </p>
          </div>
          <span className="pill pill-gray">{activities.length} events</span>
        </div>

        <div className="card-body">
          <div className="activity-filter-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div className="filter-pills">
              <button
                className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                Everything
              </button>
              <button
                className={`filter-pill ${filter === 'expense' ? 'active' : ''}`}
                onClick={() => setFilter('expense')}
              >
                Expenses
              </button>
              <button
                className={`filter-pill ${filter === 'settlement' ? 'active' : ''}`}
                onClick={() => setFilter('settlement')}
              >
                Settlements
              </button>
              <button
                className={`filter-pill ${filter === 'member' ? 'active' : ''}`}
                onClick={() => setFilter('member')}
              >
                Members
              </button>
            </div>
            <span style={{ fontSize: '10px', color: '#9ba7a3' }}>Newest first</span>
          </div>

          <div className="timeline">
            {grouped.length > 0 ? (
              grouped.map((group, gIdx) => (
                <div key={gIdx}>
                  <div className="timeline-day">{group.day}</div>
                  {group.items.map((item) => {
                    const isSettlement = item.eventType?.includes('SETTLEMENT');
                    const isMember = item.eventType?.includes('MEMBER') || item.eventType?.includes('INVITATION');
                    const icon = isSettlement ? 'exchange' : isMember ? 'users' : 'receipt';
                    const bg = isSettlement ? '#e2f5e9' : isMember ? '#edf3ff' : '#fff1e4';
                    const color = isSettlement ? '#20875d' : isMember ? '#5276b9' : '#c17e3e';
                    const time = item.createdAt
                      ? new Date(item.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '';

                    return (
                      <div key={item.id} className="timeline-event">
                        <span
                          className="timeline-icon"
                          style={{ background: bg, color }}
                        >
                          <Icon name={icon} />
                        </span>
                        <div className="timeline-content">
                          <p>
                            <strong>{item.actorName || 'User'}</strong> {item.description}
                            {item.groupName && (
                              <>
                                {' '}
                                in <strong>{item.groupName}</strong>
                              </>
                            )}
                            .
                          </p>
                          <small>{time}</small>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Icon name="clock" />
                </div>
                <h3>No activity matches this filter</h3>
                <p>Try another filter, or perform actions to see activity logs.</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
};
