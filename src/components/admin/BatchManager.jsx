import React, { useState, useMemo } from 'react';
import { Plus, Edit2, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { api } from '../../services/api';

export function BatchManager({ batches = [], languages = [], subjects = [], chapters = [], onRefresh, showFeedback }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ id: '', name: '', language: 'all', subject: 'all', status: 'active' });
  const [saving, setSaving] = useState(false);

  const [filterLang, setFilterLang] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');

  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Available subjects based on filterLang
  const availableSubjectsForFilter = useMemo(() => {
    if (filterLang === 'all') return subjects;
    return subjects.filter(s => !s.language || s.language === 'all' || s.language.toLowerCase() === filterLang.toLowerCase());
  }, [subjects, filterLang]);

  // Compute chapter counts and contexts for each batch
  const batchMeta = useMemo(() => {
    const meta = {};
    (chapters || []).forEach(c => {
      const bName = (c.batch || '').trim().toLowerCase();
      if (!bName) return;
      if (!meta[bName]) {
        meta[bName] = { count: 0, languages: new Set(), subjects: new Set() };
      }
      meta[bName].count++;
      if (c.language) meta[bName].languages.add(c.language.toLowerCase());
      if (c.subject) meta[bName].subjects.add(c.subject.toLowerCase());
    });
    return meta;
  }, [chapters]);

  // Filter batches based on filterLang and filterSubject
  const filtered = useMemo(() => {
    return (batches || []).filter(b => {
      const bKey = (b.name || b.id || '').trim().toLowerCase();
      const meta = batchMeta[bKey] || { count: 0, languages: new Set(), subjects: new Set() };

      // Language check
      let matchLang = filterLang === 'all';
      if (!matchLang) {
        if (b.language && (b.language === 'all' || b.language.toLowerCase() === filterLang.toLowerCase())) {
          matchLang = true;
        } else if (meta.languages.has(filterLang.toLowerCase())) {
          matchLang = true;
        }
      }

      // Subject check
      let matchSub = filterSubject === 'all';
      if (!matchSub) {
        if (b.subject && (b.subject === 'all' || b.subject.toLowerCase() === filterSubject.toLowerCase())) {
          matchSub = true;
        } else if (meta.subjects.has(filterSubject.toLowerCase())) {
          matchSub = true;
        }
      }

      return matchLang && matchSub;
    });
  }, [batches, filterLang, filterSubject, batchMeta]);

  // Handle reorder within filtered view
  const handleMove = async (batchItem, direction) => {
    const currentFilteredIdx = filtered.findIndex(b => b.id === batchItem.id);
    const targetFilteredIdx = direction === 'up' ? currentFilteredIdx - 1 : currentFilteredIdx + 1;
    if (targetFilteredIdx < 0 || targetFilteredIdx >= filtered.length) return;

    const targetItem = filtered[targetFilteredIdx];

    const newItems = [...batches];
    const idxA = newItems.findIndex(b => b.id === batchItem.id);
    const idxB = newItems.findIndex(b => b.id === targetItem.id);
    if (idxA === -1 || idxB === -1) return;

    const temp = newItems[idxA];
    newItems[idxA] = newItems[idxB];
    newItems[idxB] = temp;

    try {
      await api.reorderMasterItems('batches', newItems);
      showFeedback('Batch order updated.');
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to reorder batches.', 'error');
    }
  };

  const openAdd = () => {
    setEditingItem(null);
    setForm({
      id: '',
      name: '',
      language: filterLang !== 'all' ? filterLang : 'all',
      subject: filterSubject !== 'all' ? filterSubject : 'all',
      status: 'active'
    });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingItem(b);
    setForm({
      id: b.id,
      name: b.name,
      language: b.language || 'all',
      subject: b.subject || 'all',
      status: b.status || 'active'
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.id.trim() || !form.name.trim()) return;

    setSaving(true);
    try {
      await api.saveMasterItem('batches', form, editingItem ? editingItem.id : null);
      showFeedback(`Batch "${form.name}" saved successfully.`);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to save batch.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (b) => {
    try {
      await api.toggleMasterStatus('batches', b.id);
      showFeedback(`Status for "${b.name}" updated.`);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to toggle status.', 'error');
    }
  };

  const confirmDelete = (b) => {
    setItemToDelete(b);
    setDeleteModalOpen(true);
  };

  const executeDelete = async () => {
    if (!itemToDelete) return;
    try {
      await api.deleteMasterItem('batches', itemToDelete.id);
      showFeedback(`Batch "${itemToDelete.name}" deleted successfully.`);
      setDeleteModalOpen(false);
      setItemToDelete(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete batch.', 'error');
    }
  };

  return (
    <div>
      {/* Top Header with Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>Batches Master</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Manage and reorder study batches filtered by Language and Subject</p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Language Filter */}
          <select
            className="form-select"
            value={filterLang}
            onChange={(e) => {
              setFilterLang(e.target.value);
            }}
            style={{ padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}
          >
            <option value="all">All Languages</option>
            {languages.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>

          {/* Subject Filter */}
          <select
            className="form-select"
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            style={{ padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}
          >
            <option value="all">All Subjects</option>
            {availableSubjectsForFilter.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <button className="btn-primary" onClick={openAdd}>
            <Plus size={16} style={{ display: 'inline', marginRight: 4 }} />
            <span>Add Batch</span>
          </button>
        </div>
      </div>

      {/* Batches Table */}
      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>Order</th>
              <th>Batch Code / ID</th>
              <th>Display Label</th>
              <th>Assigned Subject</th>
              <th>Assigned Language</th>
              <th style={{ textAlign: 'center' }}>Chapters</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map((b, idx) => {
                const isActive = (b.status || 'active') === 'active';
                const bKey = (b.name || b.id || '').trim().toLowerCase();
                const count = batchMeta[bKey]?.count || 0;
                const subjObj = subjects.find(s => s.id === b.subject);
                const langObj = languages.find(l => l.id === b.language);

                return (
                  <tr key={b.id}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <button
                          type="button"
                          className="table-action-btn"
                          style={{ padding: '1px 3px' }}
                          disabled={idx === 0}
                          onClick={() => handleMove(b, 'up')}
                          title="Move Up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="table-action-btn"
                          style={{ padding: '1px 3px' }}
                          disabled={idx === filtered.length - 1}
                          onClick={() => handleMove(b, 'down')}
                          title="Move Down"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{b.id}</td>
                    <td style={{ fontWeight: 600 }}>{b.name}</td>
                    <td>
                      {b.subject === 'all' || !b.subject ? (
                        <span style={{ color: '#0284c7', fontWeight: 600, fontSize: '0.82rem' }}>All Subjects</span>
                      ) : (
                        subjObj ? subjObj.name : b.subject
                      )}
                    </td>
                    <td>
                      {b.language === 'all' || !b.language ? (
                        <span style={{ color: '#0284c7', fontWeight: 600, fontSize: '0.82rem' }}>All Languages</span>
                      ) : (
                        langObj ? langObj.name : b.language
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ 
                        padding: '2px 8px', 
                        borderRadius: '12px', 
                        fontSize: '0.78rem', 
                        fontWeight: 700,
                        background: count > 0 ? 'rgba(2, 132, 199, 0.1)' : 'var(--bg-subtle)',
                        color: count > 0 ? '#0284c7' : 'var(--text-muted)'
                      }}>
                        {count} chapters
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`status-badge ${isActive ? 'published' : 'draft'}`}
                        onClick={() => handleToggle(b)}
                        title="Click to toggle status"
                      >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                        <span>{isActive ? 'Active' : 'Disabled'}</span>
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="table-action-btn" onClick={() => openEdit(b)} title="Edit Batch">
                        <Edit2 size={16} />
                      </button>
                      <button className="table-action-btn delete" onClick={() => confirmDelete(b)} title="Delete Batch">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
                  No batches found for the selected Language & Subject filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem' }}>
              {editingItem ? 'Edit Batch' : 'Add New Batch'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Batch ID (e.g. 2025, 2023, q & a) *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value.trim() })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Display Label (e.g. 2025, Q & A) *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Associated Subject *</label>
                <select
                  className="form-select"
                  value={form.subject || 'all'}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                >
                  <option value="all">All Subjects (Universal)</option>
                  {subjects.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Associated Language *</label>
                <select
                  className="form-select"
                  value={form.language || 'all'}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                >
                  <option value="all">All Languages (Universal)</option>
                  {languages.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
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

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Batch"
        message={`Are you sure you want to delete batch "${itemToDelete?.name || ''}"?`}
        onConfirm={executeDelete}
        onCancel={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
      />
    </div>
  );
}
