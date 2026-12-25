import React from 'react';
import { Icon } from './Icon';

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
  <div className="loading-state" role="status" aria-live="polite">
    <div className="skeleton-line wide" />
    <div className="skeleton-line medium" />
    <div className="skeleton-line short" />
    <span className="sr-only">{label}</span>
  </div>
);

export const ErrorRetryCard: React.FC<{
  title?: string;
  message?: string;
  onRetry: () => void;
}> = ({
  title = "Couldn't load this right now",
  message = 'Check your connection or try refreshing.',
  onRetry,
}) => (
  <div className="empty-state error-retry-state" role="alert">
    <div className="empty-state-icon" style={{ background: '#fff0ee', color: '#c04c4c' }}>
      <Icon name="alert" />
    </div>
    <h3>{title}</h3>
    <p>{message}</p>
    <button type="button" className="button button-outline button-small" onClick={onRetry}>
      Retry
    </button>
  </div>
);
