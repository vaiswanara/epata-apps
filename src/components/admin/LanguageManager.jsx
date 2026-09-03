import React, { useState } from 'react';
import { Plus, Edit2, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { api } from '../../services/api';

export function LanguageManager({ languages, onRefresh, showFeedback }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ id: '', name: '', status: 'active' });
  const [saving, setSaving] = useState(false);

  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const handleMove = async (index, direction) => {
    const newItems = [...languages];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newItems.length) return;

    const temp = newItems[index];
    newItems[index] = newItems[targetIdx];
    newItems[targetIdx] = temp;

    try {
      await api.reorderMasterItems('languages', newItems);
      showFeedback('Language order updated.');
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to reorder languages.', 'error');
    }
  };

  const openAdd = () => {
    setEditingItem(null);
    setForm({ id: '', name: '', status: 'active' });
    setModalOpen(true);
  };

  const openEdit = (lang) => {
    setEditingItem(lang);
    setForm({ id: lang.id, name: lang.name, status: lang.status || 'active' });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.id.trim() || !form.name.trim()) return;

    setSaving(true);
    try {
      await api.saveMasterItem('languages', form, editingItem ? editingItem.id : null);
      showFeedback(`Language "${form.name}" saved successfully.`);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to save language.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (lang) => {
    try {
      await api.toggleMasterStatus('languages', lang.id);
      showFeedback(`Status for "${lang.name}" updated.`);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to toggle status.', 'error');
    }
  };

  const confirmDelete = (lang) => {
    setItemToDelete(lang);
    setDeleteModalOpen(true);
  };

  const executeDelete = async () => {
    if (!itemToDelete) return;
    try {
      await api.deleteMasterItem('languages', itemToDelete.id);
      showFeedback(`Language "${itemToDelete.name}" deleted successfully.`);
      setDeleteModalOpen(false);
      setItemToDelete(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete language.', 'error');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>Languages Master</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Manage all official languages available on e-PATA</p>
        </div>
        <button className="btn-primary" onClick={openAdd}>
          <Plus size={16} style={{ display: 'inline', marginRight: 4 }} />
          <span>Add Language</span>
        </button>
      </div>

      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>Order</th>
              <th>Language Code / ID</th>
              <th>Display Name</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {languages.length > 0 ? (
              languages.map((l, idx) => {
                const isActive = (l.status || 'active') === 'active';
                return (
                  <tr key={l.id}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <button
                          type="button"
                          className="table-action-btn"
                          style={{ padding: '1px 3px' }}
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, 'up')}
                          title="Move Up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="table-action-btn"
                          style={{ padding: '1px 3px' }}
                          disabled={idx === languages.length - 1}
                          onClick={() => handleMove(idx, 'down')}
                          title="Move Down"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{l.id}</td>
                    <td style={{ fontWeight: 600 }}>{l.name}</td>
                    <td>
                      <button
                        type="button"
                        className={`status-badge ${isActive ? 'published' : 'draft'}`}
                        onClick={() => handleToggle(l)}
                        title="Click to toggle status"
                      >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                        <span>{isActive ? 'Active' : 'Disabled'}</span>
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="table-action-btn" onClick={() => openEdit(l)} title="Edit Language">
                        <Edit2 size={16} />
                      </button>
                      <button className="table-action-btn delete" onClick={() => confirmDelete(l)} title="Delete Language">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
                  No languages registered yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem' }}>
              {editingItem ? 'Edit Language' : 'Add New Language'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Language Code (e.g. kannada, telugu, english) *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Display Name (e.g. Kannada, Telugu) *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-select"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="active">Active (Available)</option>
                  <option value="inactive">Disabled (Hidden)</option>
                </select>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Language'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Language"
        message={`Are you sure you want to delete language "${itemToDelete?.name || ''}" (${itemToDelete?.id || ''})? Make sure no chapters depend on this language.`}
        onConfirm={executeDelete}
        onCancel={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
      />
    </div>
  );
}
