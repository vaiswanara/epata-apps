import React, { useState, useEffect, useMemo } from 'react';
import { 
  Home, Search, BookOpen, FileDown, 
  Play, Sparkles, X, CheckCircle, Video, Menu,
  Globe, GraduationCap, Calendar, SlidersHorizontal, Check, FileText, ExternalLink 
} from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';
import { pdfService } from '../../services/pdfService';
import { videoProgressService } from '../../services/videoProgressService';
import { isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';

/**
 * Extract YouTube Video ID and Thumbnail URLs
 */
export function getYouTubeMeta(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = trimmed.match(ytRegex);
  if (match && match[1]) {
    const videoId = match[1];
    return {
      videoId,
      thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      thumbnailMax: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
    };
  }
  return null;
}

/**
 * Modern Interactive Video Card with Shimmer, HD Quality Badge & Progress Bar
 */
function VideoCardItem({ chapter, onPlayVideo, onOpenChapter, onOpenPdf, onExportPdf, exportingId }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const videoUrl = chapter.video_url || chapter.youtube_url || '';
  const docUrl = chapter.docx_url || chapter.url || chapter.doc_url || '';
  const isDocx = Boolean(docUrl) && !docUrl.toLowerCase().endsWith('.pdf');
  const rawExternal = (chapter.external_url || chapter.pdf_url || chapter.link_url || '').trim();
  const safeExternalUrl = rawExternal 
    ? (/^https?:\/\//i.test(rawExternal) ? rawExternal : `https://${rawExternal}`).replace(/ /g, '%20') 
    : '';
  const hasExternal = Boolean(safeExternalUrl);
  const ytMeta = getYouTubeMeta(videoUrl);
  const thumbUrl = ytMeta?.thumbnail || 'icons/icon-512.png';
  const videoKey = ytMeta?.videoId || chapter?.chapter || videoUrl;

  const [progress, setProgress] = useState(() => videoProgressService.getProgress(videoKey));

  // Sync progress in real-time when student finishes or pauses
  useEffect(() => {
    const handleProgressUpdate = (e) => {
      if (e.detail?.key === videoKey) {
        setProgress(e.detail.progress);
      }
    };
    window.addEventListener('epata-video-progress-update', handleProgressUpdate);
    return () => window.removeEventListener('epata-video-progress-update', handleProgressUpdate);
  }, [videoKey]);

  const capitalize = (str) => str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

  return (
    <div 
      className="video-card"
      onClick={() => onPlayVideo?.(chapter)}
    >
      {/* Thumbnail Box with Shimmer Loader */}
      <div className="video-card-thumbnail-box">
        {!imgLoaded && <div className="video-thumbnail-shimmer"></div>}

        <img 
          src={thumbUrl} 
          alt={`${chapter.chapter} - ${chapter.title || ''}`}
          className={`video-card-thumbnail-img ${imgLoaded ? 'loaded' : 'loading'}`}
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
          onError={(e) => {
            setImgLoaded(true);
            e.target.onerror = null;
            e.target.src = 'icons/icon-512.png';
            e.target.style.objectFit = 'contain';
            e.target.style.background = '#1a1f2c';
            e.target.style.padding = '20px';
          }}
        />
        
        {/* Dark Vignette Gradient */}
        <div className="video-thumbnail-gradient"></div>

        {/* Glowing Pulsing Play Button */}
        <div className="video-play-btn-circle" title="Play Video Lesson">
          <div className="video-play-ripple"></div>
          <Play size={22} fill="#ffffff" color="#ffffff" style={{ marginLeft: 3 }} />
        </div>

        {/* Top-Left: Keyword Badge */}
        <div className="video-card-id-badge">
          {chapter.chapter}
        </div>

        {/* Top-Right: HD & Resume Badges */}
        <div className="video-card-top-right-badges">
          {progress?.isCompleted ? (
            <div className="video-card-watched-badge completed" title="Completed">
              <CheckCircle size={12} strokeWidth={2.5} />
              <span>Watched</span>
            </div>
          ) : progress && progress.percent > 5 ? (
            <div className="video-card-watched-badge" title={`Resumes from ${videoProgressService.formatTime(progress.currentTime)}`}>
              <span>{progress.percent}%</span>
            </div>
          ) : null}
          <div className="video-card-hd-badge">
            <span className="hd-dot"></span>
            <span>HD</span>
          </div>
        </div>

        {/* Bottom Context Metadata Pill */}
        <div className="video-card-meta-pill">
          <span>{capitalize(chapter.language || chapter.lang)}</span>
          <span>•</span>
          <span>{capitalize(chapter.subject)}</span>
          <span>•</span>
          <span>{chapter.batch}</span>
        </div>

        {/* Student Playback Progress Bar */}
        {progress && progress.percent > 0 && (
          <div className="video-card-progress-track">
            <div 
              className={`video-card-progress-fill ${progress.isCompleted ? 'completed' : ''}`}
              style={{ width: `${Math.min(100, Math.max(4, progress.percent))}%` }}
            />
          </div>
        )}
      </div>

      {/* Card Content & Action Area */}
      <div className="video-card-body">
        {(chapter.topic || chapter.sub_topic) && (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.72rem',
            color: 'var(--primary-color, #1a73e8)',
            background: 'rgba(26, 115, 232, 0.08)',
            padding: '2px 7px',
            borderRadius: 6,
            fontWeight: 600,
            marginBottom: '6px',
            width: 'fit-content'
          }}>
            <span>🏷️ {chapter.topic}</span>
            {chapter.sub_topic && (
              <>
                <span style={{ opacity: 0.5 }}>›</span>
                <span>{chapter.sub_topic}</span>
              </>
            )}
          </div>
        )}

        <h3 className="video-card-title" title={chapter.title || chapter.chapter}>
          {chapter.title || chapter.chapter}
        </h3>

        <div className="video-card-actions" onClick={(e) => e.stopPropagation()}>
          {/* 1. Watch Video Action */}
          <button 
            type="button" 
            className="btn-video-action btn-action-watch"
            onClick={() => onPlayVideo?.(chapter)}
            title={`Watch Video: ${chapter.chapter} - ${chapter.title || ''}`}
          >
            <YoutubeIcon size={16} color="#ffffff" />
            <span>Watch</span>
          </button>

          {/* 2. Read DOCX Notes Shortcut */}
          {isDocx && (
            <button 
              type="button" 
              className="btn-video-action btn-action-read"
              onClick={() => onOpenChapter(chapter)}
              title={`Read Notes: ${chapter.chapter}`}
            >
              <BookOpen size={15} />
              <span>Read</span>
            </button>
          )}

          {/* 3. Export PDF Shortcut (from DOCX) */}
          {isDocx && (
            <button 
              type="button" 
              className="btn-video-action btn-action-pdf"
              onClick={(e) => onExportPdf(e, chapter)}
              title={`Download PDF: ${chapter.chapter}`}
              disabled={exportingId === chapter.chapter}
            >
              <FileDown size={15} />
              <span>{exportingId === chapter.chapter ? '...' : 'PDF'}</span>
            </button>
          )}

          {/* 4. External Resource Shortcut (Native <a> for Safari & mobile compatibility) */}
          {hasExternal && (
            <a 
              href={safeExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-video-action btn-action-link"
              onClick={(e) => e.stopPropagation()}
              title={`Open Resource: ${chapter.chapter}`}
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={15} />
              <span>Link</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export function VideoGallery({
  chapters = [],
  masterData = null,
  onPlayVideo,
  onOpenChapter,
  onBackToLibrary,
  onGoHome,
  onOpenLive,
  onOpenMenu
}) {
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    try {
      return localStorage.getItem('epata_videos_pref_configured') === 'true'
        ? (localStorage.getItem('epata_videos_pref_lang') || '')
        : '';
    } catch { return ''; }
  });
  const [selectedSubject, setSelectedSubject] = useState(() => {
    try {
      return localStorage.getItem('epata_videos_pref_configured') === 'true'
        ? (localStorage.getItem('epata_videos_pref_subject') || '')
        : '';
    } catch { return ''; }
  });
  const [selectedBatch, setSelectedBatch] = useState(() => {
    try {
      return localStorage.getItem('epata_videos_pref_configured') === 'true'
        ? (localStorage.getItem('epata_videos_pref_batch') || '')
        : '';
    } catch { return ''; }
  });
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [selectedSubTopic, setSelectedSubTopic] = useState('all');
  const [isFilterExpanded, setIsFilterExpanded] = useState(() => {
    try {
      return localStorage.getItem('epata_videos_pref_configured') !== 'true';
    } catch { return true; }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingId, setExportingId] = useState(null);
  const [activePdfChapter, setActivePdfChapter] = useState(null);

  const capitalize = (str) => str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

  // Helpers for human-readable names from master data
  const getLanguageName = (id) => {
    if (!id) return '';
    const found = masterData?.languages?.find(l => l.id.toLowerCase() === id.toLowerCase());
    return found ? found.name : capitalize(id);
  };

  const getSubjectName = (id) => {
    if (!id) return '';
    if (id.toLowerCase() === 'all') return 'ALL';
    const found = masterData?.subjects?.find(s => s.id.toLowerCase() === id.toLowerCase());
    return found ? found.name : capitalize(id);
  };

  const getBatchName = (id) => {
    if (!id) return '';
    if (id.toLowerCase() === 'all') return 'ALL';
    const found = masterData?.batches?.find(b => (b.name || b.id || '').toLowerCase() === (id || '').toLowerCase());
    return found ? found.name : id;
  };

  // Filter only published / ON chapters that have a valid YouTube / Video URL
  const videoChapters = useMemo(() => {
    return chapters.filter(c => {
      const vUrl = (c.video_url || c.youtube_url || '').trim();
      const status = (c.status || '').trim().toUpperCase();
      const isPublished = status === 'ON' || status === 'PUBLISHED' || status === 'ACTIVE' || status === '';
      return Boolean(vUrl) && isPublished;
    });
  }, [chapters]);

  // Extract available languages from masterData or videoChapters
  const languages = useMemo(() => {
    const set = new Set();
    if (masterData?.languages && masterData.languages.length > 0) {
      masterData.languages
        .filter(l => (l.status || 'active').toLowerCase() !== 'inactive')
        .forEach(l => set.add(l.id.toLowerCase()));
    }
    videoChapters.forEach(c => {
      const l = (c.language || c.lang || '').trim().toLowerCase();
      if (l) set.add(l);
    });
    return Array.from(set).filter(Boolean);
  }, [masterData, videoChapters]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_videos_pref_configured') === 'true') {
        const storedLang = localStorage.getItem('epata_videos_pref_lang');
        if (storedLang && languages.some(l => l.toLowerCase() === storedLang.toLowerCase())) {
          if (!selectedLanguage) setSelectedLanguage(storedLang);
        }
      }
    } catch {}
  }, [languages, selectedLanguage]);

  // Extract available subjects for selectedLanguage
  const subjects = useMemo(() => {
    if (!selectedLanguage) return [];
    const set = new Set();
    if (masterData?.subjects && masterData.subjects.length > 0) {
      masterData.subjects
        .filter(s => (s.status || 'active').toLowerCase() !== 'inactive')
        .filter(s => isLanguageMatch(s.language, selectedLanguage))
        .forEach(s => set.add((s.id || s.name || '').trim().toLowerCase()));
    }
    videoChapters
      .filter(c => (c.language || c.lang || '').trim().toLowerCase() === selectedLanguage.toLowerCase())
      .forEach(c => {
        const s = (c.subject || '').trim().toLowerCase();
        if (s) set.add(s);
      });
    return Array.from(set).filter(Boolean);
  }, [masterData, videoChapters, selectedLanguage]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_videos_pref_configured') === 'true' && selectedLanguage) {
        const storedSub = localStorage.getItem('epata_videos_pref_subject');
        if (storedSub && (storedSub.toLowerCase() === 'all' || subjects.some(s => s.toLowerCase() === storedSub.toLowerCase()))) {
          if (!selectedSubject) setSelectedSubject(storedSub);
        }
      }
    } catch {}
  }, [subjects, selectedLanguage, selectedSubject]);

  // Extract available batches for selectedLanguage + selectedSubject
  const batches = useMemo(() => {
    if (!selectedLanguage || !selectedSubject) return [];
    const set = new Set();
    const curLang = selectedLanguage.toLowerCase();
    const curSub = selectedSubject.toLowerCase();

    if (masterData?.batches && masterData.batches.length > 0) {
      masterData.batches
        .filter(b => (b.status || 'active').toLowerCase() !== 'inactive')
        .forEach(b => {
          const bLang = b.language || '';
          const bSub = b.subject || '';
          const langMatch = isLanguageMatch(bLang, curLang);
          const subMatch = curSub === 'all' || isSubjectMatch(bSub, curSub);

          const isUsedInChapters = videoChapters.some(c => 
            (c.language || c.lang || '').trim().toLowerCase() === curLang &&
            (curSub === 'all' || (c.subject || '').trim().toLowerCase() === curSub) &&
            (c.batch || '').trim().toLowerCase() === (b.name || b.id || '').trim().toLowerCase()
          );

          if ((subMatch && langMatch) || isUsedInChapters) {
            set.add((b.name || b.id || '').trim());
          }
        });
    }
    videoChapters
      .filter(c => 
        (c.language || c.lang || '').trim().toLowerCase() === curLang &&
        (curSub === 'all' || (c.subject || '').trim().toLowerCase() === curSub)
      )
      .forEach(c => {
        const b = (c.batch || '').trim();
        if (b) set.add(b);
      });
    return Array.from(set).filter(Boolean);
  }, [masterData, videoChapters, selectedLanguage, selectedSubject]);

  // If student already configured their preferences, keep them synced if masterData loads asynchronously
  useEffect(() => {
    try {
      if (localStorage.getItem('epata_videos_pref_configured') === 'true' && selectedLanguage && selectedSubject) {
        const storedBatch = localStorage.getItem('epata_videos_pref_batch');
        if (storedBatch && (storedBatch.toLowerCase() === 'all' || batches.some(b => b.toLowerCase() === storedBatch.toLowerCase()))) {
          if (!selectedBatch) setSelectedBatch(storedBatch);
        }
      }
    } catch {}
  }, [batches, selectedLanguage, selectedSubject, selectedBatch]);

  // Handlers for changing category selections
  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    setSelectedSubject('');
    setSelectedBatch('');
    setSelectedTopic('all');
    setSelectedSubTopic('all');
  };

  const handleSubjectChange = (sub) => {
    setSelectedSubject(sub);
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
      localStorage.setItem('epata_videos_pref_configured', 'true');
      localStorage.setItem('epata_videos_pref_lang', selectedLanguage);
      localStorage.setItem('epata_videos_pref_subject', selectedSubject);
      localStorage.setItem('epata_videos_pref_batch', selectedBatch);
    } catch {}
    setIsFilterExpanded(false);
  };

  // Video chapters for currently selected category
  const currentCategoryVideos = useMemo(() => {
    if (!selectedLanguage || !selectedSubject || !selectedBatch) {
      return [];
    }
    const targetLang = selectedLanguage.toLowerCase().trim();
    const targetSub = selectedSubject.toLowerCase().trim();
    const targetBatch = selectedBatch.toLowerCase().trim();

    return videoChapters.filter(c => {
      const cLang = (c.language || c.lang || '').trim().toLowerCase();
      const cSub = (c.subject || '').trim().toLowerCase();
      const cBatch = (c.batch || '').trim().toLowerCase();

      const langMatch = cLang === targetLang;
      const subMatch = targetSub === 'all' || cSub === targetSub;
      const batchMatch = targetBatch === 'all' || cBatch === targetBatch;

      return langMatch && subMatch && batchMatch;
    });
  }, [videoChapters, selectedLanguage, selectedSubject, selectedBatch]);

  // Extract available topics for current category's video lectures (ordered by masterData sort_order)
  const availableTopics = useMemo(() => {
    const topics = new Set();
    currentCategoryVideos.forEach(c => {
      const t = (c.topic || '').trim();
      if (t) topics.add(t);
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
  }, [currentCategoryVideos, masterData]);

  // Extract available cascading sub-topics for selectedTopic (ordered by masterData sort_order)
  const availableSubTopics = useMemo(() => {
    if (selectedTopic === 'all') return [];
    const subTopics = new Set();
    currentCategoryVideos.forEach(c => {
      const t = (c.topic || '').trim();
      const st = (c.sub_topic || '').trim();
      if (t.toLowerCase() === selectedTopic.toLowerCase() && st) {
        subTopics.add(st);
      }
    });
    const subTopicList = Array.from(subTopics);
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
  }, [currentCategoryVideos, selectedTopic, masterData]);

  // Filtered video chapters for current category + topic + sub_topic
  const displayedVideos = useMemo(() => {
    return currentCategoryVideos.filter(c => {
      const t = (c.topic || '').trim().toLowerCase();
      const st = (c.sub_topic || '').trim().toLowerCase();
      const matchTopic = selectedTopic === 'all' || t === selectedTopic.toLowerCase();
      const matchSubTopic = selectedSubTopic === 'all' || st === selectedSubTopic.toLowerCase();
      return matchTopic && matchSubTopic;
    });
  }, [currentCategoryVideos, selectedTopic, selectedSubTopic]);

  // Universal instant search across all video lessons
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return videoChapters.filter(c => {
      const chapterCode = (c.chapter || '').toLowerCase();
      const title = (c.title || '').toLowerCase();
      const sub = (c.subject || '').toLowerCase();
      const batch = (c.batch || '').toLowerCase();
      const topic = (c.topic || '').toLowerCase();
      const subTopic = (c.sub_topic || '').toLowerCase();
      return chapterCode.includes(q) || title.includes(q) || sub.includes(q) || batch.includes(q) || topic.includes(q) || subTopic.includes(q);
    });
  }, [videoChapters, searchQuery]);

  const handleExportPdf = async (e, chapter) => {
    e.stopPropagation();
    const docUrl = chapter.docx_url || chapter.url || chapter.doc_url;
    if (!docUrl) return;
    setExportingId(chapter.chapter);
    try {
      await pdfService.exportChapterToPdf(chapter);
    } catch (err) {
      alert('Could not export PDF: ' + err.message);
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div 
      className="video-gallery-screen"
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorY: 'contain'
      }}
    >
      <div className="video-gallery-container">
        {/* Header Branding */}
        <div className="library-header" style={{ marginBottom: '1.5rem' }}>
          <div className="library-icon video-red-icon">
            <YoutubeIcon size={30} color="#ffffff" />
          </div>
          <h1 className="library-title">e-PATA Videos</h1>
          <p className="library-subtitle">Watch comprehensive chapter-wise video lectures and read study notes.</p>
        </div>

        {/* Search Box */}
        <div className="video-controls-bar" style={{ marginBottom: '1.25rem' }}>
          <div className="video-search-wrapper" style={{ width: '100%' }}>
            <Search size={17} className="video-search-icon" />
            <input
              type="text"
              className="video-search-input"
              placeholder="Search video lectures by chapter, title, or topic..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button 
                type="button" 
                className="video-search-clear" 
                onClick={() => setSearchQuery('')}
                title="Clear Search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* MAIN CONTENT AREA */}
        {searchResults !== null ? (
          /* SEARCH RESULTS VIEW */
          <div className="library-chapters-section">
            <div className="chapters-section-header">
              <h2 className="chapters-section-title">
                Search Results ({searchResults.length})
              </h2>
            </div>

            {searchResults.length > 0 ? (
              <div className="video-cards-grid">
                {searchResults.map((chapter) => (
                  <VideoCardItem
                    key={`${chapter.chapter}_${chapter.language}_${chapter.batch}`}
                    chapter={chapter}
                    onPlayVideo={onPlayVideo}
                    onOpenChapter={onOpenChapter}
                    onOpenPdf={(c) => setActivePdfChapter(c)}
                    onExportPdf={handleExportPdf}
                    exportingId={exportingId}
                  />
                ))}
              </div>
            ) : (
              <div className="video-empty-card">
                <div className="video-empty-icon">
                  <YoutubeIcon size={44} color="#e50914" />
                </div>
                <h3 className="video-empty-title">No Video Lessons Found</h3>
                <p className="video-empty-desc">
                  No video lectures match "<strong>{searchQuery}</strong>".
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
          /* CASCADING SELECTION VIEW (Language > Subject > Batch) */
          <>
            {!isFilterExpanded && selectedLanguage && selectedSubject && selectedBatch ? (
              /* COMPACT 1-LINE FILTER SUMMARY */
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
              /* EXPANDED 3-STEP SELECTION CHIPS */
              <div className="library-filters expanded">
                <div className="filters-expanded-header">
                  <div className="filters-expanded-title">
                    <SlidersHorizontal size={15} color="#e50914" />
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

            {/* Video Lectures List for Selected Category */}
            <div className="library-chapters-section">
              <div className="chapters-section-header">
                <h2 className="chapters-section-title">Available Video Lectures</h2>
                {selectedLanguage && selectedSubject && selectedBatch && (
                  <span className="chapters-count-badge">
                    {displayedVideos.length} {displayedVideos.length === 1 ? 'Video' : 'Videos'}
                  </span>
                )}
              </div>

              {/* Topic & Sub-Topic Filter Bar (Only shown when category has categorized topics) */}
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

              {displayedVideos.length > 0 ? (
                <div className="video-cards-grid">
                  {displayedVideos.map((chapter) => (
                    <VideoCardItem
                      key={`${chapter.chapter}_${chapter.language}_${chapter.batch}`}
                      chapter={chapter}
                      onPlayVideo={onPlayVideo}
                      onOpenChapter={onOpenChapter}
                      onOpenPdf={(c) => setActivePdfChapter(c)}
                      onExportPdf={handleExportPdf}
                      exportingId={exportingId}
                    />
                  ))}
                </div>
              ) : (!selectedLanguage || !selectedSubject || !selectedBatch) ? (
                <div className="video-empty-card" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🎬</div>
                  <h3 className="video-empty-title" style={{ marginBottom: '0.5rem' }}>
                    Select Your Study Category
                  </h3>
                  <p className="video-empty-desc" style={{ maxWidth: '440px', margin: '0 auto', lineHeight: 1.5 }}>
                    Please choose your <strong>Language</strong>, <strong>Subject</strong>, and <strong>Batch</strong> from the options above, then click <strong>Done</strong> to view available video lectures.
                  </p>
                </div>
              ) : (
                <div className="video-empty-card">
                  <div className="video-empty-icon">
                    <YoutubeIcon size={44} color="#e50914" />
                  </div>
                  <h3 className="video-empty-title">No Video Lessons Found</h3>
                  <p className="video-empty-desc">
                    No video lectures have been published yet for this batch.
                  </p>
                </div>
              )}
            </div>
          </>
        )}

      </div>
    </div>
  );
}
