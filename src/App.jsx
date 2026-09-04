import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { HomePage } from './components/home/HomePage';
import { StudyLibrary } from './components/library/StudyLibrary';
import { DocxReader } from './components/reader/DocxReader';
import { VideoGallery } from './components/video/VideoGallery';
import { VideoModal } from './components/common/VideoModal';
import { BottomNav } from './components/common/BottomNav';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { ErrorPage } from './components/common/ErrorPage';
import { DonatePage } from './components/donate/DonatePage';
import { LiveClassesPage } from './components/live/LiveClassesPage';
import { api } from './services/api';
import { docxService } from './services/docxService';

export default function App() {
  const [view, setView] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (
        params.has('epata_admin') ||
        params.has('admin') ||
        params.get('view') === 'admin' ||
        window.location.hash === '#admin'
      ) {
        return 'admin';
      }
      if (params.get('view') === 'videos') return 'videos';
      if (params.get('view') === 'live' || params.has('live')) return 'live';
      if (params.get('view') === 'library') return 'library';
    } catch {}
    return 'home';
  });
  const [chapters, setChapters] = useState(() => {
    try {
      const c = localStorage.getItem('epata_cache_chapters');
      if (c) return JSON.parse(c);
    } catch {}
    return [];
  });
  const [masterData, setMasterData] = useState(() => {
    try {
      const m = localStorage.getItem('epata_cache_master');
      if (m) return JSON.parse(m);
    } catch {}
    return { languages: [], subjects: [], batches: [] };
  });
  const [liveClasses, setLiveClasses] = useState(() => {
    try {
      const l = localStorage.getItem('epata_cache_live');
      if (l) return JSON.parse(l);
    } catch {}
    return [];
  });
  const [loadingChapters, setLoadingChapters] = useState(() => {
    try {
      return !localStorage.getItem('epata_cache_chapters');
    } catch {
      return true;
    }
  });
  const [chaptersError, setChaptersError] = useState('');

  const [activeDoc, setActiveDoc] = useState(null);
  const [activeChapterMeta, setActiveChapterMeta] = useState(null);
  const [activeVideoChapter, setActiveVideoChapter] = useState(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState('');

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);

  // PWA Install Prompt Listener
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  // PWA Service Worker Update & Chunk Error Listener
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((registration) => {
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setSwUpdateAvailable(true);
              }
            });
          }
        });
      });
    }

    const handlePreloadError = (e) => {
      console.warn('Chunk preload error detected:', e);
      setSwUpdateAvailable(true);
    };
    window.addEventListener('vite:preloadError', handlePreloadError);

    // URL test query parameter (e.g. ?test=update or ?test=error)
    const params = new URLSearchParams(window.location.search);
    if (params.get('test') === 'update' || params.get('test') === 'error') {
      setSwUpdateAvailable(true);
    }

    return () => window.removeEventListener('vite:preloadError', handlePreloadError);
  }, []);

  // Fetch Chapters & Master Data from API
  const refreshAllData = useCallback(async () => {
    setChaptersError('');
    try {
      const [chaptersData, masterRes, liveRes] = await Promise.all([
        api.getChapters(),
        api.getMasterData(),
        api.getLiveClasses().catch(() => [])
      ]);
      setChapters(chaptersData);
      setMasterData(masterRes);
      setLiveClasses(liveRes);

      try {
        localStorage.setItem('epata_cache_chapters', JSON.stringify(chaptersData));
        localStorage.setItem('epata_cache_master', JSON.stringify(masterRes));
        localStorage.setItem('epata_cache_live', JSON.stringify(liveRes));
      } catch {}
    } catch (err) {
      setChaptersError(err.message || 'Failed to load chapter registry.');
    } finally {
      setLoadingChapters(false);
    }
  }, []);

  useEffect(() => {
    refreshAllData();
    api.verifyAuth().then(isValid => setIsAdminAuthenticated(isValid));
  }, [refreshAllData]);

  // Instant / Smooth Splash Screen dismissal (0ms delay if cached, micro-fade when ready)
  useEffect(() => {
    const dismissSplash = () => {
      const splash = document.getElementById('pwa-splash-screen');
      if (splash) {
        splash.style.opacity = '0';
        splash.style.transform = 'scale(1.02)';
        splash.style.pointerEvents = 'none';
        setTimeout(() => {
          if (splash && splash.parentNode) {
            splash.parentNode.removeChild(splash);
          }
        }, 300);
      }
    };

    if (!loadingChapters) {
      const t = setTimeout(dismissSplash, 100);
      return () => clearTimeout(t);
    } else {
      const fallbackTimer = setTimeout(dismissSplash, 1200);
      return () => clearTimeout(fallbackTimer);
    }
  }, [loadingChapters]);

  // Load a document into the reader
  const openDocument = useCallback(async (docData, meta = null) => {
    setActiveDoc(docData);
    setActiveChapterMeta(meta);
    setView('reader');

    if (meta?.chapter) {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', meta.language);
      url.searchParams.set('subject', meta.subject);
      url.searchParams.set('batch', meta.batch);
      url.searchParams.set('chapter', meta.chapter);
      window.history.pushState({}, '', url.toString());
      document.title = `${meta.chapter}: ${meta.title || ''} - e-PATA Study Reader`;
    }
  }, []);

  // Open a specific chapter (with Offline Cache first)
  const handleOpenChapter = useCallback(async (chap) => {
    const { language, subject, batch, chapter, title } = chap || {};
    const docxUrl = chap?.docx_url || chap?.url || chap?.doc_url || '';
    setReaderLoading(true);
    setReaderError('');
    const docKey = `epata_doc_${(docxUrl || chapter).replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    try {
      let docData = null;

      // 1. Check if user explicitly downloaded for offline
      try {
        const cached = localStorage.getItem(docKey);
        if (cached) {
          docData = JSON.parse(cached);
        }
      } catch {}

      // 2. Fetch live from network if not cached offline (No automatic offline consumption)
      if (!docData) {
        docData = await docxService.loadFromUrl(docxUrl, title ? `${chapter}: ${title}` : chapter);
      }

      const meta = { language, subject, batch, chapter, title, docx_url: docxUrl, url: docxUrl };
      openDocument(docData, meta);
    } catch (err) {
      setReaderError(err.message || 'Failed to download or parse the DOCX file.');
      alert(`Error loading chapter: ${err.message || 'Network error'}`);
    } finally {
      setReaderLoading(false);
    }
  }, [openDocument]);

  // URL Auto-loader on startup
  useEffect(() => {
    if (chapters.length === 0) return;

    const params = new URLSearchParams(window.location.search);
    const lang = (params.get('lang') || params.get('language') || '').trim().toLowerCase();
    const subject = (params.get('subject') || '').trim().toLowerCase();
    const batch = (params.get('batch') || '').trim();
    const chapter = (params.get('chapter') || '').trim();
    const viewParam = params.get('view');

    if (params.has('epata_admin') || params.has('admin') || viewParam === 'admin' || window.location.hash === '#admin') {
      setView('admin');
      return;
    }

    if (viewParam === 'videos') {
      setView('videos');
      return;
    }

    if (viewParam === 'live' || params.has('live')) {
      setView('live');
      return;
    }

    if (lang && subject && batch && chapter) {
      const found = chapters.find(c =>
        (c.language || c.lang || '').toLowerCase() === lang &&
        (c.subject || '').toLowerCase() === subject &&
        (c.batch || '') === batch &&
        (c.chapter || '').toLowerCase().replace(/\.docx$/i, '') === chapter.toLowerCase().replace(/\.docx$/i, '')
      );

      if (found) {
        if ((found.status || '').toLowerCase() === 'published') {
          handleOpenChapter(found);
        } else {
          alert(`Chapter "${found.chapter}" is currently in draft status and not available for reading.`);
        }
      }
    }
  }, [chapters, handleOpenChapter]);

  // Compute Previous and Next published chapters for current reading view
  const { prevChapter, nextChapter } = useMemo(() => {
    if (!activeChapterMeta) return { prevChapter: null, nextChapter: null };

    const published = chapters.filter(c => 
      (c.status || '').toLowerCase() === 'published' &&
      (c.language || c.lang || '').toLowerCase() === (activeChapterMeta.language || '').toLowerCase() &&
      (c.subject || '').toLowerCase() === (activeChapterMeta.subject || '').toLowerCase() &&
      (c.batch || '') === activeChapterMeta.batch
    );

    const idx = published.findIndex(c => c.chapter === activeChapterMeta.chapter);
    if (idx === -1) return { prevChapter: null, nextChapter: null };

    return {
      prevChapter: idx > 0 ? published[idx - 1] : null,
      nextChapter: idx < published.length - 1 ? published[idx + 1] : null
    };
  }, [chapters, activeChapterMeta]);

  const handleOpenAdmin = useCallback(() => {
    setView('admin');
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('epata_admin', '');
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    } catch {}
  }, []);

  const handleOpenLive = useCallback(() => {
    setView('live');
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'live');
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    } catch {}
  }, []);

  const handleBackToLibrary = useCallback(() => {
    setView('library');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('epata_admin');
      url.searchParams.delete('admin');
      url.searchParams.delete('view');
      if (url.hash === '#admin') url.hash = '';
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    } catch {}
  }, []);

  const handleBackFromAdmin = useCallback(() => {
    setView('home');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('epata_admin');
      url.searchParams.delete('admin');
      url.searchParams.delete('view');
      if (url.hash === '#admin') url.hash = '';
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    } catch {}
  }, []);

  const handleCloseReader = () => {
    setView('library');
    setActiveDoc(null);
    setActiveChapterMeta(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('lang');
    url.searchParams.delete('subject');
    url.searchParams.delete('batch');
    url.searchParams.delete('chapter');
    window.history.pushState({}, '', url.toString());
    document.title = 'e-PATA Study Reader';
  };

  const handleOpenSample = () => {
    const sample = docxService.getSampleDocument();
    openDocument(sample, {
      language: 'kannada',
      subject: 'astrology',
      batch: '2026',
      chapter: 'Sample Notes',
      title: 'Jyothishya Basics'
    });
  };

  const handleUploadFile = async (file) => {
    setReaderLoading(true);
    try {
      const docData = await docxService.loadFromFile(file);
      openDocument(docData, {
        language: 'local',
        subject: 'upload',
        batch: '2026',
        chapter: file.name.replace(/\.docx$/i, ''),
        title: 'Local File Preview'
      });
    } catch (err) {
      alert(`Failed to load file: ${err.message}`);
    } finally {
      setReaderLoading(false);
    }
  };

  const handleLoadUrl = async (url) => {
    if (!url.trim()) return;
    setReaderLoading(true);
    try {
      const docData = await docxService.loadFromUrl(url.trim());
      openDocument(docData, {
        language: 'custom',
        subject: 'web',
        batch: '2026',
        chapter: 'Custom Link',
        title: url.split('/').pop()
      });
    } catch (err) {
      alert(`Failed to load URL: ${err.message}`);
    } finally {
      setReaderLoading(false);
    }
  };

  const [showInstallModal, setShowInstallModal] = useState(false);

  const handleInstallClick = async () => {
    if (installPrompt) {
      try {
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          setInstallPrompt(null);
        }
      } catch (err) {
        setShowInstallModal(true);
      }
    } else {
      setShowInstallModal(true);
    }
  };

  const handleHardRefresh = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (let registration of registrations) {
          await registration.update();
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        for (let key of keys) {
          await caches.delete(key);
        }
      }
    } catch (e) {
      console.warn('Cache clear error', e);
    }
    await refreshAllData();
    window.location.reload();
  };

  const handleLogout = () => {
    api.clearToken();
    setIsAdminAuthenticated(false);
    setView('library');
  };

  return (
    <div className="app-container">
      {/* 1-Click PWA Install Prompt Banner (Shows on Home page) */}
      {installPrompt && view === 'home' && (
        <div className="pwa-install-banner">
          <div className="pwa-banner-content">
            <span className="pwa-banner-icon">📲</span>
            <div>
              <div className="pwa-banner-title">Install e-PATA App</div>
              <div className="pwa-banner-desc">Add to Home Screen for fast, 1-click study access</div>
            </div>
          </div>
          <div className="pwa-banner-actions">
            <button className="btn-pwa-install" onClick={handleInstallClick}>Install</button>
            <button className="btn-pwa-dismiss" onClick={() => setInstallPrompt(null)}>✕</button>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {readerLoading && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div className="modal-card" style={{ maxWidth: 300, textAlign: 'center', padding: '2.5rem 1.5rem' }}>
            <div className="spinner" style={{ margin: '0 auto 1.25rem', width: 36, height: 36 }}></div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Loading study material...</div>
          </div>
        </div>
      )}

      {/* View 0: Home Page (Welcome & Overview) */}
      {view === 'home' && (
        <HomePage
          onExploreLibrary={() => setView('library')}
          onOpenVideos={() => setView('videos')}
          onOpenLive={handleOpenLive}
          onOpenAdmin={handleOpenAdmin}
          onInstallApp={handleInstallClick}
          onOpenDonate={() => setView('donate')}
          chaptersCount={chapters.filter(c => {
            const st = (c.status || '').toUpperCase().trim();
            return st === 'ON' || st === 'PUBLISHED' || st === 'ACTIVE' || st === '';
          }).length}
          languagesCount={masterData?.languages?.filter(l => (l.status || 'active').toLowerCase() !== 'inactive').length || 3}
          subjectsCount={masterData?.subjects?.filter(s => (s.status || 'active').toLowerCase() !== 'inactive').length || 2}
        />
      )}

      {/* View 1: Student Study Library */}
      {view === 'library' && (
        <StudyLibrary
          chapters={chapters}
          masterData={masterData}
          loading={loadingChapters}
          error={chaptersError}
          onOpenChapter={handleOpenChapter}
          onOpenSample={handleOpenSample}
          onUploadFile={handleUploadFile}
          onLoadUrl={handleLoadUrl}
          onOpenAdmin={handleOpenAdmin}
          onOpenVideos={() => setView('videos')}
          onOpenLive={handleOpenLive}
          onRefresh={refreshAllData}
          onGoHome={() => setView('home')}
          onTriggerUpdatePreview={() => setSwUpdateAvailable(true)}
        />
      )}

      {/* View 2: DOCX Reader */}
      {view === 'reader' && activeDoc && (
        <DocxReader
          documentData={activeDoc}
          chapterInfo={activeChapterMeta}
          contextInfo={activeChapterMeta ? `${activeChapterMeta.language} • ${activeChapterMeta.subject} • Batch ${activeChapterMeta.batch}` : null}
          onClose={handleCloseReader}
          prevChapter={prevChapter}
          nextChapter={nextChapter}
          onNavigateChapter={(chap) => handleOpenChapter(chap)}
        />
      )}

      {/* View 3: Dedicated Interactive Video Lessons Hub */}
      {view === 'videos' && (
        <VideoGallery
          chapters={chapters}
          masterData={masterData}
          onPlayVideo={(chap) => setActiveVideoChapter(chap)}
          onOpenChapter={handleOpenChapter}
          onBackToLibrary={handleBackToLibrary}
          onGoHome={() => setView('home')}
          onOpenLive={handleOpenLive}
        />
      )}

      {/* View: Dedicated Google Meet LIVE Classes Hub */}
      {view === 'live' && (
        <LiveClassesPage
          liveClasses={liveClasses}
          masterData={masterData}
          onBackToLibrary={handleBackToLibrary}
          onGoHome={() => setView('home')}
          onOpenVideos={() => setView('videos')}
        />
      )}

      {/* View 4: Voluntary Support / Donate Page */}
      {view === 'donate' && (
        <DonatePage
          onGoHome={() => setView('home')}
          onOpenLibrary={() => setView('library')}
          onOpenVideos={() => setView('videos')}
        />
      )}

      {/* View 5: Admin Portal (Management Tabs) */}
      {view === 'admin' && (
        isAdminAuthenticated ? (
          <AdminDashboard
            chapters={chapters}
            masterData={masterData}
            liveClasses={liveClasses}
            onRefresh={refreshAllData}
            onBackToLibrary={handleBackFromAdmin}
            onGoHome={handleBackFromAdmin}
            onLogout={handleLogout}
            onPreviewChapter={(chap) => handleOpenChapter(chap)}
          />
        ) : (
          <AdminLogin
            onLoginSuccess={() => setIsAdminAuthenticated(true)}
            onBackToLibrary={handleBackFromAdmin}
            onGoHome={handleBackFromAdmin}
          />
        )
      )}

      {/* Global Embedded YouTube / Video Modal Player */}
      <VideoModal
        isOpen={Boolean(activeVideoChapter)}
        onClose={() => setActiveVideoChapter(null)}
        chapter={activeVideoChapter}
      />

      {/* Mobile Floating Glassmorphic Bottom Navigation (Hidden in 3D Reading Mode) */}
      <BottomNav
        currentView={view}
        onChangeView={(nextView) => setView(nextView)}
        onHardRefresh={handleHardRefresh}
        videoCount={chapters.filter(c => Boolean((c.video_url || c.youtube_url || '').trim()) && (c.status || '').toLowerCase() === 'published').length}
      />

      {/* PWA Installation & Add to Home Screen Instructions Modal */}
      {showInstallModal && (
        <div className="modal-overlay" style={{ zIndex: 10000 }} onClick={() => setShowInstallModal(false)}>
          <div className="modal-card" style={{ maxWidth: 420, textAlign: 'left', padding: '1.75rem' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <span style={{ fontSize: '2rem' }}>📲</span>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--text-primary)', fontWeight: 800 }}>Install e-PATA App</h3>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Add to your Home Screen for fast, 1-click study access</p>
              </div>
            </div>

            <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '1rem', marginBottom: '1.25rem', fontSize: '0.86rem', lineHeight: '1.6', color: 'var(--text-primary)' }}>
              <div style={{ fontWeight: 700, marginBottom: '0.4rem', color: '#1a73e8' }}>📱 On Android / Chrome:</div>
              <div>Tap the browser menu (<strong>⋮</strong>) at the top-right and select <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</div>
              
              <div style={{ fontWeight: 700, marginTop: '0.85rem', marginBottom: '0.4rem', color: '#34a853' }}>🍏 On iPhone / iPad (Safari):</div>
              <div>1. Tap the <strong>Share</strong> button (<strong>⎋</strong>) at the bottom.<br />2. Tap <strong>"Add to Home Screen"</strong> (<strong>⊞</strong>).<br />3. Tap <strong>"Add"</strong>.</div>
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                className="btn-primary" 
                style={{ padding: '0.55rem 1.25rem', borderRadius: '10px', fontWeight: 700 }}
                onClick={() => setShowInstallModal(false)}
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PWA Update Screen / Overlay */}
      {swUpdateAvailable && (
        <ErrorPage
          title="App Update Available"
          message="A new version of e-PATA has been published. Please click below to update and load the newest study materials."
          onDismiss={() => setSwUpdateAvailable(false)}
        />
      )}
    </div>
  );
}
