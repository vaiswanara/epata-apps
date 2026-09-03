import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export function ConfirmModal({ isOpen, title, message, onConfirm, onCancel, confirmText = 'Yes, Delete', isDanger = true }) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onCancel} style={{ zIndex: 10000 }}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, padding: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(217, 48, 37, 0.12)',
            color: 'var(--danger-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <AlertTriangle size={24} />
          </div>

          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
              {title || 'Confirm Deletion'}
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {message}
            </p>
          </div>

          <button className="icon-btn" onClick={onCancel} style={{ padding: 4, width: 28, height: 28 }}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-actions" style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button 
            type="button" 
            className="btn-primary" 
            onClick={onConfirm}
            style={{ 
              background: isDanger ? 'var(--danger-color)' : 'var(--accent-color)', 
              borderColor: isDanger ? 'var(--danger-color)' : 'var(--accent-color)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <Trash2 size={16} />
            <span>{confirmText}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
