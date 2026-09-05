import React, { useState, useEffect, useMemo } from 'react';
import {
  Save, X, AlertCircle, Plus, Scissors, HelpCircle, Check,
  BookOpen, FileText, ExternalLink, RotateCcw, Tag, User, Trash2, Link2
} from 'lucide-react';
import { YouTubeClipHelper } from './YouTubeClipHelper';
import { isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';
import { parseTimeToSeconds } from '../../utils/timeUtils';

export function FaqForm({
  faqToEdit = null,
  onSave,
  onCancelEdit,
  masterData = { languages: [], subjects: [], batches: [] },
  chapters = [],
  faqs = []
}) {
  const [formData, setFormData] = useState({
    question_id: '',
    language: 'telugu',
    subject: 'astrology',
    batch: '2025',
    chapter: '',
    topic: 'General',
    sub_topic: 'General',
    question: '',
    student_name: '',
    youtube_url: '',
    start_time: '',
    end_time: '',
    docx_url: '',
    pdf_url: '',
    external_url: '',
    sort_order: 0,
    status: 'active'
  });

  const [externalLinks, setExternalLinks] = useState([{ title: '', url: '' }]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const capitalize = (str) => str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

  // Languages from masterData
  const languagesList = useMemo(() => {
    return (masterData?.languages || []).filter(l => (l.status || 'active') === 'active');
  }, [masterData]);

  // Available subjects filtered by formData.language with "General" option included
  const availableSubjects = useMemo(() => {
    const curLang = (formData.language || '').toLowerCase().trim();
    const rawList = (masterData?.subjects || []).filter(s => {
      if ((s.status || 'active').toLowerCase() === 'inactive') return false;
      const sLang = (s.language || '').toLowerCase().trim();
      return !curLang || !sLang || sLang === curLang || sLang === 'all';
    });

    const seen = new Set();
    const unique = [];

    // Always offer 'General' as an option alongside subjects
    unique.push({ id: 'General', name: 'General' });
    seen.add('general');

    rawList.forEach(s => {
      const key = (s.name || s.id || '').trim();
      const lowerKey = key.toLowerCase();
      if (key && !seen.has(lowerKey)) {
        seen.add(lowerKey);
        unique.push({ id: s.id || key, name: s.name || capitalize(key) });
      }
    });

    // Also include from chapters if any
    chapters.forEach(c => {
      const cLang = (c.language || c.lang || '').toLowerCase().trim();
      const cSub = (c.subject || '').trim();
      const lowerSub = cSub.toLowerCase();
      if (cSub && (!curLang || cLang === curLang) && !seen.has(lowerSub)) {
        seen.add(lowerSub);
        unique.push({ id: cSub, name: capitalize(cSub) });
      }
    });

    return unique;
  }, [masterData, chapters, formData.language]);

  // Available Batches strictly from existing Batches created in Notes & Video Batches tab, plus 'General'
  const availableBatches = useMemo(() => {
    const curLang = (formData.language || '').toLowerCase().trim();
    const curSub = (formData.subject || '').toLowerCase().trim();

    const seen = new Set();
    const batches = [];

    // Always add 'General' option as requested
    batches.push('General');
    seen.add('general');

    // 1. From masterData.batches (strictly the batches created in Notes & Videos Batches tab)
    (masterData?.batches || []).forEach(b => {
      if ((b.status || 'active').toLowerCase() === 'inactive') return false;
      const bLang = (b.language || '').toLowerCase().trim();
      const bSub = (b.subject || '').toLowerCase().trim();

      const matchLang = !curLang || !bLang || bLang === curLang || bLang === 'all';
      const matchSub = !curSub || curSub === 'general' || !bSub || bSub === 'all' || bSub === curSub;

      if (matchLang && matchSub) {
        const name = (b.name || b.id || '').trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          batches.push(name);
        }
      }
    });

    // 2. Also include batches from chapters matching language & subject
    chapters.forEach(c => {
      const cLang = (c.language || c.lang || '').toLowerCase().trim();
      const cSub = (c.subject || '').toLowerCase().trim();
      const matchLang = !curLang || !cLang || cLang === curLang;
      const matchSub = !curSub || curSub === 'general' || !cSub || cSub === curSub;
      if (matchLang && matchSub && c.batch) {
        const name = c.batch.trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          batches.push(name);
        }
      }
    });

    return batches;
  }, [masterData, chapters, formData.language, formData.subject]);

  // Available Chapters strictly filtered by the selected Batch (and Language & Subject)
  const availableChapters = useMemo(() => {
    const curBatch = (formData.batch || '').trim().toLowerCase();
    const curLang = (formData.language || '').trim().toLowerCase();
    const curSub = (formData.subject || '').trim().toLowerCase();

    // If batch is General or empty, no specific chapter list needed
    if (!curBatch || curBatch === 'general') {
      return [];
    }

    const seen = new Set();
    const list = [];

    chapters.forEach(c => {
      if ((c.status || 'active').toLowerCase() === 'inactive') return;

      // Batch match: chapter must belong to the selected batch
      const cBatch = (c.batch || '').trim().toLowerCase();
      if (cBatch && cBatch !== curBatch) return;

      // Match language if chapter specifies language
      const cLang = (c.language || c.lang || '').trim().toLowerCase();
      if (curLang && cLang && cLang !== curLang) return;

      // Match subject if chapter specifies subject and subject is not General
      const cSub = (c.subject || '').trim().toLowerCase();
      if (curSub && curSub !== 'general' && cSub && cSub !== curSub) return;

      const chapVal = (c.chapter || '').toString().trim();
      if (chapVal && !seen.has(chapVal.toLowerCase())) {
        seen.add(chapVal.toLowerCase());
        list.push({
          chapter: chapVal,
          title: c.title || ''
        });
      }
    });

    // Sort chapters naturally
    list.sort((a, b) => {
      const numA = parseFloat(a.chapter);
      const numB = parseFloat(b.chapter);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.chapter.localeCompare(b.chapter);
    });

    return list;
  }, [chapters, formData.batch, formData.language, formData.subject]);

  // Available Topics (Default: General, plus topics from masterData & FAQs)
  const availableTopics = useMemo(() => {
    const topicsSet = new Set(['General']);
    (masterData?.topics || []).forEach(t => {
      if ((t.status || 'active').toLowerCase() === 'inactive') return;
      if (t.name && t.name.trim()) topicsSet.add(t.name.trim());
    });
    faqs.forEach(f => {
      if (f.topic && f.topic.trim()) {
        topicsSet.add(f.topic.trim());
      }
    });
    return Array.from(topicsSet);
  }, [masterData?.topics, faqs]);

  // Available Sub-Topics for current topic (Default: General, plus sub-topics from masterData & FAQs)
  const availableSubTopics = useMemo(() => {
    const subTopicsSet = new Set(['General']);
    const curTopic = (formData.topic || '').trim().toLowerCase();
    (masterData?.sub_topics || []).forEach(st => {
      if ((st.status || 'active').toLowerCase() === 'inactive') return;
      const parent = (st.topic_id || '').trim().toLowerCase();
      if ((parent === curTopic || (!parent && curTopic === 'general')) && st.name && st.name.trim()) {
        subTopicsSet.add(st.name.trim());
      }
    });
    faqs.forEach(f => {
      if ((f.topic || '').trim().toLowerCase() === curTopic && f.sub_topic && f.sub_topic.trim()) {
        subTopicsSet.add(f.sub_topic.trim());
      }
    });
    return Array.from(subTopicsSet);
  }, [masterData?.sub_topics, faqs, formData.topic]);

  // Reset or Populate form when faqToEdit changes
  useEffect(() => {
    if (faqToEdit) {
      setFormData({
        question_id: faqToEdit.question_id || faqToEdit.id || '',
        language: faqToEdit.language || 'telugu',
        subject: faqToEdit.subject || 'General',
        batch: faqToEdit.batch || 'General',
        chapter: faqToEdit.chapter || 'General',
        topic: faqToEdit.topic || 'General',
        sub_topic: faqToEdit.sub_topic || 'General',
        question: faqToEdit.question || '',
        student_name: faqToEdit.student_name || '',
        youtube_url: faqToEdit.youtube_url || '',
        start_time: faqToEdit.start_time || '',
        end_time: faqToEdit.end_time || '',
        docx_url: faqToEdit.docx_url || '',
        pdf_url: faqToEdit.pdf_url || '',
        external_url: faqToEdit.external_url || '',
        sort_order: faqToEdit.sort_order || 0,
        status: faqToEdit.status || 'active'
      });

      const parsedLinks = Array.isArray(faqToEdit.external_links) && faqToEdit.external_links.length > 0
        ? faqToEdit.external_links
        : (faqToEdit.external_url ? [{ title: 'Study Resource', url: faqToEdit.external_url }] : [{ title: '', url: '' }]);
      setExternalLinks(parsedLinks.length > 0 ? parsedLinks : [{ title: '', url: '' }]);
    } else {
      const nextNum = (faqs?.length || 0) + 1;
      const autoQid = `Q${String(nextNum).padStart(2, '0')}`;
      setFormData({
        question_id: autoQid,
        language: 'telugu',
        subject: 'General',
        batch: 'General',
        chapter: 'General',
        topic: 'General',
        sub_topic: 'General',
        question: '',
        student_name: '',
        youtube_url: '',
        start_time: '',
        end_time: '',
        docx_url: '',
        pdf_url: '',
        external_url: '',
        sort_order: nextNum,
        status: 'active'
      });
      setExternalLinks([{ title: '', url: '' }]);
    }
    setError('');
  }, [faqToEdit, faqs]);

  // Automatically keep subject valid when language changes
  useEffect(() => {
    if (availableSubjects.length > 0) {
      const valid = availableSubjects.some(s => s.id.toLowerCase() === (formData.subject || '').toLowerCase());
      if (!valid) {
        setFormData(prev => ({ ...prev, subject: availableSubjects[0].id }));
      }
    }
  }, [availableSubjects, formData.subject]);

  // Automatically keep batch valid when language/subject changes
  useEffect(() => {
    if (availableBatches.length > 0) {
      const valid = availableBatches.some(b => b.toLowerCase() === (formData.batch || '').toLowerCase());
      if (!valid) {
        setFormData(prev => ({ ...prev, batch: availableBatches[0] }));
      }
    }
  }, [availableBatches, formData.batch]);

  // Synchronize Chapter when Batch changes
  useEffect(() => {
    const curBatch = (formData.batch || '').trim().toLowerCase();
    if (!curBatch || curBatch === 'general') {
      if (formData.chapter !== 'General') {
        setFormData(prev => ({ ...prev, chapter: 'General' }));
      }
    } else {
      if (formData.chapter && formData.chapter.toLowerCase() !== 'general') {
        const found = availableChapters.some(c => c.chapter.toLowerCase() === formData.chapter.toLowerCase());
        if (!found && availableChapters.length > 0) {
          setFormData(prev => ({ ...prev, chapter: 'General' }));
        }
      } else if (!formData.chapter) {
        setFormData(prev => ({ ...prev, chapter: 'General' }));
      }
    }
  }, [formData.batch, availableChapters]);

  // External Link handlers
  const handleAddLink = () => {
    setExternalLinks(prev => [...prev, { title: '', url: '' }]);
  };

  const handleLinkChange = (index, field, value) => {
    setExternalLinks(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleRemoveLink = (index) => {
    setExternalLinks(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.question_id.trim()) {
      setError('Please enter a Question ID (e.g. Q01, KA01).');
      return;
    }

    if (!formData.question.trim()) {
      setError('Please enter the question text.');
      return;
    }

    const sSec = parseTimeToSeconds(formData.start_time);
    const eSec = parseTimeToSeconds(formData.end_time);
    if (formData.end_time && formData.start_time && eSec > 0 && sSec >= eSec) {
      setError('End time must be greater than start time.');
      return;
    }

    setSaving(true);
    try {
      const cleanLinks = externalLinks
        .map(l => ({ title: (l.title || '').trim(), url: (l.url || '').trim() }))
        .filter(l => Boolean(l.url));

      const payload = {
        ...formData,
        question_id: formData.question_id.trim(),
        external_links: cleanLinks,
        external_url: cleanLinks[0]?.url || ''
      };

      await onSave(payload, faqToEdit);
      if (!faqToEdit) {
        const nextNum = (faqs?.length || 0) + 2;
        const autoQid = `Q${String(nextNum).padStart(2, '0')}`;
        setFormData(prev => ({
          ...prev,
          question_id: autoQid,
          question: '',
          student_name: '',
          start_time: '',
          end_time: '',
          docx_url: '',
          pdf_url: '',
          external_url: '',
          sort_order: prev.sort_order + 1
        }));
        setExternalLinks([{ title: '', url: '' }]);
      }
    } catch (err) {
      setError(err.message || 'Failed to save question.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="faq-inline-editor-card" id="faq-editor-form">
      {/* Editor Header Banner */}
      <div className="faq-editor-header">
        <div className="faq-editor-title-group">
          <span className="faq-editor-badge">
            {faqToEdit ? '✏️ EDIT MODE' : '➕ CREATE MODE'}
          </span>
          <h2 className="faq-editor-title">
            {faqToEdit ? `Editing Question: "${faqToEdit.question?.substring(0, 60)}..."` : 'Add New Question & Answer'}
          </h2>
          <p className="faq-editor-subtitle">
            Configure student query details, language scope, and capture YouTube video clip timestamps automatically
          </p>
        </div>

        {faqToEdit && (
          <button
            type="button"
            className="btn-cancel-edit"
            onClick={onCancelEdit}
            title="Discard edit and return to Add Question mode"
          >
            <X size={16} />
            <span>Cancel Edit</span>
          </button>
        )}
      </div>

      {error && (
        <div className="alert-banner alert-banner-error" style={{ marginBottom: '1.25rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="faq-editor-form">
        {/* Row 1: Language, Subject, Batch */}
        <div className="form-grid-3">
          {/* Language Selection */}
          <div className="form-group">
            <label className="form-label">Language *</label>
            <select
              className="form-input"
              value={formData.language}
              onChange={(e) => setFormData({ ...formData, language: e.target.value })}
              required
            >
              {languagesList.map(l => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>

          {/* Subject Selection (Filtered by Language with General option) */}
          <div className="form-group">
            <label className="form-label">Subject *</label>
            <select
              className="form-input"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              required
            >
              {availableSubjects.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          {/* Batch Selection (Strictly from existing batches created in Notes & Videos Batches tab, plus General) */}
          <div className="form-group">
            <label className="form-label">Batch *</label>
            <select
              className="form-input"
              value={formData.batch}
              onChange={(e) => setFormData({ ...formData, batch: e.target.value })}
              required
            >
              {availableBatches.map((b, idx) => (
                <option key={idx} value={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Chapter, Topic, Sub-Topic */}
        <div className="form-grid-3">
          {/* Chapter Selection (Filtered by Batch, displays 'General' if batch is General) */}
          <div className="form-group">
            <label className="form-label">Chapter</label>
            <select
              className="form-input"
              value={formData.chapter || 'General'}
              onChange={(e) => setFormData({ ...formData, chapter: e.target.value })}
            >
              <option value="General">General</option>
              {availableChapters.map((c, i) => (
                <option key={i} value={c.chapter}>
                  Chapter {c.chapter}{c.title ? `: ${c.title}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Topic Dropdown (From List Creations master data) */}
          <div className="form-group">
            <label className="form-label">Topic *</label>
            <select
              className="form-input"
              value={formData.topic || 'General'}
              onChange={(e) => setFormData({ ...formData, topic: e.target.value, sub_topic: 'General' })}
              required
            >
              {availableTopics.map((t, idx) => (
                <option key={idx} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* Sub-Topic Dropdown (Cascaded from selected Topic) */}
          <div className="form-group">
            <label className="form-label">Sub-Topic</label>
            <select
              className="form-input"
              value={formData.sub_topic || 'General'}
              onChange={(e) => setFormData({ ...formData, sub_topic: e.target.value })}
            >
              {availableSubTopics.map((st, idx) => (
                <option key={idx} value={st}>{st}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row: Question ID and Student / Query Origin */}
        <div className="form-grid-2">
          {/* Question ID */}
          <div className="form-group">
            <label className="form-label">Question ID * (e.g. Q01, KA01)</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Q01, KA01"
              value={formData.question_id}
              onChange={(e) => setFormData({ ...formData, question_id: e.target.value })}
              required
            />
            <span className="form-hint">Unique identifier displayed on badge (like Chapter ID)</span>
          </div>

          {/* Student / Query Origin */}
          <div className="form-group">
            <label className="form-label">Student / Query Origin (Optional)</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. WhatsApp Query (Sri Krishna - Bangalore) or Live Class Q&A"
              value={formData.student_name}
              onChange={(e) => setFormData({ ...formData, student_name: e.target.value })}
            />
          </div>
        </div>

        {/* Question Text (acts like Chapter Name / Title) */}
        <div className="form-group">
          <label className="form-label">Question Text * (Chapter Name equivalent)</label>
          <textarea
            className="form-textarea"
            rows={2}
            placeholder="Enter question title (supports Telugu, Kannada, English)..."
            value={formData.question}
            onChange={(e) => setFormData({ ...formData, question: e.target.value })}
            required
          />
        </div>

        {/* Interactive YouTube Clip Section with 1-Click Timestamp Capture */}
        <div className="faq-video-clip-section">
          <div className="faq-clip-section-header">
            <div className="clip-header-title-box">
              <Scissors size={18} color="#e11d48" />
              <div>
                <h4 className="clip-header-title">YouTube Video Clip Configuration</h4>
                <p className="clip-header-desc">
                  Enter YouTube URL to play the video right here and click "Set as Start/End Time" during playback:
                </p>
              </div>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label">YouTube Video URL</label>
            <input
              type="url"
              className="form-input"
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              value={formData.youtube_url}
              onChange={(e) => setFormData({ ...formData, youtube_url: e.target.value })}
            />
          </div>

          {/* Interactive Player & 1-Click Timestamp Capture Tool */}
          <YouTubeClipHelper
            videoUrl={formData.youtube_url}
            startTime={formData.start_time}
            endTime={formData.end_time}
            onSetStartTime={(val) => setFormData(prev => ({ ...prev, start_time: val }))}
            onSetEndTime={(val) => setFormData(prev => ({ ...prev, end_time: val }))}
          />

          {/* Manual Start & End Inputs for Fine Tuning */}
          <div className="form-grid-2" style={{ marginTop: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Start Time (Fine-tune)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. 14:25 or 01:10:05"
                value={formData.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
              />
              <span className="form-hint">Format: MM:SS or HH:MM:SS</span>
            </div>

            <div className="form-group">
              <label className="form-label">End Time (Fine-tune)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. 18:40 or 01:15:30"
                value={formData.end_time}
                onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
              />
              <span className="form-hint">Format: MM:SS or HH:MM:SS</span>
            </div>
          </div>
        </div>

        {/* Multi-Resource Attachments (DOCX, PDF, External Links) */}
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">DOCX URL (3D Reader & Offline Download)</label>
            <input
              type="text"
              className="form-input"
              placeholder="https://.../notes.docx or docs/chapter_01.docx"
              value={formData.docx_url}
              onChange={(e) => setFormData({ ...formData, docx_url: e.target.value })}
            />
            <span className="form-hint">Enables 3D Reader and Offline Download buttons</span>
          </div>

          <div className="form-group">
            <label className="form-label">PDF URL (Download / Export)</label>
            <input
              type="text"
              className="form-input"
              placeholder="https://.../notes.pdf or docs/notes.pdf"
              value={formData.pdf_url}
              onChange={(e) => setFormData({ ...formData, pdf_url: e.target.value })}
            />
            <span className="form-hint">Enables direct PDF download button</span>
          </div>
        </div>

        {/* Multiple External Links (Same like Chapters) */}
        <div className="form-group" style={{ marginTop: '0.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
            <label className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Link2 size={16} color="#0284c7" />
              <span>External Study Resources / Links</span>
            </label>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleAddLink}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
            >
              <Plus size={13} />
              <span>Add Resource Link</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {externalLinks.map((link, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Link Title (e.g. Reference Drive, PDF)"
                  value={link.title || ''}
                  onChange={(e) => handleLinkChange(idx, 'title', e.target.value)}
                  style={{ width: '35%' }}
                />
                <input
                  type="url"
                  className="form-input"
                  placeholder="https://..."
                  value={link.url || ''}
                  onChange={(e) => handleLinkChange(idx, 'url', e.target.value)}
                  style={{ flex: 1 }}
                />
                {externalLinks.length > 1 && (
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    onClick={() => handleRemoveLink(idx)}
                    title="Remove Link"
                    style={{ padding: '0.45rem', borderRadius: 8 }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <span className="form-hint" style={{ marginTop: '0.4rem', display: 'block' }}>
            Add multiple external links. If multiple links are attached, a resources popup will open for students.
          </span>
        </div>

        {/* Sort Order & Status */}
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Sort Order</label>
            <input
              type="number"
              className="form-input"
              value={formData.sort_order}
              onChange={(e) => setFormData({ ...formData, sort_order: parseInt(e.target.value, 10) || 0 })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-input"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            >
              <option value="active">Active (Visible to Students)</option>
              <option value="draft">Draft (Hidden)</option>
            </select>
          </div>
        </div>

        {/* Form Action Buttons */}
        <div className="faq-editor-actions-row">
          {faqToEdit && (
            <button
              type="button"
              className="btn-secondary"
              onClick={onCancelEdit}
              disabled={saving}
            >
              <RotateCcw size={15} />
              <span>Cancel Edit</span>
            </button>
          )}

          <button
            type="submit"
            className="btn-primary btn-save-faq"
            disabled={saving}
          >
            <Save size={16} />
            <span>{saving ? 'Saving...' : (faqToEdit ? 'Update Question' : 'Save New Question')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
