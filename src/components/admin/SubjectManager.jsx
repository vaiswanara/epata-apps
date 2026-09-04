import React, { useState } from 'react';
import { Plus, Edit2, Trash2, ArrowUp, ArrowDown, X } from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { api } from '../../services/api';

export function SubjectManager({ subjects = [], languages = [], onRefresh, showFeedback }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ id: '', name: '', language: 'kannada', status: 'active' });
  const [saving, setSaving] = useState(false);
  const [filterLang, setFilterLang] = useState('all');

  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const filtered = subjects.filter(s => {
    if (filterLang === 'all') return true;
    return (s.language || '').toLowerCase() === filterLang.toLowerCase();
  });

  const handleMove = async (sub, direction) => {
    const currentFilteredIdx = filtered.findIndex(s => s.id === sub.id && s.language === sub.language);
    const targetFilteredIdx = direction === 'up' ? currentFilteredIdx - 1 : currentFilteredIdx + 1;
    if (targetFilteredIdx < 0 || targetFilteredIdx >= filtered.length) return;

    const targetSub = filtered[targetFilteredIdx];

    const newItems = [...subjects];
    const idxA = newItems.findIndex(s => s.id === sub.id && s.language === sub.language);
    const idxB = newItems.findIndex(s => s.id === targetSub.id && s.language === targetSub.language);
    if (idxA === -1 || idxB === -1) return;

    const temp = newItems[idxA];
    newItems[idxA] = newItems[idxB];
    newItems[idxB] = temp;

    try {
      await api.reorderMasterItems('subjects', newItems);
      showFeedback('Subject order updated.');
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to reorder subjects.', 'error');
    }
  };

  const openAdd = () => {
    setEditingItem(null);
    setForm({
      id: '',
      name: '',
      language: filterLang !== 'all' ? filterLang : (languages[0]?.id || 'kannada'),
      status: 'active'
    });
    setModalOpen(true);
  };

  const openEdit = (sub) => {
    setEditingItem(sub);
    setForm({
      id: sub.id,
      name: sub.name,
      language: sub.language || 'kannada',
      status: sub.status || 'active'
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.id.trim() || !form.name.trim()) return;

    setSaving(true);
    try {
      await api.saveMasterItem(
        'subjects',
        form,
        editingItem ? editingItem.id : null,
        editingItem ? { language: editingItem.language } : null
      );
      showFeedback(`Subject "${form.name}" saved successfully.`);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to save subject.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (sub) => {
    try {
      await api.toggleMasterStatus('subjects', { id: sub.id, language: sub.language });
      showFeedback(`Status for "${sub.name}" updated.`);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to toggle status.', 'error');
    }
  };

  const confirmDelete = (sub) => {
    setItemToDelete(sub);
    setDeleteModalOpen(true);
  };

  const executeDelete = async () => {
    if (!itemToDelete) return;
    try {
      await api.deleteMasterItem('subjects', { id: itemToDelete.id, language: itemToDelete.language });
      showFeedback(`Subject "${itemToDelete.name}" deleted successfully.`);
      setDeleteModalOpen(false);
      setItemToDelete(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete subject.', 'error');
    }
  };

  return (
    <div>
      {/* Top Header with Filter */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>Subjects Master</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Manage curriculum subjects filtered by Language</p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          <select
            className="form-select"
            value={filterLang}
            onChange={(e) => setFilterLang(e.target.value)}
            style={{ padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}
          >
            <option value="all">All Languages</option>
            {languages.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>

          <button className="btn-primary" onClick={openAdd}>
            <Plus size={16} style={{ display: 'inline', marginRight: 4 }} />
            <span>Add Subject</span>
          </button>
        </div>
      </div>

      {/* Subjects Table */}
      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>Order</th>
              <th>Subject Code / ID</th>
              <th>Display Name</th>
              <th>Language</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map((s, idx) => {
                const isActive = (s.status || 'active') === 'active';
                const langObj = languages.find(l => (l.id || '').toLowerCase() === (s.language || '').toLowerCase());

                return (
                  <tr key={`${s.language}_${s.id}`}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <button
                          type="button"
                          className="table-action-btn"
                          style={{ padding: '1px 3px' }}
                          disabled={idx === 0}
                          onClick={() => handleMove(s, 'up')}
                          title="Move Up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="table-action-btn"
                          style={{ padding: '1px 3px' }}
                          disabled={idx === filtered.length - 1}
                          onClick={() => handleMove(s, 'down')}
                          title="Move Down"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{s.id}</td>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td>
                      <span style={{ 
                        fontSize: '0.76rem', 
                        padding: '2px 8px', 
                        borderRadius: '12px', 
                        background: 'var(--bg-card-header)', 
                        border: '1px solid var(--border-color)',
                        fontWeight: 600
                      }}>
                        {langObj?.name || s.language}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`status-badge ${isActive ? 'published' : 'draft'}`}
                        onClick={() => handleToggle(s)}
                        title="Click to toggle status"
                      >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                        <span>{isActive ? 'Active' : 'Disabled'}</span>
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="table-action-btn" onClick={() => openEdit(s)} title="Edit Subject">
                        <Edit2 size={16} />
                      </button>
                      <button className="table-action-btn delete" onClick={() => confirmDelete(s)} title="Delete Subject">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
                  No subjects found for the selected language.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingItem ? 'Edit Subject' : 'Add New Subject'}
              </h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label className="form-label">Language *</label>
                <select
                  className="form-select"
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                  required
                >
                  {languages.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Subject Code / ID (e.g. astrology, psychology) *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Subject Display Name (e.g. Astrology) *</label>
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
                  {saving ? 'Saving...' : 'Save Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Subject"
        message={`Are you sure you want to delete subject "${itemToDelete?.name || ''}" (${itemToDelete?.id || ''})? Make sure no chapters depend on this subject.`}
        onConfirm={executeDelete}
        onCancel={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
      />
    </div>
  );
}
