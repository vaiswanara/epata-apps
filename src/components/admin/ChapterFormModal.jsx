import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, AlertCircle, Plus, Trash2, Link2, ExternalLink } from 'lucide-react';
import { getChapterExternalLinks, isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';
import { getBatchDateStatus } from '../../utils/batchUtils';

export function ChapterFormModal({ isOpen, onClose, onSave, chapterToEdit, masterData, chapters = [] }) {
  const languages = useMemo(() => {
    return (masterData?.languages || []).filter(l => (l.status || 'active') === 'active');
  }, [masterData]);

  const allSubjects = useMemo(() => {
    return (masterData?.subjects || []).filter(s => (s.status || 'active') === 'active');
  }, [masterData]);

  const allBatches = useMemo(() => {
    const list = [...(masterData?.batches || []).filter(b => (b.status || 'active') === 'active')];
    const existing = new Set(list.map(b => (b.name || b.id || '').trim().toLowerCase()));
    (chapters || []).forEach(c => {
      const bName = (c.batch || '').trim();
      if (bName && !existing.has(bName.toLowerCase())) {
        existing.add(bName.toLowerCase());
        list.push({
          id: bName,
          name: bName,
          language: c.language || c.lang || 'all',
          subject: c.subject || 'all',
          status: 'active'
        });
      }
    });
    return list;
  }, [masterData, chapters]);

  const [formData, setFormData] = useState({
    language: '',
    subject: '',
    batch: '',
    chapter: '',
    title: '',
    topic: '',
    sub_topic: '',
    docx_url: '',
    video_url: '',
    transcript_url: '',
    status: 'ON'
  });

  const [customBatchMode, setCustomBatchMode] = useState(false);
  const [customTopicMode, setCustomTopicMode] = useState(false);
  const [customSubTopicMode, setCustomSubTopicMode] = useState(false);
  const [externalLinks, setExternalLinks] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Available subjects filtered for the selected language
  const availableSubjects = useMemo(() => {
    const curLang = (formData.language || '').toLowerCase().trim();
    if (!curLang) return allSubjects;
    return allSubjects.filter(s => isLanguageMatch(s.language, curLang));
  }, [allSubjects, formData.language]);

  // Available batches filtered for the selected language AND selected subject
  const availableBatches = useMemo(() => {
    const curLang = (formData.language || '').toLowerCase().trim();
    const curSub = (formData.subject || '').toLowerCase().trim();

    return allBatches.filter(b => {
      return isLanguageMatch(b.language, curLang) && isSubjectMatch(b.subject, curSub);
    });
  }, [allBatches, formData.language, formData.subject]);

  const displayBatches = useMemo(() => {
    const list = [...availableBatches];
    const curBatch = (formData.batch || '').trim();
    if (curBatch && !list.some(b => (b.name || b.id || '').trim().toLowerCase() === curBatch.toLowerCase())) {
      list.push({ id: curBatch, name: curBatch });
    }
    return list;
  }, [availableBatches, formData.batch]);

  // Available Topics (from masterData.topics + existing chapters)
  const availableTopics = useMemo(() => {
    const set = new Set();
    const curLang = (formData.language || '').toLowerCase().trim();
    const curSub = (formData.subject || '').toLowerCase().trim();

    (masterData?.topics || []).forEach(t => {
      const matchLang = !t.language || t.language === 'all' || isLanguageMatch(t.language, curLang);
      const matchSub = curSub === 'all' || !t.subject || t.subject === 'all' || isSubjectMatch(t.subject, curSub);
      if (matchLang && matchSub && t.name && t.name.trim()) {
        set.add(t.name.trim());
      }
    });

    (chapters || []).forEach(c => {
      if (c.topic && c.topic.trim()) {
        set.add(c.topic.trim());
      }
    });

    return Array.from(set);
  }, [masterData, chapters, formData.language, formData.subject]);

  // Available Sub-Topics (cascaded from selected Topic)
  const availableSubTopics = useMemo(() => {
    const set = new Set();
    const curTopic = (formData.topic || '').trim().toLowerCase();
    if (!curTopic) return [];

    (masterData?.sub_topics || []).forEach(st => {
      const parent = (st.topic_id || st.parent_topic || '').trim().toLowerCase();
      if ((parent === curTopic || (!parent && curTopic === 'general')) && st.name && st.name.trim()) {
        set.add(st.name.trim());
      }
    });

    (chapters || []).forEach(c => {
      if ((c.topic || '').trim().toLowerCase() === curTopic && c.sub_topic && c.sub_topic.trim()) {
        set.add(c.sub_topic.trim());
      }
    });

    return Array.from(set);
  }, [masterData, chapters, formData.topic]);

  useEffect(() => {
    if (chapterToEdit) {
      setFormData({
        language: chapterToEdit.language || '',
        subject: chapterToEdit.subject || '',
        batch: chapterToEdit.batch || '',
        chapter: chapterToEdit.chapter || '',
        title: chapterToEdit.title || '',
        topic: chapterToEdit.topic || '',
        sub_topic: chapterToEdit.sub_topic || '',
        docx_url: chapterToEdit.docx_url || chapterToEdit.url || chapterToEdit.doc_url || '',
        video_url: chapterToEdit.video_url || chapterToEdit.youtube_url || '',
        transcript_url: chapterToEdit.transcript_url || '',
        status: (chapterToEdit.status || '').toUpperCase() === 'OFF' || (chapterToEdit.status || '').toLowerCase() === 'draft' ? 'OFF' : 'ON'
      });

      const parsedLinks = getChapterExternalLinks(chapterToEdit);
      setExternalLinks(parsedLinks.length > 0 ? parsedLinks : [{ title: '', url: '' }]);
      setCustomBatchMode(false);
      setCustomTopicMode(false);
      setCustomSubTopicMode(false);
    } else {
      const defaultLang = languages[0]?.id || 'kannada';
      const matchingSubs = allSubjects.filter(s => isLanguageMatch(s.language, defaultLang));
      const defaultSub = matchingSubs[0]?.id || 'ast-kn';

      const matchingBatches = allBatches.filter(b => {
        return isLanguageMatch(b.language, defaultLang) && isSubjectMatch(b.subject, defaultSub);
      });
      const defaultBatch = matchingBatches[0]?.name || matchingBatches[0]?.id || '';

      setFormData({
        language: defaultLang,
        subject: defaultSub,
        batch: defaultBatch,
        chapter: '',
        title: '',
        topic: '',
        sub_topic: '',
        docx_url: '',
        video_url: '',
        transcript_url: '',
        status: 'ON'
      });
      setExternalLinks([{ title: '', url: '' }]);
      setCustomBatchMode(!defaultBatch);
      setCustomTopicMode(false);
      setCustomSubTopicMode(false);
    }
    setError('');
  }, [chapterToEdit, isOpen, languages, allSubjects, allBatches]);

  // Handle language change: updates subject and batch to matching records
  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    const curLang = newLang.toLowerCase().trim();

    const matchingSubs = allSubjects.filter(s => isLanguageMatch(s.language, curLang));
    const nextSub = matchingSubs.some(s => s.id.toLowerCase() === (formData.subject || '').toLowerCase())
      ? formData.subject
      : (matchingSubs[0]?.id || '');

    const matchingBatches = allBatches.filter(b => {
      return isLanguageMatch(b.language, curLang) && isSubjectMatch(b.subject, nextSub);
    });
    const nextBatch = matchingBatches.some(b => (b.name || b.id || '').toLowerCase() === (formData.batch || '').toLowerCase())
      ? formData.batch
      : (matchingBatches[0]?.name || matchingBatches[0]?.id || '');

    setFormData(prev => ({
      ...prev,
      language: newLang,
      subject: nextSub,
      batch: nextBatch
    }));
    setCustomBatchMode(!nextBatch);
  };

  // Handle subject change: updates batch to matching records
  const handleSubjectChange = (e) => {
    const newSub = e.target.value;
    const curLang = (formData.language || '').toLowerCase().trim();
    const curSub = newSub.toLowerCase().trim();

    const matchingBatches = allBatches.filter(b => {
      return isLanguageMatch(b.language, curLang) && isSubjectMatch(b.subject, curSub);
    });
    const nextBatch = matchingBatches.some(b => (b.name || b.id || '').toLowerCase() === (formData.batch || '').toLowerCase())
      ? formData.batch
      : (matchingBatches[0]?.name || matchingBatches[0]?.id || '');

    setFormData(prev => ({
      ...prev,
      subject: newSub,
      batch: nextBatch
    }));
    setCustomBatchMode(!nextBatch);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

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

    if (!formData.chapter.trim()) {
      setError('Chapter ID is required (e.g. KA01, KA02)');
      return;
    }

    if (!formData.language || !formData.subject || !formData.batch) {
      setError('Language, Subject and Batch are mandatory.');
      return;
    }

    setSaving(true);
    try {
      // Filter clean external links
      const cleanLinks = externalLinks
        .map(l => ({ title: l.title.trim(), url: l.url.trim() }))
        .filter(l => Boolean(l.url));

      const payload = {
        ...formData,
        external_links: cleanLinks,
        external_url: cleanLinks[0]?.url || ''
      };

      await onSave(payload, chapterToEdit);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save chapter.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {chapterToEdit ? `Edit Chapter: ${chapterToEdit.chapter}` : 'Add New Chapter'}
          </h2>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="modal-error-banner" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          {/* Row 1: 3-column Taxonomy Grid (Language, Subject, Batch) */}
          <div className="form-row-3">
            <div className="form-group">
              <label className="form-label">Language *</label>
              <select
                name="language"
                className="form-select"
                value={formData.language}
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
                name="subject"
                className="form-select"
                value={formData.subject}
                onChange={handleSubjectChange}
                required
              >
                {availableSubjects.map(s => (
                  <option key={s.id} value={s.id}>{s.name || s.id}</option>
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
                  name="batch"
                  className="form-select"
                  value={formData.batch}
                  onChange={handleChange}
                  required
                >
                  {displayBatches.map(b => {
                    const ds = getBatchDateStatus(b);
                    const suffix = ds.status === 'upcoming' ? ' (Upcoming)' : ds.status === 'expired' ? ' (Expired)' : ds.status === 'inactive' ? ' (Disabled)' : '';
                    return (
                      <option key={b.id || b.name} value={b.name || b.id}>{b.name || b.id}{suffix}</option>
                    );
                  })}
                </select>
              ) : (
                <input
                  type="text"
                  name="batch"
                  className="form-input"
                  placeholder="e.g. 2026 or Batch 1"
                  value={formData.batch}
                  onChange={handleChange}
                  required
                />
              )}
            </div>
          </div>

          {/* Row 2: 2-column Grid (Chapter ID + Chapter Title) */}
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Chapter ID *</label>
              <input
                type="text"
                name="chapter"
                className="form-input"
                placeholder="e.g. KA01"
                value={formData.chapter}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Chapter Title</label>
              <input
                type="text"
                name="title"
                className="form-input"
                placeholder="e.g. Introduction to Astrology"
                value={formData.title}
                onChange={handleChange}
              />
            </div>
          </div>

          {/* Row: Topic & Sub-Topic (Optional categorization) */}
          <div className="form-row-equal-2">
            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                <label className="form-label" style={{ margin: 0 }}>Topic (Optional)</label>
                <button
                  type="button"
                  onClick={() => setCustomTopicMode(!customTopicMode)}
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
                  {customTopicMode ? 'Select from list' : '+ Custom Topic'}
                </button>
              </div>

              {!customTopicMode ? (
                <select
                  name="topic"
                  className="form-select"
                  value={formData.topic}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData(prev => ({
                      ...prev,
                      topic: val,
                      sub_topic: ''
                    }));
                  }}
                >
                  <option value="">-- No Topic (Flat List) --</option>
                  {availableTopics.map((t, idx) => (
                    <option key={idx} value={t}>{t}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  name="topic"
                  className="form-input"
                  placeholder="e.g. Education in Astrology"
                  value={formData.topic}
                  onChange={handleChange}
                />
              )}
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                <label className="form-label" style={{ margin: 0 }}>Sub-Topic (Optional)</label>
                <button
                  type="button"
                  onClick={() => setCustomSubTopicMode(!customSubTopicMode)}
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
                  {customSubTopicMode ? 'Select from list' : '+ Custom Sub-Topic'}
                </button>
              </div>

              {!customSubTopicMode ? (
                <select
                  name="sub_topic"
                  className="form-select"
                  value={formData.sub_topic}
                  onChange={handleChange}
                >
                  <option value="">-- No Sub-Topic --</option>
                  {availableSubTopics.map((st, idx) => (
                    <option key={idx} value={st}>{st}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  name="sub_topic"
                  className="form-input"
                  placeholder="e.g. Introduction or Remedies"
                  value={formData.sub_topic}
                  onChange={handleChange}
                />
              )}
            </div>
          </div>

          {/* Row 3: 2-column Grid (DOCX URL + YouTube Video URL) */}
          <div className="form-row-equal-2">
            <div className="form-group">
              <label className="form-label">DOCX Notes URL (Optional)</label>
              <input
                type="url"
                name="docx_url"
                className="form-input"
                placeholder="https://epata-notes.pages.dev/.../KA01.docx"
                value={formData.docx_url}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">YouTube Video URL (Optional)</label>
              <input
                type="url"
                name="video_url"
                className="form-input"
                placeholder="https://www.youtube.com/watch?v=..."
                value={formData.video_url}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span>Transcript URL / Path (Optional)</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(e-PATA Search & Follow-Along)</span>
              </label>
              <input
                type="text"
                name="transcript_url"
                className="form-input"
                placeholder="e.g. https://epata-notes.pages.dev/.../KA66.txt or transcripts/KA66.txt"
                value={formData.transcript_url}
                onChange={handleChange}
              />
            </div>
          </div>

          {/* Multiple External Links / Study Resources Section */}
          <div className="form-group" style={{ background: 'var(--bg-app)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <label className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#0284c7' }}>
                <Link2 size={15} />
                <span>External Links & Resources (PDF, Websites, etc.)</span>
              </label>

              <button
                type="button"
                className="btn-secondary"
                onClick={handleAddLink}
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
              >
                <Plus size={13} />
                <span>Add Resource</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {externalLinks.map((link, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Title (e.g. Notes PDF / Reference)"
                    value={link.title}
                    onChange={(e) => handleLinkChange(idx, 'title', e.target.value)}
                    style={{ flex: '0 0 160px', fontSize: '0.82rem' }}
                  />
                  <input
                    type="url"
                    className="form-input"
                    placeholder="URL: https://epata2.pages.dev/...pdf"
                    value={link.url}
                    onChange={(e) => handleLinkChange(idx, 'url', e.target.value)}
                    style={{ flex: 1, fontSize: '0.82rem' }}
                  />
                  {externalLinks.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleRemoveLink(idx)}
                      title="Remove this link"
                      style={{ color: '#d93025', padding: '0.35rem' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Status (ON / OFF)</label>
            <select
              name="status"
              className="form-select"
              value={(formData.status || '').toUpperCase() === 'OFF' || (formData.status || '').toLowerCase() === 'draft' ? 'OFF' : 'ON'}
              onChange={handleChange}
            >
              <option value="ON">ON (Visible to Students)</option>
              <option value="OFF">OFF (Hidden / Draft)</option>
            </select>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={16} style={{ display: 'inline', marginRight: 6 }} />
              <span>{saving ? 'Saving...' : 'Save Chapter'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
