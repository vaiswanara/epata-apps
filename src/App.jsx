import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
import { AboutMePage } from './components/about/AboutMePage';
import { MyPhilosophyPage } from './components/philosophy/MyPhilosophyPage';
import { LiveClassesPage } from './components/live/LiveClassesPage';
import { FaqPage } from './components/faq/FaqPage';
import { EpataSearch } from './components/search/EpataSearch';
import { SidebarDrawer } from './components/common/SidebarDrawer';
import { StudentRegistrationPage } from './components/registration/StudentRegistrationPage';
import { StudentDashboard } from './components/dashboard/StudentDashboard';
import { MessagesPage } from './components/messages/MessagesPage';
import { StudentPortal } from './components/portal/StudentPortal';
import { BooksPage } from './components/books/BooksPage';
import { InAppMessageModal } from './components/common/InAppMessageModal';
import { recordLastRead } from './utils/studentProgressUtils';
import { 
  syncMessagesWithServer, 
  getActivePopupMessage, 
  getUnreadMessagesCount, 
  MESSAGES_UPDATE_EVENT 
} from './utils/studentMessageUtils';
import { StudentLoginModal } from './components/common/StudentLoginModal';
import { 
  getStudentUser, 
  clearStudentUser, 
  isPageProtected, 
  DEFAULT_PROTECTED_PAGES, 
  STUDENT_AUTH_EVENT 
} from './utils/studentAuthUtils';
import { api } from './services/api';
import { docxService } from './services/docxService';

function getViewFromLocation() {
  try {
    const params = new URLSearchParams(window.location.search);
    const pathname = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();

    // 1. Admin Portal
    if (
      params.has('epata_admin') ||
      params.has('admin') ||
      params.get('view') === 'admin' ||
      hash === '#admin' ||
      pathname.endsWith('/admin')
    ) {
      return 'admin';
    }

    // 2. Student Registration (/?register, /?registration, /?reg, #register)
    if (
      params.has('register') ||
      params.has('registration') ||
      params.has('reg') ||
      params.get('view') === 'register' ||
      params.get('view') === 'registration' ||
      hash === '#register' ||
      hash === '#registration' ||
      pathname.endsWith('/register') ||
      pathname.endsWith('/registration')
    ) {
      return 'register';
    }

    if (params.get('view') === 'portal' || params.has('portal') || hash === '#portal' || pathname.endsWith('/portal')) return 'portal';
    if (params.get('view') === 'dashboard' || params.has('dashboard') || hash === '#dashboard' || pathname.endsWith('/dashboard')) return 'dashboard';
    if (params.get('view') === 'search' || params.has('search') || hash === '#search' || pathname.endsWith('/search')) return 'search';
    if (params.get('view') === 'videos' || params.has('videos') || hash === '#videos' || pathname.endsWith('/videos')) return 'videos';
    if (params.get('view') === 'live' || params.has('live') || hash === '#live' || pathname.endsWith('/live')) return 'live';
    if (params.get('view') === 'faq' || params.has('faq') || params.get('view') === 'faqs' || hash === '#faq' || pathname.endsWith('/faq')) return 'faq';
    if (params.get('view') === 'about' || params.has('about') || params.get('view') === 'aboutme' || hash === '#about' || pathname.endsWith('/about')) return 'about';
    if (params.get('view') === 'philosophy' || params.has('philosophy') || hash === '#philosophy' || pathname.endsWith('/philosophy')) return 'philosophy';
    if (params.get('view') === 'donate' || params.has('donate') || hash === '#donate' || pathname.endsWith('/donate')) return 'donate';
    if (params.get('view') === 'messages' || params.has('messages') || hash === '#messages' || pathname.endsWith('/messages')) return 'messages';
    if (params.get('view') === 'books' || params.has('books') || hash === '#books' || pathname.endsWith('/books')) return 'books';
    if (params.get('view') === 'library' || params.has('library') || hash === '#library' || pathname.endsWith('/library')) return 'library';
  } catch {}
  return 'home';
}

export default function App() {
  const [view, setView] = useState(() => getViewFromLocation());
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
  const [faqs, setFaqs] = useState(() => {
    try {
      const f = localStorage.getItem('epata_cache_faqs');
      if (f) return JSON.parse(f);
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

  // In-App Messages & Broadcast Announcements State
  const [activePopupMessage, setActivePopupMessage] = useState(null);
  const [testPopupMessage, setTestPopupMessage] = useState(null);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(() => {
    try {
      return getUnreadMessagesCount();
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const handleMsgUpdate = () => {
      setUnreadMessagesCount(getUnreadMessagesCount());
    };
    window.addEventListener(MESSAGES_UPDATE_EVENT, handleMsgUpdate);
    return () => window.removeEventListener(MESSAGES_UPDATE_EVENT, handleMsgUpdate);
  }, []);

  // Navigation Menu Visibility State (with localStorage cache fallback)
  const [menuVisibility, setMenuVisibility] = useState(() => {
    try {
      const cached = localStorage.getItem('epata_menu_visibility');
      if (cached) return JSON.parse(cached);
    } catch {}
    return {
      sidebar: {
        home: true,
        dashboard: true,
        messages: true,
        library: true,
        search: true,
        videos: true,
        live: true,
        register: true,
        faq: true,
        about: true,
        donate: true,
        install: true
      },
      bottom: {
        menu: true,
        library: true,
        videos: true,
        live: true,
        search: true
      }
    };
  });

  // Live Registration is directly synchronized with menuVisibility.sidebar.register
  const showLiveRegistration = menuVisibility?.sidebar?.register !== false;

  // Student Authentication & Session State
  const [studentUser, setStudentUser] = useState(() => getStudentUser());
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [pendingProtectedView, setPendingProtectedView] = useState(null);
  const [globalToast, setGlobalToast] = useState(null);

  // Protected Pages Access Settings
  const [pageAccess, setPageAccess] = useState(() => {
    try {
      const cached = localStorage.getItem('epata_page_access');
      if (cached) return JSON.parse(cached);
    } catch {}
    return { ...DEFAULT_PROTECTED_PAGES };
  });

  const showGlobalToast = useCallback((msg, type = 'success') => {
    setGlobalToast({ msg, type });
    setTimeout(() => {
      setGlobalToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3500);
  }, []);

  // Sync Student Authentication Across Tabs / Windows
  useEffect(() => {
    const handleAuthChange = (e) => {
      setStudentUser(e.detail || getStudentUser());
    };
    window.addEventListener(STUDENT_AUTH_EVENT, handleAuthChange);
    return () => window.removeEventListener(STUDENT_AUTH_EVENT, handleAuthChange);
  }, []);

  const handleUpdatePageAccess = useCallback(async (newAccess) => {
    setPageAccess(newAccess);
    try {
      localStorage.setItem('epata_page_access', JSON.stringify(newAccess));
    } catch {}
    try {
      await api.savePageAccessSettings(newAccess);
    } catch (err) {
      console.error('Failed to sync page access settings:', err);
    }
  }, []);

  const handleUpdateMenuVisibility = useCallback(async (newVisibility) => {
    setMenuVisibility(newVisibility);
    try {
      localStorage.setItem('epata_menu_visibility', JSON.stringify(newVisibility));
    } catch {}
    try {
      await api.saveMenuVisibility(newVisibility);
    } catch (err) {
      console.error('Failed to sync menu visibility:', err);
    }
  }, []);

  const [activeDoc, setActiveDoc] = useState(null);
  const [activeChapterMeta, setActiveChapterMeta] = useState(null);
  const [activeVideoChapter, setActiveVideoChapter] = useState(null);
  const [activeClipModal, setActiveClipModal] = useState(null);
  const [activeSearchChapter, setActiveSearchChapter] = useState(null);
  const searchCount = useMemo(() => {
    return (chapters || []).filter(c => Boolean((c.transcript_url || '').trim())).length;
  }, [chapters]);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState('');
  const [returnViewAfterReader, setReturnViewAfterReader] = useState('library');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const startupProcessedRef = useRef(false);
  const currentViewRef = useRef(view);

  useEffect(() => {
    currentViewRef.current = view;
  }, [view]);

  // Execute actual view transition and browser history updates
  const executeNavigation = useCallback((targetView) => {
    if (targetView === 'home') {
      setView('home');
      try {
        const url = new URL(window.location.href);
        url.search = '';
        window.history.pushState({}, '', url.pathname);
        document.title = 'e-PATA Study Reader';
      } catch {}
    } else if (targetView === 'register') {
      setView('register');
      try {
        const url = new URL(window.location.href);
        url.search = '?register';
        window.history.pushState({}, '', url.toString());
        document.title = 'e-PATA Live • Student Registration';
      } catch {}
    } else {
      setView(targetView);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('view', targetView);
        url.searchParams.delete('chapter');
        url.searchParams.delete('register');
        window.history.pushState({}, '', url.toString());
        if (targetView === 'faq') document.title = 'e-PATA Study Reader • FAQs';
        else if (targetView === 'videos') document.title = 'e-PATA Study Reader • Videos';
        else if (targetView === 'live') document.title = 'e-PATA Study Reader • Live Classes';
        else if (targetView === 'messages') document.title = 'e-PATA Study Reader • Messages';
        else if (targetView === 'dashboard') document.title = 'e-PATA Study Reader • Student Dashboard';
        else if (targetView === 'about') document.title = 'e-PATA Study Reader • About Me';
        else if (targetView === 'philosophy') document.title = 'e-PATA Study Reader • My Philosophy';
        else if (targetView === 'books') document.title = 'e-PATA Study Reader • Books';
        else if (targetView === 'donate') document.title = 'e-PATA Study Reader • Voluntary Support';
        else document.title = 'e-PATA Study Reader';
      } catch {}
    }
  }, []);

  // Centralized Navigation Guard: Intercept protected pages if unauthenticated
  const navigateToView = useCallback((targetView) => {
    if (isSidebarOpen) setIsSidebarOpen(false);

    if (isPageProtected(targetView, pageAccess) && !studentUser) {
      setPendingProtectedView(targetView);
      setIsLoginModalOpen(true);
      return;
    }

    executeNavigation(targetView);
  }, [isSidebarOpen, pageAccess, studentUser, executeNavigation]);

  const handleStudentLoginSuccess = useCallback((loggedStudent) => {
    setStudentUser(loggedStudent);
    setIsLoginModalOpen(false);
    const target = pendingProtectedView || 'dashboard';
    setPendingProtectedView(null);
    executeNavigation(target);
    const sName = loggedStudent?.first_name || loggedStudent?.full_name || 'Student';
    showGlobalToast(`Welcome, ${sName}! You are logged in.`);
  }, [pendingProtectedView, executeNavigation, showGlobalToast]);

  const handleStudentLogout = useCallback(() => {
    clearStudentUser();
    setStudentUser(null);
    showGlobalToast('You have been logged out.');
    if (isPageProtected(currentViewRef.current, pageAccess)) {
      executeNavigation('home');
    }
  }, [pageAccess, executeNavigation, showGlobalToast]);

  // Initial load protection check
  useEffect(() => {
    const initV = getViewFromLocation();
    if (isPageProtected(initV, pageAccess) && !studentUser) {
      setView('home');
      setPendingProtectedView(initV);
      setIsLoginModalOpen(true);
    }
  }, []);

  // Sync view on browser Back / Forward (popstate) navigation
  useEffect(() => {
    const handlePopState = () => {
      const nextView = getViewFromLocation();
      if (isPageProtected(nextView, pageAccess) && !studentUser) {
        setView('home');
        setPendingProtectedView(nextView);
        setIsLoginModalOpen(true);
      } else {
        setView(nextView);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [pageAccess, studentUser]);

  const handleOpenSidebar = useCallback(() => setIsSidebarOpen(true), []);
  const handleCloseSidebar = useCallback(() => setIsSidebarOpen(false), []);

  const handleNavigateFromSidebar = useCallback((targetView) => {
    navigateToView(targetView);
  }, [navigateToView]);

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
      const [chaptersData, masterRes, liveRes, faqsRes, regInfoRes, messagesRes] = await Promise.all([
        api.getChapters(),
        api.getMasterData(),
        api.getLiveClasses().catch(() => []),
        api.getFaqs().catch(() => []),
        api.getPublicRegistrationInfo().catch(() => null),
        api.getMessages().catch(() => [])
      ]);
      setChapters(chaptersData);
      setMasterData(masterRes);
      setLiveClasses(liveRes);
      setFaqs(faqsRes);

      if (Array.isArray(messagesRes) && messagesRes.length > 0) {
        syncMessagesWithServer(messagesRes);
        const popup = getActivePopupMessage(messagesRes);
        if (popup) {
          setActivePopupMessage(popup);
        }
        setUnreadMessagesCount(getUnreadMessagesCount());
      }
      if (masterRes && masterRes.menu_visibility) {
        setMenuVisibility(masterRes.menu_visibility);
        try {
          localStorage.setItem('epata_menu_visibility', JSON.stringify(masterRes.menu_visibility));
        } catch {}
      }
      if (masterRes && masterRes.page_access) {
        setPageAccess(masterRes.page_access);
        try {
          localStorage.setItem('epata_page_access', JSON.stringify(masterRes.page_access));
        } catch {}
      }

      try {
        localStorage.setItem('epata_cache_chapters', JSON.stringify(chaptersData));
        localStorage.setItem('epata_cache_master', JSON.stringify(masterRes));
        localStorage.setItem('epata_cache_live', JSON.stringify(liveRes));
        localStorage.setItem('epata_cache_faqs', JSON.stringify(faqsRes));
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

  // Real-Time In-App Message Polling for active student sessions
  useEffect(() => {
    const pollMessages = async () => {
      try {
        const remoteMessages = await api.getMessages();
        if (Array.isArray(remoteMessages) && remoteMessages.length > 0) {
          syncMessagesWithServer(remoteMessages);
          const popup = getActivePopupMessage(remoteMessages);
          if (popup) {
            setActivePopupMessage((current) => {
              if (!current || String(current.id) !== String(popup.id)) {
                return popup;
              }
              return current;
            });
          }
          setUnreadMessagesCount(getUnreadMessagesCount());
        }

        // Sync master settings (page access & menu visibility) in background
        const masterRes = await api.getMasterData().catch(() => null);
        if (masterRes && masterRes.page_access) {
          setPageAccess(masterRes.page_access);
          try {
            localStorage.setItem('epata_page_access', JSON.stringify(masterRes.page_access));
          } catch {}
        }
        if (masterRes && masterRes.menu_visibility) {
          setMenuVisibility(masterRes.menu_visibility);
          try {
            localStorage.setItem('epata_menu_visibility', JSON.stringify(masterRes.menu_visibility));
          } catch {}
        }

        // Heartbeat activity ping for active student sessions
        const currentStudent = getStudentUser();
        if (currentStudent && currentStudent.id) {
          api.pingStudentActivity(currentStudent.id, currentStudent.whatsapp_number);
        }
      } catch {}
    };

    // 1. Polling interval every 45 seconds while student has the app open
    const interval = setInterval(pollMessages, 45000);

    // 2. Immediate check when student tab regains focus or visibility
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        pollMessages();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', pollMessages);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', pollMessages);
    };
  }, []);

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
  const openDocument = useCallback(async (docData, meta = null, returnView = null) => {
    setActiveDoc(docData);
    setActiveChapterMeta(meta);
    const origin = returnView || (currentViewRef.current !== 'reader' ? currentViewRef.current : 'library');
    setReturnViewAfterReader(origin);
    setView('reader');

    if (meta?.chapter) {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'reader');
      url.searchParams.set('lang', meta.language || 'all');
      url.searchParams.set('subject', meta.subject || 'all');
      url.searchParams.set('batch', meta.batch || 'all');
      url.searchParams.set('chapter', meta.chapter);
      window.history.pushState({}, '', url.toString());
      document.title = `${meta.chapter}: ${meta.title || ''} - e-PATA Study Reader`;
    }
  }, []);

  // Open a specific chapter (with Offline Cache first)
  const handleOpenChapter = useCallback(async (chap, originView = null) => {
    if (chap) {
      recordLastRead(chap);
    }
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
      openDocument(docData, meta, originView || currentViewRef.current || 'library');
    } catch (err) {
      setReaderError(err.message || 'Failed to download or parse the DOCX file.');
      alert(`Error loading chapter: ${err.message || 'Network error'}`);
    } finally {
      setReaderLoading(false);
    }
  }, [openDocument]);

  // URL Auto-loader on startup (Runs strictly once on initial mount)
  useEffect(() => {
    if (startupProcessedRef.current) return;
    if (chapters.length === 0) return;
    startupProcessedRef.current = true;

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

    if (viewParam === 'register' || params.has('register') || viewParam === 'registration' || window.location.hash === '#register') {
      setView('register');
      return;
    }

    if (viewParam === 'videos') {
      navigateToView('videos');
      return;
    }

    if (viewParam === 'live' || params.has('live')) {
      navigateToView('live');
      return;
    }

    if (viewParam === 'messages' || params.has('messages')) {
      navigateToView('messages');
      return;
    }

    if (viewParam === 'dashboard' || params.has('dashboard')) {
      navigateToView('dashboard');
      return;
    }

    if (viewParam === 'faq' || params.has('faq') || viewParam === 'faqs') {
      navigateToView('faq');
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
          handleOpenChapter(found, 'library');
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

  const handleSearchTranscript = useCallback((chap) => {
    setActiveSearchChapter(chap);
    setView('search');
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'search');
      if (chap?.chapter) {
        url.searchParams.set('chapter', chap.chapter);
      }
      window.history.pushState({}, '', url.toString());
    } catch {}
  }, []);

  const handleOpenLive = useCallback(() => {
    navigateToView('live');
  }, [navigateToView]);

  const handleOpenFaq = useCallback(() => {
    navigateToView('faq');
  }, [navigateToView]);

  const handlePlayFaqClip = useCallback((faq) => {
    setActiveClipModal({
      videoUrl: faq.youtube_url,
      startTime: faq.start_time,
      endTime: faq.end_time,
      isClip: true,
      title: faq.question
    });
  }, []);

  const handleOpenFaqDocx = useCallback(async (faq) => {
    if (!faq.docx_url) return;
    setReturnViewAfterReader('faq');
    const docUrl = faq.docx_url.trim();
    const qid = faq.question_id || faq.id || 'Q';
    setReaderLoading(true);
    setReaderError('');
    const docKey = `epata_faq_doc_${(docUrl || qid).replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    try {
      let docData = null;
      try {
        const cached = localStorage.getItem(docKey);
        if (cached) {
          docData = JSON.parse(cached);
        }
      } catch {}

      if (!docData) {
        docData = await docxService.loadFromUrl(docUrl, faq.question ? `${qid}: ${faq.question}` : qid);
      }

      const meta = { 
        language: faq.language || '', 
        subject: faq.subject || '', 
        batch: faq.batch || '', 
        chapter: qid, 
        title: faq.question, 
        docx_url: docUrl, 
        url: docUrl 
      };
      openDocument(docData, meta, 'faq');
    } catch (err) {
      setReaderError(err.message || 'Failed to download or parse the DOCX file.');
      alert(`Error loading document: ${err.message || 'Network error'}`);
    } finally {
      setReaderLoading(false);
    }
  }, [openDocument]);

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
    const targetView = returnViewAfterReader || 'library';
    setView(targetView);
    setActiveDoc(null);
    setActiveChapterMeta(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('lang');
    url.searchParams.delete('subject');
    url.searchParams.delete('batch');
    url.searchParams.delete('chapter');
    if (targetView === 'home') {
      url.searchParams.delete('view');
    } else {
      url.searchParams.set('view', targetView);
    }
    window.history.pushState({}, '', url.toString());
    document.title = targetView === 'faq' ? 'e-PATA Study Reader • FAQs' : 'e-PATA Study Reader';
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
          onOpenMenu={handleOpenSidebar}
          onExploreLibrary={() => navigateToView('library')}
          onOpenVideos={() => navigateToView('videos')}
          onOpenSearch={() => navigateToView('search')}
          onOpenLive={handleOpenLive}
          onOpenFaq={handleOpenFaq}
          onOpenAdmin={handleOpenAdmin}
          onInstallApp={handleInstallClick}
          onOpenDonate={() => navigateToView('donate')}
          chaptersCount={chapters.filter(c => {
            const st = (c.status || '').toUpperCase().trim();
            return st === 'ON' || st === 'PUBLISHED' || st === 'ACTIVE' || st === '';
          }).length}
          languagesCount={masterData?.languages?.filter(l => (l.status || 'active').toLowerCase() !== 'inactive').length || 3}
          subjectsCount={masterData?.subjects?.filter(s => (s.status || 'active').toLowerCase() !== 'inactive').length || 2}
          faqsCount={faqs.length}
        />
      )}

      {/* View 1: Student Study Library */}
      {view === 'library' && (
        <StudyLibrary
          chapters={chapters}
          masterData={masterData}
          loading={loadingChapters}
          error={chaptersError}
          onOpenMenu={handleOpenSidebar}
          onOpenChapter={(chap) => handleOpenChapter(chap, 'library')}
          onOpenSample={handleOpenSample}
          onUploadFile={handleUploadFile}
          onLoadUrl={handleLoadUrl}
          onOpenAdmin={handleOpenAdmin}
          onOpenVideos={() => navigateToView('videos')}
          onOpenLive={handleOpenLive}
          onOpenFaq={handleOpenFaq}
          onRefresh={refreshAllData}
          onGoHome={() => navigateToView('home')}
          onSearchTranscript={handleSearchTranscript}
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
          onNavigateChapter={(chap) => handleOpenChapter(chap, returnViewAfterReader)}
        />
      )}

      {/* View 3: Dedicated Interactive Video Lessons Hub */}
      {view === 'videos' && (
        <VideoGallery
          chapters={chapters}
          masterData={masterData}
          onOpenMenu={handleOpenSidebar}
          onPlayVideo={(chap) => setActiveVideoChapter(chap)}
          onOpenChapter={(chap) => handleOpenChapter(chap, 'videos')}
          onBackToLibrary={handleBackToLibrary}
          onGoHome={() => navigateToView('home')}
          onOpenLive={handleOpenLive}
          onOpenFaq={handleOpenFaq}
        />
      )}

      {/* View: Dedicated Google Meet LIVE Classes Hub */}
      {view === 'live' && (
        <LiveClassesPage
          liveClasses={liveClasses}
          masterData={masterData}
          onOpenMenu={handleOpenSidebar}
          onBackToLibrary={handleBackToLibrary}
          onGoHome={() => navigateToView('home')}
          onOpenVideos={() => navigateToView('videos')}
          onOpenFaq={handleOpenFaq}
          onOpenRegister={showLiveRegistration ? () => navigateToView('register') : null}
        />
      )}

      {/* View: Live Class Student Registration */}
      {view === 'register' && (
        <StudentRegistrationPage
          masterData={masterData}
          onGoHome={() => navigateToView('home')}
          onOpenMenu={handleOpenSidebar}
          showLiveRegistration={showLiveRegistration}
        />
      )}

      {/* View: Dedicated e-PATA FAQ (Student Q&A & Video Clips Hub) */}
      {view === 'faq' && (
        <FaqPage
          faqs={faqs}
          masterData={masterData}
          chapters={chapters}
          onOpenMenu={handleOpenSidebar}
          onBackToLibrary={handleBackToLibrary}
          onGoHome={() => navigateToView('home')}
          onOpenVideos={() => navigateToView('videos')}
          onOpenLive={handleOpenLive}
          onPlayClip={handlePlayFaqClip}
          onOpenDocx={handleOpenFaqDocx}
          onRefresh={refreshAllData}
        />
      )}

      {/* View: e-PATA Audio Transcript Search */}
      {view === 'search' && (
        <EpataSearch
          chapters={chapters}
          masterData={masterData}
          initialChapter={activeSearchChapter}
          onGoHome={() => {
            setActiveSearchChapter(null);
            navigateToView('home');
          }}
          onOpenMenu={handleOpenSidebar}
        />
      )}

      {/* View: Student Learning Dashboard */}
      {view === 'dashboard' && (
        <StudentDashboard
          chapters={chapters}
          masterData={masterData}
          onOpenMenu={handleOpenSidebar}
          onGoHome={() => navigateToView('home')}
          onOpenLibrary={() => navigateToView('library')}
          onOpenVideos={() => navigateToView('videos')}
          onOpenChapter={(chap) => handleOpenChapter(chap, 'dashboard')}
          studentUser={studentUser}
          onLogout={handleStudentLogout}
        />
      )}

      {/* View: Dedicated Enrolled Student Profile & Portal */}
      {view === 'portal' && (
        <StudentPortal
          studentUser={studentUser}
          onNavigate={navigateToView}
          onLogout={handleStudentLogout}
          onLoginRequired={() => setIsLoginModalOpen(true)}
        />
      )}

      {/* View: Dedicated Student In-App Messages & Broadcast Inbox */}
      {view === 'messages' && (
        <MessagesPage
          onNavigate={navigateToView}
          onOpenSidebar={handleOpenSidebar}
        />
      )}

      {/* View: Classical Astrology Books Library */}
      {view === 'books' && (
        <BooksPage
          onBackToHome={() => navigateToView('home')}
        />
      )}

      {/* View: About Me Page */}
      {view === 'about' && (
        <AboutMePage
          onOpenMenu={handleOpenSidebar}
          onGoHome={() => navigateToView('home')}
          onOpenPhilosophy={() => navigateToView('philosophy')}
          onOpenLibrary={() => navigateToView('library')}
          onOpenVideos={() => navigateToView('videos')}
          onOpenLive={handleOpenLive}
          onOpenDonate={() => navigateToView('donate')}
        />
      )}

      {/* View: My Philosophy Page */}
      {view === 'philosophy' && (
        <MyPhilosophyPage
          onOpenMenu={handleOpenSidebar}
          onGoHome={() => navigateToView('home')}
          onOpenAbout={() => navigateToView('about')}
          onOpenLibrary={() => navigateToView('library')}
          onOpenVideos={() => navigateToView('videos')}
          onOpenLive={handleOpenLive}
          onOpenDonate={() => navigateToView('donate')}
        />
      )}

      {/* View 4: Voluntary Support / Donate Page */}
      {view === 'donate' && (
        <DonatePage
          onOpenMenu={handleOpenSidebar}
          onGoHome={() => navigateToView('home')}
          onOpenLibrary={() => navigateToView('library')}
          onOpenVideos={() => navigateToView('videos')}
        />
      )}

      {/* View 5: Admin Portal (Management Tabs) */}
      {view === 'admin' && (
        isAdminAuthenticated ? (
          <AdminDashboard
            chapters={chapters}
            masterData={masterData}
            liveClasses={liveClasses}
            faqs={faqs}
            onOpenMenu={handleOpenSidebar}
            onRefresh={refreshAllData}
            onBackToLibrary={handleBackFromAdmin}
            onGoHome={handleBackFromAdmin}
            onLogout={handleLogout}
            onPreviewChapter={(chap) => handleOpenChapter(chap)}
            onSearchTranscript={handleSearchTranscript}
            showLiveRegistration={showLiveRegistration}
            menuVisibility={menuVisibility}
            onUpdateMenuVisibility={handleUpdateMenuVisibility}
            pageAccess={pageAccess}
            onUpdatePageAccess={handleUpdatePageAccess}
            onTriggerTestPopup={(testMsg) => setTestPopupMessage(testMsg)}
          />
        ) : (
          <AdminLogin
            onLoginSuccess={() => setIsAdminAuthenticated(true)}
            onBackToLibrary={handleBackFromAdmin}
            onGoHome={handleBackFromAdmin}
          />
        )
      )}

      {/* Global Navigation Sidebar Drawer (Hidden during 3D DOCX Reader) */}
      {view !== 'reader' && (
        <SidebarDrawer
          isOpen={isSidebarOpen}
          onClose={handleCloseSidebar}
          currentView={view}
          onNavigate={navigateToView}
          onInstallApp={handleInstallClick}
          onHardRefresh={handleHardRefresh}
          chaptersCount={chapters.filter(c => {
            const st = (c.status || '').toUpperCase().trim();
            return st === 'ON' || st === 'PUBLISHED' || st === 'ACTIVE' || st === '';
          }).length}
          videoCount={chapters.filter(c => Boolean((c.video_url || c.youtube_url || '').trim()) && (c.status || '').toLowerCase() === 'published').length}
          faqCount={faqs.length}
          searchCount={searchCount}
          unreadMessagesCount={unreadMessagesCount}
          showLiveRegistration={showLiveRegistration}
          menuVisibility={menuVisibility}
          studentUser={studentUser}
          onLogout={handleStudentLogout}
          pageAccess={pageAccess}
        />
      )}

      {/* Global Embedded YouTube / Video Modal Player (Full Lessons or Q&A Clips) */}
      <VideoModal
        isOpen={Boolean(activeVideoChapter || activeClipModal)}
        onClose={() => {
          setActiveVideoChapter(null);
          setActiveClipModal(null);
        }}
        chapter={activeVideoChapter}
        videoUrl={activeClipModal?.videoUrl}
        startTime={activeClipModal?.startTime}
        endTime={activeClipModal?.endTime}
        isClip={Boolean(activeClipModal?.isClip)}
        title={activeClipModal?.title}
      />

      {/* Mobile Floating Glassmorphic Bottom Navigation (Hidden in 3D Reading Mode and on Desktop) */}
      <BottomNav
        currentView={view}
        onChangeView={navigateToView}
        onOpenSidebar={handleOpenSidebar}
        onHardRefresh={handleHardRefresh}
        onInstallApp={handleInstallClick}
        chaptersCount={chapters.filter(c => {
          const st = (c.status || '').toUpperCase().trim();
          return st === 'ON' || st === 'PUBLISHED' || st === 'ACTIVE' || st === '';
        }).length}
        videoCount={chapters.filter(c => Boolean((c.video_url || c.youtube_url || '').trim()) && (c.status || '').toLowerCase() === 'published').length}
        faqCount={faqs.length}
        searchCount={searchCount}
        menuVisibility={menuVisibility}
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

      {/* Student In-App Message Popup Modal */}
      {(activePopupMessage || testPopupMessage) && (
        <InAppMessageModal
          message={testPopupMessage || activePopupMessage}
          onClose={() => {
            setActivePopupMessage(null);
            setTestPopupMessage(null);
          }}
          onNavigate={navigateToView}
        />
      )}

      {/* Student One-Time Login Modal */}
      <StudentLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => {
          setIsLoginModalOpen(false);
          setPendingProtectedView(null);
          executeNavigation('home');
        }}
        onSuccess={handleStudentLoginSuccess}
        targetView={pendingProtectedView || 'dashboard'}
        onOpenRegister={() => {
          setIsLoginModalOpen(false);
          setPendingProtectedView(null);
          executeNavigation('register');
        }}
      />

      {/* Global Student Feedback Toast */}
      {globalToast && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 10060,
          background: globalToast.type === 'error' ? '#ef4444' : '#10b981',
          color: '#ffffff',
          padding: '0.75rem 1.25rem',
          borderRadius: '12px',
          boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
          fontWeight: 700,
          fontSize: '0.88rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          animation: 'stLoginFadeIn 0.25s ease'
        }}>
          <span>{globalToast.type === 'error' ? '⚠️' : '✓'}</span>
          <span>{globalToast.msg}</span>
        </div>
      )}
    </div>
  );
}
