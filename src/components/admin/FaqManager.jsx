import React, { useState, useMemo, useRef } from 'react';
import { 
  Search, Edit2, Trash2, Play, Scissors, HelpCircle, 
  CheckCircle2, AlertCircle, FileText, BookOpen, ExternalLink, Filter, RotateCcw, ListFilter,
  Download, Upload
} from 'lucide-react';
import { FaqForm } from './FaqForm';
import { ConfirmModal } from '../common/ConfirmModal';
import { VideoModal } from '../common/VideoModal';
import { api } from '../../services/api';
import { parseTimeToSeconds, formatSecondsToTime, formatClipDuration } from '../../utils/timeUtils';
import { exportFaqsToCsv, exportFaqsToJson, parseFaqsFile } from '../../utils/faqExportUtils';

export function FaqManager({
  faqs = [],
  masterData = { languages: [], subjects: [], batches: [], topics: [], sub_topics: [] },
  chapters = [],
  onRefresh,
  showFeedback
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLang, setFilterLang] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');
  const [filterBatch, setFilterBatch] = useState('all');
  const [filterTopic, setFilterTopic] = useState('all');

  const [faqToEdit, setFaqToEdit] = useState(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [faqToDelete, setFaqToDelete] = useState(null);

  const [previewClipFaq, setPreviewClipFaq] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef(null);

  const capitalize = (str) => str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

  // Extract unique languages, subjects, batches for table filter bar
  const languagesList = useMemo(() => {
    const list = [...(masterData?.languages || [])];
    const existing = new Set(list.map(l => (l.id || l.name || '').toLowerCase()));
    faqs.forEach(f => {
      const l = (f.language || '').toLowerCase();
      if (l && !existing.has(l)) {
        existing.add(l);
        list.push({ id: l, name: capitalize(l) });
      }
    });
    return list;
  }, [masterData, faqs]);

  const subjectsList = useMemo(() => {
    const seen = new Set();
    const list = [];
    faqs.forEach(f => {
      const s = (f.subject || '').toLowerCase().trim();
      if (s && !seen.has(s)) {
        seen.add(s);
        list.push(s);
      }
    });
    return list;
  }, [faqs]);

  const batchesList = useMemo(() => {
    const seen = new Set();
    const list = [];
    faqs.forEach(f => {
      const b = (f.batch || '').trim();
      if (b && !seen.has(b.toLowerCase())) {
        seen.add(b.toLowerCase());
        list.push(b);
      }
    });
    return list;
  }, [faqs]);

  const topicsList = useMemo(() => {
    const seen = new Set();
    const list = [];
    (masterData?.topics || []).forEach(t => {
      const name = (t.name || t.id || '').trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        list.push(name);
      }
    });
    faqs.forEach(f => {
      const t = (f.topic || '').trim();
      if (t && !seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        list.push(t);
      }
    });
    return list;
  }, [masterData, faqs]);

  // Filtered FAQs for the list
  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter(f => {
      const fLang = (f.language || '').toLowerCase();
      const fSub = (f.subject || '').toLowerCase();
      const fBatch = (f.batch || '').toLowerCase();
      const fTopic = (f.topic || '').toLowerCase();

      const matchLang = filterLang === 'all' || fLang === filterLang.toLowerCase();
      const matchSub = filterSubject === 'all' || fSub === filterSubject.toLowerCase();
      const matchBatch = filterBatch === 'all' || fBatch === filterBatch.toLowerCase();
      const matchTopic = filterTopic === 'all' || fTopic === filterTopic.toLowerCase();

      let matchQuery = true;
      if (q) {
        matchQuery = 
          (f.question || '').toLowerCase().includes(q) ||
          (f.answer || '').toLowerCase().includes(q) ||
          (f.topic || '').toLowerCase().includes(q) ||
          (f.sub_topic || '').toLowerCase().includes(q) ||
          (f.student_name || '').toLowerCase().includes(q) ||
          (f.chapter || '').toLowerCase().includes(q);
      }

      return matchLang && matchSub && matchBatch && matchTopic && matchQuery;
    });
  }, [faqs, filterLang, filterSubject, filterBatch, filterTopic, searchQuery]);

  // Save handler (Create or Update)
  const handleSaveFaq = async (formData, original) => {
    try {
      if (original && original.id) {
        await api.updateFaq(original.id, formData);
        showFeedback?.('Question updated successfully.');
        setFaqToEdit(null);
      } else {
        await api.createFaq(formData);
        showFeedback?.('New question created successfully.');
      }
      await onRefresh?.();
    } catch (err) {
      showFeedback?.(err.message || 'Failed to save question.', 'error');
      throw err;
    }
  };

  // Status toggle handler
  const handleToggleStatus = async (faq) => {
    const isAct = (faq.status || 'active').toLowerCase() === 'active';
    const nextStatus = isAct ? 'draft' : 'active';
    try {
      await api.toggleFaqStatus(faq.id, nextStatus);
      showFeedback?.(`Question status set to ${nextStatus}.`);
      await onRefresh?.();
    } catch (err) {
      showFeedback?.(err.message || 'Failed to update status.', 'error');
    }
  };

  // Delete handler
  const handleDeleteConfirm = async () => {
    if (!faqToDelete) return;
    try {
      await api.deleteFaq(faqToDelete.id);
      showFeedback?.('Question deleted successfully.');
      setDeleteModalOpen(false);
      setFaqToDelete(null);
      if (faqToEdit && faqToEdit.id === faqToDelete.id) {
        setFaqToEdit(null);
      }
      await onRefresh?.();
    } catch (err) {
      showFeedback?.(err.message || 'Failed to delete question.', 'error');
    }
  };

  // Trigger edit mode and smooth scroll to form
  const handleStartEdit = (faq) => {
    setFaqToEdit(faq);
    setTimeout(() => {
      const el = document.getElementById('faq-editor-form');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  // CSV / JSON File Import handler
  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const parsedFaqs = await parseFaqsFile(file);
      if (!parsedFaqs || parsedFaqs.length === 0) {
        showFeedback?.('No valid questions found in file.', 'error');
        return;
      }

      let importedCount = 0;
      for (const item of parsedFaqs) {
        try {
          await api.createFaq(item);
          importedCount++;
        } catch (err) {
          console.warn('Failed importing item:', item, err);
        }
      }

      showFeedback?.(`Successfully imported ${importedCount} of ${parsedFaqs.length} questions!`);
      await onRefresh?.();
    } catch (err) {
      showFeedback?.(`Import error: ${err.message}`, 'error');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="faq-manager-section">
      {/* 1. Direct Inline Editor at the Top (No Popup Required) */}
      <FaqForm
        faqToEdit={faqToEdit}
        onSave={handleSaveFaq}
        onCancelEdit={() => setFaqToEdit(null)}
        masterData={masterData}
        chapters={chapters}
        faqs={faqs}
      />

      {/* 2. Divider & List Section Header with CSV/JSON Export & Import */}
      <div className="faq-list-section-header">
        <div className="faq-list-header-text">
          <h3 className="faq-list-section-title">
            <ListFilter size={20} color="#9333ea" />
            <span>Created Questions & Answers</span>
          </h3>
          <p className="faq-list-section-subtitle">
            Showing {filteredFaqs.length} of {faqs.length} total questions. Click "Edit" on any question to load it into the editor above.
          </p>
        </div>

        <div className="faq-admin-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              if (faqs.length === 0) {
                showFeedback?.('No questions available to export.', 'error');
                return;
              }
              exportFaqsToCsv(filteredFaqs.length > 0 ? filteredFaqs : faqs);
              showFeedback?.('Exported questions to CSV spreadsheet.');
            }}
            title="Export questions to CSV spreadsheet"
          >
            <Download size={14} />
            <span>CSV Export</span>
          </button>

          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              if (faqs.length === 0) {
                showFeedback?.('No questions available to export.', 'error');
                return;
              }
              exportFaqsToJson(filteredFaqs.length > 0 ? filteredFaqs : faqs);
              showFeedback?.('Exported questions to JSON file.');
            }}
            title="Export questions to JSON file"
          >
            <Download size={14} />
            <span>JSON Export</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            title="Import questions from CSV or JSON file"
          >
            <Upload size={14} />
            <span>{isImporting ? 'Importing...' : 'Import CSV/JSON'}</span>
          </button>
        </div>
      </div>

      {/* 3. Search & Filter Bar for List */}
      <div className="admin-controls-bar">
        <div className="search-input-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search questions, answers, topics, or student queries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="admin-filter-selects">
          <select
            className="form-select"
            value={filterLang}
            onChange={(e) => {
              setFilterLang(e.target.value);
              setFilterTopic('all');
            }}
          >
            <option value="all">All Languages</option>
            {languagesList.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>

          <select
            className="form-select"
            value={filterSubject}
            onChange={(e) => {
              setFilterSubject(e.target.value);
              setFilterTopic('all');
            }}
          >
            <option value="all">All Subjects</option>
            {subjectsList.map(s => (
              <option key={s} value={s}>{capitalize(s)}</option>
            ))}
          </select>

          <select
            className="form-select"
            value={filterBatch}
            onChange={(e) => setFilterBatch(e.target.value)}
          >
            <option value="all">All Batches</option>
            {batchesList.map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            className="form-select"
            value={filterTopic}
            onChange={(e) => setFilterTopic(e.target.value)}
          >
            <option value="all">All Topics</option>
            {topicsList.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          {(filterLang !== 'all' || filterSubject !== 'all' || filterBatch !== 'all' || filterTopic !== 'all' || searchQuery) && (
            <button
              type="button"
              className="table-action-btn"
              onClick={() => {
                setSearchQuery('');
                setFilterLang('all');
                setFilterSubject('all');
                setFilterBatch('all');
                setFilterTopic('all');
              }}
              title="Reset Filters"
            >
              <RotateCcw size={16} />
            </button>
          )}
        </div>
      </div>

      {/* 4. Questions Table */}
      {filteredFaqs.length > 0 ? (
        <div className="admin-table-wrapper" style={{ marginTop: '0.75rem' }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 45 }}>#</th>
                <th style={{ width: 85 }}>Q-ID</th>
                <th style={{ width: 140 }}>Language & Subject</th>
                <th style={{ width: 150 }}>Topic / Sub-Topic</th>
                <th>Question</th>
                <th style={{ width: 160 }}>YouTube Clip</th>
                <th style={{ width: 90 }}>Resources</th>
                <th style={{ width: 95 }}>Status</th>
                <th style={{ width: 110, textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFaqs.map((faq, idx) => {
                const isActive = (faq.status || 'active').toLowerCase() === 'active';
                const hasClip = Boolean(faq.youtube_url);
                const startSec = parseTimeToSeconds(faq.start_time);
                const endSec = parseTimeToSeconds(faq.end_time);
                const isCurrentlyEditing = faqToEdit && faqToEdit.id === faq.id;
                const extCount = Array.isArray(faq.external_links) ? faq.external_links.length : (faq.external_url ? 1 : 0);

                return (
                  <tr 
                    key={faq.id || idx}
                    className={isCurrentlyEditing ? 'row-currently-editing' : ''}
                  >
                    <td className="cell-muted">{idx + 1}</td>
                    <td>
                      <span className="badge-pill-xs" style={{ 
                        background: 'rgba(2, 132, 199, 0.12)', 
                        color: '#0284c7', 
                        fontWeight: 800, 
                        fontSize: '0.78rem',
                        fontFamily: 'var(--font-mono)',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '6px'
                      }}>
                        {faq.question_id || faq.id}
                      </span>
                    </td>
                    <td>
                      <div className="faq-admin-scope">
                        <span className="badge-pill-xs badge-subject">{capitalize(faq.subject || 'All')}</span>
                        <div className="scope-sub-tags">
                          <span>{capitalize(faq.language || 'Telugu')}</span>
                          {faq.batch && <span>• {faq.batch}</span>}
                        </div>
                        {faq.chapter && <div className="scope-chapter-tag">{faq.chapter}</div>}
                      </div>
                    </td>
                    <td>
                      <div className="faq-admin-topic">
                        <strong>{faq.topic || 'General'}</strong>
                        {faq.sub_topic && <span className="faq-admin-subtopic">{faq.sub_topic}</span>}
                      </div>
                    </td>
                    <td>
                      <div className="faq-admin-content-preview">
                        <div className="faq-admin-q-text" style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                          <strong>{faq.question}</strong>
                        </div>
                        {faq.student_name && (
                          <div className="faq-admin-student-name" style={{ marginTop: '0.2rem' }}>
                            Origin: {faq.student_name}
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      {hasClip ? (
                        <div className="faq-admin-clip-box">
                          <button
                            type="button"
                            className="btn-admin-preview-clip"
                            onClick={() => setPreviewClipFaq(faq)}
                            title="Play YouTube clip preview"
                          >
                            <Play size={13} fill="currentColor" />
                            <span>Preview Clip</span>
                          </button>
                          {(startSec > 0 || endSec > 0) && (
                            <div className="clip-times-badge">
                              ⏱️ {formatSecondsToTime(startSec)} - {formatSecondsToTime(endSec)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.8rem' }}>No Clip</span>
                      )}
                    </td>
                    <td>
                      <div className="faq-admin-resources-icons">
                        {faq.docx_url && <span title="DOCX attached"><BookOpen size={15} color="#2563eb" /></span>}
                        {faq.pdf_url && <span title="PDF attached"><FileText size={15} color="#dc2626" /></span>}
                        {extCount > 0 && (
                          <span title={`${extCount} External link(s) attached`} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                            <ExternalLink size={15} color="#16a34a" />
                            {extCount > 1 && <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#16a34a' }}>{extCount}</span>}
                          </span>
                        )}
                        {!faq.docx_url && !faq.pdf_url && extCount === 0 && (
                          <span className="text-muted" style={{ fontSize: '0.8rem' }}>—</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`status-badge ${isActive ? 'published' : 'draft'}`}
                        onClick={() => handleToggleStatus(faq)}
                        title={`Click to set ${isActive ? 'Draft' : 'Active'}`}
                      >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                        <span>{isActive ? 'Active' : 'Draft'}</span>
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="table-action-btn"
                          onClick={() => handleStartEdit(faq)}
                          title="Edit Question (Loads in form above)"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          className="table-action-btn delete"
                          onClick={() => {
                            setFaqToDelete(faq);
                            setDeleteModalOpen(true);
                          }}
                          title="Delete Question"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-empty-state">
          <HelpCircle size={40} className="empty-icon" />
          <p>No questions match your filter. Use the form above to add new questions.</p>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && faqToDelete && (
        <ConfirmModal
          isOpen={deleteModalOpen}
          title="Delete Question"
          message={`Are you sure you want to delete this question: "${faqToDelete.question}"? This action cannot be undone.`}
          confirmLabel="Delete Question"
          confirmVariant="danger"
          onConfirm={handleDeleteConfirm}
          onCancel={() => {
            setDeleteModalOpen(false);
            setFaqToDelete(null);
          }}
        />
      )}

      {/* Clip Preview Modal */}
      {previewClipFaq && (
        <VideoModal
          isOpen={Boolean(previewClipFaq)}
          onClose={() => setPreviewClipFaq(null)}
          videoUrl={previewClipFaq.youtube_url}
          startTime={previewClipFaq.start_time}
          endTime={previewClipFaq.end_time}
          isClip={true}
          title={previewClipFaq.question}
        />
      )}
    </div>
  );
}
