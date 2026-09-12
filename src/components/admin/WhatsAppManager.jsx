import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  MessageCircle, Send, Copy, Check, X, Phone, Users, Share2, 
  Sparkles, BookOpen, AlertCircle, ExternalLink, Settings, RefreshCw, 
  Layers, Plus, Edit2, Trash2, RotateCcw, CheckCircle2, UserCheck, Search, Filter,
  Bookmark
} from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { api } from '../../services/api';
import {
  getWhatsAppTemplates,
  WA_TEMPLATES_UPDATED_EVENT,
  DEFAULT_WA_TEMPLATES
} from '../../utils/messageTemplateUtils';

// Built-in Default Templates
const DEFAULT_TEMPLATES = DEFAULT_WA_TEMPLATES;

export function WhatsAppManager({
  chapters = [],
  masterData = {},
  selectedChapter: propChapter = null,
  onSelectChapter,
  selectedBatch: propBatch = 'all',
  onSelectBatch,
  recipientStudent = null,
  onClearRecipient,
  showFeedback,
  onOpenTemplates,
  initialTemplate,
  onClearInitialTemplate
}) {
  // Sub-Tabs inside WhatsApp Hub: 'compose' | 'templates'
  const [waTab, setWaTab] = useState('compose');

  // Admin WhatsApp Phone number stored in localStorage
  const [adminPhone, setAdminPhone] = useState(() => {
    try {
      return localStorage.getItem('epata_admin_whatsapp') || masterData?.admin_whatsapp || '';
    } catch {
      return '';
    }
  });
  const [isAdminPhoneEditing, setIsAdminPhoneEditing] = useState(false);

  // Selected Chapter for sharing
  const [activeChapter, setActiveChapter] = useState(propChapter);

  // Batch selection
  const [selectedBatchId, setSelectedBatchId] = useState(() => {
    if (recipientStudent?.batch) return recipientStudent.batch;
    if (propChapter?.batch) return propChapter.batch;
    if (propBatch && propBatch !== 'all') return propBatch;
    return masterData?.batches?.[0]?.name || masterData?.batches?.[0]?.id || '';
  });

  // Sending Mode: 'batch' (WhatsApp Group) | 'individual' (Registered Student) | 'universal' (Any Chat / Share)
  const [sendMode, setSendMode] = useState(() => recipientStudent ? 'individual' : 'batch');

  // Registered students list from database
  const [registeredStudents, setRegisteredStudents] = useState([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [currentStudent, setCurrentStudent] = useState(recipientStudent);

  // Student Search & Batch Filter states
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [studentBatchFilter, setStudentBatchFilter] = useState('all');

  // Filter registered students by Name, WhatsApp number, Batch, and City
  const filteredRegisteredStudents = useMemo(() => {
    let list = registeredStudents;
    if (studentBatchFilter !== 'all') {
      list = list.filter(s => 
        (s.batch || '').toLowerCase() === studentBatchFilter.toLowerCase() ||
        (s.batch_name || '').toLowerCase() === studentBatchFilter.toLowerCase()
      );
    }
    const q = studentSearchQuery.trim().toLowerCase();
    if (!q) return list;

    const qDigits = q.replace(/[^0-9]/g, '');

    return list.filter(s => {
      const name = `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase();
      const batch = `${s.batch || ''} ${s.batch_name || ''}`.toLowerCase();
      const city = (s.city || '').toLowerCase();
      const info = (s.additional_info || '').toLowerCase();
      const waDigits = (s.whatsapp_number || '').replace(/[^0-9]/g, '');
      const phoneDigits = (s.phone || '').replace(/[^0-9]/g, '');

      const matchName = name.includes(q);
      const matchBatch = batch.includes(q);
      const matchCity = city.includes(q) || info.includes(q);
      const matchPhone = qDigits && (waDigits.includes(qDigits) || phoneDigits.includes(qDigits));

      return matchName || matchBatch || matchCity || matchPhone;
    });
  }, [registeredStudents, studentSearchQuery, studentBatchFilter]);

  // Individual recipient phone number (strictly bound to selected registered student)
  const [countryCode, setCountryCode] = useState(() => recipientStudent?.country_code || '+91');
  const [studentPhone, setStudentPhone] = useState(() => recipientStudent?.phone || '');

  // Helper to set verified student
  const handleSelectStudent = (student) => {
    setCurrentStudent(student);
    if (student) {
      if (student.country_code) {
        setCountryCode(student.country_code);
      }
      if (student.phone) {
        setStudentPhone(student.phone);
      } else if (student.whatsapp_number) {
        const clean = student.whatsapp_number.replace(/[^0-9]/g, '');
        if (clean.length === 12 && clean.startsWith('91')) {
          setCountryCode('+91');
          setStudentPhone(clean.slice(2));
        } else if (clean.length > 10) {
          setStudentPhone(clean.slice(-10));
        } else {
          setStudentPhone(clean);
        }
      }
      if (student.batch) {
        setSelectedBatchId(student.batch);
      }
    } else {
      setStudentPhone('');
    }
  };

  // Pre-fill student info when recipientStudent prop is provided or updated
  useEffect(() => {
    if (recipientStudent) {
      handleSelectStudent(recipientStudent);
      setSendMode('individual');
    }
  }, [recipientStudent]);

  // Fetch all registered students so admin can select only valid students
  useEffect(() => {
    let mounted = true;
    setIsLoadingStudents(true);
    api.getStudents()
      .then(res => {
        if (!mounted) return;
        const list = res?.students || (Array.isArray(res) ? res : []);
        setRegisteredStudents(list);
      })
      .catch(err => {
        console.warn('Failed to load students in WhatsAppManager:', err);
      })
      .finally(() => {
        if (mounted) setIsLoadingStudents(false);
      });
    return () => { mounted = false; };
  }, []);

  // Templates state synced with central templates store
  const [templates, setTemplates] = useState(() => getWhatsAppTemplates());

  useEffect(() => {
    const handleWaTemplatesUpdated = () => {
      setTemplates(getWhatsAppTemplates());
    };
    window.addEventListener(WA_TEMPLATES_UPDATED_EVENT, handleWaTemplatesUpdated);
    return () => window.removeEventListener(WA_TEMPLATES_UPDATED_EVENT, handleWaTemplatesUpdated);
  }, []);

  // Selected Template
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => {
    return templates[0]?.id || 'video_release';
  });
  const [rawMessageText, setRawMessageText] = useState(() => {
    return templates[0]?.template || '';
  });

  // Synchronize when initialTemplate prop changes
  useEffect(() => {
    if (initialTemplate) {
      setSelectedTemplateId(initialTemplate.id);
      setRawMessageText(initialTemplate.template || '');
      if (onClearInitialTemplate) onClearInitialTemplate();
      if (showFeedback) showFeedback(`Loaded WhatsApp template: "${initialTemplate.label}"`, 'info');
    }
  }, [initialTemplate]);

  // Copy feedback state
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef(null);

  // Synchronize when propChapter changes
  useEffect(() => {
    if (propChapter) {
      setActiveChapter(propChapter);
      if (propChapter.batch) {
        setSelectedBatchId(propChapter.batch);
      }
    }
  }, [propChapter]);

  // Synchronize when propBatch changes
  useEffect(() => {
    if (propBatch && propBatch !== 'all') {
      setSelectedBatchId(propBatch);
    }
  }, [propBatch]);

  // Current batch object from masterData
  const activeBatchObj = useMemo(() => {
    return (masterData?.batches || []).find(
      b => (b.name || b.id || '').toLowerCase() === (selectedBatchId || '').toLowerCase()
    ) || null;
  }, [masterData, selectedBatchId]);

  // Handle template change in composer
  const handleTemplateChange = (templateId) => {
    setSelectedTemplateId(templateId);
    const found = templates.find(t => t.id === templateId);
    if (found) {
      setRawMessageText(found.template);
    }
  };

  // Save Admin WhatsApp Phone
  const handleSaveAdminPhone = async () => {
    try {
      const clean = adminPhone.trim();
      localStorage.setItem('epata_admin_whatsapp', clean);
      setIsAdminPhoneEditing(false);
      try {
        await api.saveAdminWhatsApp(clean);
      } catch (err) {
        console.warn('Could not sync admin phone to server settings:', err);
      }
      if (showFeedback) showFeedback('Admin WhatsApp contact saved.');
    } catch (err) {
      console.warn('Failed to save admin phone:', err);
    }
  };

  // Generate resolved message with dynamic placeholders
  const resolvedMessage = useMemo(() => {
    let msg = rawMessageText || '';
    const chapCode = activeChapter?.chapter || 'KA01';
    const chapTitle = activeChapter?.title || 'Lecture';
    const batchName = selectedBatchId || activeChapter?.batch || '2025';

    // Portal Link
    let portalUrl = '';
    try {
      const loc = window.location;
      portalUrl = `${loc.origin}${loc.pathname}?chapter=${chapCode}`;
    } catch {
      portalUrl = `https://epata.app/?chapter=${chapCode}`;
    }

    const videoUrl = activeChapter?.video_url || activeChapter?.youtube_url || (activeChapter?.youtubeId ? `https://youtu.be/${activeChapter.youtubeId}` : portalUrl);

    // DOCX URL
    const docxUrl = activeChapter?.docx_url || activeChapter?.url || activeChapter?.doc_url || '';

    // Primary PDF URL
    let pdfUrl = activeChapter?.pdf_url || '';
    if (!pdfUrl && docxUrl.toLowerCase().endsWith('.pdf')) {
      pdfUrl = docxUrl;
    }

    // External URL & Multi External Links
    let primaryExternalUrl = '';
    let allExternalLinksText = '';

    if (activeChapter) {
      const rawExtList = Array.isArray(activeChapter.external_links) ? activeChapter.external_links : [];
      if (rawExtList.length > 0) {
        const first = rawExtList[0];
        primaryExternalUrl = typeof first === 'string' ? first : (first?.url || '');
        allExternalLinksText = rawExtList
          .map((item, idx) => {
            const t = typeof item === 'string' ? `Resource #${idx + 1}` : (item.title || `Resource #${idx + 1}`);
            const u = typeof item === 'string' ? item : (item.url || '');
            return `🔗 ${t}: ${u}`;
          })
          .filter(Boolean)
          .join('\n');
      } else if (activeChapter.external_url) {
        primaryExternalUrl = activeChapter.external_url;
        allExternalLinksText = `🔗 External Link: ${activeChapter.external_url}`;
      } else if (activeChapter.link_url) {
        primaryExternalUrl = activeChapter.link_url;
        allExternalLinksText = `🔗 External Link: ${activeChapter.link_url}`;
      }

      // If pdfUrl still empty, check if any external link is a PDF
      if (!pdfUrl && rawExtList.length > 0) {
        const foundPdf = rawExtList.find(item => {
          const u = typeof item === 'string' ? item : (item.url || '');
          const t = typeof item === 'string' ? '' : (item.title || '');
          return u.toLowerCase().endsWith('.pdf') || t.toLowerCase().includes('pdf');
        });
        if (foundPdf) {
          pdfUrl = typeof foundPdf === 'string' ? foundPdf : (foundPdf.url || '');
        }
      }
    }

    const activeTargetStudent = currentStudent || recipientStudent;
    const studentFullName = activeTargetStudent 
      ? `${activeTargetStudent.first_name || ''} ${activeTargetStudent.last_name || ''}`.trim()
      : '';

    msg = msg
      .replace(/{chapter}/g, chapCode)
      .replace(/{title}/g, chapTitle)
      .replace(/{batch}/g, batchName)
      .replace(/{student_name}/g, studentFullName || 'Student')
      .replace(/{name}/g, studentFullName || 'Student')
      .replace(/{first_name}/g, activeTargetStudent?.first_name || 'Student')
      .replace(/{notes_url}/g, portalUrl)
      .replace(/{video_url}/g, videoUrl)
      .replace(/{external_url}/g, primaryExternalUrl || portalUrl)
      .replace(/{external_links}/g, allExternalLinksText || primaryExternalUrl || portalUrl)
      .replace(/{pdf_url}/g, pdfUrl || portalUrl)
      .replace(/{docx_url}/g, docxUrl || portalUrl);

    return msg;
  }, [rawMessageText, activeChapter, selectedBatchId, recipientStudent, currentStudent]);

  // Insert tag into message at cursor position
  const insertPlaceholder = (tag) => {
    if (!textareaRef.current) {
      setRawMessageText(prev => prev + ' ' + tag);
      return;
    }
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const current = rawMessageText;
    const updated = current.substring(0, start) + tag + current.substring(end);
    setRawMessageText(updated);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + tag.length, start + tag.length);
    }, 50);
  };

  // Copy message to clipboard
  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(resolvedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      if (showFeedback) showFeedback('Message copied to clipboard! Ready to paste.', 'success');
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = resolvedMessage;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      if (showFeedback) showFeedback('Message copied to clipboard!', 'success');
    }
  };

  // Preview Layout Mode: 'side' (Side-by-Side) | 'stacked' (Preview Below, Full Width)
  const [previewLayout, setPreviewLayout] = useState(() => {
    // Default to 'stacked' if window width is <= 1280px to prevent squished preview
    try {
      return window.innerWidth <= 1280 ? 'stacked' : 'side';
    } catch {
      return 'side';
    }
  });

  // Launch WhatsApp with user's preferred dispatch logic
  const handleSendWhatsApp = (target = 'web', forceShareWindow = false) => {
    const encodedText = encodeURIComponent(resolvedMessage);

    // Auto copy text to clipboard as safety backup
    handleCopyMessage();

    // 1. Registered Student Phone Mode
    if (sendMode === 'individual') {
      const targetStudent = currentStudent || recipientStudent;
      if (!targetStudent) {
        if (showFeedback) showFeedback('Please select a registered student from the list.', 'error');
        return;
      }
      const rawNumber = targetStudent.whatsapp_number || `${countryCode}${studentPhone}`;
      const cleanNumber = rawNumber.replace(/[^0-9]/g, '');
      if (!cleanNumber) {
        if (showFeedback) showFeedback('Selected student does not have a valid WhatsApp number.', 'error');
        return;
      }
      const waUrl = target === 'web'
        ? `https://web.whatsapp.com/send?phone=${cleanNumber}&text=${encodedText}`
        : `https://wa.me/${cleanNumber}?text=${encodedText}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // 2. Batch WhatsApp Group Mode (Direct Group URL launch as requested)
    if (sendMode === 'batch') {
      const groupUrl = activeBatchObj?.whatsapp_url?.trim();
      if (groupUrl && !forceShareWindow) {
        // Directly open the saved Batch WhatsApp Group URL
        window.open(groupUrl, '_blank', 'noopener,noreferrer');
        if (showFeedback) {
          showFeedback(`Opening "${selectedBatchId}" WhatsApp Group! (Message copied to clipboard ✓, paste with Ctrl+V)`, 'success');
        }
        return;
      } else {
        // Fallback to WhatsApp Web Share if no Group URL or forced share
        const shareUrl = target === 'web'
          ? `https://web.whatsapp.com/send?text=${encodedText}`
          : `https://api.whatsapp.com/send?text=${encodedText}`;
        window.open(shareUrl, '_blank', 'noopener,noreferrer');
        if (showFeedback) {
          showFeedback(`WhatsApp Share window opened for Batch "${selectedBatchId}".`, 'info');
        }
        return;
      }
    }

    // 3. Universal Mode: Share to Any WhatsApp Chat / Contact
    const shareUrl = target === 'web'
      ? `https://web.whatsapp.com/send?text=${encodedText}`
      : `https://api.whatsapp.com/send?text=${encodedText}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');

    if (showFeedback) {
      showFeedback('WhatsApp Web Share opened! Choose any chat to post.', 'success');
    }
  };

  // Clear chapter filter
  const handleClearChapter = () => {
    setActiveChapter(null);
    if (onSelectChapter) onSelectChapter(null);
  };

  // Render formatted WhatsApp text
  const renderFormattedPreview = (text) => {
    if (!text) return null;
    const lines = text.split('\n');
    return lines.map((line, lineIdx) => {
      const parts = line.split(/(\*[^*]+\*)/g);
      return (
        <span key={lineIdx} style={{ display: 'block', minHeight: line ? 'auto' : '0.85rem' }}>
          {parts.map((part, pIdx) => {
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              return <strong key={pIdx}>{part.slice(1, -1)}</strong>;
            }
            if (part.startsWith('http://') || part.startsWith('https://')) {
              return (
                <span key={pIdx} style={{ color: '#0284c7', textDecoration: 'underline', wordBreak: 'break-all' }}>
                  {part}
                </span>
              );
            }
            return part;
          })}
        </span>
      );
    });
  };

  return (
    <div className="whatsapp-hub-container">
      {/* Top Header Card: Title, Admin Contact and Sub-Navigation Tabs */}
      <div className="whatsapp-admin-config-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(37, 211, 102, 0.28)'
          }}>
            <MessageCircle size={22} color="#ffffff" />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              WhatsApp Communication Hub
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Broadcast study notes, video lectures, and live class links directly to student WhatsApp groups.
            </p>
          </div>
        </div>

        {/* Admin WhatsApp Number Pill */}
        <div>
          {isAdminPhoneEditing ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'var(--card-bg)', padding: '4px 8px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
              <input
                type="tel"
                className="form-input"
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.82rem', width: 150 }}
                placeholder="+91 9876543210"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
              />
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                onClick={handleSaveAdminPhone}
              >
                Save
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '0.3rem 0.5rem', fontSize: '0.78rem' }}
                onClick={() => setIsAdminPhoneEditing(false)}
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button 
              type="button"
              className="badge-whatsapp-pill"
              style={{ fontSize: '0.82rem', padding: '6px 12px', cursor: 'pointer', border: '1px solid rgba(37, 211, 102, 0.4)' }}
              onClick={() => setIsAdminPhoneEditing(true)}
              title="Click to set or edit admin WhatsApp number"
            >
              <Phone size={13} />
              <span>Admin: <strong>{adminPhone || '+91 Set Contact'}</strong></span>
              <Settings size={12} style={{ opacity: 0.6, marginLeft: 2 }} />
            </button>
          )}
        </div>
      </div>

      {/* Top Bar: Title, Manage Templates Shortcut & Preview Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.4rem 0.85rem',
            borderRadius: '8px',
            background: 'rgba(37, 211, 102, 0.1)',
            color: '#15803d',
            fontWeight: 700,
            fontSize: '0.86rem'
          }}>
            <MessageCircle size={16} color="#25D366" />
            <span>Compose & Broadcast Message</span>
          </div>

          {onOpenTemplates && (
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={onOpenTemplates}
              title="Open the unified Templates Manager"
            >
              <Bookmark size={14} color="#6366f1" />
              <span>Manage Templates ({templates.length})</span>
            </button>
          )}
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

      {/* ========================================================================= */}
      {/* COMPOSE & BROADCAST MESSAGE */}
      {/* ========================================================================= */}
      <div className={`whatsapp-hub-grid ${previewLayout === 'stacked' ? 'stacked' : ''}`}>
          {/* Left Column: Structured Form Cards */}
          <div className="wa-composer-column">
            {/* Step 1 & 2: Context, Target & Recipients Card */}
            <div className="wa-section-card">
              <div className="wa-section-header">
                <span className="wa-step-indicator">1</span>
                <div>
                  <h4 className="wa-section-title">Target Recipient & Scope</h4>
                  <p className="wa-section-subtitle">Select chapter and target WhatsApp audience</p>
                </div>
              </div>

              <div className="wa-section-content">
                {/* 1. Chapter Selection */}
                <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ margin: 0, fontWeight: 700 }}>
                      Selected Chapter / Lecture
                    </label>
                    {activeChapter && (
                      <button
                        type="button"
                        onClick={handleClearChapter}
                        className="wa-clear-btn"
                        title="Clear selected chapter"
                      >
                        <X size={12} />
                        <span>Clear Chapter</span>
                      </button>
                    )}
                  </div>
                  <select
                    className="form-select"
                    value={activeChapter?.chapter || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        setActiveChapter(null);
                        if (onSelectChapter) onSelectChapter(null);
                      } else {
                        const found = chapters.find(c => c.chapter === val);
                        if (found) {
                          setActiveChapter(found);
                          if (onSelectChapter) onSelectChapter(found);
                          if (found.batch) {
                            setSelectedBatchId(found.batch);
                            if (onSelectBatch) onSelectBatch(found.batch);
                          }
                        }
                      }
                    }}
                  >
                    <option value="">— General Message (No Chapter Selected) —</option>
                    {chapters.map(c => (
                      <option key={c.chapter} value={c.chapter}>
                        [{c.chapter}] {c.title || c.chapter} {c.batch ? `• Batch ${c.batch}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Destination Mode Toggle */}
                <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                  <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.45rem' }}>
                    Send Destination
                  </label>
                  <div className="wa-mode-selector">
                    <button
                      type="button"
                      className={`wa-mode-chip ${sendMode === 'batch' ? 'active' : ''}`}
                      onClick={() => setSendMode('batch')}
                    >
                      <Users size={14} />
                      <span>Batch WhatsApp Group</span>
                    </button>
                    <button
                      type="button"
                      className={`wa-mode-chip ${sendMode === 'individual' ? 'active' : ''}`}
                      onClick={() => setSendMode('individual')}
                    >
                      <UserCheck size={14} />
                      <span>Registered Student</span>
                    </button>
                    <button
                      type="button"
                      className={`wa-mode-chip ${sendMode === 'universal' ? 'active' : ''}`}
                      onClick={() => setSendMode('universal')}
                    >
                      <Share2 size={14} />
                      <span>Share (Any Chat)</span>
                    </button>
                  </div>
                </div>

                {/* Conditional Destination Box */}
                {sendMode === 'batch' && (
                  <div className="wa-batch-detail-box">
                    <div style={{ flex: 1 }}>
                      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                        Target Batch
                      </label>
                      <select
                        className="form-select"
                        value={selectedBatchId}
                        onChange={(e) => {
                          setSelectedBatchId(e.target.value);
                          if (onSelectBatch) onSelectBatch(e.target.value);
                        }}
                      >
                        {(masterData?.batches || []).map(b => (
                          <option key={b.id || b.name} value={b.name || b.id}>
                            {b.name || b.id} ({b.language} • {b.subject})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ flex: 1.2 }}>
                      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                        WhatsApp Group Link
                      </label>
                      <div style={{ paddingTop: '0.35rem' }}>
                        {activeBatchObj?.whatsapp_url ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <a
                              href={activeBatchObj.whatsapp_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="badge-whatsapp-pill"
                              style={{ display: 'inline-flex', padding: '5px 10px', fontSize: '0.76rem' }}
                              title="Open group invite link (for new students to join)"
                            >
                              <Check size={13} /> Group Invite Link ↗
                            </a>
                            <button
                              type="button"
                              className="wa-clear-btn"
                              style={{ fontSize: '0.75rem', padding: '3px 6px' }}
                              onClick={() => {
                                navigator.clipboard.writeText(activeBatchObj.whatsapp_url);
                                if (showFeedback) showFeedback('Group invite URL copied!');
                              }}
                              title="Copy group invite link"
                            >
                              <Copy size={12} />
                              <span>Copy Link</span>
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#d97706', fontSize: '0.78rem', fontWeight: 600 }}>
                            <AlertCircle size={14} />
                            <span>No group invite link in Batches</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {sendMode === 'individual' && (
                  <div className="wa-batch-detail-box" style={{ flexDirection: 'column', gap: '0.85rem' }}>
                    {/* If student is already selected, show verified student card */}
                    {(currentStudent || recipientStudent) ? (
                      <div style={{
                        background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.08), rgba(16, 185, 129, 0.04))',
                        border: '1px solid rgba(37, 211, 102, 0.35)',
                        borderRadius: 10,
                        padding: '0.85rem 1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                        width: '100%'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{
                            width: 42,
                            height: 42,
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, #25D366, #128C7E)',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '1rem',
                            boxShadow: '0 2px 6px rgba(37, 211, 102, 0.3)'
                          }}>
                            {((currentStudent || recipientStudent).first_name?.[0] || 'S').toUpperCase()}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.98rem', color: 'var(--text-main, #0f172a)' }}>
                                {(currentStudent || recipientStudent).first_name} {(currentStudent || recipientStudent).last_name}
                              </strong>
                              <span style={{
                                background: 'rgba(37, 211, 102, 0.2)',
                                color: '#15803d',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 12,
                                textTransform: 'uppercase'
                              }}>
                                ✓ Registered
                              </span>
                              {(currentStudent || recipientStudent).city && (
                                <span style={{
                                  background: 'rgba(100, 116, 139, 0.1)',
                                  color: 'var(--text-secondary, #64748b)',
                                  fontSize: '0.72rem',
                                  padding: '2px 8px',
                                  borderRadius: 12
                                }}>
                                  📍 {(currentStudent || recipientStudent).city}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #64748b)', marginTop: 3, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                              <span>Batch: <strong style={{ color: 'var(--text-main, #334155)' }}>{(currentStudent || recipientStudent).batch_name || (currentStudent || recipientStudent).batch}</strong></span>
                              <span>•</span>
                              <span style={{ color: '#16a34a', fontWeight: 600 }}>WhatsApp: {(currentStudent || recipientStudent).whatsapp_number || `${countryCode} ${studentPhone}`}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            handleSelectStudent(null);
                            if (onClearRecipient) onClearRecipient();
                          }}
                          className="btn-secondary"
                          style={{ fontSize: '0.78rem', padding: '5px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                          title="Search or select a different student"
                        >
                          <Search size={13} />
                          <span>Change / Search Student</span>
                        </button>
                      </div>
                    ) : (
                      /* Search & Filter Section */
                      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Search size={14} color="#16a34a" />
                            <span>Search Registered Student</span>
                          </label>
                          <span style={{ fontSize: '0.74rem', color: '#16a34a', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <CheckCircle2 size={13} /> Only Registered Students ({filteredRegisteredStudents.length})
                          </span>
                        </div>

                        {/* Search Bar + Batch Filter Row */}
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                            <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Search by Name, WhatsApp number, Batch, City..."
                              value={studentSearchQuery}
                              onChange={(e) => setStudentSearchQuery(e.target.value)}
                              style={{ paddingLeft: '2.1rem', paddingRight: studentSearchQuery ? '2rem' : '0.75rem', fontSize: '0.85rem' }}
                              autoFocus
                            />
                            {studentSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setStudentSearchQuery('')}
                                style={{
                                  position: 'absolute',
                                  right: 8,
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  background: 'none',
                                  border: 'none',
                                  color: '#94a3b8',
                                  cursor: 'pointer',
                                  fontSize: '0.9rem',
                                  padding: '2px 6px'
                                }}
                                title="Clear search"
                              >
                                ✕
                              </button>
                            )}
                          </div>

                          <select
                            className="form-select"
                            value={studentBatchFilter}
                            onChange={(e) => setStudentBatchFilter(e.target.value)}
                            style={{ width: 140, flexShrink: 0, fontSize: '0.82rem' }}
                            title="Filter by batch"
                          >
                            <option value="all">All Batches</option>
                            {(masterData?.batches || []).map(b => (
                              <option key={b.id || b.name} value={b.name || b.id}>
                                {b.name || b.id}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Dropdown Quick Picker */}
                        <div>
                          <select
                            className="form-select"
                            value=""
                            onChange={(e) => {
                              const sid = e.target.value;
                              const found = registeredStudents.find(s => String(s.id) === String(sid));
                              if (found) handleSelectStudent(found);
                            }}
                            disabled={isLoadingStudents || filteredRegisteredStudents.length === 0}
                            style={{ fontSize: '0.84rem' }}
                          >
                            <option value="">
                              {isLoadingStudents
                                ? 'Loading registered students...'
                                : filteredRegisteredStudents.length === 0
                                  ? 'No matching students found'
                                  : `-- Or select directly from dropdown (${filteredRegisteredStudents.length} available) --`}
                            </option>
                            {filteredRegisteredStudents.map(s => (
                              <option key={s.id} value={s.id}>
                                {s.first_name} {s.last_name} • [{s.batch_name || s.batch || 'e-PATA'}] - {s.whatsapp_number || s.phone} {s.city ? `(${s.city})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Interactive Results List (Top matches with 1-click select) */}
                        {filteredRegisteredStudents.length > 0 && (
                          <div style={{
                            maxHeight: 180,
                            overflowY: 'auto',
                            border: '1px solid var(--border-color, #e2e8f0)',
                            borderRadius: 8,
                            background: 'var(--surface-color, #ffffff)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 2,
                            padding: 4
                          }}>
                            {filteredRegisteredStudents.map(s => (
                              <div
                                key={s.id}
                                onClick={() => handleSelectStudent(s)}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  cursor: 'pointer',
                                  transition: 'background 0.15s ease',
                                  fontSize: '0.82rem',
                                  gap: 8
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(37, 211, 102, 0.1)'}
                                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                title={`Click to select ${s.first_name} ${s.last_name}`}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                  <div style={{
                                    width: 26,
                                    height: 26,
                                    borderRadius: '50%',
                                    background: 'rgba(37, 211, 102, 0.2)',
                                    color: '#15803d',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontWeight: 700,
                                    fontSize: '0.75rem',
                                    flexShrink: 0
                                  }}>
                                    {(s.first_name?.[0] || 'S').toUpperCase()}
                                  </div>
                                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    <strong style={{ color: 'var(--text-main, #0f172a)' }}>
                                      {s.first_name} {s.last_name}
                                    </strong>
                                    <span style={{
                                      marginLeft: 6,
                                      background: 'rgba(99, 102, 241, 0.1)',
                                      color: '#4f46e5',
                                      padding: '1px 6px',
                                      borderRadius: 8,
                                      fontSize: '0.7rem',
                                      fontWeight: 600
                                    }}>
                                      {s.batch_name || s.batch}
                                    </span>
                                    {s.city && (
                                      <span style={{ marginLeft: 6, color: '#64748b', fontSize: '0.72rem' }}>
                                        📍 {s.city}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div style={{ color: '#16a34a', fontWeight: 600, fontSize: '0.78rem', flexShrink: 0 }}>
                                  {s.whatsapp_number || s.phone}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {filteredRegisteredStudents.length === 0 && (
                          <div style={{
                            padding: '0.65rem 0.85rem',
                            background: 'rgba(245, 158, 11, 0.08)',
                            border: '1px dashed rgba(245, 158, 11, 0.35)',
                            borderRadius: 8,
                            fontSize: '0.78rem',
                            color: '#b45309',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8
                          }}>
                            <AlertCircle size={15} />
                            <span>
                              {studentSearchQuery 
                                ? `"${studentSearchQuery}" పేరు/నంబర్‌తో ఏ విద్యార్థి కనిపించలేదు. స్పెల్లింగ్ లేదా WhatsApp నంబర్ సరిచూడండి.`
                                : 'ఈ బ్యాచ్‌లో రిజిస్టర్ చేసుకున్న విద్యార్థులు ఎవరూ లేరు.'}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Step 3: Message Content & Customization Card */}
            <div className="wa-section-card" style={{ marginTop: '1.25rem' }}>
              <div className="wa-section-header">
                <span className="wa-step-indicator">2</span>
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h4 className="wa-section-title">Message Content</h4>
                    <p className="wa-section-subtitle">Choose a template or write your custom message</p>
                  </div>
                  {onOpenTemplates && (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      onClick={onOpenTemplates}
                      title="Open the unified Templates Manager"
                    >
                      <Bookmark size={13} color="#6366f1" />
                      <span>Manage Templates</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="wa-section-content">
                {/* Template Selector */}
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Select Template
                  </label>
                  <select
                    className="form-select"
                    value={selectedTemplateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                  >
                    {templates.map(t => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>

                {/* Variable Placeholder Chips */}
                <div style={{ marginBottom: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      Insert Dynamic Variables:
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {rawMessageText.length} characters
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{student_name}')}
                      title="Insert student name"
                      style={{ background: 'rgba(34, 197, 94, 0.12)', color: '#15803d', borderColor: 'rgba(34, 197, 94, 0.3)' }}
                    >
                      + {'{student_name}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{chapter}')}
                      title="Insert chapter code (e.g. KA01)"
                    >
                      + {'{chapter}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{title}')}
                      title="Insert chapter title"
                    >
                      + {'{title}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{notes_url}')}
                      title="Insert study portal link"
                    >
                      + {'{notes_url}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{video_url}')}
                      title="Insert video link"
                    >
                      + {'{video_url}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{external_url}')}
                      title="Insert external reference / website link"
                      style={{ background: 'rgba(2, 132, 199, 0.12)', color: '#0284c7', borderColor: 'rgba(2, 132, 199, 0.3)' }}
                    >
                      + {'{external_url}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{pdf_url}')}
                      title="Insert PDF notes link"
                      style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                    >
                      + {'{pdf_url}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{docx_url}')}
                      title="Insert DOCX document link"
                      style={{ background: 'rgba(37, 99, 235, 0.12)', color: '#2563eb', borderColor: 'rgba(37, 99, 235, 0.3)' }}
                    >
                      + {'{docx_url}'}
                    </button>
                    <button
                      type="button"
                      className="wa-tag-chip"
                      onClick={() => insertPlaceholder('{batch}')}
                      title="Insert batch name"
                    >
                      + {'{batch}'}
                    </button>
                  </div>
                </div>

                {/* Textarea */}
                <textarea
                  ref={textareaRef}
                  className="wa-message-textarea"
                  rows={8}
                  placeholder="Type your WhatsApp message here. Use *text* for bold."
                  value={rawMessageText}
                  onChange={(e) => setRawMessageText(e.target.value)}
                />

                {/* Action Buttons & Dispatch Methods */}
                {sendMode === 'batch' ? (
                  <div style={{ marginTop: '1.25rem', background: 'var(--bg-secondary, #f8fafc)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color, #e2e8f0)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: 8 }}>
                      <h5 style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-primary)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Users size={16} color="var(--primary, #059669)" />
                        <span>Batch WhatsApp Group Actions ({selectedBatchId}):</span>
                      </h5>
                      <button
                        type="button"
                        className="btn-wa-copy"
                        onClick={handleCopyMessage}
                        style={{ padding: '5px 12px', fontSize: '0.8rem' }}
                        title="Copy message text to clipboard"
                      >
                        {copied ? <CheckCircle2 size={14} color="#16a34a" /> : <Copy size={14} />}
                        <span>{copied ? 'Copied!' : 'Copy Text'}</span>
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                      {/* Method 1: Direct Group Link (Original Logic) */}
                      <div style={{ background: 'var(--bg-primary, #ffffff)', padding: '14px', borderRadius: '10px', border: '1px solid #25D366', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div>
                          <h6 style={{ margin: '0 0 4px 0', color: '#15803d', fontSize: '0.88rem', fontWeight: 700 }}>
                            🚀 Direct Batch Group Link (మీరు కోరిన విధానం)
                          </h6>
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', margin: 0, lineHeight: 1.4 }}>
                            బ్యాచ్‌లో సేవ్ చేసిన లింక్ (<code>{activeBatchObj?.whatsapp_url ? 'Active' : 'No link'}</code>) నేరుగా ఓపెన్ అవుతుంది. మెసేజ్ క్లిప్‌బోర్డ్‌కి కాపీ అవుతుంది (వాట్సాప్‌లో <code>Ctrl + V</code> కొట్టండి).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSendWhatsApp('web', false)}
                          disabled={!resolvedMessage.trim()}
                          style={{
                            marginTop: '14px',
                            padding: '10px 14px',
                            background: '#25D366',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            fontSize: '0.84rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6
                          }}
                          title="Directly launch the saved batch group URL"
                        >
                          <ExternalLink size={15} />
                          <span>Open Batch Group Direct (Ctrl+V) 🚀</span>
                        </button>
                      </div>

                      {/* Method 2: Share via WhatsApp Web (Pre-filled Text) */}
                      <div style={{ background: 'var(--bg-primary, #ffffff)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color, #e2e8f0)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div>
                          <h6 style={{ margin: '0 0 4px 0', color: '#0284c7', fontSize: '0.88rem', fontWeight: 700 }}>
                            📢 Share with Pre-filled Text
                          </h6>
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', margin: 0, lineHeight: 1.4 }}>
                            వాట్సాప్ వెబ్‌లో మెసేజ్‌ను ప్రి-ఫిల్ చేస్తుంది. మీ చాట్స్ లిస్ట్ నుండి బ్యాచ్ గ్రూప్‌ను ఎంచుకుని పంపవచ్చు.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSendWhatsApp('web', true)}
                          disabled={!resolvedMessage.trim()}
                          style={{
                            marginTop: '14px',
                            padding: '10px 14px',
                            background: '#0284c7',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            fontSize: '0.84rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6
                          }}
                          title="Open WhatsApp Web share window with pre-filled announcement"
                        >
                          <Send size={15} />
                          <span>Share with Pre-filled Text</span>
                        </button>
                      </div>
                    </div>

                    {activeBatchObj?.whatsapp_url ? (
                      <div style={{
                        marginTop: '12px',
                        fontSize: '0.78rem',
                        color: 'var(--text-secondary)',
                        background: 'rgba(37, 211, 102, 0.08)',
                        border: '1px solid rgba(37, 211, 102, 0.25)',
                        borderRadius: 8,
                        padding: '8px 12px',
                        lineHeight: 1.45
                      }}>
                        🔗 <strong>Batch URL:</strong> <a href={activeBatchObj.whatsapp_url} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', wordBreak: 'break-all' }}>{activeBatchObj.whatsapp_url}</a>
                      </div>
                    ) : (
                      <div style={{ marginTop: '10px', fontSize: '0.78rem', color: '#d97706', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <AlertCircle size={14} />
                        <span>ఈ బ్యాచ్‌కు WhatsApp గ్రూప్ లింక్ సేవ్ చేయలేదు. Admin ➔ Batches లో లింక్ జోడించవచ్చు.</span>
                      </div>
                    )}
                  </div>
                ) : sendMode === 'universal' ? (
                  <div className="wa-action-footer" style={{ marginTop: '1.25rem', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-wa-copy"
                      onClick={handleCopyMessage}
                      title="Copy message text to clipboard"
                    >
                      {copied ? <CheckCircle2 size={16} color="#16a34a" /> : <Copy size={16} />}
                      <span>{copied ? 'Copied!' : 'Copy Text'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn-wa-send"
                      onClick={() => handleSendWhatsApp('web')}
                      disabled={!resolvedMessage.trim()}
                      title="Share to any WhatsApp contact or group"
                      style={{ background: '#059669' }}
                    >
                      <Share2 size={16} />
                      <span>Share to Any WhatsApp Chat / Contact</span>
                    </button>
                  </div>
                ) : (
                  <div className="wa-action-footer" style={{ marginTop: '1.25rem', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-wa-copy"
                      onClick={handleCopyMessage}
                      title="Copy message text to clipboard"
                    >
                      {copied ? <CheckCircle2 size={16} color="#16a34a" /> : <Copy size={16} />}
                      <span>{copied ? 'Copied!' : 'Copy Text'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn-wa-send"
                      onClick={() => handleSendWhatsApp('web')}
                      disabled={!resolvedMessage.trim() || !(currentStudent || recipientStudent)}
                      title={!(currentStudent || recipientStudent) ? 'Please select a registered student first' : 'Send message to registered student'}
                    >
                      <Send size={16} />
                      <span>
                        {(currentStudent || recipientStudent)
                          ? `Send to ${(currentStudent || recipientStudent).first_name} ${(currentStudent || recipientStudent).last_name}`
                          : 'Select a Registered Student'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Authentic WhatsApp Live Chat Preview */}
          <div className="wa-preview-column">
            <div style={{ position: 'sticky', top: '1rem' }}>
              <div className="wa-phone-mockup">
                {/* Phone Speaker Notch */}
                <div style={{ height: 16, background: '#054c44', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ width: 44, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.2)' }} />
                </div>

                {/* WhatsApp Chat Header */}
                <div className="wa-phone-header">
                  <div className="wa-phone-avatar">
                    {sendMode === 'batch' ? '👥' : '👤'}
                  </div>
                  <div className="wa-phone-contact-info">
                    <span className="wa-phone-contact-name">
                      {sendMode === 'batch'
                        ? `Batch ${selectedBatchId || 'Group'} Official`
                        : sendMode === 'individual'
                          ? ((currentStudent || recipientStudent) 
                              ? `${(currentStudent || recipientStudent).first_name} ${(currentStudent || recipientStudent).last_name}` 
                              : 'Select Registered Student')
                          : 'e-PATA Broadcast'}
                    </span>
                    <span className="wa-phone-contact-status">
                      {sendMode === 'batch'
                        ? 'tap here for group info'
                        : (currentStudent || recipientStudent)
                          ? `✓ Registered Student • Batch ${(currentStudent || recipientStudent).batch_name || (currentStudent || recipientStudent).batch}`
                          : 'Registered Students Only'}
                    </span>
                  </div>
                </div>

                {/* WhatsApp Chat Screen */}
                <div className="wa-chat-area">
                  <div style={{ textAlign: 'center', margin: '0 0 1rem' }}>
                    <span style={{
                      background: 'rgba(0, 0, 0, 0.08)',
                      padding: '3px 10px',
                      borderRadius: 6,
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                      textTransform: 'uppercase'
                    }}>
                      TODAY
                    </span>
                  </div>

                  {/* Speech Bubble */}
                  <div className="wa-speech-bubble">
                    <div className="wa-message-text">
                      {renderFormattedPreview(resolvedMessage)}
                    </div>
                    <div className="wa-message-time">
                      <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="wa-ticks">✓✓</span>
                    </div>
                  </div>
                </div>

                {/* Preview Info Footer */}
                <div style={{
                  padding: '0.65rem 1rem',
                  fontSize: '0.72rem',
                  textAlign: 'center',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                  borderTop: '1px solid var(--border-color)'
                }}>
                  📱 Real-time preview of how students will see your message
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
  );
}
