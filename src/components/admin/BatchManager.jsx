import React, { useState, useMemo } from 'react';
import { Plus, Edit2, Trash2, ArrowUp, ArrowDown, X, MessageCircle, ExternalLink, Calendar } from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { api } from '../../services/api';
import { getBatchDateStatus, formatBatchDate, formatBatchDuration } from '../../utils/batchUtils';

export function BatchManager({ batches = [], languages = [], subjects = [], chapters = [], onRefresh, showFeedback }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ id: '', name: '', language: 'kannada', subject: 'ast-kn', start_date: '', end_date: '', whatsapp_url: '', status: 'active' });
  const [saving, setSaving] = useState(false);

  const [filterLang, setFilterLang] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');

  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Available subjects for the top filter based on filterLang
  const availableFilterSubjects = useMemo(() => {
    if (filterLang === 'all') return subjects;
    return subjects.filter(s => (s.language || '').toLowerCase() === filterLang.toLowerCase());
  }, [subjects, filterLang]);

  // Available subjects for the Add/Edit form based on form.language
  const availableFormSubjects = useMemo(() => {
    return subjects.filter(s => (s.language || '').toLowerCase() === (form.language || '').toLowerCase());
  }, [subjects, form.language]);

  // Compute chapter counts for each batch scoped by language + subject + batch
  const batchMeta = useMemo(() => {
    const counts = {};
    (chapters || []).forEach(c => {
      const lang = (c.language || c.lang || '').trim().toLowerCase();
      const sub = (c.subject || '').trim().toLowerCase();
      const bName = (c.batch || '').trim().toLowerCase();
      if (!bName) return;
      const key = `${lang}_${sub}_${bName}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [chapters]);

  // Filter batches based on filterLang and filterSubject
  const filtered = useMemo(() => {
    return batches.filter(b => {
      const matchLang = filterLang === 'all' || (b.language || '').toLowerCase() === filterLang.toLowerCase();
      const matchSub = filterSubject === 'all' || (b.subject || '').toLowerCase() === filterSubject.toLowerCase();
      return matchLang && matchSub;
    });
  }, [batches, filterLang, filterSubject]);

  const handleMove = async (batchItem, direction) => {
    const currentFilteredIdx = filtered.findIndex(b => 
      b.id === batchItem.id && b.language === batchItem.language && b.subject === batchItem.subject
    );
    const targetFilteredIdx = direction === 'up' ? currentFilteredIdx - 1 : currentFilteredIdx + 1;
    if (targetFilteredIdx < 0 || targetFilteredIdx >= filtered.length) return;

    const targetItem = filtered[targetFilteredIdx];

    const newItems = [...batches];
    const idxA = newItems.findIndex(b => 
      b.id === batchItem.id && b.language === batchItem.language && b.subject === batchItem.subject
    );
    const idxB = newItems.findIndex(b => 
      b.id === targetItem.id && b.language === targetItem.language && b.subject === targetItem.subject
    );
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
    const defaultLang = filterLang !== 'all' ? filterLang : (languages[0]?.id || 'kannada');
    const validSubs = subjects.filter(s => (s.language || '').toLowerCase() === defaultLang.toLowerCase());
    const defaultSub = filterSubject !== 'all' && validSubs.some(s => s.id === filterSubject)
      ? filterSubject
      : (validSubs[0]?.id || 'ast-kn');

    setForm({
      id: '',
      name: '',
      language: defaultLang,
      subject: defaultSub,
      start_date: '',
      end_date: '',
      whatsapp_url: '',
      status: 'active'
    });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingItem(b);
    const bLang = b.language || 'kannada';
    const validSubs = subjects.filter(s => (s.language || '').toLowerCase() === bLang.toLowerCase());
    setForm({
      id: b.id,
      name: b.name,
      language: bLang,
      subject: b.subject || validSubs[0]?.id || 'ast-kn',
      start_date: b.start_date || '',
      end_date: b.end_date || '',
      whatsapp_url: b.whatsapp_url || '',
      status: b.status || 'active'
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.id.trim() || !form.name.trim()) return;

    if (form.start_date && form.end_date && form.start_date > form.end_date) {
      showFeedback('Batch Start Date cannot be later than End Date.', 'error');
      return;
    }

    let cleanUrl = (form.whatsapp_url || '').trim();
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl) && cleanUrl.includes('whatsapp.com')) {
      cleanUrl = `https://${cleanUrl}`;
    }

    const payload = {
      ...form,
      id: form.id.trim(),
      name: form.name.trim(),
      start_date: (form.start_date || '').trim(),
      end_date: (form.end_date || '').trim(),
      whatsapp_url: cleanUrl
    };

    setSaving(true);
    try {
      await api.saveMasterItem(
        'batches',
        payload,
        editingItem ? editingItem.id : null,
        editingItem ? { language: editingItem.language, subject: editingItem.subject } : null
      );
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
      await api.toggleMasterStatus('batches', { id: b.id, language: b.language, subject: b.subject });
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
      await api.deleteMasterItem('batches', { 
        id: itemToDelete.id, 
        language: itemToDelete.language, 
        subject: itemToDelete.subject 
      });
      showFeedback(`Batch "${itemToDelete.name}" deleted successfully.`);
      setDeleteModalOpen(false);
      setItemToDelete(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete batch.', 'error');
    }
  };

  const handleModalLangChange = (newLang) => {
    const validSubs = subjects.filter(s => (s.language || '').toLowerCase() === newLang.toLowerCase());
    const nextSub = validSubs.some(s => s.id === form.subject) ? form.subject : (validSubs[0]?.id || '');
    setForm(prev => ({
      ...prev,
      language: newLang,
      subject: nextSub
    }));
  };

  return (
    <div>
      {/* Top Header with Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>Batches Master</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Manage and reorder study cohorts (Language ➔ Subject ➔ Batch)</p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Language Filter */}
          <select
            className="form-select"
            value={filterLang}
            onChange={(e) => {
              const newLang = e.target.value;
              setFilterLang(newLang);
              if (filterSubject !== 'all') {
                const valid = subjects.filter(s => newLang === 'all' || (s.language || '').toLowerCase() === newLang.toLowerCase());
                if (!valid.some(s => s.id === filterSubject)) {
                  setFilterSubject('all');
                }
              }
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
            {availableFilterSubjects.map(s => (
              <option key={`${s.language}_${s.id}`} value={s.id}>
                {s.name} {filterLang === 'all' ? `(${s.language})` : ''}
              </option>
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
              <th>Language</th>
              <th>Subject</th>
              <th>Batch Duration</th>
              <th style={{ textAlign: 'center' }}>Chapters</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map((b, idx) => {
                const dateStatus = getBatchDateStatus(b);
                const durationText = formatBatchDuration(b.start_date, b.end_date);
                const hasDates = Boolean((b.start_date || '').trim() || (b.end_date || '').trim());
                const langKey = (b.language || '').toLowerCase();
                const subKey = (b.subject || '').toLowerCase();
                const bKey = (b.name || b.id || '').trim().toLowerCase();
                const countKey = `${langKey}_${subKey}_${bKey}`;
                const count = batchMeta[countKey] || 0;

                const langObj = languages.find(l => (l.id || '').toLowerCase() === langKey);
                const subjObj = subjects.find(s => (s.id || '').toLowerCase() === subKey && (s.language || '').toLowerCase() === langKey);

                return (
                  <tr key={`${b.language}_${b.subject}_${b.id}`}>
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
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 600 }}>{b.name}</span>
                        {b.whatsapp_url && (
                          <a
                            href={b.whatsapp_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="badge-whatsapp-pill"
                            title={`WhatsApp Group: ${b.whatsapp_url}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MessageCircle size={12} />
                            <span>WA Group</span>
                          </a>
                        )}
                      </div>
                    </td>
                    <td>
                      <span style={{ 
                        fontSize: '0.74rem', 
                        padding: '2px 8px', 
                        borderRadius: '12px', 
                        background: 'var(--bg-card-header)', 
                        border: '1px solid var(--border-color)',
                        fontWeight: 600
                      }}>
                        {langObj?.name || b.language}
                      </span>
                    </td>
                    <td>{subjObj?.name || b.subject}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={13} style={{ color: hasDates ? 'var(--accent-color, #4f46e5)' : 'var(--text-muted)', flexShrink: 0 }} />
                        <span style={{ 
                          fontSize: '0.78rem', 
                          color: hasDates ? 'var(--text-primary)' : 'var(--text-muted)',
                          fontWeight: hasDates ? 600 : 400
                        }}>
                          {durationText}
                        </span>
                      </div>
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
                        className={`status-badge ${dateStatus.badgeClass}`}
                        onClick={() => handleToggle(b)}
                        title={`${dateStatus.tooltip} Click to toggle manual active/disabled.`}
                      >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                        <span>{dateStatus.label}</span>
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
                <td colSpan={9} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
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
          <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingItem ? 'Edit Batch' : 'Add New Batch'}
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
                  onChange={(e) => handleModalLangChange(e.target.value)}
                  required
                >
                  {languages.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Associated Subject *</label>
                <select
                  className="form-select"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  required
                >
                  {availableFormSubjects.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Batch ID (e.g. 2025, 2026, 2023) *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value.trim() })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Display Label (e.g. 2025, 2026) *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              {/* Batch Active Window: Start Date and End Date */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Calendar size={13} style={{ color: 'var(--accent-color)' }} />
                    <span>Batch Start Date</span>
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.start_date || ''}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Calendar size={13} style={{ color: 'var(--accent-color)' }} />
                    <span>Batch End Date</span>
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.end_date || ''}
                    min={form.start_date || undefined}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  />
                </div>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: -6, marginBottom: '0.85rem', display: 'block' }}>
                💡 Active Window: Batch will automatically be active only between Start Date and End Date. (Optional)
              </span>

              <div className="form-group">
                <label className="form-label">WhatsApp Group Invite URL (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="https://chat.whatsapp.com/..."
                  value={form.whatsapp_url || ''}
                  onChange={(e) => setForm({ ...form, whatsapp_url: e.target.value.trim() })}
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                  Used to share study notes and video updates directly with this batch group.
                </span>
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

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Batch"
        message={`Are you sure you want to delete batch "${itemToDelete?.name || ''}" (${itemToDelete?.id || ''})? Make sure no chapters depend on this batch.`}
        onConfirm={executeDelete}
        onCancel={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
      />
    </div>
  );
}
