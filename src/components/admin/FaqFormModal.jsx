import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, AlertCircle, Play, Scissors, HelpCircle, Sparkles, ExternalLink } from 'lucide-react';
import { parseTimeToSeconds, formatSecondsToTime, formatClipDuration } from '../../utils/timeUtils';
import { VideoModal } from '../common/VideoModal';

export function FaqFormModal({
  isOpen,
  onClose,
  onSave,
  faqToEdit = null,
  masterData = { languages: [], subjects: [], batches: [] },
  chapters = []
}) {
  const [formData, setFormData] = useState({
    language: 'telugu',
    subject: 'astrology',
    batch: '2025',
    chapter: '',
    topic: '',
    sub_topic: '',
    question: '',
    answer: '',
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

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [testClipOpen, setTestClipOpen] = useState(false);

  // Populate form on edit or reset on create
  useEffect(() => {
    if (faqToEdit) {
      setFormData({
        language: faqToEdit.language || 'telugu',
        subject: faqToEdit.subject || 'astrology',
        batch: faqToEdit.batch || '2025',
        chapter: faqToEdit.chapter || '',
        topic: faqToEdit.topic || '',
        sub_topic: faqToEdit.sub_topic || '',
        question: faqToEdit.question || '',
        answer: faqToEdit.answer || '',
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
    } else {
      setFormData({
        language: 'telugu',
        subject: 'astrology',
        batch: '2025',
        chapter: '',
        topic: '',
        sub_topic: '',
        question: '',
        answer: '',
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
    }
    setError('');
  }, [faqToEdit, isOpen]);

  if (!isOpen) return null;

  const languages = (masterData?.languages || []).filter(l => (l.status || 'active') === 'active');
  const subjects = (masterData?.subjects || []).filter(s => (s.status || 'active') === 'active');
  const batches = (masterData?.batches || []).filter(b => (b.status || 'active') === 'active');

  const startSec = parseTimeToSeconds(formData.start_time);
  const endSec = parseTimeToSeconds(formData.end_time);
  const clipDuration = formatClipDuration(formData.start_time, formData.end_time);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.question.trim()) {
      setError('Please enter the question text.');
      return;
    }

    if (formData.end_time && formData.start_time && endSec > 0 && startSec >= endSec) {
      setError('End time must be greater than start time.');
      return;
    }

    setSaving(true);
    try {
      await onSave(formData, faqToEdit);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save question.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card faq-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title-group">
            <h2 className="modal-title">
              {faqToEdit ? 'Edit Question & Answer' : 'Add New Question & Answer'}
            </h2>
            <p className="modal-subtitle">
              Configure student query details, YouTube timestamp bounds, and reference links
            </p>
          </div>
          <button 
            type="button" 
            className="icon-btn" 
            onClick={onClose} 
            title="Close"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="alert-banner alert-banner-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          {/* Row 1: Language, Subject, Batch */}
          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">Language *</label>
              <select
                className="form-input"
                value={formData.language}
                onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                required
              >
                {languages.length > 0 ? (
                  languages.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))
                ) : (
                  <>
                    <option value="telugu">Telugu</option>
                    <option value="kannada">Kannada</option>
                    <option value="english">English</option>
                  </>
                )}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Subject *</label>
              <select
                className="form-input"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                required
              >
                {subjects.length > 0 ? (
                  subjects.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))
                ) : (
                  <option value="General">General</option>
                )}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Batch</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. 2025 or Batch 1"
                value={formData.batch}
                onChange={(e) => setFormData({ ...formData, batch: e.target.value })}
              />
            </div>
          </div>

          {/* Row 2: Chapter, Topic, Sub-Topic */}
          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">Chapter</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Chapter 01 (optional)"
                value={formData.chapter}
                onChange={(e) => setFormData({ ...formData, chapter: e.target.value })}
                list="faq-chapters-datalist"
              />
              <datalist id="faq-chapters-datalist">
                {chapters.map((c, i) => (
                  <option key={i} value={c.chapter}>{c.title ? `${c.chapter}: ${c.title}` : c.chapter}</option>
                ))}
              </datalist>
            </div>

            <div className="form-group">
              <label className="form-label">Topic</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. లగ్న పరిచయము or Cognitive Therapy"
                value={formData.topic}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Sub-Topic</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. గురు గ్రహ దృష్టి (optional)"
                value={formData.sub_topic}
                onChange={(e) => setFormData({ ...formData, sub_topic: e.target.value })}
              />
            </div>
          </div>

          {/* Student Query Origin */}
          <div className="form-group">
            <label className="form-label">Student / Query Origin</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. WhatsApp Query (శ్రావణ్ - హైదరాబాద్) or Live Class Q&A"
              value={formData.student_name}
              onChange={(e) => setFormData({ ...formData, student_name: e.target.value })}
            />
          </div>

          {/* Question Text */}
          <div className="form-group">
            <label className="form-label">Question Text *</label>
            <textarea
              className="form-textarea"
              rows={3}
              placeholder="Enter student question here (supports Telugu, Kannada, English script)..."
              value={formData.question}
              onChange={(e) => setFormData({ ...formData, question: e.target.value })}
              required
            />
          </div>

          {/* Answer Text */}
          <div className="form-group">
            <label className="form-label">Answer Explanation</label>
            <textarea
              className="form-textarea"
              rows={4}
              placeholder="Enter detailed text explanation / summary notes..."
              value={formData.answer}
              onChange={(e) => setFormData({ ...formData, answer: e.target.value })}
            />
          </div>

          {/* Video Clip Section Card */}
          <div className="form-sub-section">
            <div className="form-sub-section-header">
              <div className="form-sub-section-title">
                <Scissors size={16} color="#e11d48" />
                <span>YouTube Clip Configuration (Start & End Timestamps)</span>
              </div>
              {formData.youtube_url && (
                <button
                  type="button"
                  className="btn-test-clip"
                  onClick={() => setTestClipOpen(true)}
                  title="Test video clip preview"
                >
                  <Play size={14} fill="currentColor" />
                  <span>Test Clip Preview</span>
                </button>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">YouTube URL</label>
              <input
                type="url"
                className="form-input"
                placeholder="https://www.youtube.com/watch?v=... or youtu.be/..."
                value={formData.youtube_url}
                onChange={(e) => setFormData({ ...formData, youtube_url: e.target.value })}
              />
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Start Time</label>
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
                <label className="form-label">End Time</label>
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

            {clipDuration && (
              <div className="clip-duration-preview">
                ⏱️ Clip Duration: <strong>{clipDuration}</strong> ({formatSecondsToTime(startSec)} to {formatSecondsToTime(endSec)})
              </div>
            )}
          </div>

          {/* Multi-Resource Link Attachments */}
          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">DOCX URL (3D Reader)</label>
              <input
                type="text"
                className="form-input"
                placeholder="docs/chapter_01.docx"
                value={formData.docx_url}
                onChange={(e) => setFormData({ ...formData, docx_url: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">PDF URL</label>
              <input
                type="text"
                className="form-input"
                placeholder="docs/notes.pdf"
                value={formData.pdf_url}
                onChange={(e) => setFormData({ ...formData, pdf_url: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">External Study Link</label>
              <input
                type="url"
                className="form-input"
                placeholder="https://..."
                value={formData.external_url}
                onChange={(e) => setFormData({ ...formData, external_url: e.target.value })}
              />
            </div>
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
                <option value="active">Active (Visible)</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
            >
              <Save size={16} />
              <span>{saving ? 'Saving...' : (faqToEdit ? 'Update Question' : 'Save Question')}</span>
            </button>
          </div>
        </form>

        {/* Live Test Clip Modal Preview */}
        {testClipOpen && (
          <VideoModal
            isOpen={testClipOpen}
            onClose={() => setTestClipOpen(false)}
            videoUrl={formData.youtube_url}
            startTime={formData.start_time}
            endTime={formData.end_time}
            isClip={true}
            title={formData.question ? `Test Preview: ${formData.question}` : 'Test Clip Preview'}
          />
        )}
      </div>
    </div>
  );
}
