import React, { useState, useRef, useMemo } from 'react';
import { Plus, Edit2, Trash2, ArrowUp, ArrowDown, Upload, Download, ExternalLink, Video, X } from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { YoutubeIcon } from '../common/YoutubeIcon';
import { extractYouTubeId } from '../live/LiveClassesPage';
import { api } from '../../services/api';
import { isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';

export function to24HourFormat(timeStr) {
  if (!timeStr) return '07:30';
  const str = String(timeStr).trim();

  // Match 24-hour HH:mm
  const match24 = str.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (match24) {
    return `${String(match24[1]).padStart(2, '0')}:${match24[2]}`;
  }

  // Match 12-hour hh:mm AM/PM
  const match12 = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = match12[2];
    const ampm = match12[3] ? match12[3].toUpperCase() : null;

    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  }

  return str;
}

export const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
export const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function parseHourMinute(timeStr) {
  const t24 = to24HourFormat(timeStr);
  const m = t24.match(/^(\d{2}):(\d{2})$/);
  if (m) {
    return { hour: m[1], minute: m[2] };
  }
  return { hour: '07', minute: '30' };
}

export function LiveClassManager({
  liveClasses = [],
  languages = [],
  subjects = [],
  batches = [],
  masterData,
  onRefresh,
  showFeedback
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [customBatchMode, setCustomBatchMode] = useState(false);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const fileInputRef = useRef(null);

  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [form, setForm] = useState({
    id: '',
    title: '',
    language: 'kannada',
    subject: 'astrology',
    batch: '2025',
    day_of_week: 'Sunday',
    date: '',
    time: '07:30',
    duration_minutes: 90,
    meet_url: '',
    instructor: 'Vaiswanara',
    topic: '',
    status: 'active'
  });

  // Available subjects filtered for current form.language
  const availableSubjects = useMemo(() => {
    const curLang = (form.language || '').toLowerCase().trim();
    if (!curLang) return subjects;
    return subjects.filter(s => {
      const sId = (s.id || s.name || '').toLowerCase();
      const masterSub = masterData?.subjects?.find(ms => (ms.id || ms.name || '').toLowerCase() === sId);
      const subLang = masterSub?.language || s.language || '';
      return isLanguageMatch(subLang, curLang);
    });
  }, [subjects, masterData, form.language]);

  // Available batches filtered for current form.language AND form.subject
  const availableBatches = useMemo(() => {
    const curLang = (form.language || '').toLowerCase().trim();
    const curSub = (form.subject || '').toLowerCase().trim();

    return batches.filter(b => {
      const bName = (b.name || b.id || '').toLowerCase().trim();
      const masterBatch = masterData?.batches?.find(mb => (mb.name || mb.id || '').toLowerCase().trim() === bName);
      const bLang = masterBatch?.language || b.language || '';
      const bSub = masterBatch?.subject || b.subject || '';

      return isLanguageMatch(bLang, curLang) && isSubjectMatch(bSub, curSub);
    });
  }, [batches, masterData, form.language, form.subject]);

  const displayBatches = useMemo(() => {
    const list = [...availableBatches];
    const curBatch = (form.batch || '').trim();
    if (curBatch && !list.some(b => (b.name || b.id || '').trim().toLowerCase() === curBatch.toLowerCase())) {
      list.push({ id: curBatch, name: curBatch });
    }
    return list;
  }, [availableBatches, form.batch]);

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    const curLang = newLang.toLowerCase().trim();

    const matchingSubs = subjects.filter(s => {
      const sId = (s.id || s.name || '').toLowerCase();
      const masterSub = masterData?.subjects?.find(ms => (ms.id || ms.name || '').toLowerCase() === sId);
      const subLang = masterSub?.language || s.language || '';
      return isLanguageMatch(subLang, curLang);
    });
    const nextSub = matchingSubs.some(s => (s.id || s.name || '').toLowerCase() === (form.subject || '').toLowerCase())
      ? form.subject
      : (matchingSubs[0]?.id || matchingSubs[0]?.name || '');

    const matchingBatches = batches.filter(b => {
      const bName = (b.name || b.id || '').toLowerCase().trim();
      const masterBatch = masterData?.batches?.find(mb => (mb.name || mb.id || '').toLowerCase().trim() === bName);
      const bLang = masterBatch?.language || b.language || '';
      const bSub = masterBatch?.subject || b.subject || '';
      return isLanguageMatch(bLang, curLang) && isSubjectMatch(bSub, nextSub);
    });
    const nextBatch = matchingBatches.some(b => (b.name || b.id || '').toLowerCase() === (form.batch || '').toLowerCase())
      ? form.batch
      : (matchingBatches[0]?.name || matchingBatches[0]?.id || '');

    setForm(prev => ({
      ...prev,
      language: newLang,
      subject: nextSub,
      batch: nextBatch
    }));
    setCustomBatchMode(!nextBatch);
  };

  const handleSubjectChange = (e) => {
    const newSub = e.target.value;
    const curLang = (form.language || '').toLowerCase().trim();
    const curSub = newSub.toLowerCase().trim();

    const matchingBatches = batches.filter(b => {
      const bName = (b.name || b.id || '').toLowerCase().trim();
      const masterBatch = masterData?.batches?.find(mb => (mb.name || mb.id || '').toLowerCase().trim() === bName);
      const bLang = masterBatch?.language || b.language || '';
      const bSub = masterBatch?.subject || b.subject || '';
      return isLanguageMatch(bLang, curLang) && isSubjectMatch(bSub, curSub);
    });
    const nextBatch = matchingBatches.some(b => (b.name || b.id || '').toLowerCase() === (form.batch || '').toLowerCase())
      ? form.batch
      : (matchingBatches[0]?.name || matchingBatches[0]?.id || '');

    setForm(prev => ({
      ...prev,
      subject: newSub,
      batch: nextBatch
    }));
    setCustomBatchMode(!nextBatch);
  };

  const handleMove = async (index, direction) => {
    const newItems = [...liveClasses];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newItems.length) return;

    const temp = newItems[index];
    newItems[index] = newItems[targetIdx];
    newItems[targetIdx] = temp;

    try {
      await api.reorderLiveClasses(newItems);
      showFeedback('Live classes order updated.');
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to reorder live classes.', 'error');
    }
  };

  const openAdd = () => {
    setEditingItem(null);
    const defLang = languages[0]?.id || 'kannada';
    const matchingSubs = subjects.filter(s => {
      const sId = (s.id || s.name || '').toLowerCase();
      const masterSub = masterData?.subjects?.find(ms => (ms.id || ms.name || '').toLowerCase() === sId);
      const subLang = (masterSub?.language || s.language || '').toLowerCase().trim();
      return !subLang || subLang === 'all' || subLang === defLang.toLowerCase();
    });
    const defSub = matchingSubs[0]?.id || matchingSubs[0]?.name || 'astrology';

    const matchingBatches = batches.filter(b => {
      const bName = (b.name || b.id || '').toLowerCase().trim();
      const masterBatch = masterData?.batches?.find(mb => (mb.name || mb.id || '').toLowerCase().trim() === bName);
      const bLang = (masterBatch?.language || b.language || '').toLowerCase().trim();
      const bSub = (masterBatch?.subject || b.subject || '').toLowerCase().trim();
      const matchLang = !bLang || bLang === 'all' || bLang === defLang.toLowerCase();
      const matchSub = !bSub || bSub === 'all' || bSub === defSub.toLowerCase();
      return matchLang && matchSub;
    });
    const defBatch = matchingBatches[0]?.name || matchingBatches[0]?.id || '';

    setForm({
      id: 'live-' + Date.now().toString().slice(-6),
      title: '',
      language: defLang,
      subject: defSub,
      batch: defBatch,
      day_of_week: 'Saturday',
      date: '',
      time: '07:30',
      duration_minutes: 90,
      meet_url: '',
      instructor: 'Vaiswanara',
      topic: '',
      status: 'active'
    });
    setCustomBatchMode(!defBatch);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      id: item.id,
      title: item.title,
      language: item.language || 'kannada',
      subject: item.subject || 'astrology',
      batch: item.batch || '2025',
      day_of_week: item.day_of_week || 'Saturday',
      date: item.date || '',
      time: to24HourFormat(item.time || '07:30'),
      duration_minutes: item.duration_minutes || 90,
      meet_url: item.meet_url || '',
      instructor: item.instructor || 'Vaiswanara',
      topic: item.topic || '',
      status: item.status || 'active'
    });
    setCustomBatchMode(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showFeedback('Please provide a class title.', 'error');
      return;
    }

    setSaving(true);
    try {
      await api.saveLiveClass(form, editingItem ? editingItem.id : null);
      showFeedback(`Live class "${form.title}" saved successfully.`);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to save live class.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item) => {
    const newStatus = (item.status || 'active') === 'active' ? 'inactive' : 'active';
    try {
      await api.saveLiveClass({ ...item, status: newStatus }, item.id);
      showFeedback(`Status for "${item.title}" updated.`);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to toggle status.', 'error');
    }
  };

  const confirmDelete = (item) => {
    setItemToDelete(item);
    setDeleteModalOpen(true);
  };

  const executeDelete = async () => {
    if (!itemToDelete) return;
    try {
      await api.deleteLiveClass(itemToDelete.id);
      showFeedback(`Live class "${itemToDelete.title}" deleted.`);
      setDeleteModalOpen(false);
      setItemToDelete(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete live class.', 'error');
    }
  };

  // CSV Import handler
  const handleCsvSubmit = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      showFeedback('Please choose a .csv file to import.', 'error');
      return;
    }

    setUploadingCsv(true);
    try {
      const res = await api.importLiveClassesCSV(csvFile);
      showFeedback(res.message || 'Live classes CSV imported successfully!');
      setCsvModalOpen(false);
      setCsvFile(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'CSV import failed.', 'error');
    } finally {
      setUploadingCsv(false);
    }
  };

  return (
    <div>
      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>Google Meet Live Classes</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Schedule and configure Google Meet live classes, weekly timings, and import via CSV
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* CSV Export */}
          <a
            href={api.getLiveClassesExportUrl()}
            className="btn-secondary"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0.45rem 0.85rem' }}
            download
            title="Download CSV Template & Current Live Classes"
          >
            <Download size={15} />
            <span>Export CSV</span>
          </a>

          {/* CSV Import */}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => { setCsvFile(null); setCsvModalOpen(true); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0.45rem 0.85rem' }}
            title="Import Live Classes from CSV file"
          >
            <Upload size={15} />
            <span>Import CSV</span>
          </button>

          {/* Add Live Class */}
          <button className="btn-primary" onClick={openAdd} style={{ padding: '0.45rem 0.95rem' }}>
            <Plus size={16} style={{ display: 'inline', marginRight: 4 }} />
            <span>Add Live Class</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>Order</th>
              <th>Class Title & Topic</th>
              <th>Language</th>
              <th>Subject</th>
              <th>Batch</th>
              <th>Weekly Schedule & Time</th>
              <th>Google Meet Link</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {liveClasses.length > 0 ? (
              liveClasses.map((item, idx) => {
                const isActive = (item.status || 'active') === 'active';
                const langObj = languages.find(l => l.id === item.language);
                const subjObj = subjects.find(s => s.id === item.subject);

                return (
                  <tr key={item.id}>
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
                          disabled={idx === liveClasses.length - 1}
                          onClick={() => handleMove(idx, 'down')}
                          title="Move Down"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>
                    </td>

                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{item.title}</div>
                      {item.topic && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                          {item.topic}
                        </div>
                      )}
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 1 }}>
                        Speaker: {item.instructor || 'Vaiswanara'}
                      </div>
                    </td>

                    <td>
                      <span className="meta-badge lang" style={{ fontSize: '0.75rem', padding: '2px 6px' }}>
                        {langObj ? langObj.name : (item.language || 'kannada').toUpperCase()}
                      </span>
                    </td>

                    <td>
                      <span className="meta-badge sub" style={{ fontSize: '0.75rem', padding: '2px 6px' }}>
                        {subjObj ? subjObj.name : (item.subject || 'astrology').toUpperCase()}
                      </span>
                    </td>

                    <td>
                      <span style={{ fontWeight: 600, fontSize: '0.82rem' }}>
                        {item.batch || '2025'}
                      </span>
                    </td>

                    <td>
                      <div style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.85rem' }}>
                        {item.day_of_week || 'Scheduled'} {item.date ? `(${item.date})` : ''} @ {item.time || '07:30'}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        Duration: {item.duration_minutes || 90} mins
                      </div>
                    </td>

                    <td>
                      {item.meet_url ? (
                        (() => {
                          const ytId = extractYouTubeId(item.meet_url);
                          if (ytId) {
                            return (
                              <a
                                href={item.meet_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#e50914', fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}
                                title={item.meet_url}
                              >
                                <YoutubeIcon size={14} color="#e50914" />
                                <span>YouTube Live</span>
                                <ExternalLink size={12} />
                              </a>
                            );
                          }
                          return (
                            <a
                              href={item.meet_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#1a73e8', fontWeight: 600, fontSize: '0.82rem', textDecoration: 'none' }}
                              title={item.meet_url}
                            >
                              <Video size={14} />
                              <span>Google Meet</span>
                              <ExternalLink size={12} />
                            </a>
                          );
                        })()
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No link set</span>
                      )}
                    </td>

                    <td>
                      {(() => {
                        const st = (item.status || 'active').toLowerCase().trim();
                        if (st === 'cancelled' || st === 'cancel') {
                          return (
                            <span className="status-badge" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#dc2626', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#dc2626' }} />
                              <span>Cancelled</span>
                            </span>
                          );
                        }
                        if (st === 'postponed' || st === 'postpone') {
                          return (
                            <span className="status-badge" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#d97706', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#d97706' }} />
                              <span>Postponed</span>
                            </span>
                          );
                        }
                        return (
                          <button
                            type="button"
                            className={`status-badge ${isActive ? 'published' : 'draft'}`}
                            onClick={() => handleToggle(item)}
                            title="Click to toggle status"
                          >
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                            <span>{isActive ? 'Active' : 'Disabled'}</span>
                          </button>
                        );
                      })()}
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <button className="table-action-btn" onClick={() => openEdit(item)} title="Edit Live Class">
                        <Edit2 size={16} />
                      </button>
                      <button className="table-action-btn delete" onClick={() => confirmDelete(item)} title="Delete Live Class">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
                  No live classes configured yet. Click "Add Live Class" or "Import CSV" to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ADD / EDIT LIVE CLASS MODAL */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingItem ? 'Edit Live Class Session' : 'Schedule New Live Class'}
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
                <label className="form-label">Class Title *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.title}
                  placeholder="e.g. Mana:Shaastra (Psychology) Interactive Live Session"
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>

              {/* Taxonomy Row 1: Language -> Subject -> Batch (Cascading) */}
              <div className="form-row-3">
                <div className="form-group">
                  <label className="form-label">Language *</label>
                  <select
                    className="form-select"
                    value={form.language}
                    onChange={handleLanguageChange}
                    required
                  >
                    {languages.map(l => (
                      <option key={l.id} value={l.id}>{l.name || l.id}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Subject *</label>
                  <select
                    className="form-select"
                    value={form.subject}
                    onChange={handleSubjectChange}
                    required
                  >
                    {availableSubjects.map(s => (
                      <option key={s.id || s.name} value={s.id || s.name}>{s.name || s.id}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                    <label className="form-label" style={{ margin: 0 }}>Batch *</label>
                    {displayBatches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCustomBatchMode(!customBatchMode)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--accent-color)',
                          fontSize: '0.74rem',
                          cursor: 'pointer',
                          fontWeight: 600,
                          padding: 0
                        }}
                      >
                        {customBatchMode ? 'Select from list' : '+ New Batch'}
                      </button>
                    )}
                  </div>

                  {displayBatches.length > 0 && !customBatchMode ? (
                    <select
                      className="form-select"
                      value={form.batch}
                      onChange={(e) => setForm({ ...form, batch: e.target.value })}
                      required
                    >
                      {displayBatches.map(b => (
                        <option key={b.id || b.name} value={b.name || b.id}>{b.name || b.id}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. 2026 or Batch 1"
                      value={form.batch}
                      onChange={(e) => setForm({ ...form, batch: e.target.value })}
                      required
                    />
                  )}
                </div>
              </div>

              {/* Row 2: Timing Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Day of Week *</label>
                  <select
                    className="form-select"
                    value={form.day_of_week}
                    onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}
                  >
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Date (Optional)</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.date || ''}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Class Time (IST) *</label>
                  <input
                    type="time"
                    className="form-input"
                    value={to24HourFormat(form.time)}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Duration (Minutes)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={form.duration_minutes}
                    min={15}
                    max={360}
                    onChange={(e) => setForm({ ...form, duration_minutes: parseInt(e.target.value, 10) || 90 })}
                  />
                </div>
              </div>

              {/* Row 3: Session Link */}
              <div className="form-group">
                <label className="form-label">Live Session URL (Google Meet or YouTube Live) *</label>
                <input
                  type="url"
                  className="form-input"
                  value={form.meet_url}
                  placeholder="https://meet.google.com/xyz OR https://youtube.com/live/xyz"
                  onChange={(e) => setForm({ ...form, meet_url: e.target.value })}
                  required
                />
                <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                  💡 Supports both <strong>Google Meet</strong> and <strong>YouTube Live</strong>. YouTube Live will automatically stream inside e-PATA!
                </div>
              </div>

              {/* Row 4: Instructor & Status */}
              <div className="form-row-equal-2">
                <div className="form-group">
                  <label className="form-label">Instructor / Speaker</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.instructor}
                    placeholder="Vaiswanara"
                    onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="active">Active (Scheduled & Countdown)</option>
                    <option value="cancelled">Cancelled (Class Cancelled Notice)</option>
                    <option value="postponed">Postponed (Class Postponed Notice)</option>
                    <option value="inactive">Disabled (Hidden)</option>
                  </select>
                </div>
              </div>

              {/* Row 5: Topic / Agenda */}
              <div className="form-group">
                <label className="form-label">Topic / Agenda</label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={form.topic}
                  placeholder="Key concepts, chapter reference or agenda for this live session..."
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Live Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV IMPORT MODAL */}
      {csvModalOpen && (
        <div className="modal-overlay" onClick={() => setCsvModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              Import Live Classes from CSV
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
              Upload a comma-separated (.csv) file containing your live class schedule. You can download the current CSV as a template first.
            </p>

            <form onSubmit={handleCsvSubmit}>
              <div
                style={{
                  border: '2px dashed var(--border-color)',
                  borderRadius: '12px',
                  padding: '2rem 1rem',
                  textAlign: 'center',
                  background: 'var(--bg-card-header)',
                  cursor: 'pointer',
                  marginBottom: '1rem'
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={32} style={{ color: 'var(--primary-color)', marginBottom: '0.5rem' }} />
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                  {csvFile ? csvFile.name : 'Click to select .csv file'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Supported columns: title, subject, language, batch, day_of_week, time, meet_url, instructor, topic
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) setCsvFile(e.target.files[0]);
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" onClick={() => setCsvModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={!csvFile || uploadingCsv}>
                  {uploadingCsv ? 'Importing...' : 'Upload & Import CSV'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Live Class"
        message={`Are you sure you want to delete "${itemToDelete?.title || ''}"?`}
        onConfirm={executeDelete}
        onCancel={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
      />
    </div>
  );
}
