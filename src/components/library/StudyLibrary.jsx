import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, Upload, RefreshCw, Home, Search, X, 
  Check, Globe, GraduationCap, Calendar, SlidersHorizontal, ChevronDown, Video, Menu 
} from 'lucide-react';
import { ChapterCard } from './ChapterCard';
import { VideoModal } from '../common/VideoModal';
import { ExternalLinksModal } from '../common/ExternalLinksModal';
import { YoutubeIcon } from '../common/YoutubeIcon';
import { getChapterExternalLinks, isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';
import { isBatchActive } from '../../utils/batchUtils';

export function StudyLibrary({ 
  chapters, 
  masterData,
  loading, 
  error, 
  onOpenChapter, 
  onOpenSample, 
  onUploadFile, 
  onLoadUrl, 
  onOpenAdmin, 
  onRefresh, 
  onGoHome, 
  onOpenVideos,
  onOpenLive,
  onSearchTranscript,
  onOpenMenu,
  onTriggerUpdatePreview 
}) {
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    try {
      return localStorage.getItem('epata_notes_pref_configured') === 'true'
        ? (localStorage.getItem('epata_notes_pref_lang') || '')
        : '';
    } catch { return ''; }
  });
  const [selectedSubject, setSelectedSubject] = useState(() => {
    try {
      return localStorage.getItem('epata_notes_pref_configured') === 'true'
        ? (localStorage.getItem('epata_notes_pref_subject') || '')
        : '';
    } catch { return ''; }
  });
  const [selectedBatch, setSelectedBatch] = useState(() => {
    try {
      return localStorage.getItem('epata_notes_pref_configured') === 'true'
        ? (localStorage.getItem('epata_notes_pref_batch') || '')
        : '';
    } catch { return ''; }
  });
  const [isFilterExpanded, setIsFilterExpanded] = useState(() => {
    try {
      return localStorage.getItem('epata_notes_pref_configured') !== 'true';
    } catch { return true; }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [activeVideoChapter, setActiveVideoChapter] = useState(null);
  const [activeResourceChapter, setActiveResourceChapter] = useState(null);

  const capitalize = (str) => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  // Only published / ON chapters participate in the student library
  const publishedChapters = useMemo(() => {
    return (chapters || []).filter(c => {
      const st = (c.status || '').trim().toUpperCase();
      return st === 'ON' || st === 'PUBLISHED' || st === 'ACTIVE';
    });
  }, [chapters]);

  const videoChaptersCount = useMemo(() => {
    return publishedChapters.filter(c => Boolean((c.video_url || c.youtube_url || '').trim())).length;
  }, [publishedChapters]);

  // Universal Instant Search across all published chapters
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    return publishedChapters.filter(c => {
      const chapterCode = (c.chapter || '').toLowerCase();
      const title = (c.title || '').toLowerCase();
      const subject = (c.subject || '').toLowerCase();
      const language = (c.language || c.lang || '').toLowerCase();
      const batch = (c.batch || '').toLowerCase();
      const topic = (c.topic || '').toLowerCase();
      const subTopic = (c.sub_topic || '').toLowerCase();
      return chapterCode.includes(q) || title.includes(q) || subject.includes(q) || language.includes(q) || batch.includes(q) || topic.includes(q) || subTopic.includes(q);
    });
  }, [publishedChapters, searchQuery]);

  // Unique Languages (from Master Data + Chapters)
  const languages = useMemo(() => {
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
    return Array.from(set).filter(Boolean);
  }, [masterData, publishedChapters]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_notes_pref_configured') === 'true') {
        const storedLang = localStorage.getItem('epata_notes_pref_lang');
        if (storedLang && languages.some(l => l.toLowerCase() === storedLang.toLowerCase())) {
          if (!selectedLanguage) setSelectedLanguage(storedLang);
        }
      }
    } catch {}
  }, [languages, selectedLanguage]);

  // Unique Subjects (from Master Data matching language + Chapters)
  const subjects = useMemo(() => {
    if (!selectedLanguage) return [];
    const set = new Set();
    if (masterData?.subjects?.length) {
      masterData.subjects.forEach(s => {
        const isActive = (s.status || 'active').toLowerCase() !== 'inactive';
        if (isActive && isLanguageMatch(s.language, selectedLanguage)) {
          set.add((s.id || s.name || '').trim().toLowerCase());
        }
      });
    }
    publishedChapters
      .filter(c => (c.language || c.lang || '').trim().toLowerCase() === selectedLanguage)
      .forEach(c => {
        const s = (c.subject || '').trim().toLowerCase();
        if (s) set.add(s);
      });
    return Array.from(set).filter(Boolean);
  }, [masterData, publishedChapters, selectedLanguage]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_notes_pref_configured') === 'true' && selectedLanguage) {
        const storedSub = localStorage.getItem('epata_notes_pref_subject');
        if (storedSub && (storedSub.toLowerCase() === 'all' || subjects.some(s => s.toLowerCase() === storedSub.toLowerCase()))) {
          if (!selectedSubject) setSelectedSubject(storedSub);
        }
      }
    } catch {}
  }, [subjects, selectedLanguage, selectedSubject]);

  // Unique Batches (from Master Data matching subject + Chapters)
  const batches = useMemo(() => {
    if (!selectedLanguage || !selectedSubject) return [];
    const set = new Set();
    const curLang = (selectedLanguage || '').toLowerCase();
    const curSub = (selectedSubject || '').toLowerCase();

    if (masterData?.batches?.length) {
      masterData.batches.forEach(b => {
        if (!isBatchActive(b)) return;
        const langMatch = isLanguageMatch(b.language, curLang);
        const subMatch = curSub === 'all' || isSubjectMatch(b.subject, curSub);

        const isUsedInChapters = publishedChapters.some(c => 
          (c.language || c.lang || '').trim().toLowerCase() === curLang &&
          (curSub === 'all' || (c.subject || '').trim().toLowerCase() === curSub) &&
          (c.batch || '').trim().toLowerCase() === (b.name || b.id || '').trim().toLowerCase()
        );

        if ((subMatch && langMatch) || isUsedInChapters) {
          set.add((b.name || b.id || '').trim());
        }
      });
    }

    publishedChapters
      .filter(c => (c.language || c.lang || '').trim().toLowerCase() === curLang &&
                   (curSub === 'all' || (c.subject || '').trim().toLowerCase() === curSub))
      .forEach(c => {
        const b = (c.batch || '').trim();
        if (!b) return;
        const masterBatch = (masterData?.batches || []).find(mb => (mb.name || mb.id || '').trim().toLowerCase() === b.toLowerCase());
        if (masterBatch && !isBatchActive(masterBatch)) return;
        set.add(b);
      });

    return Array.from(set).filter(Boolean);
  }, [masterData, publishedChapters, selectedLanguage, selectedSubject]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_notes_pref_configured') === 'true' && selectedLanguage && selectedSubject) {
        const storedBatch = localStorage.getItem('epata_notes_pref_batch');
        if (storedBatch && (storedBatch.toLowerCase() === 'all' || batches.some(b => b.toLowerCase() === storedBatch.toLowerCase()))) {
          if (!selectedBatch) setSelectedBatch(storedBatch);
        }
      }
    } catch {}
  }, [batches, selectedLanguage, selectedSubject, selectedBatch]);

  // Filtered Chapters in exact row sequence
  const currentChapters = useMemo(() => {
    if (!selectedLanguage || !selectedSubject || !selectedBatch) return [];
    const curLang = selectedLanguage.toLowerCase().trim();
    const curSub = selectedSubject.toLowerCase().trim();
    const curBatch = selectedBatch.toLowerCase().trim();

    return publishedChapters.filter(c => {
      const cLang = (c.language || c.lang || '').trim().toLowerCase();
      const cSub = (c.subject || '').trim().toLowerCase();
      const cBatch = (c.batch || '').trim().toLowerCase();

      const langMatch = cLang === curLang;
      const subMatch = curSub === 'all' || cSub === curSub;
      const batchMatch = curBatch === 'all' || cBatch === curBatch;

      return langMatch && subMatch && batchMatch;
    });
  }, [publishedChapters, selectedLanguage, selectedSubject, selectedBatch]);

  const [resourceFilter, setResourceFilter] = useState('all');
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [selectedSubTopic, setSelectedSubTopic] = useState('all');

  // Available Topics for the currently active batch (ordered by masterData sort_order)
  const availableTopics = useMemo(() => {
    const set = new Set();
    currentChapters.forEach(c => {
      const t = (c.topic || '').trim();
      if (t) set.add(t);
    });
    const topicList = Array.from(set);
    const orderMap = new Map();
    (masterData?.topics || []).forEach((t, idx) => {
      const ord = t.sort_order !== undefined && t.sort_order !== null ? t.sort_order : idx;
      if (t.name) orderMap.set(t.name.toLowerCase(), ord);
      if (t.id) orderMap.set(t.id.toLowerCase(), ord);
    });
    return topicList.sort((a, b) => {
      const ordA = orderMap.has(a.toLowerCase()) ? orderMap.get(a.toLowerCase()) : 9999;
      const ordB = orderMap.has(b.toLowerCase()) ? orderMap.get(b.toLowerCase()) : 9999;
      if (ordA !== ordB) return ordA - ordB;
      return a.localeCompare(b);
    });
  }, [currentChapters, masterData]);

  // Available Sub-Topics for selected Topic in the active batch (ordered by masterData sort_order)
  const availableSubTopics = useMemo(() => {
    if (selectedTopic === 'all') return [];
    const set = new Set();
    currentChapters
      .filter(c => (c.topic || '').trim().toLowerCase() === selectedTopic.toLowerCase())
      .forEach(c => {
        const st = (c.sub_topic || '').trim();
        if (st) set.add(st);
      });
    const subTopicList = Array.from(set);
    const orderMap = new Map();
    (masterData?.sub_topics || []).forEach((st, idx) => {
      const parent = (st.topic_id || '').toLowerCase();
      if (parent === selectedTopic.toLowerCase()) {
        const ord = st.sort_order !== undefined && st.sort_order !== null ? st.sort_order : idx;
        if (st.name) orderMap.set(st.name.toLowerCase(), ord);
        if (st.id) orderMap.set(st.id.toLowerCase(), ord);
      }
    });
    return subTopicList.sort((a, b) => {
      const ordA = orderMap.has(a.toLowerCase()) ? orderMap.get(a.toLowerCase()) : 9999;
      const ordB = orderMap.has(b.toLowerCase()) ? orderMap.get(b.toLowerCase()) : 9999;
      if (ordA !== ordB) return ordA - ordB;
      return a.localeCompare(b);
    });
  }, [currentChapters, selectedTopic, masterData]);

  const resourceStats = useMemo(() => {
    let videoCount = 0;
    let pdfCount = 0;
    let docxCount = 0;
    let webCount = 0;

    currentChapters.forEach(c => {
      const isDocx = Boolean((c.docx_url || c.url || c.doc_url || '').trim()) && !(c.docx_url || c.url || '').toLowerCase().endsWith('.pdf');
      const hasVid = Boolean((c.video_url || c.youtube_url || '').trim());
      const links = getChapterExternalLinks(c);
      const hasPdf = links.some(l => l.isPdf);
      const hasWeb = links.some(l => !l.isPdf);

      if (isDocx) docxCount++;
      if (hasVid) videoCount++;
      if (hasPdf) pdfCount++;
      if (hasWeb) webCount++;
    });

    return {
      all: currentChapters.length,
      video: videoCount,
      pdf: pdfCount,
      docx: docxCount,
      web: webCount
    };
  }, [currentChapters]);

  const displayedChapters = useMemo(() => {
    return currentChapters.filter(c => {
      // 1. Resource filter
      const isDocx = Boolean((c.docx_url || c.url || c.doc_url || '').trim()) && !(c.docx_url || c.url || '').toLowerCase().endsWith('.pdf');
      const hasVid = Boolean((c.video_url || c.youtube_url || '').trim());
      const links = getChapterExternalLinks(c);
      const hasPdf = links.some(l => l.isPdf);
      const hasWeb = links.some(l => !l.isPdf);

      let resourceMatch = true;
      if (resourceFilter === 'video') resourceMatch = hasVid;
      else if (resourceFilter === 'pdf') resourceMatch = hasPdf;
      else if (resourceFilter === 'docx') resourceMatch = isDocx;
      else if (resourceFilter === 'web') resourceMatch = hasWeb;

      if (!resourceMatch) return false;

      // 2. Topic & Sub-Topic filter
      if (selectedTopic !== 'all') {
        const curTop = (c.topic || '').trim().toLowerCase();
        if (curTop !== selectedTopic.toLowerCase()) return false;
      }

      if (selectedSubTopic !== 'all') {
        const curSubTop = (c.sub_topic || '').trim().toLowerCase();
        if (curSubTop !== selectedSubTopic.toLowerCase()) return false;
      }

      return true;
    });
  }, [currentChapters, resourceFilter, selectedTopic, selectedSubTopic]);

  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    setSelectedSubject('');
    setSelectedBatch('');
    setSelectedTopic('all');
    setSelectedSubTopic('all');
  };

  const handleSubjectChange = (subj) => {
    setSelectedSubject(subj);
    setSelectedBatch('');
    setSelectedTopic('all');
    setSelectedSubTopic('all');
  };

  const handleBatchChange = (batch) => {
    setSelectedBatch(batch);
    setSelectedTopic('all');
    setSelectedSubTopic('all');
  };

  const handleDoneFilters = () => {
    if (!selectedLanguage || !selectedSubject || !selectedBatch) return;
    try {
      localStorage.setItem('epata_notes_pref_configured', 'true');
      localStorage.setItem('epata_notes_pref_lang', selectedLanguage);
      localStorage.setItem('epata_notes_pref_subject', selectedSubject);
      localStorage.setItem('epata_notes_pref_batch', selectedBatch);
    } catch {}
    setIsFilterExpanded(false);
  };

  const handleUrlSubmit = (e) => {
    e.preventDefault();
    if (urlInput.trim()) {
      onLoadUrl(urlInput.trim());
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      onUploadFile(file);
    }
  };

  if (loading && chapters.length === 0) {
    return (
      <div className="library-screen">
        <div className="library-card" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <div className="spinner" style={{ margin: '0 auto 1.5rem', width: 40, height: 40 }}></div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)' }}>Loading Study Library...</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.5rem' }}>Fetching courses and chapters</p>
        </div>
      </div>
    );
  }

  if (error && chapters.length === 0) {
    return (
      <div className="library-screen">
        <div className="library-card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--danger-color)', marginBottom: '0.5rem' }}>Unable to load Study Library</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>{error}</p>
          <button className="btn-primary" onClick={onRefresh}>
            <RefreshCw size={16} style={{ marginRight: 6 }} />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  const getLanguageName = (id) => {
    const found = masterData?.languages?.find(l => (l.id || '').toLowerCase() === (id || '').toLowerCase());
    return found ? found.name : capitalize(id);
  };

  const getSubjectName = (id) => {
    if (!id) return '';
    if (id.toLowerCase() === 'all') return 'ALL';
    const found = masterData?.subjects?.find(s => (s.id || '').toLowerCase() === (id || '').toLowerCase());
    return found ? found.name : capitalize(id);
  };

  const getBatchName = (id) => {
    if (!id) return '';
    if (id.toLowerCase() === 'all') return 'ALL';
    const found = masterData?.batches?.find(b => (b.name || b.id || '').toLowerCase() === (id || '').toLowerCase());
    return found ? found.name : id;
  };

  return (
    <div className="library-screen">
      <div className="library-card">
        {/* Header Branding */}
        <div className="library-header">
          <div className="library-icon">
            <BookOpen size={30} />
          </div>
          <h1 className="library-title">e-PATA Notes</h1>
          <p className="library-subtitle">Select your language, subject, and batch to browse study notes.</p>
        </div>

        {/* Universal Instant Search Bar */}
        <div className="library-search-wrapper">
          <div className="library-search-box">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              className="library-search-input"
              placeholder="Search chapters, topics, subjects, slokas across all courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="library-search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Clear Search"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* SEARCH RESULTS VIEW */}
        {searchResults !== null ? (
          <div className="library-chapters-section" style={{ marginTop: '0.5rem' }}>
            <div className="chapters-section-header">
              <h2 className="chapters-section-title">
                Search Results for "{searchQuery}"
              </h2>
              <span className="chapters-count-badge">
                {searchResults.length} {searchResults.length === 1 ? 'Match' : 'Matches'}
              </span>
            </div>

            {searchResults.length > 0 ? (
              <div className="chapter-cards-grid">
                {searchResults.map((chap) => (
                  <ChapterCard
                    key={`${chap.chapter}_${chap.language}_${chap.subject}_${chap.batch}`}
                    chapter={chap}
                    language={chap.language || chap.lang}
                    subject={chap.subject}
                    batch={chap.batch}
                    onRead={onOpenChapter}
                    onPlayVideo={(c) => setActiveVideoChapter(c)}
                    onOpenResources={(c) => setActiveResourceChapter(c)}
                    onSearchTranscript={onSearchTranscript}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state-card" style={{ padding: '2.5rem 1rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                  No chapters or topics found matching "<strong>{searchQuery}</strong>"
                </p>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  style={{ marginTop: '1rem' }} 
                  onClick={() => setSearchQuery('')}
                >
                  Clear Search & View All
                </button>
              </div>
            )}
          </div>
        ) : (
          /* STANDARD CASCADING SELECTION VIEW (Compact Summary / Expandable Stepper) */
          <>
            {!isFilterExpanded && selectedLanguage && selectedSubject && selectedBatch ? (
              /* ULTRA-COMPACT 1-LINE SPACE-SAVING FILTER BAR */
              <div className="compact-filter-bar">
                <div 
                  className="compact-filter-summary" 
                  onClick={() => setIsFilterExpanded(true)}
                  title="Click to change Language, Subject, or Batch"
                >
                  <div className="compact-filter-tags">
                    <span className="compact-tag-item">
                      <span>{getLanguageName(selectedLanguage)}</span>
                    </span>
                    <span className="compact-tag-dot">•</span>
                    <span className="compact-tag-item">
                      <span>{getSubjectName(selectedSubject)}</span>
                    </span>
                    <span className="compact-tag-dot">•</span>
                    <span className="compact-tag-item">
                      <span>{getBatchName(selectedBatch)}</span>
                    </span>
                  </div>
                </div>

                <button 
                  type="button" 
                  className="btn-compact-icon-change"
                  onClick={() => setIsFilterExpanded(true)}
                  title="Change Category (Language, Subject, Batch)"
                  aria-label="Change Filters"
                >
                  <SlidersHorizontal size={15} />
                </button>
              </div>
            ) : (
              /* EXPANDED FULL 3-STEP STEPPER CHIPS */
              <div className="library-filters expanded">
                <div className="filters-expanded-header">
                  <div className="filters-expanded-title">
                    <SlidersHorizontal size={15} color="#1a73e8" />
                    <span>Select Study Category</span>
                  </div>
                  <button 
                    type="button" 
                    className="btn-filter-done"
                    disabled={!selectedLanguage || !selectedSubject || !selectedBatch}
                    onClick={handleDoneFilters}
                    title={(!selectedLanguage || !selectedSubject || !selectedBatch) ? "Please select Language, Subject, and Batch first" : "Apply Selection & Save"}
                  >
                    <Check size={14} strokeWidth={2.5} />
                    <span>Done</span>
                  </button>
                </div>

                {/* Step 1: Language */}
                <div className="filter-group">
                  <div className="filter-label">
                    <span className={`step-num ${selectedLanguage ? 'completed' : 'active'}`}>
                      {selectedLanguage ? <Check size={13} strokeWidth={3} /> : '1'}
                    </span>
                    <span className="filter-title-text">Select Language</span>
                    {selectedLanguage && (
                      <span className="filter-selected-badge">{getLanguageName(selectedLanguage)}</span>
                    )}
                  </div>
                  <div className="selection-chips">
                    {languages.map(lang => {
                      const isSelected = lang === selectedLanguage;
                      return (
                        <button
                          key={lang}
                          type="button"
                          className={`select-chip ${isSelected ? 'active' : ''}`}
                          onClick={() => handleLanguageChange(lang)}
                        >
                          <Globe size={15} className="chip-icon" />
                          <span>{getLanguageName(lang)}</span>
                          {isSelected && <span className="chip-check-dot">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Subject */}
                <div className={`filter-group ${!selectedLanguage ? 'disabled' : ''}`}>
                  <div className="filter-label">
                    <span className={`step-num ${selectedSubject ? 'completed' : (selectedLanguage ? 'active' : '')}`}>
                      {selectedSubject ? <Check size={13} strokeWidth={3} /> : '2'}
                    </span>
                    <span className="filter-title-text">Select Subject</span>
                    {selectedSubject && (
                      <span className="filter-selected-badge">{getSubjectName(selectedSubject)}</span>
                    )}
                  </div>
                  <div className="selection-chips">
                    {selectedLanguage ? (
                      <>
                        <button
                          type="button"
                          className={`select-chip ${selectedSubject === 'all' ? 'active' : ''}`}
                          onClick={() => handleSubjectChange('all')}
                        >
                          <GraduationCap size={15} className="chip-icon" />
                          <span>ALL</span>
                          {selectedSubject === 'all' && <span className="chip-check-dot">✓</span>}
                        </button>
                        {subjects.map(sub => {
                          const isSelected = sub.toLowerCase() === (selectedSubject || '').toLowerCase();
                          return (
                            <button
                              key={sub}
                              type="button"
                              className={`select-chip ${isSelected ? 'active' : ''}`}
                              onClick={() => handleSubjectChange(sub)}
                            >
                              <GraduationCap size={15} className="chip-icon" />
                              <span>{getSubjectName(sub)}</span>
                              {isSelected && <span className="chip-check-dot">✓</span>}
                            </button>
                          );
                        })}
                      </>
                    ) : (
                      <div className="no-options-hint">Please select a language first to view subjects</div>
                    )}
                  </div>
                </div>

                {/* Step 3: Batch */}
                <div className={`filter-group ${!selectedSubject ? 'disabled' : ''}`}>
                  <div className="filter-label">
                    <span className={`step-num ${selectedBatch ? 'completed' : (selectedSubject ? 'active' : '')}`}>
                      {selectedBatch ? <Check size={13} strokeWidth={3} /> : '3'}
                    </span>
                    <span className="filter-title-text">Select Batch</span>
                    {selectedBatch && (
                      <span className="filter-selected-badge">{getBatchName(selectedBatch)}</span>
                    )}
                  </div>
                  <div className="selection-chips">
                    {selectedSubject ? (
                      <>
                        <button
                          type="button"
                          className={`select-chip ${selectedBatch === 'all' ? 'active' : ''}`}
                          onClick={() => handleBatchChange('all')}
                        >
                          <Calendar size={15} className="chip-icon" />
                          <span>ALL</span>
                          {selectedBatch === 'all' && <span className="chip-check-dot">✓</span>}
                        </button>
                        {batches.map(batch => {
                          const isSelected = batch.toLowerCase() === (selectedBatch || '').toLowerCase();
                          return (
                            <button
                              key={batch}
                              type="button"
                              className={`select-chip ${isSelected ? 'active' : ''}`}
                              onClick={() => handleBatchChange(batch)}
                            >
                              <Calendar size={15} className="chip-icon" />
                              <span>{getBatchName(batch)}</span>
                              {isSelected && <span className="chip-check-dot">✓</span>}
                            </button>
                          );
                        })}
                      </>
                    ) : (
                      <div className="no-options-hint">Please select a subject first to view available batches</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Available Chapters List */}
            <div className="library-chapters-section">
              <div className="chapters-section-header">
                <h2 className="chapters-section-title">Available Chapters</h2>
                {selectedLanguage && selectedSubject && selectedBatch && (
                  <span className="chapters-count-badge">
                    {displayedChapters.length} {displayedChapters.length === 1 ? 'Chapter' : 'Chapters'}
                  </span>
                )}
              </div>

              {/* Topic & Sub-Topic Filter Bar (Only shown when batch has categorized topics) */}
              {availableTopics.length > 0 && (
                <div className="topic-navigation-bar" style={{
                  background: 'var(--card-bg, #ffffff)',
                  border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
                  borderRadius: 14,
                  padding: '0.85rem 1.1rem',
                  marginBottom: '1rem',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                }}>
                  {/* Topic Chips */}
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', marginRight: 4 }}>
                      🏷️ Topic:
                    </span>

                    <button
                      type="button"
                      className={`select-chip ${selectedTopic === 'all' ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedTopic('all');
                        setSelectedSubTopic('all');
                      }}
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem', borderRadius: 20 }}
                    >
                      <span>All Topics</span>
                      {selectedTopic === 'all' && <span className="chip-check-dot">✓</span>}
                    </button>

                    {availableTopics.map(top => {
                      const isSel = selectedTopic.toLowerCase() === top.toLowerCase();
                      return (
                        <button
                          key={top}
                          type="button"
                          className={`select-chip ${isSel ? 'active' : ''}`}
                          onClick={() => {
                            setSelectedTopic(top);
                            setSelectedSubTopic('all');
                          }}
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem', borderRadius: 20 }}
                        >
                          <span>{top}</span>
                          {isSel && <span className="chip-check-dot">✓</span>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Cascading Sub-Topic Chips */}
                  {selectedTopic !== 'all' && availableSubTopics.length > 0 && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.4rem',
                      marginTop: '0.65rem',
                      paddingTop: '0.65rem',
                      borderTop: '1px dashed var(--border-subtle, rgba(0,0,0,0.08))'
                    }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginRight: 4 }}>
                        ↳ Sub-Topic:
                      </span>

                      <button
                        type="button"
                        className={`select-chip ${selectedSubTopic === 'all' ? 'active' : ''}`}
                        onClick={() => setSelectedSubTopic('all')}
                        style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem', borderRadius: 16 }}
                      >
                        <span>All</span>
                        {selectedSubTopic === 'all' && <span className="chip-check-dot">✓</span>}
                      </button>

                      {availableSubTopics.map(subTop => {
                        const isSubSel = selectedSubTopic.toLowerCase() === subTop.toLowerCase();
                        return (
                          <button
                            key={subTop}
                            type="button"
                            className={`select-chip ${isSubSel ? 'active' : ''}`}
                            onClick={() => setSelectedSubTopic(subTop)}
                            style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem', borderRadius: 16 }}
                          >
                            <span>{subTop}</span>
                            {isSubSel && <span className="chip-check-dot">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Quick Resource Filter Chips */}
              {currentChapters.length > 0 && (
                <div className="quick-resource-filters">
                  <button
                    type="button"
                    className={`resource-filter-chip ${resourceFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setResourceFilter('all')}
                  >
                    <span>All</span>
                    <span className="filter-count">{resourceStats.all}</span>
                  </button>

                  {resourceStats.video > 0 && (
                    <button
                      type="button"
                      className={`resource-filter-chip ${resourceFilter === 'video' ? 'active video' : ''}`}
                      onClick={() => setResourceFilter(resourceFilter === 'video' ? 'all' : 'video')}
                    >
                      <YoutubeIcon size={14} color={resourceFilter === 'video' ? '#ffffff' : '#e50914'} />
                      <span>Videos</span>
                      <span className="filter-count">{resourceStats.video}</span>
                    </button>
                  )}

                  {resourceStats.pdf > 0 && (
                    <button
                      type="button"
                      className={`resource-filter-chip ${resourceFilter === 'pdf' ? 'active pdf' : ''}`}
                      onClick={() => setResourceFilter(resourceFilter === 'pdf' ? 'all' : 'pdf')}
                    >
                      <span>📄 PDFs</span>
                      <span className="filter-count">{resourceStats.pdf}</span>
                    </button>
                  )}

                  {resourceStats.docx > 0 && (
                    <button
                      type="button"
                      className={`resource-filter-chip ${resourceFilter === 'docx' ? 'active docx' : ''}`}
                      onClick={() => setResourceFilter(resourceFilter === 'docx' ? 'all' : 'docx')}
                    >
                      <span>📘 Notes</span>
                      <span className="filter-count">{resourceStats.docx}</span>
                    </button>
                  )}

                  {resourceStats.web > 0 && (
                    <button
                      type="button"
                      className={`resource-filter-chip ${resourceFilter === 'web' ? 'active web' : ''}`}
                      onClick={() => setResourceFilter(resourceFilter === 'web' ? 'all' : 'web')}
                    >
                      <span>🌐 Web Tools</span>
                      <span className="filter-count">{resourceStats.web}</span>
                    </button>
                  )}
                </div>
              )}

              {displayedChapters.length > 0 ? (
                <div className="chapter-cards-grid">
                  {displayedChapters.map((chap) => (
                    <ChapterCard
                      key={`${chap.chapter}_${chap.language}_${chap.subject}_${chap.batch}`}
                      chapter={chap}
                      language={selectedLanguage}
                      subject={selectedSubject}
                      batch={selectedBatch}
                      onRead={onOpenChapter}
                      onPlayVideo={(c) => setActiveVideoChapter(c)}
                      onOpenResources={(c) => setActiveResourceChapter(c)}
                      onSearchTranscript={onSearchTranscript}
                    />
                  ))}
                </div>
              ) : (!selectedLanguage || !selectedSubject || !selectedBatch) ? (
                <div className="empty-state-card" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📚</div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                    Select Your Study Category
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', maxWidth: '440px', margin: '0 auto', lineHeight: 1.5 }}>
                    Please choose your <strong>Language</strong>, <strong>Subject</strong>, and <strong>Batch</strong> from the options above, then click <strong>Done</strong> to view your study notes.
                  </p>
                </div>
              ) : (
                <div className="empty-state-card">
                  <p>No study chapters matching the selected resource filter.</p>
                </div>
              )}
            </div>
          </>
        )}

        {/* Fullscreen Video Player Modal */}
        <VideoModal
          isOpen={!!activeVideoChapter}
          chapter={activeVideoChapter}
          onClose={() => setActiveVideoChapter(null)}
        />

        {/* Multi-Resource External Links Modal */}
        <ExternalLinksModal
          isOpen={!!activeResourceChapter}
          chapter={activeResourceChapter}
          links={getChapterExternalLinks(activeResourceChapter)}
          onClose={() => setActiveResourceChapter(null)}
        />

        {/* Developer & Testing Tools Accordion */}
        <div style={{ marginTop: '2.5rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '1.25rem' }}>
          <button 
            type="button"
            onClick={() => setDevToolsOpen(!devToolsOpen)}
            style={{ 
              background: 'none', 
              border: 'none', 
              color: 'var(--text-muted)', 
              fontSize: '0.78rem', 
              fontWeight: 600, 
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.4rem',
              margin: '0 auto' 
            }}
          >
            <span>⚙️ Developer & Testing Tools</span>
            <span>{devToolsOpen ? '▲' : '▼'}</span>
          </button>

          {devToolsOpen && (
            <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--bg-app)', borderRadius: 14, border: '1px solid var(--border-subtle)' }}>
              <form onSubmit={handleUrlSubmit} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <input
                  type="text"
                  placeholder="Paste DOCX URL (GitHub / Cloudflare)"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  style={{ flex: 1, padding: '0.45rem 0.8rem', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-surface)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                />
                <button type="submit" className="btn-secondary" style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }}>
                  Load URL
                </button>
              </form>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                <label className="btn-secondary" style={{ fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Upload size={14} />
                  <span>Upload Local DOCX</span>
                  <input type="file" accept=".docx" onChange={handleFileChange} style={{ display: 'none' }} />
                </label>

                <button type="button" className="btn-secondary" onClick={onOpenSample} style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <BookOpen size={14} />
                  <span>Classic Sample Document</span>
                </button>

                <button type="button" className="btn-secondary" onClick={onTriggerUpdatePreview} style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <RefreshCw size={14} />
                  <span>Test Update / Error Screen</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer with Namaste Admin Trigger */}
      <div className="home-footer" style={{ marginTop: '1.5rem', width: '100%', maxWidth: '720px' }}>
        <p>© {new Date().getFullYear()} e-PATA • Modern Digital Learning Platform</p>
        <div className="namaste-admin-wrapper">
          <button 
            type="button" 
            className="btn-namaste-admin" 
            onClick={onOpenAdmin} 
            title="Admin Portal"
            aria-label="Admin Portal"
          >
            🙏
          </button>
        </div>
      </div>
    </div>
  );
}
