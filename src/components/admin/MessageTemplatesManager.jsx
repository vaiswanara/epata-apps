import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText, Plus, Edit2, Trash2, Send, Search, CheckCircle2,
  RefreshCw, Bookmark, Sparkles, X, Eye, HelpCircle, MessageCircle,
  Mail, Layers, Copy, Check
} from 'lucide-react';
import {
  getMessageTemplates,
  addMessageTemplate,
  updateMessageTemplate,
  deleteMessageTemplate,
  resetMessageTemplatesToDefaults,
  getWhatsAppTemplates,
  addWhatsAppTemplate,
  updateWhatsAppTemplate,
  deleteWhatsAppTemplate,
  resetWhatsAppTemplatesToDefaults,
  TEMPLATES_UPDATED_EVENT,
  WA_TEMPLATES_UPDATED_EVENT
} from '../../utils/messageTemplateUtils';
import FormattedMessageText from '../common/FormattedMessageText';
import MessageFormattingToolbar from './MessageFormattingToolbar';
import { ConfirmModal } from '../common/ConfirmModal';

const INAPP_CATEGORIES = [
  { id: 'all', label: 'All Templates' },
  { id: 'announcement', label: 'Announcement' },
  { id: 'live', label: 'Live Classes' },
  { id: 'material', label: 'Study Materials' },
  { id: 'exam', label: 'Exams & Quizzes' },
  { id: 'general', label: 'General' }
];

const WA_PLACEHOLDERS = [
  '{chapter}', '{title}', '{notes_url}', '{video_url}',
  '{external_url}', '{pdf_url}', '{docx_url}', '{batch}', '{student_name}'
];

export default function MessageTemplatesManager({
  onUseTemplate,
  onUseWhatsAppTemplate,
  showFeedback
}) {
  // Top-level Mode: 'inapp' | 'whatsapp'
  const [templateType, setTemplateType] = useState('inapp');

  // 1. In-App Templates State
  const [inAppTemplates, setInAppTemplates] = useState([]);
  const [inAppCategory, setInAppCategory] = useState('all');
  const [inAppSearch, setInAppSearch] = useState('');
  const [inAppModalOpen, setInAppModalOpen] = useState(false);
  const [editingInApp, setEditingInApp] = useState(null);
  const [inAppPreviewMode, setInAppPreviewMode] = useState(false);
  const [inAppForm, setInAppForm] = useState({
    title: '',
    category: 'announcement',
    subject: 'all',
    content: '',
    action_label: '',
    action_url: ''
  });
  const inAppTextareaRef = useRef(null);

  // 2. WhatsApp Templates State
  const [waTemplates, setWaTemplates] = useState([]);
  const [waSearch, setWaSearch] = useState('');
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [editingWa, setEditingWa] = useState(null);
  const [waForm, setWaForm] = useState({ label: '', template: '' });
  const waTextareaRef = useRef(null);

  // Delete & Reset Confirm Modals
  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    type: 'inapp',
    id: null,
    title: ''
  });
  const [resetConfirm, setResetConfirm] = useState({
    isOpen: false,
    type: 'inapp'
  });

  const loadInAppTemplates = () => {
    setInAppTemplates(getMessageTemplates());
  };

  const loadWaTemplates = () => {
    setWaTemplates(getWhatsAppTemplates());
  };

  useEffect(() => {
    loadInAppTemplates();
    loadWaTemplates();

    window.addEventListener(TEMPLATES_UPDATED_EVENT, loadInAppTemplates);
    window.addEventListener(WA_TEMPLATES_UPDATED_EVENT, loadWaTemplates);

    return () => {
      window.removeEventListener(TEMPLATES_UPDATED_EVENT, loadInAppTemplates);
      window.removeEventListener(WA_TEMPLATES_UPDATED_EVENT, loadWaTemplates);
    };
  }, []);

  // Filtered In-App Templates
  const filteredInAppTemplates = useMemo(() => {
    return inAppTemplates.filter((tpl) => {
      const matchesCat = inAppCategory === 'all' || tpl.category === inAppCategory;
      const q = inAppSearch.toLowerCase().trim();
      const matchesQ = !q ||
        tpl.title?.toLowerCase().includes(q) ||
        tpl.content?.toLowerCase().includes(q) ||
        tpl.category?.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [inAppTemplates, inAppCategory, inAppSearch]);

  // Filtered WhatsApp Templates
  const filteredWaTemplates = useMemo(() => {
    return waTemplates.filter((tpl) => {
      const q = waSearch.toLowerCase().trim();
      return !q ||
        tpl.label?.toLowerCase().includes(q) ||
        tpl.template?.toLowerCase().includes(q);
    });
  }, [waTemplates, waSearch]);

  // ==========================================
  // IN-APP TEMPLATE HANDLERS
  // ==========================================
  const handleOpenAddInApp = () => {
    setEditingInApp(null);
    setInAppForm({
      title: '',
      category: inAppCategory === 'all' ? 'announcement' : inAppCategory,
      subject: 'all',
      content: '',
      action_label: '',
      action_url: ''
    });
    setInAppPreviewMode(false);
    setInAppModalOpen(true);
  };

  const handleOpenEditInApp = (tpl) => {
    setEditingInApp(tpl);
    setInAppForm({
      title: tpl.title || '',
      category: tpl.category || 'announcement',
      subject: tpl.subject || 'all',
      content: tpl.content || '',
      action_label: tpl.action_label || '',
      action_url: tpl.action_url || ''
    });
    setInAppPreviewMode(false);
    setInAppModalOpen(true);
  };

  const handleSaveInApp = (e) => {
    e.preventDefault();
    if (!inAppForm.title.trim()) {
      alert('Please enter a template title.');
      return;
    }
    if (!inAppForm.content.trim()) {
      alert('Please enter template content.');
      return;
    }

    if (editingInApp) {
      updateMessageTemplate(editingInApp.id, inAppForm);
      if (showFeedback) showFeedback('In-App template updated successfully.', 'success');
    } else {
      addMessageTemplate(inAppForm);
      if (showFeedback) showFeedback('In-App template created successfully.', 'success');
    }

    setInAppModalOpen(false);
    loadInAppTemplates();
  };

  // ==========================================
  // WHATSAPP TEMPLATE HANDLERS
  // ==========================================
  const handleOpenAddWa = () => {
    setEditingWa(null);
    setWaForm({ label: '', template: '' });
    setWaModalOpen(true);
  };

  const handleOpenEditWa = (tpl) => {
    setEditingWa(tpl);
    setWaForm({ label: tpl.label || '', template: tpl.template || '' });
    setWaModalOpen(true);
  };

  const handleInsertWaPlaceholder = (tag) => {
    if (!waTextareaRef.current) {
      setWaForm(prev => ({ ...prev, template: prev.template + ' ' + tag }));
      return;
    }
    const el = waTextareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const current = waForm.template;
    const updated = current.substring(0, start) + tag + current.substring(end);
    setWaForm(prev => ({ ...prev, template: updated }));
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + tag.length, start + tag.length);
    }, 50);
  };

  const handleSaveWa = (e) => {
    e.preventDefault();
    if (!waForm.label.trim()) {
      alert('Please enter a template title.');
      return;
    }

    if (editingWa) {
      updateWhatsAppTemplate(editingWa.id, waForm);
      if (showFeedback) showFeedback('WhatsApp template updated successfully.', 'success');
    } else {
      addWhatsAppTemplate(waForm);
      if (showFeedback) showFeedback('WhatsApp template created successfully.', 'success');
    }

    setWaModalOpen(false);
    loadWaTemplates();
  };

  // ==========================================
  // DELETE & RESET EXECUTION
  // ==========================================
  const confirmDelete = () => {
    if (deleteConfirm.type === 'inapp') {
      deleteMessageTemplate(deleteConfirm.id);
      loadInAppTemplates();
      if (showFeedback) showFeedback('In-App template deleted.', 'info');
    } else {
      deleteWhatsAppTemplate(deleteConfirm.id);
      loadWaTemplates();
      if (showFeedback) showFeedback('WhatsApp template deleted.', 'info');
    }
    setDeleteConfirm({ isOpen: false, type: 'inapp', id: null, title: '' });
  };

  const confirmReset = () => {
    if (resetConfirm.type === 'inapp') {
      resetMessageTemplatesToDefaults();
      loadInAppTemplates();
      if (showFeedback) showFeedback('In-App templates reset to defaults.', 'info');
    } else {
      resetWhatsAppTemplatesToDefaults();
      loadWaTemplates();
      if (showFeedback) showFeedback('WhatsApp templates reset to defaults.', 'info');
    }
    setResetConfirm({ isOpen: false, type: 'inapp' });
  };

  return (
    <div className="admin-templates-manager" style={{ padding: '1.25rem' }}>
      {/* Top Header & Mode Switcher */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '1rem',
        marginBottom: '1.25rem',
        paddingBottom: '1rem',
        borderBottom: '1px solid var(--border-color, #e2e8f0)'
      }}>
        <div>
          <h2 style={{
            fontSize: '1.35rem',
            fontWeight: 700,
            margin: '0 0 0.25rem 0',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            color: 'var(--text-main, #1e293b)'
          }}>
            <Bookmark size={24} style={{ color: '#6366f1' }} />
            Unified Message Templates Library
          </h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted, #64748b)' }}>
            Central repository for all student communications. Manage In-App announcements and WhatsApp notification templates in one place.
          </p>
        </div>

        {/* Global Reset & Add Buttons */}
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setResetConfirm({ isOpen: true, type: templateType })}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 0.9rem',
              fontSize: '0.82rem',
              fontWeight: 500,
              background: 'var(--card-bg, #f8fafc)',
              color: 'var(--text-main, #475569)',
              border: '1px solid var(--border-color, #cbd5e1)',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
            title="Reset active category templates back to default"
          >
            <RefreshCw size={14} />
            Reset Defaults
          </button>

          <button
            type="button"
            onClick={templateType === 'inapp' ? handleOpenAddInApp : handleOpenAddWa}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 1rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              background: templateType === 'inapp'
                ? 'linear-gradient(135deg, #6366f1, #4f46e5)'
                : 'linear-gradient(135deg, #10b981, #059669)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}
          >
            <Plus size={16} />
            <span>{templateType === 'inapp' ? 'Add In-App Template' : 'Add WhatsApp Template'}</span>
          </button>
        </div>
      </div>

      {/* Main Mode Switcher: 1. In-App Templates | 2. WhatsApp Templates */}
      <div style={{
        display: 'flex',
        gap: '0.75rem',
        marginBottom: '1.25rem',
        borderBottom: '2px solid var(--border-color, #e2e8f0)',
        paddingBottom: '0.75rem'
      }}>
        <button
          type="button"
          onClick={() => setTemplateType('inapp')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.6rem 1.15rem',
            fontSize: '0.9rem',
            fontWeight: 700,
            borderRadius: '10px',
            border: templateType === 'inapp' ? '1px solid #6366f1' : '1px solid transparent',
            background: templateType === 'inapp' ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
            color: templateType === 'inapp' ? '#4f46e5' : 'var(--text-muted, #64748b)',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <Mail size={17} color={templateType === 'inapp' ? '#4f46e5' : '#64748b'} />
          <span>1. In-App Message Templates ({inAppTemplates.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTemplateType('whatsapp')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.6rem 1.15rem',
            fontSize: '0.9rem',
            fontWeight: 700,
            borderRadius: '10px',
            border: templateType === 'whatsapp' ? '1px solid #10b981' : '1px solid transparent',
            background: templateType === 'whatsapp' ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
            color: templateType === 'whatsapp' ? '#059669' : 'var(--text-muted, #64748b)',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <MessageCircle size={17} color={templateType === 'whatsapp' ? '#10b981' : '#64748b'} />
          <span>2. WhatsApp Message Templates ({waTemplates.length})</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* SECTION A: IN-APP MESSAGE TEMPLATES */}
      {/* ========================================================================= */}
      {templateType === 'inapp' && (
        <div>
          {/* Filter and Search Bar */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            marginBottom: '1.25rem'
          }}>
            {/* Category Pills */}
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {INAPP_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setInAppCategory(cat.id)}
                  style={{
                    padding: '0.4rem 0.85rem',
                    fontSize: '0.8rem',
                    fontWeight: inAppCategory === cat.id ? 600 : 500,
                    borderRadius: '20px',
                    border: inAppCategory === cat.id ? '1px solid #6366f1' : '1px solid var(--border-color, #cbd5e1)',
                    background: inAppCategory === cat.id ? 'rgba(99, 102, 241, 0.12)' : 'var(--card-bg, #ffffff)',
                    color: inAppCategory === cat.id ? '#4f46e5' : 'var(--text-muted, #64748b)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Search */}
            <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px', maxWidth: '340px' }}>
              <Search size={15} style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted, #94a3b8)'
              }} />
              <input
                type="text"
                value={inAppSearch}
                onChange={(e) => setInAppSearch(e.target.value)}
                placeholder="Search In-App templates..."
                style={{
                  width: '100%',
                  padding: '0.45rem 0.75rem 0.45rem 2.1rem',
                  fontSize: '0.85rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  background: 'var(--input-bg, #ffffff)',
                  color: 'var(--text-main, #1e293b)'
                }}
              />
            </div>
          </div>

          {/* Cards Grid */}
          {filteredInAppTemplates.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '3rem 1rem',
              background: 'var(--card-bg, #f8fafc)',
              borderRadius: '12px',
              border: '1px dashed var(--border-color, #cbd5e1)',
              color: 'var(--text-muted, #64748b)'
            }}>
              <FileText size={40} style={{ opacity: 0.4, marginBottom: '0.5rem' }} />
              <h4 style={{ margin: '0.5rem 0 0.25rem 0', fontWeight: 600 }}>No In-App templates found</h4>
              <p style={{ margin: 0, fontSize: '0.85rem' }}>
                {inAppSearch ? 'Try a different search keyword.' : 'Click "Add In-App Template" above to create one.'}
              </p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: '1rem'
            }}>
              {filteredInAppTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  style={{
                    background: 'var(--card-bg, #ffffff)',
                    border: '1px solid var(--border-color, #e2e8f0)',
                    borderRadius: '12px',
                    padding: '1.1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.85rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                  }}
                >
                  <div>
                    {/* Header */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      marginBottom: '0.6rem'
                    }}>
                      <span style={{
                        fontSize: '0.72rem',
                        textTransform: 'uppercase',
                        fontWeight: 700,
                        letterSpacing: '0.5px',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '4px',
                        background: tpl.category === 'live' ? 'rgba(239, 68, 68, 0.1)' :
                                    tpl.category === 'material' ? 'rgba(16, 185, 129, 0.1)' :
                                    tpl.category === 'exam' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(99, 102, 241, 0.1)',
                        color: tpl.category === 'live' ? '#dc2626' :
                               tpl.category === 'material' ? '#059669' :
                               tpl.category === 'exam' ? '#d97706' : '#4f46e5'
                      }}>
                        {tpl.category || 'General'}
                      </span>

                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditInApp(tpl)}
                          style={{
                            padding: '0.3rem',
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted, #64748b)',
                            cursor: 'pointer',
                            borderRadius: '4px'
                          }}
                          title="Edit Template"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm({ isOpen: true, type: 'inapp', id: tpl.id, title: tpl.title })}
                          style={{
                            padding: '0.3rem',
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            borderRadius: '4px'
                          }}
                          title="Delete Template"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <h3 style={{
                      fontSize: '1rem',
                      fontWeight: 600,
                      margin: '0 0 0.5rem 0',
                      color: 'var(--text-main, #0f172a)'
                    }}>
                      {tpl.title}
                    </h3>

                    <div style={{
                      fontSize: '0.84rem',
                      lineHeight: '1.45',
                      color: 'var(--text-muted, #475569)',
                      maxHeight: '130px',
                      overflow: 'hidden',
                      padding: '0.6rem',
                      background: 'var(--hover-bg, #f8fafc)',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #f1f5f9)'
                    }}>
                      <FormattedMessageText content={tpl.content} />
                    </div>

                    {tpl.action_label && (
                      <div style={{
                        marginTop: '0.6rem',
                        fontSize: '0.78rem',
                        color: 'var(--text-muted, #64748b)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}>
                        <Sparkles size={13} style={{ color: '#f59e0b' }} />
                        Button: <strong>{tpl.action_label}</strong> ({tpl.action_url || '#'})
                      </div>
                    )}
                  </div>

                  <div style={{
                    borderTop: '1px solid var(--border-color, #f1f5f9)',
                    paddingTop: '0.75rem'
                  }}>
                    <button
                      type="button"
                      onClick={() => onUseTemplate && onUseTemplate(tpl)}
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        padding: '0.5rem 0.85rem',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        background: '#f1f5f9',
                        color: '#334155',
                        border: '1px solid #cbd5e1',
                        borderRadius: '7px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = '#6366f1';
                        e.currentTarget.style.color = '#ffffff';
                        e.currentTarget.style.borderColor = '#6366f1';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = '#f1f5f9';
                        e.currentTarget.style.color = '#334155';
                        e.currentTarget.style.borderColor = '#cbd5e1';
                      }}
                    >
                      <Send size={14} />
                      Use in In-App Message
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION B: WHATSAPP MESSAGE TEMPLATES */}
      {/* ========================================================================= */}
      {templateType === 'whatsapp' && (
        <div>
          {/* Search bar */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.25rem',
            gap: '1rem',
            flexWrap: 'wrap'
          }}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted, #64748b)' }}>
              Templates used in the WhatsApp broadcast tool. Supports dynamic tags like <code>{'{chapter}'}</code>, <code>{'{video_url}'}</code>, and <code>{'{student_name}'}</code>.
            </p>

            <div style={{ position: 'relative', minWidth: '240px', maxWidth: '340px', flex: '1 1 240px' }}>
              <Search size={15} style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted, #94a3b8)'
              }} />
              <input
                type="text"
                value={waSearch}
                onChange={(e) => setWaSearch(e.target.value)}
                placeholder="Search WhatsApp templates..."
                style={{
                  width: '100%',
                  padding: '0.45rem 0.75rem 0.45rem 2.1rem',
                  fontSize: '0.85rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  background: 'var(--input-bg, #ffffff)',
                  color: 'var(--text-main, #1e293b)'
                }}
              />
            </div>
          </div>

          {/* WhatsApp Cards Grid */}
          {filteredWaTemplates.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '3rem 1rem',
              background: 'var(--card-bg, #f8fafc)',
              borderRadius: '12px',
              border: '1px dashed var(--border-color, #cbd5e1)',
              color: 'var(--text-muted, #64748b)'
            }}>
              <MessageCircle size={40} style={{ opacity: 0.4, marginBottom: '0.5rem', color: '#10b981' }} />
              <h4 style={{ margin: '0.5rem 0 0.25rem 0', fontWeight: 600 }}>No WhatsApp templates found</h4>
              <p style={{ margin: 0, fontSize: '0.85rem' }}>
                {waSearch ? 'Try changing your search query.' : 'Click "Add WhatsApp Template" to compose one.'}
              </p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: '1rem'
            }}>
              {filteredWaTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  style={{
                    background: 'var(--card-bg, #ffffff)',
                    border: '1px solid var(--border-color, #e2e8f0)',
                    borderRadius: '12px',
                    padding: '1.1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.85rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                  }}
                >
                  <div>
                    {/* Header */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      marginBottom: '0.6rem'
                    }}>
                      <span style={{
                        fontSize: '0.72rem',
                        textTransform: 'uppercase',
                        fontWeight: 700,
                        letterSpacing: '0.5px',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '4px',
                        background: 'rgba(16, 185, 129, 0.1)',
                        color: '#059669'
                      }}>
                        WHATSAPP
                      </span>

                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditWa(tpl)}
                          style={{
                            padding: '0.3rem',
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted, #64748b)',
                            cursor: 'pointer',
                            borderRadius: '4px'
                          }}
                          title="Edit Template"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm({ isOpen: true, type: 'whatsapp', id: tpl.id, title: tpl.label })}
                          style={{
                            padding: '0.3rem',
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            borderRadius: '4px'
                          }}
                          title="Delete Template"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <h3 style={{
                      fontSize: '1rem',
                      fontWeight: 600,
                      margin: '0 0 0.5rem 0',
                      color: 'var(--text-main, #0f172a)'
                    }}>
                      {tpl.label}
                    </h3>

                    {/* Preformatted text preview */}
                    <div style={{
                      fontSize: '0.82rem',
                      lineHeight: '1.45',
                      color: 'var(--text-muted, #475569)',
                      maxHeight: '130px',
                      overflow: 'hidden',
                      padding: '0.6rem',
                      background: 'var(--hover-bg, #f8fafc)',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #f1f5f9)'
                    }}>
                      <pre style={{
                        margin: 0,
                        whiteSpace: 'pre-wrap',
                        fontFamily: 'inherit',
                        fontSize: '0.82rem'
                      }}>
                        {tpl.template}
                      </pre>
                    </div>

                    {/* Tags */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '0.5rem' }}>
                      {WA_PLACEHOLDERS.filter(p => tpl.template?.includes(p)).map(tag => (
                        <span
                          key={tag}
                          style={{
                            fontSize: '0.72rem',
                            padding: '0.15rem 0.4rem',
                            borderRadius: '4px',
                            background: 'rgba(16, 185, 129, 0.08)',
                            color: '#059669',
                            fontFamily: 'monospace'
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Footer Action */}
                  <div style={{
                    borderTop: '1px solid var(--border-color, #f1f5f9)',
                    paddingTop: '0.75rem'
                  }}>
                    <button
                      type="button"
                      onClick={() => onUseWhatsAppTemplate && onUseWhatsAppTemplate(tpl)}
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        padding: '0.5rem 0.85rem',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        background: '#f1f5f9',
                        color: '#334155',
                        border: '1px solid #cbd5e1',
                        borderRadius: '7px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = '#10b981';
                        e.currentTarget.style.color = '#ffffff';
                        e.currentTarget.style.borderColor = '#10b981';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = '#f1f5f9';
                        e.currentTarget.style.color = '#334155';
                        e.currentTarget.style.borderColor = '#cbd5e1';
                      }}
                    >
                      <MessageCircle size={14} />
                      Use in WhatsApp Composer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT IN-APP TEMPLATE */}
      {/* ========================================================================= */}
      {inAppModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(4px)',
          zIndex: 1100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem'
        }}>
          <div style={{
            background: 'var(--card-bg, #ffffff)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '650px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)'
          }}>
            <div style={{
              padding: '1rem 1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid var(--border-color, #e2e8f0)'
            }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                {editingInApp ? 'Edit In-App Template' : 'Create In-App Template'}
              </h3>
              <button
                type="button"
                onClick={() => setInAppModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveInApp} style={{
              padding: '1.25rem',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              flex: 1
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Template Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={inAppForm.title}
                    onChange={(e) => setInAppForm({ ...inAppForm, title: e.target.value })}
                    placeholder="e.g. Live Class Notice, Study Notes Alert"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.88rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #cbd5e1)',
                      background: 'var(--input-bg, #ffffff)',
                      color: 'var(--text-main, #1e293b)'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Category
                  </label>
                  <select
                    value={inAppForm.category}
                    onChange={(e) => setInAppForm({ ...inAppForm, category: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.88rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #cbd5e1)',
                      background: 'var(--input-bg, #ffffff)',
                      color: 'var(--text-main, #1e293b)'
                    }}
                  >
                    <option value="announcement">Announcement</option>
                    <option value="live">Live Classes</option>
                    <option value="material">Study Materials</option>
                    <option value="exam">Exams & Quizzes</option>
                    <option value="general">General</option>
                  </select>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    Template Content (Formatted Text) *
                  </label>
                  <div style={{ display: 'flex', gap: '0.3rem' }}>
                    <button
                      type="button"
                      onClick={() => setInAppPreviewMode(false)}
                      style={{
                        padding: '0.2rem 0.55rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        border: '1px solid var(--border-color, #cbd5e1)',
                        borderRadius: '4px',
                        background: !inAppPreviewMode ? '#6366f1' : 'transparent',
                        color: !inAppPreviewMode ? '#ffffff' : 'var(--text-muted, #64748b)',
                        cursor: 'pointer'
                      }}
                    >
                      Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => setInAppPreviewMode(true)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        padding: '0.2rem 0.55rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        border: '1px solid var(--border-color, #cbd5e1)',
                        borderRadius: '4px',
                        background: inAppPreviewMode ? '#6366f1' : 'transparent',
                        color: inAppPreviewMode ? '#ffffff' : 'var(--text-muted, #64748b)',
                        cursor: 'pointer'
                      }}
                    >
                      <Eye size={12} /> Preview
                    </button>
                  </div>
                </div>

                {!inAppPreviewMode ? (
                  <>
                    <MessageFormattingToolbar
                      textareaRef={inAppTextareaRef}
                      value={inAppForm.content}
                      onChange={(newVal) => setInAppForm({ ...inAppForm, content: newVal })}
                    />
                    <textarea
                      ref={inAppTextareaRef}
                      required
                      rows={6}
                      value={inAppForm.content}
                      onChange={(e) => setInAppForm({ ...inAppForm, content: e.target.value })}
                      placeholder="Enter template message content..."
                      style={{
                        width: '100%',
                        padding: '0.65rem',
                        fontSize: '0.88rem',
                        lineHeight: '1.45',
                        borderRadius: '0 0 8px 8px',
                        border: '1px solid var(--border-color, #cbd5e1)',
                        borderTop: 'none',
                        background: 'var(--input-bg, #ffffff)',
                        color: 'var(--text-main, #1e293b)',
                        fontFamily: 'inherit',
                        resize: 'vertical'
                      }}
                    />
                  </>
                ) : (
                  <div style={{
                    minHeight: '140px',
                    padding: '0.85rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--hover-bg, #f8fafc)',
                    fontSize: '0.88rem'
                  }}>
                    {inAppForm.content ? (
                      <FormattedMessageText content={inAppForm.content} />
                    ) : (
                      <span style={{ color: 'var(--text-muted, #94a3b8)', fontStyle: 'italic' }}>
                        No content entered yet to preview.
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Optional Action Button Label
                  </label>
                  <input
                    type="text"
                    value={inAppForm.action_label}
                    onChange={(e) => setInAppForm({ ...inAppForm, action_label: e.target.value })}
                    placeholder="e.g. Join Live Class, Open Notes"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.85rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #cbd5e1)',
                      background: 'var(--input-bg, #ffffff)',
                      color: 'var(--text-main, #1e293b)'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Optional Action Link / URL
                  </label>
                  <input
                    type="text"
                    value={inAppForm.action_url}
                    onChange={(e) => setInAppForm({ ...inAppForm, action_url: e.target.value })}
                    placeholder="e.g. ?view=live or https://..."
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.85rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #cbd5e1)',
                      background: 'var(--input-bg, #ffffff)',
                      color: 'var(--text-main, #1e293b)'
                    }}
                  />
                </div>
              </div>

              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.75rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--border-color, #e2e8f0)'
              }}>
                <button
                  type="button"
                  onClick={() => setInAppModalOpen(false)}
                  style={{
                    padding: '0.55rem 1rem',
                    fontSize: '0.85rem',
                    fontWeight: 500,
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'transparent',
                    color: 'var(--text-muted, #64748b)',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '0.55rem 1.25rem',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                    color: '#ffffff',
                    cursor: 'pointer'
                  }}
                >
                  {editingInApp ? 'Update In-App Template' : 'Save In-App Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT WHATSAPP TEMPLATE */}
      {/* ========================================================================= */}
      {waModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(4px)',
          zIndex: 1100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem'
        }}>
          <div style={{
            background: 'var(--card-bg, #ffffff)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '560px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)'
          }}>
            <div style={{
              padding: '1rem 1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid var(--border-color, #e2e8f0)'
            }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                {editingWa ? 'Edit WhatsApp Template' : 'Create WhatsApp Template'}
              </h3>
              <button
                type="button"
                onClick={() => setWaModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveWa} style={{
              padding: '1.25rem',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              flex: 1
            }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Template Title & Icon *
                </label>
                <input
                  type="text"
                  required
                  value={waForm.label}
                  onChange={(e) => setWaForm({ ...waForm, label: e.target.value })}
                  placeholder="e.g. 📢 Holiday Notice, 🏆 Quiz Result"
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.88rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--input-bg, #ffffff)',
                    color: 'var(--text-main, #1e293b)'
                  }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    WhatsApp Message Body
                  </label>
                  <span style={{ fontSize: '0.74rem', color: '#64748b' }}>Click tag to insert:</span>
                </div>

                {/* Variable chips */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.5rem' }}>
                  {WA_PLACEHOLDERS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleInsertWaPlaceholder(tag)}
                      style={{
                        padding: '0.2rem 0.45rem',
                        fontSize: '0.75rem',
                        fontFamily: 'monospace',
                        borderRadius: '4px',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        background: 'rgba(16, 185, 129, 0.08)',
                        color: '#059669',
                        cursor: 'pointer'
                      }}
                    >
                      + {tag}
                    </button>
                  ))}
                </div>

                <textarea
                  ref={waTextareaRef}
                  rows={8}
                  value={waForm.template}
                  onChange={(e) => setWaForm({ ...waForm, template: e.target.value })}
                  placeholder="Type WhatsApp message template..."
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    fontSize: '0.88rem',
                    lineHeight: '1.45',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--input-bg, #ffffff)',
                    color: 'var(--text-main, #1e293b)',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.75rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--border-color, #e2e8f0)'
              }}>
                <button
                  type="button"
                  onClick={() => setWaModalOpen(false)}
                  style={{
                    padding: '0.55rem 1rem',
                    fontSize: '0.85rem',
                    fontWeight: 500,
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'transparent',
                    color: 'var(--text-muted, #64748b)',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '0.55rem 1.25rem',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    color: '#ffffff',
                    cursor: 'pointer'
                  }}
                >
                  {editingWa ? 'Update WhatsApp Template' : 'Save WhatsApp Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        title="Delete Template"
        message={`Are you sure you want to delete template "${deleteConfirm.title}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteConfirm({ isOpen: false, type: 'inapp', id: null, title: '' })}
      />

      {/* Reset Confirmation Modal */}
      <ConfirmModal
        isOpen={resetConfirm.isOpen}
        title="Reset Templates to Defaults"
        message={`Are you sure you want to reset all ${resetConfirm.type === 'inapp' ? 'In-App' : 'WhatsApp'} templates to system defaults? Any custom templates will be overwritten.`}
        confirmText="Yes, Reset"
        onConfirm={confirmReset}
        onCancel={() => setResetConfirm({ isOpen: false, type: 'inapp' })}
      />
    </div>
  );
}
