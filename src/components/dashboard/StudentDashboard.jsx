import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Flame, BookOpen, Clock, Bookmark, ArrowRight, CheckCircle2,
  Download, Upload, RotateCcw, Sparkles, Menu, Home, BookCheck,
  ChevronRight, Trash2, Calendar, ShieldCheck, Share2, Layers, Award,
  GraduationCap, Globe, Check, SlidersHorizontal, Filter, BookMarked
} from 'lucide-react';
import {
  getProgressData,
  isChapterCompleted,
  toggleChapterCompleted,
  removeBookmark,
  formatStudyTime,
  exportProgressBackup,
  importProgressBackup,
  resetAllProgress,
  getChapterKey,
  saveProgressData,
  saveStudentStream
} from '../../utils/studentProgressUtils';
import { ConfirmModal } from '../common/ConfirmModal';
import { isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';
import { isBatchActive } from '../../utils/batchUtils';

export function StudentDashboard({
  chapters = [],
  masterData = {},
  onOpenMenu,
  onGoHome,
  onOpenLibrary,
  onOpenChapter,
  onOpenVideos,
  studentUser = null,
  onLogout = null
}) {
  const [progress, setProgress] = useState(() => getProgressData());
  const [feedback, setFeedback] = useState(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(studentUser?.full_name || studentUser?.first_name || progress.studentName || 'Learner');
  const [filterBookmarksToStream, setFilterBookmarksToStream] = useState(true);
  const [isFilterExpanded, setIsFilterExpanded] = useState(() => false);
  const fileInputRef = useRef(null);

  // Active student display name (enrolled student user or fallback 'Learner')
  const displayName = useMemo(() => {
    if (studentUser) {
      return (studentUser.full_name || studentUser.first_name || 'Learner').trim();
    }
    return (progress.studentName || 'Learner').trim();
  }, [studentUser, progress.studentName]);

  // Subscribe to local storage progress updates
  useEffect(() => {
    const handleUpdate = () => {
      setProgress(getProgressData());
    };
    window.addEventListener('epata_progress_updated', handleUpdate);
    return () => window.removeEventListener('epata_progress_updated', handleUpdate);
  }, []);

  const showToast = (message, type = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => {
      setFeedback(null);
    }, 4000);
  };

  const capitalize = (str) => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  // Published chapters count
  const publishedChapters = useMemo(() => {
    return (chapters || []).filter(c => {
      const st = (c.status || '').toUpperCase().trim();
      return st === 'ON' || st === 'PUBLISHED' || st === 'ACTIVE' || st === '';
    });
  }, [chapters]);

  // Extract Learning Stream settings from progress
  const stream = useMemo(() => {
    return progress.stream || { language: 'telugu', subjects: [], batches: [] };
  }, [progress.stream]);

  const selectedLanguage = (stream.language || 'telugu').toLowerCase();
  const selectedSubjects = Array.isArray(stream.subjects) ? stream.subjects : [];
  const selectedBatches = Array.isArray(stream.batches) ? stream.batches : [];

  // Available Languages (from masterData + published chapters)
  const availableLanguages = useMemo(() => {
    const set = new Set();
    if (masterData?.languages?.length) {
      masterData.languages.forEach(l => {
        if ((l.status || 'active').toLowerCase() !== 'inactive') {
          set.add((l.id || l.name || '').trim().toLowerCase());
        }
      });
    }
    publishedChapters.forEach(c => {
      const l = (c.language || c.lang || '').trim().toLowerCase();
      if (l) set.add(l);
    });

    const arr = Array.from(set).filter(Boolean);
    if (!arr.includes('telugu')) arr.unshift('telugu');
    if (!arr.includes('kannada')) arr.push('kannada');

    return arr.map(id => {
      const masterObj = masterData?.languages?.find(l => (l.id || '').toLowerCase() === id);
      return {
        id,
        name: masterObj?.name || capitalize(id)
      };
    });
  }, [masterData, publishedChapters]);

  const selectedLangName = useMemo(() => {
    const found = availableLanguages.find(l => l.id === selectedLanguage);
    return found ? found.name : capitalize(selectedLanguage);
  }, [availableLanguages, selectedLanguage]);

  // Available Subjects for the currently selected language
  const availableSubjects = useMemo(() => {
    const map = new Map();

    // 1. From masterData
    if (masterData?.subjects?.length) {
      masterData.subjects.forEach(s => {
        const isActive = (s.status || 'active').toLowerCase() !== 'inactive';
        if (isActive && isLanguageMatch(s.language, selectedLanguage)) {
          const id = (s.id || s.name || '').trim().toLowerCase();
          map.set(id, {
            id,
            name: s.name || capitalize(id),
            count: 0
          });
        }
      });
    }

    // 2. From published chapters
    publishedChapters.forEach(c => {
      const cLang = (c.language || c.lang || '').trim().toLowerCase();
      if (isLanguageMatch(cLang, selectedLanguage)) {
        const cSub = (c.subject || '').trim().toLowerCase();
        if (cSub) {
          let match = map.get(cSub);
          if (!match) {
            for (const [key, val] of map.entries()) {
              if (isSubjectMatch(cSub, key)) {
                match = val;
                break;
              }
            }
          }

          if (match) {
            match.count += 1;
          } else {
            map.set(cSub, {
              id: cSub,
              name: c.subject || capitalize(cSub),
              count: 1
            });
          }
        }
      }
    });

    return Array.from(map.values());
  }, [masterData, publishedChapters, selectedLanguage]);

  // Available Batches for the current language & subjects
  const availableBatches = useMemo(() => {
    const map = new Map();

    const langChapters = publishedChapters.filter(c => {
      const cLang = (c.language || c.lang || '').trim().toLowerCase();
      if (!isLanguageMatch(cLang, selectedLanguage)) return false;
      if (selectedSubjects.length > 0) {
        const cSub = (c.subject || '').trim().toLowerCase();
        return selectedSubjects.some(sId => isSubjectMatch(cSub, sId) || cSub === sId.toLowerCase());
      }
      return true;
    });

    if (masterData?.batches?.length) {
      masterData.batches.forEach(b => {
        if (!isBatchActive(b)) return;
        if (!isLanguageMatch(b.language, selectedLanguage)) return;
        const bId = (b.name || b.id || '').trim();
        if (!bId) return;
        map.set(bId.toLowerCase(), {
          id: bId,
          name: b.name || bId,
          count: 0
        });
      });
    }

    langChapters.forEach(c => {
      const b = (c.batch || '').trim();
      if (!b) return;
      const lower = b.toLowerCase();
      if (map.has(lower)) {
        map.get(lower).count += 1;
      } else {
        map.set(lower, {
          id: b,
          name: b,
          count: 1
        });
      }
    });

    return Array.from(map.values());
  }, [masterData, publishedChapters, selectedLanguage, selectedSubjects]);

  // Handle Learning Stream Actions
  const handleSelectLanguage = (langId) => {
    const newLang = langId.toLowerCase();
    const updated = {
      ...stream,
      language: newLang,
      subjects: [], // reset subjects when switching language
      batches: []   // reset batches when switching language
    };
    saveStudentStream(updated);
    try {
      localStorage.setItem('epata_notes_pref_lang', newLang);
      localStorage.setItem('epata_videos_pref_lang', newLang);
    } catch {}
    const langObj = availableLanguages.find(l => l.id === newLang);
    showToast(`Switched medium to ${langObj?.name || capitalize(newLang)}.`);
  };

  const handleToggleSubject = (subjectId) => {
    const sub = subjectId.toLowerCase();
    let nextSubjects;
    if (selectedSubjects.length === 0) {
      nextSubjects = availableSubjects.map(s => s.id).filter(id => id !== sub);
    } else if (selectedSubjects.includes(sub)) {
      nextSubjects = selectedSubjects.filter(id => id !== sub);
    } else {
      nextSubjects = [...selectedSubjects, sub];
    }
    saveStudentStream({ ...stream, subjects: nextSubjects });
  };

  const handleSelectAllSubjects = () => {
    saveStudentStream({ ...stream, subjects: [] });
    showToast('All subjects enrolled.');
  };

  const handleToggleBatch = (batchId) => {
    const b = batchId.toLowerCase();
    let nextBatches;
    if (selectedBatches.length === 0) {
      nextBatches = availableBatches.map(item => item.id.toLowerCase()).filter(id => id !== b);
    } else if (selectedBatches.some(id => id.toLowerCase() === b)) {
      nextBatches = selectedBatches.filter(id => id.toLowerCase() !== b);
    } else {
      nextBatches = [...selectedBatches, b];
    }
    saveStudentStream({ ...stream, batches: nextBatches });
  };

  const handleSelectAllBatches = () => {
    saveStudentStream({ ...stream, batches: [] });
    showToast('All active batches enrolled.');
  };

  // Filter Chapters strictly according to the student's enrolled stream
  const enrolledChapters = useMemo(() => {
    return publishedChapters.filter(c => {
      // 1. Language check
      const cLang = (c.language || c.lang || '').trim().toLowerCase();
      if (!isLanguageMatch(cLang, selectedLanguage)) return false;

      // 2. Subject check
      if (selectedSubjects.length > 0) {
        const cSub = (c.subject || '').trim().toLowerCase();
        const matches = selectedSubjects.some(sId => isSubjectMatch(cSub, sId) || cSub === sId.toLowerCase());
        if (!matches) return false;
      }

      // 3. Batch check
      if (selectedBatches.length > 0) {
        const cBatch = (c.batch || '').trim().toLowerCase();
        const matches = selectedBatches.some(b => b.toLowerCase() === cBatch);
        if (!matches) return false;
      }

      return true;
    });
  }, [publishedChapters, selectedLanguage, selectedSubjects, selectedBatches]);

  // Scoped Completion Metrics
  const enrolledCompletedCount = useMemo(() => {
    return enrolledChapters.filter(c => progress.completedChapters[getChapterKey(c)]).length;
  }, [enrolledChapters, progress.completedChapters]);

  const enrolledTotalCount = useMemo(() => {
    return enrolledChapters.length;
  }, [enrolledChapters]);

  const enrolledPercentage = useMemo(() => {
    if (!enrolledTotalCount) return 0;
    const pct = Math.round((enrolledCompletedCount / enrolledTotalCount) * 100);
    return Math.min(100, Math.max(0, pct));
  }, [enrolledCompletedCount, enrolledTotalCount]);

  // Subject-wise progress computation for the student's enrolled subjects
  const subjectProgress = useMemo(() => {
    const map = {};

    enrolledChapters.forEach(c => {
      const subKey = (c.subject || 'general').toLowerCase();
      const langKey = (c.language || c.lang || selectedLanguage).toLowerCase();
      const key = `${langKey}__${subKey}`;

      if (!map[key]) {
        const subObj = (masterData?.subjects || []).find(
          s => (s.id || '').toLowerCase() === subKey && isLanguageMatch(s.language, langKey)
        ) || (masterData?.subjects || []).find(s => (s.id || '').toLowerCase() === subKey);

        const langObj = (masterData?.languages || []).find(
          l => (l.id || '').toLowerCase() === langKey
        );

        map[key] = {
          key,
          subjectId: subKey,
          subjectName: subObj?.name || c.subject || 'General',
          languageName: langObj?.name || capitalize(c.language) || capitalize(selectedLanguage),
          total: 0,
          completed: 0
        };
      }

      map[key].total += 1;
      if (progress.completedChapters[getChapterKey(c)]) {
        map[key].completed += 1;
      }
    });

    return Object.values(map).map(item => ({
      ...item,
      percentage: item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0
    }));
  }, [enrolledChapters, progress.completedChapters, masterData, selectedLanguage]);

  // Last read chapter analysis
  const lastReadChapterObj = useMemo(() => {
    if (!progress.lastRead) return null;
    const match = publishedChapters.find(c => getChapterKey(c) === progress.lastRead.key) || null;
    return match || progress.lastRead;
  }, [progress.lastRead, publishedChapters]);

  const isLastReadInStream = useMemo(() => {
    if (!lastReadChapterObj) return false;
    const lLang = (lastReadChapterObj.language || lastReadChapterObj.lang || '').trim().toLowerCase();
    return isLanguageMatch(lLang, selectedLanguage);
  }, [lastReadChapterObj, selectedLanguage]);

  // First uncompleted lesson in enrolled stream (for quick jump)
  const nextUpChapter = useMemo(() => {
    return enrolledChapters.find(c => !progress.completedChapters[getChapterKey(c)]) || enrolledChapters[0] || null;
  }, [enrolledChapters, progress.completedChapters]);

  // Bookmarks filtered by stream
  const displayedBookmarks = useMemo(() => {
    const list = progress.bookmarks || [];
    if (!filterBookmarksToStream) return list;
    return list.filter(bm => {
      const bmLang = (bm.language || '').trim().toLowerCase();
      if (!isLanguageMatch(bmLang, selectedLanguage)) return false;
      if (selectedSubjects.length > 0) {
        const bmSub = (bm.subject || '').trim().toLowerCase();
        const matches = selectedSubjects.some(sId => isSubjectMatch(bmSub, sId) || bmSub === sId.toLowerCase());
        if (!matches) return false;
      }
      return true;
    });
  }, [progress.bookmarks, filterBookmarksToStream, selectedLanguage, selectedSubjects]);

  const handleSaveName = (e) => {
    e.preventDefault();
    const clean = nameInput.trim() || 'Learner';
    const updated = { ...progress, studentName: clean };
    saveProgressData(updated);
    setProgress(updated);
    setEditingName(false);
    showToast(`Name updated to "${clean}".`);
  };

  const handleExport = () => {
    exportProgressBackup();
    showToast('Backup downloaded successfully! Keep this file safe.');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = importProgressBackup(event.target.result);
      if (result.success) {
        setProgress(getProgressData());
        showToast(result.message, 'success');
      } else {
        showToast(result.message, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetConfirm = () => {
    resetAllProgress();
    setProgress(getProgressData());
    setResetModalOpen(false);
    showToast('Study progress reset to fresh state.');
  };

  const handleResumeChapter = () => {
    if (lastReadChapterObj && isLastReadInStream && onOpenChapter) {
      onOpenChapter(lastReadChapterObj);
    } else if (nextUpChapter && onOpenChapter) {
      onOpenChapter(nextUpChapter);
    } else if (onOpenLibrary) {
      onOpenLibrary();
    }
  };

  return (
    <div className="dashboard-container">
      {/* Toast Notification */}
      {feedback && (
        <div className={`dashboard-toast ${feedback.type}`}>
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Hidden File Input for Backup Import */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Top Header */}
      <header className="dashboard-header">
        <div className="dashboard-header-left">
          {onOpenMenu && (
            <button
              type="button"
              className="dashboard-icon-btn"
              onClick={onOpenMenu}
              aria-label="Open navigation menu"
              title="Menu"
            >
              <Menu size={20} />
            </button>
          )}
          {onGoHome && (
            <button
              type="button"
              className="dashboard-icon-btn"
              onClick={onGoHome}
              aria-label="Go to Home"
              title="Home"
            >
              <Home size={19} />
            </button>
          )}
          <div>
            <h1 className="dashboard-title">Dashboard</h1>
            <p className="dashboard-subtitle">Personalized study progress, streak & curriculum mastery</p>
          </div>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            className="dashboard-action-btn secondary"
            onClick={() => fileInputRef.current?.click()}
            title="Restore progress from a saved JSON file"
          >
            <Upload size={15} />
            <span>Restore Backup</span>
          </button>
          <button
            type="button"
            className="dashboard-action-btn primary"
            onClick={handleExport}
            title="Download your study progress JSON file"
          >
            <Download size={15} />
            <span>Export Progress</span>
          </button>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="dashboard-content">
        {/* Welcome & Student Profile Greeting */}
        <div className="dashboard-welcome-card">
          <div className="welcome-glow-orb" />
          <div className="welcome-content">
            <div className="welcome-badge">
              <Sparkles size={14} style={{ color: '#fbbf24' }} />
              {studentUser ? (
                <span>Verified Student: {studentUser.full_name || studentUser.first_name} • Batch {studentUser.batch_name || studentUser.batch || 'General'}</span>
              ) : (
                <span>Zero-Login Local Progress • 100% Private</span>
              )}
            </div>

            <div className="welcome-headline">
              {editingName ? (
                <form onSubmit={handleSaveName} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    type="text"
                    className="dashboard-name-input"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    maxLength={30}
                    autoFocus
                  />
                  <button type="submit" className="btn-primary" style={{ padding: '4px 12px', fontSize: '0.85rem' }}>
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '4px 12px', fontSize: '0.85rem' }}
                    onClick={() => setEditingName(false)}
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <h2 className="welcome-name">
                  Welcome back, <span>{displayName}</span>!
                  {!studentUser && (
                    <button
                      type="button"
                      className="edit-name-btn"
                      onClick={() => setEditingName(true)}
                      title="Change your display name"
                    >
                      ✎ Edit Name
                    </button>
                  )}
                </h2>
              )}
              <p className="welcome-quote">
                "Learning in your preferred language brings true clarity. Keep expanding your knowledge daily!"
              </p>
            </div>
          </div>
        </div>

        {/* 🎓 Uniform & Collapsible Filter Bar (Matches Notes & Videos) */}
        {!isFilterExpanded ? (
          /* ULTRA-COMPACT 1-LINE SPACE-SAVING FILTER BAR */
          <div className="compact-filter-bar" style={{ marginBottom: '1.75rem' }}>
            <div
              className="compact-filter-summary"
              onClick={() => setIsFilterExpanded(true)}
              title="Click to customize Language, Subjects, or Batches"
            >
              <div className="compact-filter-tags">
                <span className="compact-tag-item">
                  <span>{selectedLangName} Medium</span>
                </span>
                <span className="compact-tag-dot">•</span>
                <span className="compact-tag-item">
                  <span>{selectedSubjects.length === 0 ? 'All Subjects' : `${selectedSubjects.length} Subject${selectedSubjects.length > 1 ? 's' : ''}`}</span>
                </span>
                <span className="compact-tag-dot">•</span>
                <span className="compact-tag-item">
                  <span>{selectedBatches.length === 0 ? 'All Batches' : `${selectedBatches.length} Batch${selectedBatches.length > 1 ? 'es' : ''}`}</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              className="btn-compact-icon-change"
              onClick={() => setIsFilterExpanded(true)}
              title="Change Stream Filters (Language, Subjects, Batches)"
              aria-label="Change Filters"
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>
        ) : (
          /* EXPANDED FULL 3-STEP STEPPER CHIPS */
          <div className="library-filters expanded" style={{ marginBottom: '2rem' }}>
            <div className="filters-expanded-header">
              <div className="filters-expanded-title">
                <SlidersHorizontal size={15} color="#1a73e8" />
                <span>Select Learning Stream & Enrolled Courses</span>
              </div>
              <button
                type="button"
                className="btn-filter-done"
                onClick={() => setIsFilterExpanded(false)}
                title="Done & Collapse"
              >
                <Check size={14} strokeWidth={2.5} />
                <span>Done</span>
              </button>
            </div>

            {/* Step 1: Language */}
            <div className="filter-group">
              <div className="filter-label">
                <span className="step-num completed">
                  <Check size={13} strokeWidth={3} />
                </span>
                <span className="filter-title-text">Study Medium / Language</span>
                <span className="filter-selected-badge">{selectedLangName}</span>
              </div>
              <div className="selection-chips">
                {availableLanguages.map(l => {
                  const isSelected = selectedLanguage === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      className={`select-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => handleSelectLanguage(l.id)}
                    >
                      <Globe size={15} className="chip-icon" />
                      <span>{l.name}</span>
                      {isSelected && <span className="chip-check-dot">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Enrolled Subjects (Multi-Select) */}
            <div className="filter-group">
              <div className="filter-label">
                <span className="step-num completed">
                  <Check size={13} strokeWidth={3} />
                </span>
                <span className="filter-title-text">
                  Enrolled Subjects ({selectedSubjects.length === 0 ? availableSubjects.length : selectedSubjects.length}/{availableSubjects.length})
                </span>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="stream-action-link"
                    onClick={handleSelectAllSubjects}
                    title="Select all available subjects"
                  >
                    All Subjects
                  </button>
                </div>
              </div>
              <div className="selection-chips">
                {availableSubjects.map(sub => {
                  const isSelected = selectedSubjects.length === 0 || selectedSubjects.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      className={`select-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => handleToggleSubject(sub.id)}
                      title={`Toggle ${sub.name}`}
                    >
                      <BookOpen size={15} className="chip-icon" />
                      <span>{sub.name}</span>
                      <span className="chip-count" style={{ marginLeft: 4 }}>{sub.count}</span>
                      {isSelected && <span className="chip-check-dot">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Enrolled Batches (Multi-Select) */}
            {availableBatches.length > 0 && (
              <div className="filter-group">
                <div className="filter-label">
                  <span className="step-num completed">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span className="filter-title-text">
                    Enrolled Batches ({selectedBatches.length === 0 ? availableBatches.length : selectedBatches.length}/{availableBatches.length})
                  </span>
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="stream-action-link"
                      onClick={handleSelectAllBatches}
                      title="Select all active batches"
                    >
                      All Batches
                    </button>
                  </div>
                </div>
                <div className="selection-chips">
                  {availableBatches.map(b => {
                    const isSelected = selectedBatches.length === 0 || selectedBatches.some(id => id.toLowerCase() === b.id.toLowerCase());
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`select-chip ${isSelected ? 'active' : ''}`}
                        onClick={() => handleToggleBatch(b.id)}
                        title={`Toggle Batch ${b.name}`}
                      >
                        <Calendar size={15} className="chip-icon" />
                        <span>{b.name}</span>
                        <span className="chip-count" style={{ marginLeft: 4 }}>{b.count}</span>
                        {isSelected && <span className="chip-check-dot">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4 Core Stat Cards Grid (Scoped to Student's Enrolled Stream) */}
        <div className="dashboard-stats-grid">
          {/* 1. Daily Study Streak */}
          <div className="stat-card streak-card">
            <div className="stat-card-icon streak">
              <Flame size={24} />
            </div>
            <div className="stat-card-info">
              <div className="stat-card-label">Study Streak</div>
              <div className="stat-card-val">
                {progress.streak?.currentStreak || 1} <span className="unit">Days</span>
              </div>
              <div className="stat-card-sub">
                Best streak: {progress.streak?.longestStreak || 1} days 🔥
              </div>
            </div>
          </div>

          {/* 2. Lessons Completed (Scoped to Enrolled Stream) */}
          <div className="stat-card lessons-card">
            <div className="stat-card-icon lessons">
              <BookCheck size={24} />
            </div>
            <div className="stat-card-info">
              <div className="stat-card-label">Completed Lessons</div>
              <div className="stat-card-val">
                {enrolledCompletedCount} <span className="unit">/ {enrolledTotalCount}</span>
              </div>
              <div className="stat-card-sub">
                {enrolledPercentage}% of your {selectedLangName} curriculum complete
              </div>
            </div>
          </div>

          {/* 3. Study Time */}
          <div className="stat-card time-card">
            <div className="stat-card-icon time">
              <Clock size={24} />
            </div>
            <div className="stat-card-info">
              <div className="stat-card-label">Total Time Spent</div>
              <div className="stat-card-val">
                {formatStudyTime(progress.studyTimeSeconds || 0)}
              </div>
              <div className="stat-card-sub">
                Active reading & practice time
              </div>
            </div>
          </div>

          {/* 4. Saved Bookmarks */}
          <div className="stat-card bookmarks-card">
            <div className="stat-card-icon bookmarks">
              <Bookmark size={24} />
            </div>
            <div className="stat-card-info">
              <div className="stat-card-label">Saved Bookmarks</div>
              <div className="stat-card-val">
                {displayedBookmarks.length} <span className="unit">Notes</span>
              </div>
              <div className="stat-card-sub">
                {selectedLangName} study points & highlights
              </div>
            </div>
          </div>
        </div>

        {/* Continue Learning / Last Read Section */}
        <section className="dashboard-section">
          <div className="section-header">
            <h3 className="section-title">
              <BookOpen size={18} style={{ color: 'var(--accent-color)' }} />
              <span>Continue Learning</span>
            </h3>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              {onOpenVideos && (
                <button type="button" className="section-link-btn" onClick={onOpenVideos}>
                  <span>Watch Videos</span>
                  <ChevronRight size={15} />
                </button>
              )}
              {onOpenLibrary && (
                <button type="button" className="section-link-btn" onClick={onOpenLibrary}>
                  <span>Study Notes</span>
                  <ChevronRight size={15} />
                </button>
              )}
            </div>
          </div>

          {lastReadChapterObj && isLastReadInStream ? (
            <div className="resume-card" onClick={handleResumeChapter}>
              <div className="resume-card-body">
                <div className="resume-badge">
                  <span>Last Studied Lesson</span>
                </div>
                <h4 className="resume-title">
                  {lastReadChapterObj.chapter && `[${lastReadChapterObj.chapter}] `}
                  {lastReadChapterObj.title || 'Lesson Overview'}
                </h4>
                <div className="resume-meta">
                  <span className="resume-meta-tag">{capitalize(lastReadChapterObj.language || selectedLanguage)}</span>
                  <span className="resume-meta-tag">{capitalize(lastReadChapterObj.subject || 'Subject')}</span>
                  {lastReadChapterObj.batch && (
                    <span className="resume-meta-tag">Batch {lastReadChapterObj.batch}</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="resume-play-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleResumeChapter();
                }}
              >
                <span>Resume Reading</span>
                <ArrowRight size={16} />
              </button>
            </div>
          ) : nextUpChapter ? (
            <div className="resume-card" onClick={handleResumeChapter}>
              <div className="resume-card-body">
                <div className="resume-badge" style={{ background: 'rgba(14, 165, 233, 0.15)', color: '#0ea5e9' }}>
                  <span>Next Lesson in {selectedLangName}</span>
                </div>
                <h4 className="resume-title">
                  {nextUpChapter.chapter && `[${nextUpChapter.chapter}] `}
                  {nextUpChapter.title || 'Lesson Overview'}
                </h4>
                <div className="resume-meta">
                  <span className="resume-meta-tag">{capitalize(nextUpChapter.language || selectedLanguage)}</span>
                  <span className="resume-meta-tag">{capitalize(nextUpChapter.subject || 'Subject')}</span>
                  {nextUpChapter.batch && (
                    <span className="resume-meta-tag">Batch {nextUpChapter.batch}</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="resume-play-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleResumeChapter();
                }}
              >
                <span>Start Lesson</span>
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="empty-state-box">
              <BookOpen size={36} style={{ color: 'var(--text-muted)', opacity: 0.6 }} />
              <h4>No Lessons in Current Stream</h4>
              <p>Please check your selected language and enrolled subjects above.</p>
              {onOpenLibrary && (
                <button type="button" className="btn-primary" style={{ marginTop: '0.75rem' }} onClick={onOpenLibrary}>
                  Browse Study Notes
                </button>
              )}
            </div>
          )}
        </section>

        {/* Subject-Wise Progress & Mastery (Filtered to Enrolled Subjects) */}
        <section className="dashboard-section">
          <div className="section-header">
            <h3 className="section-title">
              <Award size={18} style={{ color: '#0ea5e9' }} />
              <span>{selectedLangName} Subject Mastery</span>
            </h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {subjectProgress.length} Enrolled Subject{subjectProgress.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="subject-progress-grid">
            {subjectProgress.length > 0 ? (
              subjectProgress.map(sub => (
                <div key={sub.key} className="subject-progress-card">
                  <div className="subject-card-top">
                    <div>
                      <h4 className="subject-name">{sub.subjectName}</h4>
                      <span className="subject-lang">{sub.languageName}</span>
                    </div>
                    <div className="subject-percentage">
                      {sub.percentage}%
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${sub.percentage}%` }}
                    />
                  </div>

                  <div className="subject-card-footer">
                    <span>{sub.completed} of {sub.total} lessons complete</span>
                    {sub.percentage === 100 && (
                      <span className="completed-tag">
                        <CheckCircle2 size={13} /> Completed
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state-box" style={{ gridColumn: '1 / -1' }}>
                <p>No enrolled subjects selected. Use the selector above to select subjects.</p>
              </div>
            )}
          </div>
        </section>

        {/* Saved Bookmarks & Quick Notes */}
        <section className="dashboard-section">
          <div className="section-header">
            <h3 className="section-title">
              <Bookmark size={18} style={{ color: '#ec4899' }} />
              <span>Saved Bookmarks & Quick Notes</span>
            </h3>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                type="button"
                className={`stream-pill ${filterBookmarksToStream ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                onClick={() => setFilterBookmarksToStream(!filterBookmarksToStream)}
                title="Toggle filtering bookmarks by selected stream"
              >
                <Filter size={12} />
                <span>{filterBookmarksToStream ? `${selectedLangName} Only` : 'All Bookmarks'}</span>
              </button>
            </div>
          </div>

          {displayedBookmarks.length > 0 ? (
            <div className="bookmarks-list">
              {displayedBookmarks.map(bm => (
                <div key={bm.id} className="bookmark-item">
                  <div className="bookmark-main">
                    <div className="bookmark-title">
                      <strong>[{bm.chapterCode || 'Note'}]</strong> {bm.title}
                    </div>
                    {bm.note && <div className="bookmark-note">{bm.note}</div>}
                    <div className="bookmark-meta">
                      <span>{capitalize(bm.language)}</span> • <span>{capitalize(bm.subject)}</span>
                      {bm.createdAt && (
                        <span> • {new Date(bm.createdAt).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  <div className="bookmark-actions">
                    <button
                      type="button"
                      className="bookmark-delete-btn"
                      onClick={() => {
                        removeBookmark(bm.id);
                        showToast('Bookmark removed.');
                      }}
                      title="Remove bookmark"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state-box">
              <Bookmark size={32} style={{ color: 'var(--text-muted)', opacity: 0.5 }} />
              <h4>No Bookmarks for {selectedLangName}</h4>
              <p>While studying any chapter, you can bookmark key points and shlokas for instant revision here.</p>
            </div>
          )}
        </section>

        {/* Data Portability, Backup & Reset Hub */}
        <section className="dashboard-section portability-section">
          <div className="portability-card">
            <div className="portability-info">
              <div className="portability-badge">
                <ShieldCheck size={14} style={{ color: 'var(--success-color)' }} />
                <span>Zero Server Storage • Pure Privacy</span>
              </div>
              <h4 className="portability-title">Data Backup & Device Migration</h4>
              <p className="portability-desc">
                Your study streak, enrolled subjects, completed lessons, and bookmarks are saved securely in your browser's local storage.
                Switching phones or computers? Simply download your progress file and restore it on any device.
              </p>
            </div>

            <div className="portability-buttons">
              <button
                type="button"
                className="btn-primary"
                onClick={handleExport}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <Download size={16} />
                <span>Export Progress (JSON)</span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileInputRef.current?.click()}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <Upload size={16} />
                <span>Restore Backup (JSON)</span>
              </button>

              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => setResetModalOpen(true)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', padding: '0.45rem 0.85rem' }}
                title="Reset all local progress"
              >
                <RotateCcw size={14} />
                <span>Reset Data</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Confirmation Modal for Reset */}
      <ConfirmModal
        isOpen={resetModalOpen}
        title="Reset Study Progress?"
        message="Are you sure you want to reset your local study streak, completed chapters, and bookmarks? This action cannot be undone unless you have a previously exported JSON backup."
        confirmText="Yes, Reset Data"
        onConfirm={handleResetConfirm}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
}

