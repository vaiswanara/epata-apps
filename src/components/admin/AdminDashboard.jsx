import React, { useState, useMemo } from 'react';
import { 
  Plus, Download, ArrowLeft, LogOut, Search, Edit2, Trash2, 
  Eye, ArrowUp, ArrowDown, CheckCircle2, AlertCircle, Layers, BookOpen, 
  Globe, BookMarked, Calendar, List, FileText, ExternalLink, Database, Video,
  LayoutDashboard, Settings, Radio, HelpCircle, Tag
} from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';
import { ChapterFormModal } from './ChapterFormModal';
import { LanguageManager } from './LanguageManager';
import { SubjectManager } from './SubjectManager';
import { BatchManager } from './BatchManager';
import { ListCreationsManager } from './ListCreationsManager';
import { LiveClassManager } from './LiveClassManager';
import { BackupRestoreManager } from './BackupRestoreManager';
import { FaqManager } from './FaqManager';
import { ConfirmModal } from '../common/ConfirmModal';
import { VideoModal } from '../common/VideoModal';
import { api } from '../../services/api';
import { isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';

export function AdminDashboard({
  chapters,
  masterData,
  liveClasses = [],
  faqs = [],
  onRefresh,
  onBackToLibrary,
  onGoHome,
  onLogout,
  onPreviewChapter
}) {
  // Main Tabs: 'general' | 'notes' | 'live' | 'faq' | 'settings'
  const [mainTab, setMainTab] = useState('notes');
  // Notes & Videos Sub-Tabs: 'chapters' | 'languages' | 'subjects' | 'batches'
  const [notesSubTab, setNotesSubTab] = useState('chapters');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterLang, setFilterLang] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');
  const [filterBatch, setFilterBatch] = useState('all');
  const [filterTopic, setFilterTopic] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [chapterToEdit, setChapterToEdit] = useState(null);
  const [previewVideoChapter, setPreviewVideoChapter] = useState(null);
  const [previewPdfChapter, setPreviewPdfChapter] = useState(null);
  const [message, setMessage] = useState({ text: '', type: '' });

  const [chapterToDelete, setChapterToDelete] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const showFeedback = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  const capitalize = (str) => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  // Unique Languages, Subjects & Batches for Filtering (merged from masterData + actual chapters)
  const languagesList = useMemo(() => {
    const list = [...(masterData?.languages || [])];
    const existing = new Set(list.map(l => (l.id || l.name || '').toLowerCase()));
    (chapters || []).forEach(c => {
      const id = (c.language || c.lang || '').trim().toLowerCase();
      if (id && !existing.has(id)) {
        existing.add(id);
        list.push({ id, name: capitalize(id), status: 'active' });
      }
    });
    return list;
  }, [masterData, chapters]);

  const subjectsList = useMemo(() => {
    const list = [...(masterData?.subjects || [])];
    const existing = new Set(list.map(s => `${(s.language || '').toLowerCase()}_${(s.id || s.name || '').toLowerCase()}`));
    (chapters || []).forEach(c => {
      const lang = (c.language || c.lang || '').trim().toLowerCase();
      const id = (c.subject || '').trim().toLowerCase();
      if (id && lang && !existing.has(`${lang}_${id}`)) {
        existing.add(`${lang}_${id}`);
        list.push({ id, name: capitalize(id), language: lang, status: 'active' });
      }
    });
    return list;
  }, [masterData, chapters]);

  const batchesList = useMemo(() => {
    const list = [...(masterData?.batches || [])];
    const existing = new Set(list.map(b => `${(b.language || '').toLowerCase()}_${(b.subject || '').toLowerCase()}_${(b.id || b.name || '').toLowerCase()}`));
    (chapters || []).forEach(c => {
      const lang = (c.language || c.lang || '').trim().toLowerCase();
      const sub = (c.subject || '').trim().toLowerCase();
      const raw = (c.batch || '').trim();
      const id = raw.toLowerCase();
      if (id && lang && sub && !existing.has(`${lang}_${sub}_${id}`)) {
        existing.add(`${lang}_${sub}_${id}`);
        list.push({ id, name: raw, language: lang, subject: sub, status: 'active' });
      }
    });
    return list;
  }, [masterData, chapters]);

  // Cascading Filter: Subjects available for currently selected filterLang
  const availableSubjectsForFilter = useMemo(() => {
    if (filterLang === 'all') return subjectsList;
    const langKey = filterLang.toLowerCase();

    return subjectsList.filter(s => {
      const subLang = (s.language || '').toLowerCase().trim();
      return subLang === langKey;
    });
  }, [subjectsList, filterLang]);

  // Cascading Filter: Batches available for filterLang AND filterSubject
  const availableBatchesForFilter = useMemo(() => {
    const langKey = filterLang.toLowerCase();
    const subKey = filterSubject.toLowerCase();

    return batchesList.filter(b => {
      const bLang = (b.language || '').toLowerCase().trim();
      const bSub = (b.subject || '').toLowerCase().trim();

      const matchLang = langKey === 'all' || bLang === langKey;
      const matchSub = subKey === 'all' || bSub === subKey;
      return matchLang && matchSub;
    });
  }, [batchesList, filterLang, filterSubject]);

  const handleFilterLangChange = (newLang) => {
    setFilterLang(newLang);
    if (filterSubject !== 'all') {
      const validSubs = availableSubjectsForFilter.map(s => (s.id || s.name || '').toLowerCase());
      if (!validSubs.includes(filterSubject.toLowerCase())) {
        setFilterSubject('all');
      }
    }
    setFilterBatch('all');
  };

  const handleFilterSubjectChange = (newSub) => {
    setFilterSubject(newSub);
    setFilterBatch('all');
  };

  // Summary Statistics
  const stats = useMemo(() => {
    const total = chapters.length;
    const published = chapters.filter(c => (c.status || '').toUpperCase() === 'ON' || (c.status || '').toLowerCase() === 'published').length;
    const drafts = total - published;
    const langCount = languagesList.length;
    const subCount = subjectsList.length;
    const batchCount = batchesList.length;
    const liveCount = liveClasses.length;
    return { total, published, drafts, langCount, subCount, batchCount, liveCount };
  }, [chapters, languagesList, subjectsList, batchesList, liveClasses]);

  // Available Topics for Chapter Filter
  const availableTopicsForFilter = useMemo(() => {
    const set = new Set();
    chapters.forEach(c => {
      const t = (c.topic || '').trim();
      if (t) set.add(t);
    });
    (masterData?.topics || []).forEach(t => {
      if (t.name && t.name.trim()) set.add(t.name.trim());
    });
    return Array.from(set);
  }, [chapters, masterData]);

  // Topic Coverage & Syllabus Analytics
  const topicAnalytics = useMemo(() => {
    const map = new Map();

    (masterData?.topics || []).forEach(t => {
      const key = (t.name || t.id).trim();
      if (!map.has(key)) {
        map.set(key, {
          name: key,
          id: t.id,
          language: t.language || 'all',
          subject: t.subject || 'all',
          sort_order: t.sort_order ?? 999,
          subTopics: new Set(),
          chaptersCount: 0,
          publishedChapters: 0,
          videosCount: 0,
          faqsCount: 0
        });
      }
    });

    (masterData?.sub_topics || []).forEach(st => {
      const parent = (st.topic_id || '').trim();
      if (map.has(parent)) {
        map.get(parent).subTopics.add(st.name || st.id);
      }
    });

    let uncategorizedChapters = 0;
    let uncategorizedVideos = 0;

    (chapters || []).forEach(c => {
      const t = (c.topic || '').trim();
      const hasVid = Boolean((c.video_url || c.youtube_url || '').trim());
      const isPub = (c.status || '').toUpperCase() === 'ON' || (c.status || '').toLowerCase() === 'published';

      if (t) {
        if (!map.has(t)) {
          map.set(t, {
            name: t,
            id: t,
            language: c.language || 'all',
            subject: c.subject || 'all',
            sort_order: 999,
            subTopics: new Set(),
            chaptersCount: 0,
            publishedChapters: 0,
            videosCount: 0,
            faqsCount: 0
          });
        }
        const item = map.get(t);
        item.chaptersCount++;
        if (isPub) item.publishedChapters++;
        if (hasVid) item.videosCount++;
        if (c.sub_topic) item.subTopics.add(c.sub_topic.trim());
      } else {
        uncategorizedChapters++;
        if (hasVid) uncategorizedVideos++;
      }
    });

    let uncategorizedFaqs = 0;
    (faqs || []).forEach(f => {
      const t = (f.topic || '').trim();
      if (t) {
        if (map.has(t)) {
          map.get(t).faqsCount++;
          if (f.sub_topic) map.get(t).subTopics.add(f.sub_topic.trim());
        }
      } else {
        uncategorizedFaqs++;
      }
    });

    const topicList = Array.from(map.values()).sort((a, b) => a.sort_order - b.sort_order);

    return {
      topics: topicList,
      uncategorized: {
        chapters: uncategorizedChapters,
        videos: uncategorizedVideos,
        faqs: uncategorizedFaqs
      }
    };
  }, [masterData, chapters, faqs]);

  // Filtered Chapters List
  const filteredChapters = useMemo(() => {
    return chapters.filter(c => {
      const matchLang = filterLang === 'all' || (c.language || c.lang || '').toLowerCase() === filterLang;
      const matchSub = filterSubject === 'all' || (c.subject || '').toLowerCase() === filterSubject;
      const matchBatch = filterBatch === 'all' || (c.batch || '').trim().toLowerCase() === filterBatch.trim().toLowerCase();
      const matchTopic = filterTopic === 'all' || (c.topic || '').trim().toLowerCase() === filterTopic.trim().toLowerCase();
      const matchQuery = !searchQuery.trim() || 
        (c.chapter || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.subject || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.batch || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.topic || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.sub_topic || '').toLowerCase().includes(searchQuery.toLowerCase());
      return matchLang && matchSub && matchBatch && matchTopic && matchQuery;
    });
  }, [chapters, filterLang, filterSubject, filterBatch, filterTopic, searchQuery]);

  // Save (Create or Update Chapter)
  const handleSaveChapter = async (formData, original) => {
    const targetOriginal = original || chapterToEdit;
    if (targetOriginal) {
      await api.updateChapter(targetOriginal, formData);
      showFeedback(`Chapter "${formData.chapter}" updated successfully.`);
    } else {
      await api.createChapter(formData);
      showFeedback(`Chapter "${formData.chapter}" created successfully.`);
    }
    await onRefresh();
  };

  // Toggle Chapter Status (ON / OFF)
  const handleToggleStatus = async (chap) => {
    const isPub = (chap.status || '').toUpperCase() === 'ON' || (chap.status || '').toLowerCase() === 'published';
    const nextStatus = isPub ? 'OFF' : 'ON';
    try {
      await api.toggleStatus({
        language: chap.language || chap.lang,
        subject: chap.subject,
        batch: chap.batch,
        chapter: chap.chapter
      }, nextStatus);
      showFeedback(`Status for "${chap.chapter}" set to ${nextStatus}.`);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to update status.', 'error');
    }
  };

  // Open Delete Confirmation
  const confirmDeleteChapter = (chap) => {
    setChapterToDelete(chap);
    setDeleteModalOpen(true);
  };

  // Execute Chapter Deletion
  const executeDeleteChapter = async () => {
    if (!chapterToDelete) return;
    try {
      await api.deleteChapter({
        language: chapterToDelete.language || chapterToDelete.lang,
        subject: chapterToDelete.subject,
        batch: chapterToDelete.batch,
        chapter: chapterToDelete.chapter
      });
      showFeedback(`Chapter "${chapterToDelete.chapter}" deleted successfully.`);
      setDeleteModalOpen(false);
      setChapterToDelete(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete chapter.', 'error');
    }
  };

  // Move Up/Down
  const handleMove = async (index, direction) => {
    const newChapters = [...chapters];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newChapters.length) return;

    const temp = newChapters[index];
    newChapters[index] = newChapters[targetIdx];
    newChapters[targetIdx] = temp;

    try {
      await api.reorderChapters(newChapters);
      showFeedback('Chapter sequence updated.');
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to reorder chapters.', 'error');
    }
  };

  // Export CSV with YouTube URL, PDF URL, ON/OFF status, UTF-8 BOM
  const handleDownloadCsv = () => {
    try {
      const headers = ['language', 'subject', 'batch', 'chapter', 'title', 'url', 'pdf_url', 'video_url', 'transcript_url', 'status'];
      const rows = chapters.map(c => {
        const isPub = (c.status || '').toUpperCase() === 'ON' || (c.status || '').toLowerCase() === 'published';
        const lang = c.language || c.lang || '';
        const docUrl = c.url || c.doc_url || '';
        const pdfUrl = c.pdf_url || '';
        const videoUrl = c.video_url || c.youtube_url || '';
        const transcriptUrl = c.transcript_url || '';
        return [
          `"${lang.replace(/"/g, '""')}"`,
          `"${(c.subject || '').replace(/"/g, '""')}"`,
          `"${(c.batch || '').replace(/"/g, '""')}"`,
          `"${(c.chapter || '').replace(/"/g, '""')}"`,
          `"${(c.title || '').replace(/"/g, '""')}"`,
          `"${docUrl.replace(/"/g, '""')}"`,
          `"${pdfUrl.replace(/"/g, '""')}"`,
          `"${videoUrl.replace(/"/g, '""')}"`,
          `"${transcriptUrl.replace(/"/g, '""')}"`,
          `"${isPub ? 'ON' : 'OFF'}"`
        ].join(',');
      });
      const csvContent = [headers.join(','), ...rows].join('\r\n');
      
      // UTF-8 BOM (\uFEFF) ensures Telugu/Kannada characters open correctly in Excel
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.style.display = 'none';
      link.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      link.setAttribute('download', `epata_chapters_${dateStr}.csv`);
      document.body.appendChild(link);
      link.click();
      
      setTimeout(() => {
        try {
          document.body.removeChild(link);
          window.URL.revokeObjectURL(url);
        } catch {}
      }, 300);

      showFeedback('CSV file exported successfully with YouTube URLs and ON/OFF status.');
    } catch (err) {
      window.location.href = './api/export.php';
    }
  };

  // Full System JSON Backup
  const handleFullBackupJson = () => {
    try {
      const backupData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        masterData,
        chapters
      };
      const jsonStr = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `epata_full_backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }, 300);
      showFeedback('Full System Backup (JSON) exported successfully.');
    } catch (err) {
      showFeedback('Backup failed: ' + err.message, 'error');
    }
  };

  // Restore from JSON Backup or Import from CSV
  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isCsv = file.name.toLowerCase().endsWith('.csv');
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target.result;
      try {
        if (isCsv) {
          // Import CSV into JSON chapters database
          const res = await api.importCsv(content);
          showFeedback(res.message || 'CSV imported successfully into JSON database!');
          await onRefresh();
          return;
        }

        // JSON Full System Backup
        const data = JSON.parse(content);
        const masterObj = data.master_data || data.masterData;
        if (!data.chapters && !masterObj) {
          throw new Error('Invalid backup file format.');
        }

        const res = await api.restoreFullBackup({
          chapters: Array.isArray(data.chapters) ? data.chapters : (Array.isArray(data) ? data : []),
          master_data: masterObj || null
        });

        showFeedback(res.message || 'Full backup restored successfully! Refreshing data...');
        await onRefresh();
      } catch (err) {
        showFeedback('Import/Restore error: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="admin-screen">
      <div className="admin-container">
        {/* Header Card */}
        <div className="admin-header-card">
          <div className="admin-title-group">
            <button className="icon-btn" onClick={onGoHome || onBackToLibrary} title="Back to Home Page">
              <ArrowLeft size={20} />
            </button>
            <div className="admin-title-content">
              <h1 className="admin-page-title">
                Course & Chapter Management
              </h1>
              <p className="admin-page-subtitle">
                Unified Master Data Management: Languages, Subjects, Batches & Chapters
              </p>
            </div>
          </div>

          <div className="admin-header-actions">
            <button className="btn-secondary btn-admin-logout" onClick={onLogout} title="Log Out of Admin">
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {message.text && (
          <div style={{
            background: message.type === 'error' ? 'rgba(217, 48, 37, 0.12)' : 'rgba(30, 142, 62, 0.12)',
            border: `1px solid ${message.type === 'error' ? 'var(--danger-color)' : 'var(--success-color)'}`,
            borderRadius: 12,
            padding: '0.75rem 1.25rem',
            color: message.type === 'error' ? 'var(--danger-color)' : 'var(--success-color)',
            fontSize: '0.88rem',
            fontWeight: 500,
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            animation: 'fadeIn 0.2s ease'
          }}>
            {message.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{message.text}</span>
          </div>
        )}

        {/* Main Tabs Navigation Bar (General, Notes & Videos, Live, Settings) */}
        <div className="admin-main-tabs-bar">
          <button
            type="button"
            className={`admin-main-tab-chip ${mainTab === 'general' ? 'active' : ''}`}
            onClick={() => setMainTab('general')}
          >
            <LayoutDashboard size={17} />
            <span>General</span>
          </button>

          <button
            type="button"
            className={`admin-main-tab-chip ${mainTab === 'notes' ? 'active' : ''}`}
            onClick={() => setMainTab('notes')}
          >
            <BookOpen size={17} />
            <span>Notes & Videos</span>
            <span className="tab-counter-badge">{chapters.length}</span>
          </button>

          <button
            type="button"
            className={`admin-main-tab-chip ${mainTab === 'live' ? 'active' : ''}`}
            onClick={() => setMainTab('live')}
          >
            <Radio size={17} />
            <span>Live</span>
            {liveClasses.length > 0 && <span className="tab-counter-badge live-badge">{liveClasses.length}</span>}
          </button>

          <button
            type="button"
            className={`admin-main-tab-chip ${mainTab === 'faq' ? 'active' : ''}`}
            onClick={() => setMainTab('faq')}
          >
            <HelpCircle size={17} />
            <span>FAQ / Q&A</span>
            {faqs.length > 0 && <span className="tab-counter-badge">{faqs.length}</span>}
          </button>

          <button
            type="button"
            className={`admin-main-tab-chip ${mainTab === 'settings' ? 'active' : ''}`}
            onClick={() => setMainTab('settings')}
          >
            <Settings size={17} />
            <span>Settings</span>
          </button>
        </div>

        {/* Notes & Videos Sub-Tabs Bar */}
        {mainTab === 'notes' && (
          <div className="admin-sub-tabs-bar">
            <button
              type="button"
              className={`admin-sub-tab-chip ${notesSubTab === 'chapters' ? 'active' : ''}`}
              onClick={() => setNotesSubTab('chapters')}
            >
              <List size={15} />
              <span>1. Chapters ({chapters.length})</span>
            </button>

            <button
              type="button"
              className={`admin-sub-tab-chip ${notesSubTab === 'languages' ? 'active' : ''}`}
              onClick={() => setNotesSubTab('languages')}
            >
              <Globe size={15} />
              <span>2. Languages ({languagesList.length})</span>
            </button>

            <button
              type="button"
              className={`admin-sub-tab-chip ${notesSubTab === 'subjects' ? 'active' : ''}`}
              onClick={() => setNotesSubTab('subjects')}
            >
              <BookMarked size={15} />
              <span>3. Subjects ({subjectsList.length})</span>
            </button>

            <button
              type="button"
              className={`admin-sub-tab-chip ${notesSubTab === 'batches' ? 'active' : ''}`}
              onClick={() => setNotesSubTab('batches')}
            >
              <Calendar size={15} />
              <span>4. Batches ({batchesList.length})</span>
            </button>

            <button
              type="button"
              className={`admin-sub-tab-chip ${notesSubTab === 'lists' ? 'active' : ''}`}
              onClick={() => setNotesSubTab('lists')}
            >
              <Tag size={15} />
              <span>5. List Creations ({(masterData?.topics || []).length})</span>
            </button>
          </div>
        )}

        {/* 1. GENERAL TAB (Dashboard Overview & Shortcuts) */}
        {mainTab === 'general' && (
          <div className="admin-general-dashboard">
            {/* Stats Overview */}
            <div className="admin-stats-pills">
              <div className="stat-pill" onClick={() => { setMainTab('notes'); setNotesSubTab('chapters'); }} style={{ cursor: 'pointer' }} title="View Chapters">
                <div className="stat-val">{stats.total}</div>
                <div className="stat-lbl">Total Chapters</div>
              </div>
              <div className="stat-pill" onClick={() => { setMainTab('notes'); setNotesSubTab('chapters'); }} style={{ cursor: 'pointer' }} title="View Published Chapters">
                <div className="stat-val" style={{ color: 'var(--success-color)' }}>{stats.published}</div>
                <div className="stat-lbl">Published</div>
              </div>
              <div className="stat-pill" onClick={() => { setMainTab('notes'); setNotesSubTab('languages'); }} style={{ cursor: 'pointer' }} title="View Languages & Taxonomy">
                <div className="stat-val" style={{ color: '#f2994a' }}>{stats.langCount} Lang • {stats.subCount} Sub</div>
                <div className="stat-lbl">{stats.batchCount} Batches</div>
              </div>
              <div className="stat-pill" onClick={() => setMainTab('live')} style={{ cursor: 'pointer' }} title="View Live Classes">
                <div className="stat-val" style={{ color: '#0284c7' }}>{stats.liveCount}</div>
                <div className="stat-lbl">Live Classes</div>
              </div>
            </div>

            {/* Topic Coverage & Syllabus Analytics Section */}
            <div className="general-quick-hub" style={{ marginTop: '0.85rem' }}>
              <div className="quick-hub-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h3 className="quick-hub-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Layers size={20} color="#1a73e8" />
                    <span>Topic Coverage & Syllabus Analytics</span>
                  </h3>
                  <p className="quick-hub-desc">
                    Real-time breakdown of chapters, video lessons, and questions organized by modules
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => { setMainTab('notes'); setNotesSubTab('lists'); }}
                  style={{ fontSize: '0.82rem', padding: '0.4rem 0.85rem' }}
                >
                  <Tag size={14} />
                  <span>Manage Topics & Sub-Topics</span>
                </button>
              </div>

              {/* Topics Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                gap: '1rem',
                marginTop: '1rem'
              }}>
                {topicAnalytics.topics.map(t => {
                  const subTopicArray = Array.from(t.subTopics);
                  return (
                    <div
                      key={t.id || t.name}
                      style={{
                        background: 'var(--card-bg, #ffffff)',
                        border: '1px solid var(--border-color, rgba(0,0,0,0.08))',
                        borderRadius: 14,
                        padding: '1.1rem 1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '1rem' }}>🏷️</span>
                            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {t.name}
                            </h4>
                          </div>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 12,
                            background: 'rgba(26, 115, 232, 0.09)',
                            color: '#1a73e8'
                          }}>
                            {t.subject === 'all' ? 'All Subjects' : capitalize(t.subject)}
                          </span>
                        </div>

                        {/* Sub-Topics preview */}
                        <div style={{ marginBottom: '0.85rem' }}>
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                            {subTopicArray.length} {subTopicArray.length === 1 ? 'Sub-Topic' : 'Sub-Topics'}:
                          </span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                            {subTopicArray.length > 0 ? (
                              subTopicArray.map(st => (
                                <span key={st} style={{
                                  fontSize: '0.72rem',
                                  padding: '2px 7px',
                                  borderRadius: 6,
                                  background: 'var(--bg-app, #f8f9fa)',
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-primary)'
                                }}>
                                  {st}
                                </span>
                              ))
                            ) : (
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>None yet</span>
                            )}
                          </div>
                        </div>

                        {/* Metrics Badges */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, 1fr)',
                          gap: '6px',
                          background: 'var(--bg-app, #f8f9fa)',
                          padding: '8px 10px',
                          borderRadius: 10,
                          textAlign: 'center',
                          marginBottom: '0.75rem'
                        }}>
                          <div>
                            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1a73e8' }}>
                              {t.chaptersCount}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                              Chapters
                            </div>
                          </div>

                          <div>
                            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#e50914' }}>
                              {t.videosCount}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                              Videos
                            </div>
                          </div>

                          <div>
                            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#8b5cf6' }}>
                              {t.faqsCount}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                              FAQs
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Quick Jump Action */}
                      <div style={{ display: 'flex', gap: '8px', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
                        <button
                          type="button"
                          className="btn-text-link"
                          style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1a73e8' }}
                          onClick={() => {
                            setMainTab('notes');
                            setNotesSubTab('chapters');
                            setFilterTopic(t.name);
                          }}
                          title={`View chapters for ${t.name}`}
                        >
                          View Chapters ({t.chaptersCount}) →
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Flat / Uncategorized Card */}
                <div
                  style={{
                    background: 'var(--card-bg, #ffffff)',
                    border: '1px dashed var(--border-color, rgba(0,0,0,0.15))',
                    borderRadius: 14,
                    padding: '1.1rem 1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '1rem' }}>📄</span>
                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          Flat / Uncategorized
                        </h4>
                      </div>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 12,
                        background: 'rgba(100, 116, 139, 0.1)',
                        color: 'var(--text-secondary)'
                      }}>
                        No Topic
                      </span>
                    </div>

                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.4rem 0 0.85rem' }}>
                      Chapters and lessons displaying as clean flat lists without a topic header.
                    </p>

                    {/* Metrics Badges */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '6px',
                      background: 'var(--bg-app, #f8f9fa)',
                      padding: '8px 10px',
                      borderRadius: 10,
                      textAlign: 'center',
                      marginBottom: '0.75rem'
                    }}>
                      <div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          {topicAnalytics.uncategorized.chapters}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          Chapters
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#e50914' }}>
                          {topicAnalytics.uncategorized.videos}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          Videos
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#8b5cf6' }}>
                          {topicAnalytics.uncategorized.faqs}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          FAQs
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
                    <button
                      type="button"
                      className="btn-text-link"
                      style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}
                      onClick={() => {
                        setMainTab('notes');
                        setNotesSubTab('chapters');
                        setFilterTopic('');
                      }}
                      title="View all chapters"
                    >
                      View All Chapters →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Storage & Health Banner */}
            <div className="system-health-banner">
              <div className="health-status-indicator">
                <span className="health-dot online" />
                <span>e-PATA Storage Online & Active</span>
              </div>
              <div className="health-meta-info">
                <span>Database: Portable JSON Files (chapters.json, master_data.json, live_classes.json)</span>
              </div>
            </div>
          </div>
        )}

        {/* 2. NOTES & VIDEOS: Tab 1 Chapters Table */}
        {mainTab === 'notes' && notesSubTab === 'chapters' && (
          <div className="admin-table-card">
            <div className="admin-controls-bar">
              <div className="search-input-box">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search chapters, titles, or subjects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="admin-filter-selects">
                <select
                  className="form-select"
                  value={filterLang}
                  onChange={(e) => handleFilterLangChange(e.target.value)}
                >
                  <option value="all">All Languages</option>
                  {languagesList.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>

                <select
                  className="form-select"
                  value={filterSubject}
                  onChange={(e) => handleFilterSubjectChange(e.target.value)}
                >
                  <option value="all">All Subjects</option>
                  {availableSubjectsForFilter.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                <select
                  className="form-select"
                  value={filterBatch}
                  onChange={(e) => setFilterBatch(e.target.value)}
                >
                  <option value="all">All Batches</option>
                  {availableBatchesForFilter.map(b => (
                    <option key={b.id} value={b.name || b.id}>{b.name || b.id}</option>
                  ))}
                </select>

                <select
                  className="form-select"
                  value={filterTopic}
                  onChange={(e) => setFilterTopic(e.target.value)}
                >
                  <option value="all">All Topics</option>
                  {availableTopicsForFilter.map(top => (
                    <option key={top} value={top}>{top}</option>
                  ))}
                </select>

                <a
                  href={api.getExportUrl()}
                  onClick={(e) => {
                    e.currentTarget.href = api.getExportUrl();
                  }}
                  download="epata_chapters.csv"
                  className="btn-secondary"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0.45rem 0.85rem' }}
                  title="Download CSV spreadsheet of all chapters"
                >
                  <Download size={15} />
                  <span>Export CSV</span>
                </a>

                <button 
                  className="btn-primary btn-add-chapter" 
                  onClick={() => { setChapterToEdit(null); setModalOpen(true); }}
                >
                  <Plus size={16} style={{ display: 'inline', marginRight: 4 }} />
                  <span>Add Chapter</span>
                </button>
              </div>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>Order</th>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Language</th>
                    <th>Subject</th>
                    <th>Batch</th>
                    <th>Media</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredChapters.length > 0 ? (
                    filteredChapters.map((chap, idx) => {
                      const originalIndex = chapters.indexOf(chap);
                      const isPub = (chap.status || '').toUpperCase() === 'ON' || (chap.status || '').toLowerCase() === 'published';
                      const docxUrl = chap.docx_url || chap.url || chap.doc_url || '';
                      const hasDocx = Boolean(docxUrl) && !docxUrl.toLowerCase().endsWith('.pdf');
                      const videoUrl = chap.video_url || chap.youtube_url || '';
                      const hasVideo = Boolean(videoUrl);
                      const extUrl = chap.external_url || chap.pdf_url || chap.link_url || '';
                      const hasExternal = Boolean(extUrl);

                      return (
                        <tr key={`${chap.language || chap.lang}-${chap.subject}-${chap.batch}-${chap.chapter}`}>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              <button
                                className="table-action-btn"
                                style={{ padding: '1px 3px' }}
                                disabled={originalIndex === 0}
                                onClick={() => handleMove(originalIndex, 'up')}
                                title="Move Up"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                className="table-action-btn"
                                style={{ padding: '1px 3px' }}
                                disabled={originalIndex === chapters.length - 1}
                                onClick={() => handleMove(originalIndex, 'down')}
                                title="Move Down"
                              >
                                <ArrowDown size={13} />
                              </button>
                            </div>
                          </td>

                          <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                            {chap.chapter}
                          </td>

                          <td style={{ fontWeight: 600 }}>
                            <div>{chap.title || <span style={{ color: 'var(--text-muted)' }}>Untitled</span>}</div>
                            {chap.topic && (
                              <div style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <span style={{
                                  fontSize: '0.72rem',
                                  padding: '1px 6px',
                                  borderRadius: 4,
                                  background: 'rgba(99, 102, 241, 0.12)',
                                  color: '#4f46e5',
                                  fontWeight: 600
                                }}>
                                  {chap.topic}{chap.sub_topic ? ` › ${chap.sub_topic}` : ''}
                                </span>
                              </div>
                            )}
                          </td>

                          <td>{chap.language || chap.lang}</td>
                          <td>{chap.subject}</td>
                          <td>{chap.batch}</td>

                          {/* Media Resources: Clean Icon-only Launchers */}
                          <td>
                            <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                              {hasDocx && (
                                <button
                                  type="button"
                                  className="media-icon-badge docx"
                                  onClick={() => onPreviewChapter(chap)}
                                  title="DOCX Study Material - Click to preview"
                                >
                                  <FileText size={15} />
                                </button>
                              )}
                              {hasVideo && (
                                <button
                                  type="button"
                                  className="media-icon-badge video"
                                  onClick={() => setPreviewVideoChapter(chap)}
                                  title="YouTube Video - Click to play"
                                >
                                  <YoutubeIcon size={15} color="#e50914" />
                                </button>
                              )}
                              {Boolean((chap.transcript_url || '').trim()) && (
                                <button
                                  type="button"
                                  className="media-icon-badge transcript"
                                  onClick={() => onSearchTranscript && onSearchTranscript(chap)}
                                  title="Lecture Transcript Search - Click to search"
                                >
                                  <Search size={15} />
                                </button>
                              )}
                              {hasExternal && (
                                <button
                                  type="button"
                                  className="media-icon-badge link"
                                  onClick={() => window.open(extUrl, '_blank', 'noopener,noreferrer')}
                                  title="External Resource - Click to open"
                                >
                                  <ExternalLink size={15} />
                                </button>
                              )}
                              {!hasDocx && !hasVideo && !hasExternal && (
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                              )}
                            </div>
                          </td>

                          <td>
                            <button
                              type="button"
                              className={`status-badge ${isPub ? 'published' : 'draft'}`}
                              onClick={() => handleToggleStatus(chap)}
                              title="Click to toggle ON / OFF"
                            >
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                              <span>{isPub ? 'ON' : 'OFF'}</span>
                            </button>
                          </td>

                          {/* Admin Management Actions: Edit & Delete Only */}
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="table-action-btn"
                                onClick={() => {
                                  setChapterToEdit(chap);
                                  setModalOpen(true);
                                }}
                                title="Edit Chapter"
                              >
                                <Edit2 size={16} />
                              </button>

                              <button
                                type="button"
                                className="table-action-btn delete"
                                onClick={() => confirmDeleteChapter(chap)}
                                title="Delete Chapter"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-secondary)' }}>
                        No chapters found. Click "+ Add Chapter" to create your first chapter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Languages Manager */}
        {mainTab === 'notes' && notesSubTab === 'languages' && (
          <div className="admin-table-card">
            <LanguageManager
              languages={languagesList}
              onRefresh={onRefresh}
              showFeedback={showFeedback}
            />
          </div>
        )}

        {/* Tab 3: Subjects Manager */}
        {mainTab === 'notes' && notesSubTab === 'subjects' && (
          <div className="admin-table-card">
            <SubjectManager
              subjects={subjectsList}
              languages={languagesList}
              onRefresh={onRefresh}
              showFeedback={showFeedback}
            />
          </div>
        )}

        {/* Tab 4: Batches Manager */}
        {mainTab === 'notes' && notesSubTab === 'batches' && (
          <div className="admin-table-card">
            <BatchManager
              batches={batchesList}
              languages={languagesList}
              subjects={subjectsList}
              chapters={chapters}
              onRefresh={onRefresh}
              showFeedback={showFeedback}
            />
          </div>
        )}

        {/* Tab 5: List Creations Manager (Topics & Sub-Topics) */}
        {mainTab === 'notes' && notesSubTab === 'lists' && (
          <div className="admin-table-card">
            <ListCreationsManager
              topics={masterData?.topics || []}
              subTopics={masterData?.sub_topics || []}
              languages={languagesList}
              subjects={subjectsList}
              onRefresh={onRefresh}
              showFeedback={showFeedback}
            />
          </div>
        )}

        {/* Tab 6: Live Classes Manager */}
        {mainTab === 'live' && (
          <div className="admin-table-card">
            <LiveClassManager
              liveClasses={liveClasses}
              languages={languagesList}
              subjects={subjectsList}
              batches={batchesList}
              masterData={masterData}
              onRefresh={onRefresh}
              showFeedback={showFeedback}
            />
          </div>
        )}

        {/* Tab 6: FAQ & Student Q&A Manager */}
        {mainTab === 'faq' && (
          <div className="admin-table-card">
            <FaqManager
              faqs={faqs}
              masterData={masterData}
              chapters={chapters}
              onRefresh={onRefresh}
              showFeedback={showFeedback}
            />
          </div>
        )}

        {/* Tab 7: Settings & Backup / Restore Manager */}
        {mainTab === 'settings' && (
          <div className="admin-table-card">
            <BackupRestoreManager
              chapters={chapters}
              masterData={masterData}
              faqs={faqs}
              liveClasses={liveClasses}
              onRefresh={onRefresh}
              showFeedback={showFeedback}
            />
          </div>
        )}

        {/* Add / Edit Chapter Modal with Dropdowns */}
        <ChapterFormModal
          isOpen={modalOpen}
          onClose={() => { setModalOpen(false); setChapterToEdit(null); }}
          onSave={handleSaveChapter}
          chapterToEdit={chapterToEdit}
          masterData={masterData}
          chapters={chapters}
        />

        {/* Fullscreen Video Player Modal for Admin Preview */}
        <VideoModal
          isOpen={!!previewVideoChapter}
          chapter={previewVideoChapter}
          onClose={() => setPreviewVideoChapter(null)}
        />

        {/* Chapter Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={deleteModalOpen}
          title="Delete Chapter"
          message={`Are you sure you want to delete chapter "${chapterToDelete?.chapter || ''}: ${chapterToDelete?.title || ''}"? This will remove it from the study library.`}
          onConfirm={executeDeleteChapter}
          onCancel={() => { setDeleteModalOpen(false); setChapterToDelete(null); }}
        />
      </div>
    </div>
  );
}
