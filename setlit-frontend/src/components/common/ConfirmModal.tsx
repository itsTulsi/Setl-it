import React from 'react';
import { ModalShell } from './ModalShell';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isDanger = false,
  isLoading = false,
  onConfirm,
  onClose,
  children,
}) => {
  return (
    <ModalShell isOpen={isOpen} title={title} subtitle={description} onClose={onClose}>
      <div className="modal-body">
        {children}
        <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
          <button type="button" className="button button-outline" onClick={onClose} disabled={isLoading}>
            {cancelText}
          </button>
          <button
            type="button"
            className={`button ${isDanger ? 'button-danger' : 'button-primary'}`}
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? 'Processing…' : confirmText}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
