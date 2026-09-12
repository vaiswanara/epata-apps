import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Mail,
  Plus,
  Trash2,
  Edit2,
  Radio,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  Sparkles,
  Megaphone,
  Eye,
  EyeOff,
  ExternalLink,
  RotateCw,
  Send,
  Zap,
  Bookmark,
  FileText,
  Clock,
  Image as ImageIcon,
  Search,
  Filter,
  X,
  Calendar,
  Layers,
  Check
} from 'lucide-react';
import { api } from '../../services/api';
import { ConfirmModal } from '../common/ConfirmModal';
import { getMessageTemplates, TEMPLATES_UPDATED_EVENT } from '../../utils/messageTemplateUtils';
import MessageFormattingToolbar from './MessageFormattingToolbar';
import FormattedMessageText from '../common/FormattedMessageText';

export function InAppMessageManager({
  masterData,
  onTriggerTestPopup,
  showFeedback,
  initialTemplate,
  onClearInitialTemplate,
  onOpenTemplates
}) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Layout mode: 'side' (side-by-side) | 'stacked' (preview below)
  const [previewLayout, setPreviewLayout] = useState('side');

  // History Filter & Search
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all', 'active', 'popup', 'expired'
  const [historySearch, setHistorySearch] = useState('');

  // Templates list state
  const [availableTemplates, setAvailableTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const contentTextareaRef = useRef(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formType, setFormType] = useState('announcement');
  const [formLang, setFormLang] = useState('all');
  const [formSubject, setFormSubject] = useState('all');
  const [formBatch, setFormBatch] = useState('all');
  const [formActionLabel, setFormActionLabel] = useState('');
  const [formActionUrl, setFormActionUrl] = useState('');
  const [formBannerUrl, setFormBannerUrl] = useState('');
  const [formExpiresAt, setFormExpiresAt] = useState('');
  const [formIsPopup, setFormIsPopup] = useState(true);
  const [formStatus, setFormStatus] = useState('active');

  const [saving, setSaving] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, id: null, title: '' });

  // Load Templates
  const reloadTemplates = () => {
    setAvailableTemplates(getMessageTemplates());
  };

  useEffect(() => {
    reloadTemplates();
    window.addEventListener(TEMPLATES_UPDATED_EVENT, reloadTemplates);
    return () => {
      window.removeEventListener(TEMPLATES_UPDATED_EVENT, reloadTemplates);
    };
  }, []);

  // Handle external initialTemplate passed from Templates tab
  useEffect(() => {
    if (initialTemplate) {
      applyTemplateData(initialTemplate);
      if (onClearInitialTemplate) onClearInitialTemplate();
    }
  }, [initialTemplate]);

  const applyTemplateData = (tpl) => {
    if (!tpl) return;
    setFormTitle(tpl.title || '');
    setFormContent(tpl.content || '');
    if (tpl.category) {
      setFormType(tpl.category);
    }
    if (tpl.action_label) setFormActionLabel(tpl.action_label);
    if (tpl.action_url) setFormActionUrl(tpl.action_url);
    if (showFeedback) {
      showFeedback(`Loaded template: "${tpl.title}"`, 'info');
    }
  };

  const handleApplyTemplate = (templateId) => {
    setSelectedTemplateId(templateId);
    if (!templateId) return;
    const found = availableTemplates.find(t => t.id === templateId);
    if (found) {
      applyTemplateData(found);
    }
  };

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const data = await api.getMessages();
      setMessages(data || []);
    } catch (err) {
      if (showFeedback) showFeedback(err.message || 'Failed to load messages.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  const resetForm = () => {
    setFormTitle('');
    setFormContent('');
    setFormType('announcement');
    setFormLang('all');
    setFormSubject('all');
    setFormBatch('all');
    setFormActionLabel('');
    setFormActionUrl('');
    setFormBannerUrl('');
    setFormExpiresAt('');
    setFormIsPopup(true);
    setFormStatus('active');
    setIsEditing(false);
    setEditingId(null);
    setSelectedTemplateId('');
  };

  const handleEditClick = (msg) => {
    setFormTitle(msg.title || '');
    setFormContent(msg.content || '');
    setFormType(msg.type || 'announcement');
    setFormLang(msg.language || 'all');
    setFormSubject(msg.subject || 'all');
    setFormBatch(msg.batch || 'all');
    setFormActionLabel(msg.action_label || msg.actionLabel || '');
    setFormActionUrl(msg.action_url || msg.actionUrl || '');
    setFormBannerUrl(msg.banner_url || '');
    setFormExpiresAt(msg.expires_at ? msg.expires_at.slice(0, 16).replace(' ', 'T') : '');
    setFormIsPopup(Boolean(msg.is_popup === 1 || msg.is_popup === true || msg.is_popup === '1'));
    setFormStatus(msg.status || 'active');
    setEditingId(msg.id);
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveMessage = async (e) => {
    if (e) e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) {
      if (showFeedback) showFeedback('Title and Content are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        id: isEditing ? editingId : (`msg_${Date.now()}_${Math.floor(Math.random() * 1000)}`),
        title: formTitle.trim(),
        content: formContent.trim(),
        type: formType,
        language: formLang,
        subject: formSubject,
        batch: formBatch,
        action_label: formActionLabel.trim(),
        action_url: formActionUrl.trim(),
        banner_url: formBannerUrl.trim(),
        expires_at: formExpiresAt ? formExpiresAt.replace('T', ' ') : null,
        is_popup: formIsPopup ? 1 : 0,
        status: formStatus,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
      };

      await api.saveMessage(payload);
      if (showFeedback) {
        showFeedback(`In-App Message ${isEditing ? 'updated' : 'broadcasted'} successfully!`, 'success');
      }

      resetForm();
      await fetchMessages();
    } catch (err) {
      if (showFeedback) showFeedback(err.message || 'Failed to save message.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMessage = async () => {
    if (!deleteModal.id) return;
    try {
      await api.deleteMessage(deleteModal.id);
      if (showFeedback) showFeedback('Message deleted successfully.', 'success');
      setDeleteModal({ isOpen: false, id: null, title: '' });
      await fetchMessages();
    } catch (err) {
      if (showFeedback) showFeedback(err.message || 'Failed to delete message.', 'error');
    }
  };

  const handleToggleStatus = async (msg) => {
    const nextStatus = (msg.status || 'active') === 'active' ? 'archived' : 'active';
    try {
      await api.toggleMessageStatus(msg.id, nextStatus);
      if (showFeedback) showFeedback(`Message marked as ${nextStatus}.`, 'success');
      await fetchMessages();
    } catch (err) {
      if (showFeedback) showFeedback(err.message || 'Failed to update status.', 'error');
    }
  };

  const handleTestPopupCurrent = () => {
    if (!formTitle.trim()) {
      if (showFeedback) showFeedback('Please type a title first to preview the popup.', 'warning');
      return;
    }
    const testMsg = {
      id: 'test_preview_' + Date.now(),
      title: formTitle,
      content: formContent || 'This is a live preview test of how students will see this announcement popup.',
      type: formType,
      action_label: formActionLabel,
      action_url: formActionUrl,
      banner_url: formBannerUrl,
      expires_at: formExpiresAt ? formExpiresAt.replace('T', ' ') : null,
      created_at: new Date().toISOString()
    };
    if (onTriggerTestPopup) {
      onTriggerTestPopup(testMsg);
    }
  };

  // Languages list from masterData
  const languagesList = useMemo(() => {
    const list = masterData?.languages || [];
    const map = new Map();
    list.forEach(l => {
      const id = (l.id || l.name || '').trim().toLowerCase();
      if (id && !map.has(id)) {
        const name = l.name || id;
        map.set(id, { id, name: name.charAt(0).toUpperCase() + name.slice(1) });
      }
    });
    return Array.from(map.values());
  }, [masterData]);

  // Unique, Deduplicated, Cascading Subjects List
  const uniqueSubjectsList = useMemo(() => {
    const map = new Map();
    (masterData?.subjects || []).forEach(s => {
      const subLang = (s.language_id || s.language || '').toLowerCase().trim();
      if (formLang !== 'all' && subLang && subLang !== formLang.toLowerCase()) {
        return;
      }
      const rawId = (s.id || s.name || '').trim();
      const lowerKey = rawId.toLowerCase();
      if (lowerKey && !map.has(lowerKey)) {
        const displayName = s.name || rawId;
        map.set(lowerKey, {
          id: lowerKey,
          name: displayName.charAt(0).toUpperCase() + displayName.slice(1)
        });
      }
    });
    return Array.from(map.values());
  }, [masterData, formLang]);

  // Unique, Deduplicated, Cascading Batches List
  const uniqueBatchesList = useMemo(() => {
    const map = new Map();
    (masterData?.batches || []).forEach(b => {
      const bLang = (b.language_id || b.language || '').toLowerCase().trim();
      const bSub = (b.subject_id || b.subject || '').toLowerCase().trim();

      if (formLang !== 'all' && bLang && bLang !== formLang.toLowerCase()) return;
      if (formSubject !== 'all' && bSub && bSub !== formSubject.toLowerCase()) return;

      const raw = (b.name || b.id || '').trim();
      const lowerKey = (b.id || raw).toLowerCase();
      if (lowerKey && !map.has(lowerKey)) {
        map.set(lowerKey, {
          id: b.id || raw,
          name: raw || b.id
        });
      }
    });
    return Array.from(map.values());
  }, [masterData, formLang, formSubject]);

  const handleLanguageChange = (newLang) => {
    setFormLang(newLang);
    setFormSubject('all');
    setFormBatch('all');
  };

  const handleSubjectChange = (newSub) => {
    setFormSubject(newSub);
    setFormBatch('all');
  };

  // Helpers for category badge config
  const getTypeConfig = (type) => {
    const t = (type || 'announcement').toLowerCase();
    switch (t) {
      case 'urgent':
        return { label: 'Urgent Alert', icon: <AlertTriangle size={13} />, color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)' };
      case 'live':
        return { label: 'Live Class', icon: <Radio size={13} />, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.12)' };
      case 'material':
        return { label: 'Study Notes', icon: <BookOpen size={13} />, color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' };
      case 'greeting':
        return { label: 'Special Notice', icon: <Sparkles size={13} />, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' };
      case 'announcement':
      default:
        return { label: 'Announcement', icon: <Megaphone size={13} />, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' };
    }
  };

  // Active count
  const activeCount = useMemo(() => {
    return messages.filter(m => (m.status || 'active') === 'active').length;
  }, [messages]);

  const popupCount = useMemo(() => {
    return messages.filter(m => Boolean(m.is_popup === 1 || m.is_popup === true || m.is_popup === '1')).length;
  }, [messages]);

  const expiredCount = useMemo(() => {
    return messages.filter(m => Boolean(m.expires_at && new Date(m.expires_at).getTime() < Date.now())).length;
  }, [messages]);

  // Filtered History
  const filteredMessages = useMemo(() => {
    let list = messages;
    if (historyFilter === 'active') {
      list = list.filter(m => (m.status || 'active') === 'active');
    } else if (historyFilter === 'popup') {
      list = list.filter(m => Boolean(m.is_popup === 1 || m.is_popup === true || m.is_popup === '1'));
    } else if (historyFilter === 'expired') {
      list = list.filter(m => Boolean(m.expires_at && new Date(m.expires_at).getTime() < Date.now()));
    }

    if (historySearch.trim()) {
      const q = historySearch.toLowerCase().trim();
      list = list.filter(m =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.content || '').toLowerCase().includes(q) ||
        (m.batch || '').toLowerCase().includes(q) ||
        (m.type || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [messages, historyFilter, historySearch]);

  const previewConfig = getTypeConfig(formType);

  const currentFormattedDateTime = useMemo(() => {
    const d = new Date();
    const datePart = d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
    const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${datePart} • ${timePart}`;
  }, []);

  return (
    <div className="admin-msg-manager" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {/* ── Top Bar: Title, Active Count Badge, Manage Templates Shortcut & Preview Switcher ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.4rem 0.85rem',
            borderRadius: '8px',
            background: 'rgba(59, 130, 246, 0.1)',
            color: '#1d4ed8',
            fontWeight: 700,
            fontSize: '0.86rem'
          }}>
            <Mail size={16} color="#3b82f6" />
            <span>Compose & Broadcast In-App Message</span>
          </div>

          <span
            className="badge-whatsapp-pill"
            style={{
              fontSize: '0.8rem',
              padding: '5px 11px',
              background: 'rgba(59, 130, 246, 0.08)',
              color: '#2563eb',
              border: '1px solid rgba(59, 130, 246, 0.25)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#3b82f6', display: 'inline-block' }} />
            <span>Active: <strong>{activeCount}</strong></span>
          </span>

          {onOpenTemplates && (
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={onOpenTemplates}
              title="Open the unified Templates Manager"
            >
              <Bookmark size={14} color="#6366f1" />
              <span>Manage Templates ({availableTemplates.length})</span>
            </button>
          )}

          <button
            type="button"
            className="btn-secondary"
            onClick={fetchMessages}
            title="Refresh messages"
            style={{ fontSize: '0.82rem', padding: '0.35rem 0.75rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <RotateCw size={13} className={loading ? 'spin-anim' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="wa-layout-toggle-bar">
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Phone Preview:</span>
          <button
            type="button"
            className={`wa-layout-pill ${previewLayout === 'side' ? 'active' : ''}`}
            onClick={() => setPreviewLayout('side')}
            title="View preview on the right side"
          >
            Side-by-Side
          </button>
          <button
            type="button"
            className={`wa-layout-pill ${previewLayout === 'stacked' ? 'active' : ''}`}
            onClick={() => setPreviewLayout('stacked')}
            title="View full-width spacious preview below"
          >
            Spacious (Below)
          </button>
        </div>
      </div>

      {/* ── Main Two-Column Hub Grid ──────────────────────────────── */}
      <div className={`whatsapp-hub-grid ${previewLayout === 'stacked' ? 'stacked' : ''}`}>

        {/* Left Column: Form Section Cards */}
        <div className="wa-composer-column">

          {/* STEP 1: Category & Scope */}
          <div className="wa-section-card">
            <div className="wa-section-header">
              <span className="wa-step-indicator" style={{ background: '#3b82f6', boxShadow: '0 2px 6px rgba(59, 130, 246, 0.3)' }}>1</span>
              <div>
                <h4 className="wa-section-title">Notice Category & Target Audience</h4>
                <p className="wa-section-subtitle">Select the alert type and student batch filtering</p>
              </div>
            </div>

            <div className="wa-section-content">
              {/* Category Chips */}
              <div className="form-group" style={{ marginBottom: '1.2rem' }}>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.45rem' }}>
                  Category Type
                </label>
                <div className="wa-mode-selector" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`wa-mode-chip ${formType === 'announcement' ? 'active' : ''}`}
                    onClick={() => setFormType('announcement')}
                  >
                    <Megaphone size={14} color="#3b82f6" />
                    <span>Announcement</span>
                  </button>
                  <button
                    type="button"
                    className={`wa-mode-chip ${formType === 'urgent' ? 'active' : ''}`}
                    onClick={() => setFormType('urgent')}
                  >
                    <AlertTriangle size={14} color="#ef4444" />
                    <span>Urgent Alert</span>
                  </button>
                  <button
                    type="button"
                    className={`wa-mode-chip ${formType === 'live' ? 'active' : ''}`}
                    onClick={() => setFormType('live')}
                  >
                    <Radio size={14} color="#a855f7" />
                    <span>Live Class</span>
                  </button>
                  <button
                    type="button"
                    className={`wa-mode-chip ${formType === 'material' ? 'active' : ''}`}
                    onClick={() => setFormType('material')}
                  >
                    <BookOpen size={14} color="#10b981" />
                    <span>Study Notes</span>
                  </button>
                  <button
                    type="button"
                    className={`wa-mode-chip ${formType === 'greeting' ? 'active' : ''}`}
                    onClick={() => setFormType('greeting')}
                  >
                    <Sparkles size={14} color="#f59e0b" />
                    <span>Special Notice</span>
                  </button>
                </div>
              </div>

              {/* Targeting Dropdowns */}
              <div className="admin-form-row-3">
                <div className="admin-form-group">
                  <label>Target Language</label>
                  <select value={formLang} onChange={(e) => handleLanguageChange(e.target.value)}>
                    <option value="all">All Languages</option>
                    {languagesList.map(l => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </div>
                <div className="admin-form-group">
                  <label>Target Subject</label>
                  <select value={formSubject} onChange={(e) => handleSubjectChange(e.target.value)}>
                    <option value="all">All Subjects</option>
                    {uniqueSubjectsList.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div className="admin-form-group">
                  <label>Target Batch</label>
                  <select value={formBatch} onChange={(e) => setFormBatch(e.target.value)}>
                    <option value="all">All Batches (Global)</option>
                    {uniqueBatchesList.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* STEP 2: Content & Visuals */}
          <div className="wa-section-card" style={{ marginTop: '1.25rem' }}>
            <div className="wa-section-header">
              <span className="wa-step-indicator" style={{ background: '#3b82f6', boxShadow: '0 2px 6px rgba(59, 130, 246, 0.3)' }}>2</span>
              <div style={{ flex: 1 }}>
                <h4 className="wa-section-title">Message Details & Visuals</h4>
                <p className="wa-section-subtitle">Compose notice title, rich-text body, and optional banner image</p>
              </div>

              {/* Quick Template Picker */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Bookmark size={13} color="#6366f1" />
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleApplyTemplate(e.target.value)}
                  className="form-select"
                  style={{ fontSize: '0.78rem', padding: '3px 8px', maxWidth: 190, height: 30 }}
                >
                  <option value="">Load Template...</option>
                  {availableTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.category ? t.category.toUpperCase() : 'GENERAL'}] {t.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="wa-section-content">
              {/* Message Title */}
              <div className="form-group" style={{ marginBottom: '1.15rem' }}>
                <label className="form-label" style={{ fontWeight: 700 }}>
                  Message Subject / Title <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Welcome to e-PATA Live Study Portal!"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                />
              </div>

              {/* Banner Image URL with live mini preview */}
              <div className="form-group" style={{ marginBottom: '1.15rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label className="form-label" style={{ fontWeight: 700, margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <ImageIcon size={14} color="#3b82f6" />
                    <span>Banner Image URL</span>
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500 }}>(Optional)</span>
                  </label>
                  {formBannerUrl && (
                    <button
                      type="button"
                      className="wa-clear-btn"
                      onClick={() => setFormBannerUrl('')}
                      title="Clear banner"
                    >
                      <X size={12} />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  className="form-input"
                  placeholder="https://images.unsplash.com/... or relative URL"
                  value={formBannerUrl}
                  onChange={(e) => setFormBannerUrl(e.target.value)}
                />
                {formBannerUrl && (
                  <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <img
                      src={formBannerUrl}
                      alt="Banner thumb"
                      style={{ height: '36px', maxWidth: '90px', borderRadius: '6px', border: '1px solid var(--border)', objectFit: 'cover' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Image connected • Displays at top of student popup</span>
                  </div>
                )}
              </div>

              {/* Message Content with Formatting Toolbar */}
              <div className="form-group" style={{ marginBottom: '0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label className="form-label" style={{ fontWeight: 700, margin: 0 }}>
                    Message Body Content <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    Supports **Bold**, *Italic*, __Underline__, • Bullet lists
                  </span>
                </div>

                <MessageFormattingToolbar
                  textareaRef={contentTextareaRef}
                  value={formContent}
                  onChange={setFormContent}
                />
                <textarea
                  ref={contentTextareaRef}
                  rows={5}
                  className="wa-message-textarea"
                  placeholder="Type the full announcement, live class link instructions, or study guidance here..."
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  required
                  style={{ borderTop: 'none', borderRadius: '0 0 12px 12px' }}
                />
              </div>
            </div>
          </div>

          {/* STEP 3: Action CTA, Scheduling & Broadcast */}
          <div className="wa-section-card" style={{ marginTop: '1.25rem' }}>
            <div className="wa-section-header">
              <span className="wa-step-indicator" style={{ background: '#3b82f6', boxShadow: '0 2px 6px rgba(59, 130, 246, 0.3)' }}>3</span>
              <div>
                <h4 className="wa-section-title">Action CTA, Expiry & Broadcast</h4>
                <p className="wa-section-subtitle">Configure call-to-action button, automatic schedule, and publish</p>
              </div>
            </div>

            <div className="wa-section-content">
              {/* Action Button & URL */}
              <div className="admin-form-row-2" style={{ marginBottom: '1.15rem' }}>
                <div className="admin-form-group">
                  <label>Action Button Label <span className="admin-form-opt">optional</span></label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Join Live / View Study Notes"
                    value={formActionLabel}
                    onChange={(e) => setFormActionLabel(e.target.value)}
                  />
                </div>
                <div className="admin-form-group">
                  <label>Action Target URL <span className="admin-form-opt">optional</span></label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="?view=live or https://..."
                    value={formActionUrl}
                    onChange={(e) => setFormActionUrl(e.target.value)}
                  />
                </div>
              </div>

              {/* Auto Expiry */}
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label className="form-label" style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={14} color="#f59e0b" />
                  <span>Auto-Expiry Date & Time</span>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500 }}>(Optional - leave empty for permanent)</span>
                </label>
                <input
                  type="datetime-local"
                  className="form-input"
                  value={formExpiresAt}
                  onChange={(e) => setFormExpiresAt(e.target.value)}
                />
              </div>

              {/* Popup Mode Checkbox Card */}
              <label
                className="admin-msg-checkbox-row"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  padding: '0.85rem 1.15rem',
                  background: 'var(--bg-app, #f8f9fa)',
                  borderRadius: '12px',
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  marginBottom: '1.25rem'
                }}
              >
                <input
                  type="checkbox"
                  checked={formIsPopup}
                  onChange={(e) => setFormIsPopup(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: '#3b82f6', marginTop: 2, flexShrink: 0 }}
                />
                <div>
                  <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    Trigger as automatic popup modal on student app launch
                  </strong>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    Students will see this modal immediately with notification chime upon opening the e-PATA portal.
                  </p>
                </div>
              </label>

              {/* Action Buttons Footer */}
              <div className="wa-action-footer">
                <button
                  type="button"
                  className="btn-wa-send"
                  disabled={saving}
                  onClick={handleSaveMessage}
                  style={{
                    background: isEditing
                      ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)'
                      : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                    boxShadow: isEditing
                      ? '0 4px 14px rgba(99, 102, 241, 0.35)'
                      : '0 4px 14px rgba(59, 130, 246, 0.35)'
                  }}
                >
                  <Send size={16} />
                  <span>{saving ? 'Saving Broadcast...' : (isEditing ? 'Update Notice' : 'Broadcast In-App Message')}</span>
                </button>

                <button
                  type="button"
                  className="btn-wa-copy"
                  onClick={handleTestPopupCurrent}
                  title="Test Popup Modal"
                >
                  <Zap size={15} color="#f59e0b" />
                  <span>Test Popup</span>
                </button>

                {isEditing && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={resetForm}
                    style={{ padding: '0.85rem 1.1rem', borderRadius: '12px' }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live In-App Phone Mockup / Simulator */}
        <div className="wa-preview-column">
          <div style={{ position: 'sticky', top: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                <Sparkles size={14} color="#3b82f6" />
                <span>Live Student Screen Preview</span>
              </div>
              <span style={{ fontSize: '0.72rem', color: '#2563eb', background: 'rgba(59, 130, 246, 0.08)', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                ● Real-Time
              </span>
            </div>

            {/* Authentic Phone Mockup */}
            <div className="inapp-phone-mockup">
              {/* Phone Status Bar */}
              <div className="inapp-phone-status-bar">
                <span>09:41</span>
                <div className="inapp-phone-speaker" />
                <div className="inapp-phone-icons">
                  <Radio size={11} />
                  <span style={{ fontSize: '0.68rem', fontWeight: 700 }}>5G</span>
                  <div className="inapp-phone-battery">
                    <div className="inapp-phone-battery-fill" />
                  </div>
                </div>
              </div>

              {/* Phone Screen */}
              <div className="inapp-phone-screen">
                {/* Background app bar */}
                <div className="inapp-phone-bg-dimmed">
                  <div className="inapp-phone-appbar">
                    <span>e-PATA • Vedic Reader</span>
                    <span style={{ fontSize: '0.68rem', opacity: 0.7 }}>Home</span>
                  </div>
                </div>

                {/* Modal Container */}
                <div className="inapp-phone-modal-container">
                  <div className="inapp-phone-modal-card">
                    {/* Optional Banner Hero */}
                    {formBannerUrl && (
                      <img
                        src={formBannerUrl}
                        alt="Banner preview"
                        className="inapp-phone-banner-img"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}

                    {/* Modal Banner Header */}
                    <div className={`inapp-msg-banner type-${formType}`} style={{ padding: '0.65rem 0.85rem' }}>
                      <div className="inapp-banner-meta">
                        <span className={`inapp-type-badge type-${formType}`} style={{ fontSize: '0.68rem', padding: '2px 7px' }}>
                          {previewConfig.icon}
                          <span>{previewConfig.label}</span>
                        </span>
                        <span className="inapp-date-text" style={{ fontSize: '0.68rem' }}>
                          <Calendar size={11} />
                          <span>{currentFormattedDateTime}</span>
                        </span>
                      </div>
                      <span className="inapp-close-icon-btn" style={{ width: 22, height: 22 }}>
                        <X size={13} />
                      </span>
                    </div>

                    {/* Modal Body */}
                    <div className="inapp-phone-modal-body">
                      <h4 className="inapp-phone-modal-title">
                        {formTitle.trim() || 'Your Announcement Title Appears Here'}
                      </h4>

                      <div className="inapp-phone-modal-content">
                        <FormattedMessageText
                          content={formContent.trim() || 'Type notice content in the composer on the left to see formatted live preview with bold, italic, and bullet points...'}
                        />
                      </div>

                      {/* Optional Action CTA */}
                      {formActionLabel.trim() && (
                        <div style={{ marginTop: '0.85rem' }}>
                          <button
                            type="button"
                            className="btn-primary"
                            style={{
                              width: '100%',
                              fontSize: '0.82rem',
                              padding: '0.45rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px'
                            }}
                          >
                            <span>{formActionLabel}</span>
                            <ExternalLink size={13} />
                          </button>
                        </div>
                      )}

                      {/* Modal Dismiss Button */}
                      <div style={{ marginTop: '0.55rem' }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{
                            width: '100%',
                            fontSize: '0.78rem',
                            padding: '0.35rem',
                            borderRadius: '8px',
                            background: 'var(--code-bg, #f1f5f9)'
                          }}
                        >
                          Save to Inbox & Close
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <p style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Live interactive simulator reflects student view in real time
            </p>
          </div>
        </div>
      </div>

      {/* ── Broadcast History Section ──────────────────────────────── */}
      <div className="wa-section-card" style={{ marginTop: '0.75rem' }}>
        <div className="wa-section-header" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={18} color="#3b82f6" />
            <div>
              <h4 className="wa-section-title">Broadcast History & Analytics</h4>
              <p className="wa-section-subtitle">Manage, edit, deactivate, or preview sent notices</p>
            </div>
            <span className="admin-msg-count-badge" style={{ marginLeft: 6 }}>
              {messages.length}
            </span>
          </div>

          {/* Filter Chips */}
          <div className="admin-msg-filter-pills">
            <button
              type="button"
              className={`admin-msg-filter-chip ${historyFilter === 'all' ? 'active' : ''}`}
              onClick={() => setHistoryFilter('all')}
            >
              All ({messages.length})
            </button>
            <button
              type="button"
              className={`admin-msg-filter-chip ${historyFilter === 'active' ? 'active' : ''}`}
              onClick={() => setHistoryFilter('active')}
            >
              Active ({activeCount})
            </button>
            <button
              type="button"
              className={`admin-msg-filter-chip ${historyFilter === 'popup' ? 'active' : ''}`}
              onClick={() => setHistoryFilter('popup')}
            >
              Popups ({popupCount})
            </button>
            <button
              type="button"
              className={`admin-msg-filter-chip ${historyFilter === 'expired' ? 'active' : ''}`}
              onClick={() => setHistoryFilter('expired')}
            >
              Expired ({expiredCount})
            </button>
          </div>
        </div>

        <div className="wa-section-content" style={{ padding: '1rem 1.35rem' }}>
          {/* Search bar */}
          <div style={{ position: 'relative', marginBottom: '1rem' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
            />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '2.2rem', fontSize: '0.84rem' }}
              placeholder="Search history by title, content, or batch name..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
            />
            {historySearch && (
              <button
                type="button"
                onClick={() => setHistorySearch('')}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer'
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {filteredMessages.length === 0 ? (
            <div className="admin-msg-empty" style={{ padding: '2.5rem 1rem' }}>
              <Mail size={32} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
              <p style={{ margin: 0, fontSize: '0.88rem' }}>
                {historySearch || historyFilter !== 'all'
                  ? 'No messages matched your current filter or search.'
                  : 'No broadcast messages yet. Use the composer above to publish your first notice.'}
              </p>
            </div>
          ) : (
            <div className="admin-msg-history-list">
              {filteredMessages.map((m) => {
                const isActive = (m.status || 'active') === 'active';
                const isExpired = Boolean(m.expires_at && new Date(m.expires_at).getTime() < Date.now());
                const msgType = (m.type || 'announcement').toLowerCase();
                const typeColor = {
                  urgent: '#ef4444', live: '#a855f7', material: '#10b981',
                  greeting: '#f59e0b', announcement: '#3b82f6'
                }[msgType] || '#3b82f6';

                return (
                  <div
                    key={m.id}
                    className={`admin-msg-history-row ${!isActive || isExpired ? 'dimmed' : ''}`}
                  >
                    {/* Left: type color bar */}
                    <div className="admin-msg-type-bar" style={{ background: typeColor }} />

                    {/* Content */}
                    <div className="admin-msg-history-content">
                      {/* Title row */}
                      <div className="admin-msg-history-title-row">
                        <span className="admin-msg-history-title-text">{m.title}</span>
                        {Boolean(m.is_popup === 1 || m.is_popup === true || m.is_popup === '1') && (
                          <span className="admin-msg-mini-pill popup">POPUP</span>
                        )}
                        {!isActive && (
                          <span className="admin-msg-mini-pill" style={{ background: '#f1f5f9', color: '#64748b' }}>
                            INACTIVE
                          </span>
                        )}
                      </div>

                      {/* Snippet */}
                      <p className="admin-msg-history-snippet">{m.content}</p>

                      {/* Meta pills row */}
                      <div className="admin-msg-meta-pills">
                        <span className="admin-msg-mini-pill type" style={{ color: typeColor, borderColor: typeColor + '40', background: typeColor + '12' }}>
                          {m.type || 'announcement'}
                        </span>

                        <span className="admin-msg-mini-pill views">
                          <Eye size={10} />
                          <span>{m.views_count || 0} views</span>
                        </span>

                        {m.expires_at && (
                          <span className={`admin-msg-mini-pill ${isExpired ? 'expired' : 'expiry'}`}>
                            <Clock size={10} />
                            <span>{isExpired ? 'Expired' : m.expires_at.slice(0, 16)}</span>
                          </span>
                        )}

                        <span className="admin-msg-mini-pill target">
                          {m.batch !== 'all' ? `Batch: ${m.batch}` : 'All Batches'}
                        </span>

                        <span className="admin-msg-mini-pill date">
                          {m.created_at?.slice(0, 16) || ''}
                        </span>
                      </div>
                    </div>

                    {/* Banner thumb */}
                    {m.banner_url && (
                      <img
                        src={m.banner_url}
                        alt="Banner"
                        className="admin-msg-history-thumb"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}

                    {/* Action buttons */}
                    <div className="admin-msg-history-actions">
                      <button
                        type="button"
                        className="admin-hist-btn"
                        onClick={() => onTriggerTestPopup && onTriggerTestPopup(m)}
                        title="Preview popup"
                      >
                        <Zap size={14} color="#f59e0b" />
                      </button>
                      <button
                        type="button"
                        className="admin-hist-btn"
                        onClick={() => handleToggleStatus(m)}
                        title={isActive ? 'Deactivate' : 'Activate'}
                      >
                        {isActive ? <Eye size={14} color="#10b981" /> : <EyeOff size={14} color="#94a3b8" />}
                      </button>
                      <button
                        type="button"
                        className="admin-hist-btn"
                        onClick={() => handleEditClick(m)}
                        title="Edit"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        className="admin-hist-btn delete"
                        onClick={() => setDeleteModal({ isOpen: true, id: m.id, title: m.title })}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteModal.isOpen}
        title="Delete In-App Message?"
        message={`Are you sure you want to delete "${deleteModal.title}"? This cannot be undone.`}
        onConfirm={handleDeleteMessage}
        onCancel={() => setDeleteModal({ isOpen: false, id: null, title: '' })}
        confirmText="Delete Message"
        isDanger={true}
      />
    </div>
  );
}
