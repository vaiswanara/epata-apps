import React, { useState, useEffect, useMemo } from 'react';
import { 
  Home, ArrowLeft, Search, SlidersHorizontal, BookOpen, Video, 
  RotateCcw, Sparkles, HelpCircle, X, Check, Filter, Layers, Tag, Radio,
  Globe, GraduationCap, Calendar, Menu 
} from 'lucide-react';
import { FaqCard } from './FaqCard';
import { YoutubeIcon } from '../common/YoutubeIcon';
import { ExternalLinksModal } from '../common/ExternalLinksModal';
import { isLanguageMatch, isSubjectMatch, getChapterExternalLinks } from '../../utils/resourceUtils';

export function FaqPage({
  faqs = [],
  masterData = { languages: [], subjects: [], batches: [], topics: [], sub_topics: [] },
  chapters = [],
  onBackToLibrary,
  onGoHome,
  onOpenVideos,
  onOpenLive,
  onPlayClip,
  onOpenDocx,
  onOpenMenu,
  onRefresh
}) {
  const [searchQuery, setSearchQuery] = useState('');
  // Study Category preferences (synced with Notes & Videos in localStorage)
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    try {
      return localStorage.getItem('epata_faq_pref_configured') === 'true'
        ? (localStorage.getItem('epata_faq_pref_lang') || '')
        : '';
    } catch { return ''; }
  });
  const [selectedSubject, setSelectedSubject] = useState(() => {
    try {
      return localStorage.getItem('epata_faq_pref_configured') === 'true'
        ? (localStorage.getItem('epata_faq_pref_subject') || '')
        : '';
    } catch { return ''; }
  });
  const [selectedBatch, setSelectedBatch] = useState(() => {
    try {
      return localStorage.getItem('epata_faq_pref_configured') === 'true'
        ? (localStorage.getItem('epata_faq_pref_batch') || '')
        : '';
    } catch { return ''; }
  });
  const [isFilterExpanded, setIsFilterExpanded] = useState(() => {
    try {
      return localStorage.getItem('epata_faq_pref_configured') !== 'true';
    } catch { return true; }
  });

  // Topic & Sub-Topic filters (kept as dropdowns as requested)
  const [filterChapter, setFilterChapter] = useState('all');
  const [filterTopic, setFilterTopic] = useState('all');
  const [filterSubTopic, setFilterSubTopic] = useState('all');
  const [highlightedId, setHighlightedId] = useState(null);
  const [activeResourceFaq, setActiveResourceFaq] = useState(null);

  // Check URL params for direct question link (?qid=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qid = params.get('qid');
      if (qid) {
        setHighlightedId(qid);
        setTimeout(() => {
          const el = document.getElementById(`faq-card-${qid}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 300);
      }
      const langParam = params.get('lang') || params.get('language');
      if (langParam) setSelectedLanguage(langParam.toLowerCase());
      const subParam = params.get('subject');
      if (subParam) setSelectedSubject(subParam.toLowerCase());
      const batchParam = params.get('batch');
      if (batchParam) setSelectedBatch(batchParam);
    } catch {}
  }, []);

  const capitalize = (str) => str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

  // Unique Languages (from masterData + faqs)
  const languages = useMemo(() => {
    const set = new Set();
    if (masterData?.languages?.length) {
      masterData.languages.forEach(l => {
        if ((l.status || 'active').toLowerCase() !== 'inactive') {
          set.add((l.id || l.name || '').trim().toLowerCase());
        }
      });
    }
    (faqs || []).forEach(f => {
      const l = (f.language || '').trim().toLowerCase();
      if (l && l !== 'all') set.add(l);
    });
    return Array.from(set).filter(Boolean);
  }, [masterData, faqs]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_faq_pref_configured') === 'true') {
        const storedLang = localStorage.getItem('epata_faq_pref_lang');
        if (storedLang && languages.some(l => l.toLowerCase() === storedLang.toLowerCase())) {
          if (!selectedLanguage) setSelectedLanguage(storedLang);
        }
      }
    } catch {}
  }, [languages, selectedLanguage]);

  // Unique Subjects for selectedLanguage
  const subjects = useMemo(() => {
    if (!selectedLanguage) return [];
    const set = new Set();
    const curLang = selectedLanguage.toLowerCase();
    if (masterData?.subjects?.length) {
      masterData.subjects
        .filter(s => (s.status || 'active').toLowerCase() !== 'inactive')
        .filter(s => isLanguageMatch(s.language, curLang))
        .forEach(s => set.add((s.id || s.name || '').trim().toLowerCase()));
    }
    (faqs || []).forEach(f => {
      const fLang = (f.language || '').trim().toLowerCase();
      if (isLanguageMatch(fLang, curLang)) {
        const s = (f.subject || '').trim().toLowerCase();
        if (s && s !== 'all') set.add(s);
      }
    });
    return Array.from(set).filter(Boolean);
  }, [masterData, faqs, selectedLanguage]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_faq_pref_configured') === 'true' && selectedLanguage) {
        const storedSub = localStorage.getItem('epata_faq_pref_subject');
        if (storedSub && (storedSub.toLowerCase() === 'all' || subjects.some(s => s.toLowerCase() === storedSub.toLowerCase()))) {
          if (!selectedSubject) setSelectedSubject(storedSub);
        }
      }
    } catch {}
  }, [subjects, selectedLanguage, selectedSubject]);

  // Unique Batches for selectedLanguage + selectedSubject
  const batches = useMemo(() => {
    if (!selectedLanguage || !selectedSubject) return [];
    const set = new Set();
    const curLang = selectedLanguage.toLowerCase();
    const curSub = selectedSubject.toLowerCase();

    if (masterData?.batches?.length) {
      masterData.batches
        .filter(b => (b.status || 'active').toLowerCase() !== 'inactive')
        .forEach(b => {
          const bLang = b.language || '';
          const bSub = b.subject || '';
          const langMatch = isLanguageMatch(bLang, curLang);
          const subMatch = curSub === 'all' || isSubjectMatch(bSub, curSub);
          if (langMatch && subMatch) {
            set.add((b.name || b.id || '').trim());
          }
        });
    }
    (faqs || []).forEach(f => {
      const fLang = (f.language || '').trim().toLowerCase();
      const fSub = (f.subject || '').trim().toLowerCase();
      const langMatch = isLanguageMatch(fLang, curLang);
      const subMatch = curSub === 'all' || isSubjectMatch(fSub, curSub);
      if (langMatch && subMatch) {
        const b = (f.batch || '').trim();
        if (b && b.toLowerCase() !== 'all') set.add(b);
      }
    });
    return Array.from(set).filter(Boolean);
  }, [masterData, faqs, selectedLanguage, selectedSubject]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_faq_pref_configured') === 'true' && selectedLanguage && selectedSubject) {
        const storedBatch = localStorage.getItem('epata_faq_pref_batch');
        if (storedBatch && (storedBatch.toLowerCase() === 'all' || batches.some(b => b.toLowerCase() === storedBatch.toLowerCase()))) {
          if (!selectedBatch) setSelectedBatch(storedBatch);
        }
      }
    } catch {}
  }, [batches, selectedLanguage, selectedSubject, selectedBatch]);

  // Helper getters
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

  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    setSelectedSubject('');
    setSelectedBatch('');
    setFilterTopic('all');
    setFilterSubTopic('all');
    setFilterChapter('all');
  };

  const handleSubjectChange = (sub) => {
    setSelectedSubject(sub);
    setSelectedBatch('');
    setFilterTopic('all');
    setFilterSubTopic('all');
    setFilterChapter('all');
  };

  const handleBatchChange = (batch) => {
    setSelectedBatch(batch);
    setFilterTopic('all');
    setFilterSubTopic('all');
    setFilterChapter('all');
  };

  const handleDoneFilters = () => {
    if (!selectedLanguage || !selectedSubject || !selectedBatch) return;
    try {
      localStorage.setItem('epata_faq_pref_configured', 'true');
      localStorage.setItem('epata_faq_pref_lang', selectedLanguage);
      localStorage.setItem('epata_faq_pref_subject', selectedSubject);
      localStorage.setItem('epata_faq_pref_batch', selectedBatch);
    } catch {}
    setIsFilterExpanded(false);
  };

  // Available chapters based on selected category
  const availableChapters = useMemo(() => {
    const chaps = new Set();
    const curLang = (selectedLanguage || '').toLowerCase();
    const curSub = (selectedSubject || '').toLowerCase();
    const curBatch = (selectedBatch || '').toLowerCase();

    faqs.forEach(f => {
      const fLang = (f.language || '').toLowerCase();
      const fSub = (f.subject || '').toLowerCase();
      const fBatch = (f.batch || '').toLowerCase();
      const matchLang = isLanguageMatch(fLang, curLang);
      const matchSub = curSub === 'all' || isSubjectMatch(fSub, curSub);
      const matchBatch = curBatch === 'all' || !fBatch || fBatch === 'all' || fBatch === 'general' || !curBatch || fBatch === curBatch;
      if (matchLang && matchSub && matchBatch && f.chapter) {
        chaps.add(f.chapter);
      }
    });
    return Array.from(chaps);
  }, [faqs, selectedLanguage, selectedSubject, selectedBatch]);

  // Available topics based on masterData + faqs and current filters
  // Available topics based on masterData + faqs and current filters (ordered by sort_order)
  const availableTopics = useMemo(() => {
    const topics = new Set();
    const curLang = (selectedLanguage || '').toLowerCase();
    const curSub = (selectedSubject || '').toLowerCase();

    (masterData?.topics || []).forEach(t => {
      const matchLang = !t.language || t.language === 'all' || isLanguageMatch(t.language, curLang);
      const matchSub = curSub === 'all' || !t.subject || t.subject === 'all' || isSubjectMatch(t.subject, curSub);
      if (matchLang && matchSub && t.name) {
        topics.add(t.name);
      }
    });
    faqs.forEach(f => {
      const fLang = (f.language || '').toLowerCase();
      const fSub = (f.subject || '').toLowerCase();
      const matchLang = isLanguageMatch(fLang, curLang);
      const matchSub = curSub === 'all' || isSubjectMatch(fSub, curSub);
      if (matchLang && matchSub && f.topic) {
        topics.add(f.topic);
      }
    });
    const topicList = Array.from(topics);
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
  }, [masterData, faqs, selectedLanguage, selectedSubject]);

  // Available sub-topics cascading from selected topic (ordered by sort_order)
  const availableSubTopics = useMemo(() => {
    const subTopics = new Set();
    if (filterTopic !== 'all') {
      (masterData?.sub_topics || []).forEach(st => {
        const parent = st.topic_id || st.parent_topic || '';
        if (parent.toLowerCase() === filterTopic.toLowerCase() && st.name) {
          subTopics.add(st.name);
        }
      });
      faqs.forEach(f => {
        if (f.topic && f.topic.toLowerCase() === filterTopic.toLowerCase() && f.sub_topic) {
          subTopics.add(f.sub_topic);
        }
      });
    }
    const subTopicList = Array.from(subTopics);
    const orderMap = new Map();
    (masterData?.sub_topics || []).forEach((st, idx) => {
      const parent = (st.topic_id || st.parent_topic || '').toLowerCase();
      if (parent === filterTopic.toLowerCase()) {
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
  }, [masterData, faqs, filterTopic]);

  const handleTopicChange = (top) => {
    setFilterTopic(top);
    setFilterSubTopic('all');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterChapter('all');
    setFilterTopic('all');
    setFilterSubTopic('all');
  };

  // Filtered FAQs list
  const filteredFaqs = useMemo(() => {
    if (!selectedLanguage || !selectedSubject || !selectedBatch) {
      return [];
    }
    const q = searchQuery.trim().toLowerCase();
    const curLang = (selectedLanguage || '').toLowerCase();
    const curSub = (selectedSubject || '').toLowerCase();
    const curBatch = (selectedBatch || '').toLowerCase();

    return faqs.filter(f => {
      const fStatus = (f.status || 'active').toLowerCase();
      if (fStatus === 'inactive' || fStatus === 'draft' || fStatus === 'off') return false;

      const fLang = (f.language || '').toLowerCase();
      const fSub = (f.subject || '').toLowerCase();
      const fBatch = (f.batch || '').toLowerCase();
      const fChapter = (f.chapter || '').toLowerCase();
      const fTopic = (f.topic || '').toLowerCase();
      const fSubTopic = (f.sub_topic || '').toLowerCase();

      const matchLang = isLanguageMatch(fLang, curLang);
      const matchSub = curSub === 'all' || isSubjectMatch(fSub, curSub);
      const matchBatch = curBatch === 'all' || !fBatch || fBatch === 'all' || fBatch === 'general' || !curBatch || fBatch === curBatch;
      const matchChapter = filterChapter === 'all' || fChapter === filterChapter.toLowerCase();
      const matchTopic = filterTopic === 'all' || fTopic === filterTopic.toLowerCase();
      const matchSubTopic = filterSubTopic === 'all' || fSubTopic === filterSubTopic.toLowerCase();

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

      return matchLang && matchSub && matchBatch && matchChapter && matchTopic && matchSubTopic && matchQuery;
    });
  }, [faqs, selectedLanguage, selectedSubject, selectedBatch, filterChapter, filterTopic, filterSubTopic, searchQuery]);

  const hasActiveFilters = searchQuery.trim() !== '' || 
    filterChapter !== 'all' || 
    filterTopic !== 'all' ||
    filterSubTopic !== 'all';

  return (
    <div className="faq-screen">
      <div className="faq-container">
        {/* Center Header Branding */}
        <div className="library-header" style={{ marginBottom: '1.75rem' }}>
          <div className="library-icon faq-purple-icon">
            <HelpCircle size={30} strokeWidth={2.2} />
          </div>
          <h1 className="library-title">e-PATA FAQ</h1>
          <p className="library-subtitle">
            Curated student questions from Google Meet live classes &amp; WhatsApp queries with exact video clips and study notes.
          </p>
        </div>

        {/* Search & Filter Control Bar */}
        <div className="faq-controls-card">
          <div className="faq-search-row">
            <div className="faq-search-box">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                className="faq-search-input"
                placeholder="Search questions, answers, topics or keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search Questions"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                  aria-label="Clear Search"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <button 
                type="button" 
                className="btn-reset-filters"
                onClick={handleResetFilters}
                title="Reset all search filters"
              >
                <RotateCcw size={14} />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          {/* Study Category Cascading Selector (Compact Bar / 3-Step Stepper Chips) */}
          {!isFilterExpanded && selectedLanguage && selectedSubject && selectedBatch ? (
            /* ULTRA-COMPACT 1-LINE SPACE-SAVING FILTER BAR */
            <div className="compact-filter-bar" style={{ marginTop: '0.75rem', marginBottom: '0.5rem' }}>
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
            <div className="library-filters expanded" style={{ marginTop: '0.75rem', marginBottom: '0.75rem' }}>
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
                    const isSelected = lang.toLowerCase() === selectedLanguage.toLowerCase();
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

          {/* Topic & Sub-Topic Navigation Chips & Chapter Filter */}
          {selectedLanguage && selectedSubject && selectedBatch && (availableTopics.length > 0 || availableChapters.length > 0) && (
            <div className="topic-navigation-bar" style={{
              background: 'var(--card-bg, #ffffff)',
              border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
              borderRadius: 14,
              padding: '0.85rem 1.1rem',
              marginTop: '0.65rem',
              marginBottom: '0.65rem',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
            }}>
              {/* Topic Chips */}
              {availableTopics.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', marginRight: 4 }}>
                    🏷️ Topic:
                  </span>

                  <button
                    type="button"
                    className={`select-chip ${filterTopic === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      setFilterTopic('all');
                      setFilterSubTopic('all');
                    }}
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem', borderRadius: 20 }}
                  >
                    <span>All Topics</span>
                    {filterTopic === 'all' && <span className="chip-check-dot">✓</span>}
                  </button>

                  {availableTopics.map(top => {
                    const isSel = filterTopic.toLowerCase() === top.toLowerCase();
                    return (
                      <button
                        key={top}
                        type="button"
                        className={`select-chip ${isSel ? 'active' : ''}`}
                        onClick={() => {
                          setFilterTopic(top);
                          setFilterSubTopic('all');
                        }}
                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem', borderRadius: 20 }}
                      >
                        <span>{top}</span>
                        {isSel && <span className="chip-check-dot">✓</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Cascading Sub-Topic Chips */}
              {filterTopic !== 'all' && availableSubTopics.length > 0 && (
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
                    className={`select-chip ${filterSubTopic === 'all' ? 'active' : ''}`}
                    onClick={() => setFilterSubTopic('all')}
                    style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem', borderRadius: 16 }}
                  >
                    <span>All</span>
                    {filterSubTopic === 'all' && <span className="chip-check-dot">✓</span>}
                  </button>

                  {availableSubTopics.map(subTop => {
                    const isSubSel = filterSubTopic.toLowerCase() === subTop.toLowerCase();
                    return (
                      <button
                        key={subTop}
                        type="button"
                        className={`select-chip ${isSubSel ? 'active' : ''}`}
                        onClick={() => setFilterSubTopic(subTop)}
                        style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem', borderRadius: 16 }}
                      >
                        <span>{subTop}</span>
                        {isSubSel && <span className="chip-check-dot">✓</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Chapter Filter (Inline Compact) */}
              {availableChapters.length > 0 && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  marginTop: '0.65rem',
                  paddingTop: '0.65rem',
                  borderTop: '1px dashed var(--border-subtle, rgba(0,0,0,0.08))'
                }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    📖 Chapter:
                  </span>
                  <select
                    className="faq-select"
                    value={filterChapter}
                    onChange={(e) => setFilterChapter(e.target.value)}
                    aria-label="Filter by Chapter"
                    style={{ maxWidth: '240px', padding: '0.25rem 0.65rem', fontSize: '0.8rem', borderRadius: '12px' }}
                  >
                    <option value="all">All Chapters ({availableChapters.length})</option>
                    {availableChapters.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Stats Strip */}
        {selectedLanguage && selectedSubject && selectedBatch && (
          <div className="faq-stats-bar">
            <div className="faq-count-pill">
              <span>Showing <strong>{filteredFaqs.length}</strong> of {faqs.length} Questions</span>
            </div>

            {selectedSubject && (
              <div className="faq-active-filter-badge">
                <span>Subject: {getSubjectName(selectedSubject)}</span>
              </div>
            )}

            {filterTopic !== 'all' && (
              <div className="faq-active-filter-badge">
                <span>Topic: {filterTopic}</span>
              </div>
            )}
          </div>
        )}

        {/* Questions Cards List - Exact ChapterCard Grid Styling */}
        {filteredFaqs.length > 0 ? (
          <div className="chapter-cards-grid">
            {filteredFaqs.map((faq, idx) => (
              <FaqCard
                key={faq.id || idx}
                faq={faq}
                index={idx}
                isHighlighted={highlightedId === faq.id}
                onPlayClip={onPlayClip}
                onOpenDocx={onOpenDocx}
                onOpenResources={(f) => setActiveResourceFaq(f)}
              />
            ))}
          </div>
        ) : (!selectedLanguage || !selectedSubject || !selectedBatch) ? (
          <div className="faq-empty-state" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
            <div className="faq-empty-icon" style={{ marginBottom: '0.75rem' }}>
              <HelpCircle size={44} color="#7c3aed" />
            </div>
            <h3 className="faq-empty-title" style={{ marginBottom: '0.5rem' }}>
              Select Your Study Category
            </h3>
            <p className="faq-empty-desc" style={{ maxWidth: '440px', margin: '0 auto', lineHeight: 1.5 }}>
              Please choose your <strong>Language</strong>, <strong>Subject</strong>, and <strong>Batch</strong> from the options above, then click <strong>Done</strong> to view curated questions and answers.
            </p>
          </div>
        ) : (
          <div className="faq-empty-state">
            <div className="faq-empty-icon">
              <HelpCircle size={48} />
            </div>
            <h3 className="faq-empty-title">No Questions Found</h3>
            <p className="faq-empty-desc">
              No Q&A items matched your search query or filter selection. Try resetting filters or searching with different keywords.
            </p>
            <button 
              type="button" 
              className="btn-primary" 
              onClick={handleResetFilters}
            >
              Clear All Filters
            </button>
          </div>
        )}

        {/* Multi-Resource External Links Modal for FAQ */}
        <ExternalLinksModal
          isOpen={Boolean(activeResourceFaq)}
          chapter={activeResourceFaq ? {
            chapter: activeResourceFaq.question_id || activeResourceFaq.id || 'Q',
            title: activeResourceFaq.question
          } : null}
          links={activeResourceFaq ? getChapterExternalLinks(activeResourceFaq) : []}
          onClose={() => setActiveResourceFaq(null)}
        />

      </div>
    </div>
  );
}
