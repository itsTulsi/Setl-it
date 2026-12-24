import React from 'react';
import { useToast } from '../../hooks/useToast';
import { Icon } from './Icon';

export const ToastStack: React.FC = () => {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const iconName =
          toast.type === 'success'
            ? 'check'
            : toast.type === 'error'
            ? 'close'
            : toast.type === 'warn'
            ? 'bell'
            : 'spark';

        return (
          <div
            key={toast.id}
            className={`toast toast-${toast.type}`}
            onClick={() => removeToast(toast.id)}
            role="status"
            style={{ cursor: 'pointer' }}
          >
            <div className="toast-icon">
              <Icon name={iconName} />
            </div>
            <div>
              <strong>{toast.title}</strong>
              {toast.message && <p>{toast.message}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
};
