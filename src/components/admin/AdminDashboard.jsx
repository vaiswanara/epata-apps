import React, { useState, useMemo } from 'react';
import { 
  Plus, Download, ArrowLeft, LogOut, Search, Edit2, Trash2, 
  Eye, EyeOff, ArrowUp, ArrowDown, CheckCircle2, AlertCircle, Layers, BookOpen, 
  Globe, BookMarked, Calendar, List, FileText, ExternalLink, Database, Video,
  LayoutDashboard, Settings, Radio, HelpCircle, Tag, MessageCircle, GraduationCap,
  Menu, Home, User, Heart, Smartphone, RotateCcw, Sliders, Mail, Bookmark,
  Lock, Unlock, ShieldCheck, ScrollText, UserCheck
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
import { WhatsAppManager } from './WhatsAppManager';
import { StudentManager } from './StudentManager';
import { InAppMessageManager } from './InAppMessageManager';
import MessageTemplatesManager from './MessageTemplatesManager';
import { BooksManager } from './BooksManager';
import { ConfirmModal } from '../common/ConfirmModal';
import { VideoModal } from '../common/VideoModal';
import { api } from '../../services/api';
import { isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';
import { DEFAULT_PROTECTED_PAGES } from '../../utils/studentAuthUtils';

export function AdminDashboard({
  chapters,
  masterData,
  liveClasses = [],
  faqs = [],
  students = [],
  onRefresh,
  onBackToLibrary,
  onGoHome,
  onLogout,
  onPreviewChapter,
  showLiveRegistration = true,
  onToggleRegistrationVisibility,
  menuVisibility = null,
  onUpdateMenuVisibility = null,
  pageAccess = null,
  onUpdatePageAccess = null,
  onTriggerTestPopup = null
}) {
  // Main Tabs: 'general' | 'notes' | 'live' | 'faq' | 'students' | 'messages' | 'settings'
  const [mainTab, setMainTab] = useState('notes');
  // Notes & Videos Sub-Tabs: 'chapters' | 'languages' | 'subjects' | 'batches'
  const [notesSubTab, setNotesSubTab] = useState('chapters');
  // Messages Sub-Tabs: 'inapp' | 'whatsapp' | 'templates'
  const [messagesSubTab, setMessagesSubTab] = useState('inapp');
  const [composerInitialTemplate, setComposerInitialTemplate] = useState(null);
  const [composerWhatsAppTemplate, setComposerWhatsAppTemplate] = useState(null);

  // WhatsApp Pre-selection state
  const [selectedWhatsAppChapter, setSelectedWhatsAppChapter] = useState(null);
  const [selectedWhatsAppBatch, setSelectedWhatsAppBatch] = useState('all');
  const [whatsAppRecipient, setWhatsAppRecipient] = useState(null);

  const handleOpenWhatsAppShare = (chap) => {
    setSelectedWhatsAppChapter(chap);
    setWhatsAppRecipient(null);
    if (chap && chap.batch) {
      setSelectedWhatsAppBatch(chap.batch);
    } else {
      setSelectedWhatsAppBatch('all');
    }
    setMainTab('messages');
    setMessagesSubTab('whatsapp');
  };

  const handleOpenWhatsAppForStudent = (student) => {
    setWhatsAppRecipient(student);
    if (student && student.batch) {
      setSelectedWhatsAppBatch(student.batch);
    }
    setMainTab('messages');
    setMessagesSubTab('whatsapp');
  };

  const handleUseTemplateInApp = (tpl) => {
    setComposerInitialTemplate(tpl);
    setMessagesSubTab('inapp');
  };

  const handleUseTemplateInWhatsApp = (tpl) => {
    setComposerWhatsAppTemplate(tpl);
    setMessagesSubTab('whatsapp');
  };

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

  // Menu items config for navigation visibility control
  const sidebarMenuItems = useMemo(() => [
    { id: 'home', label: 'Home', desc: 'Welcome banner & featured study materials', icon: <Home size={16} /> },
    { id: 'portal', label: 'Student Portal', desc: 'Enrolled student profile & registration details', icon: <UserCheck size={16} color="#8b5cf6" /> },
    { id: 'dashboard', label: 'Dashboard', desc: 'Student progress & completion dashboard', icon: <LayoutDashboard size={16} color="#0ea5e9" /> },
    { id: 'messages', label: 'Messages', desc: 'In-app broadcasts and teacher announcements', icon: <Mail size={16} color="#3b82f6" /> },
    { id: 'books', label: 'Books', desc: 'Classical Astrology library and reference texts', icon: <BookMarked size={16} color="#6366f1" /> },
    { id: 'library', label: 'Notes', desc: 'DOCX chapters & study materials library', icon: <BookOpen size={16} /> },
    { id: 'search', label: 'Search', desc: 'Full-text study transcripts search', icon: <Search size={16} /> },
    { id: 'videos', label: 'Videos', desc: 'Video lectures & YouTube gallery', icon: <YoutubeIcon size={16} color="#e50914" /> },
    { id: 'live', label: 'Live', desc: 'Live classes & streaming hub', icon: <Radio size={16} color="#e11d48" /> },
    { id: 'register', label: 'Live Registration', desc: 'Public student enrollment & intake form', icon: <GraduationCap size={16} color="#6366f1" /> },
    { id: 'faq', label: 'FAQ', desc: 'Frequently asked questions & Q&A', icon: <HelpCircle size={16} color="#f59e0b" /> },
    { id: 'about', label: 'About Me', desc: 'Instructor profile & philosophy link', icon: <User size={16} color="#8b5cf6" /> },
    { id: 'donate', label: 'Donate', desc: 'Voluntary guru dakshina / support', icon: <Heart size={16} color="#e91e63" /> },
    { id: 'install', label: 'Install App', desc: 'PWA home screen install prompt', icon: <Smartphone size={16} color="#00bcd4" /> }
  ], []);

  const DEFAULT_BOTTOM_IDS = useMemo(() => new Set(['menu', 'library', 'videos', 'live', 'search']), []);

  const bottomMenuItems = useMemo(() => [
    { id: 'menu', label: 'Menu', desc: 'Sidebar drawer mobile trigger', icon: <Menu size={16} /> },
    { id: 'home', label: 'Home', desc: 'Quick jump to welcome home page', icon: <Home size={16} /> },
    { id: 'portal', label: 'Student Portal', desc: 'Instant access to enrolled student profile', icon: <UserCheck size={16} color="#8b5cf6" /> },
    { id: 'dashboard', label: 'Dashboard', desc: 'Student progress & completion tracker', icon: <LayoutDashboard size={16} color="#0ea5e9" /> },
    { id: 'messages', label: 'Messages', desc: 'Instant access to message announcements', icon: <Mail size={16} color="#3b82f6" /> },
    { id: 'books', label: 'Books', desc: 'Instant access to classical astrology books', icon: <BookMarked size={16} color="#6366f1" /> },
    { id: 'library', label: 'Notes', desc: 'Instant access to study notes library', icon: <BookOpen size={16} /> },
    { id: 'search', label: 'Search', desc: 'Instant search across transcripts', icon: <Search size={16} /> },
    { id: 'videos', label: 'Videos', desc: 'Instant access to video lessons', icon: <YoutubeIcon size={16} color="#e50914" /> },
    { id: 'live', label: 'Live', desc: 'Instant access to live classes', icon: <Radio size={16} color="#e11d48" /> },
    { id: 'register', label: 'Live Registration', desc: 'Student admission & registration form', icon: <GraduationCap size={16} color="#6366f1" /> },
    { id: 'faq', label: 'FAQ', desc: 'Frequently asked questions & answers', icon: <HelpCircle size={16} color="#f59e0b" /> },
    { id: 'about', label: 'About Me', desc: 'Teacher profile & bio page', icon: <User size={16} color="#8b5cf6" /> },
    { id: 'donate', label: 'Donate', desc: 'Voluntary guru dakshina support', icon: <Heart size={16} color="#e91e63" /> },
    { id: 'install', label: 'Install App', desc: 'Install PWA to home screen', icon: <Smartphone size={16} color="#00bcd4" /> }
  ], []);

  // Ordered lists based on admin-saved sequence
  const orderedSidebarItems = useMemo(() => {
    const order = menuVisibility?.sidebar_order;
    if (!Array.isArray(order) || order.length === 0) return sidebarMenuItems;
    const list = [...sidebarMenuItems];
    return list.sort((a, b) => {
      const idxA = order.indexOf(a.id);
      const idxB = order.indexOf(b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });
  }, [sidebarMenuItems, menuVisibility?.sidebar_order]);

  const orderedBottomItems = useMemo(() => {
    const order = menuVisibility?.bottom_order;
    if (!Array.isArray(order) || order.length === 0) return bottomMenuItems;
    const list = [...bottomMenuItems];
    return list.sort((a, b) => {
      const idxA = order.indexOf(a.id);
      const idxB = order.indexOf(b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });
  }, [bottomMenuItems, menuVisibility?.bottom_order]);

  const getIsBottomItemVisible = (id) => {
    if (menuVisibility?.bottom && menuVisibility.bottom[id] !== undefined) {
      return Boolean(menuVisibility.bottom[id]);
    }
    return DEFAULT_BOTTOM_IDS.has(id);
  };

  const visibleBottomCount = useMemo(() => {
    return bottomMenuItems.filter(item => getIsBottomItemVisible(item.id)).length;
  }, [bottomMenuItems, menuVisibility, DEFAULT_BOTTOM_IDS]);

  const [savingVisibility, setSavingVisibility] = useState(false);

  // Move Menu Item Up or Down
  const handleMoveMenuItem = async (group, index, direction) => {
    const isSidebar = group === 'sidebar';
    const currentList = isSidebar ? orderedSidebarItems : orderedBottomItems;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentList.length) return;

    const newOrderedList = [...currentList];
    const [moved] = newOrderedList.splice(index, 1);
    newOrderedList.splice(targetIndex, 0, moved);

    const newOrderIds = newOrderedList.map(item => item.id);

    const updated = {
      sidebar: { ...(menuVisibility?.sidebar || {}) },
      bottom: { ...(menuVisibility?.bottom || {}) },
      sidebar_order: isSidebar ? newOrderIds : (menuVisibility?.sidebar_order || sidebarMenuItems.map(i => i.id)),
      bottom_order: !isSidebar ? newOrderIds : (menuVisibility?.bottom_order || bottomMenuItems.map(i => i.id))
    };

    if (onUpdateMenuVisibility) {
      setSavingVisibility(true);
      try {
        await onUpdateMenuVisibility(updated);
        showFeedback(`Moved "${moved.label}" ${direction} in ${isSidebar ? 'Sidebar Drawer' : 'Bottom Navigation'}.`, 'success');
      } catch (err) {
        showFeedback(err.message || 'Failed to update menu order.', 'error');
      } finally {
        setSavingVisibility(false);
      }
    }
  };

  const handleToggleMenuVisibility = async (group, itemId) => {
    let currentVal;
    if (group === 'bottom') {
      currentVal = getIsBottomItemVisible(itemId);
    } else {
      currentVal = menuVisibility?.sidebar?.[itemId] !== false;
    }
    const nextVal = !currentVal;

    // Enforce Maximum 6 items on mobile bottom navigation bar
    if (group === 'bottom' && nextVal === true && visibleBottomCount >= 6) {
      showFeedback('Maximum 6 pages allowed on the Mobile Bottom Navigation bar. Please hide another item before enabling this.', 'warning');
      return;
    }

    const updated = {
      sidebar: { ...(menuVisibility?.sidebar || {}) },
      bottom: { ...(menuVisibility?.bottom || {}) },
      sidebar_order: menuVisibility?.sidebar_order || sidebarMenuItems.map(i => i.id),
      bottom_order: menuVisibility?.bottom_order || bottomMenuItems.map(i => i.id)
    };
    updated[group][itemId] = nextVal;

    if (onUpdateMenuVisibility) {
      setSavingVisibility(true);
      try {
        await onUpdateMenuVisibility(updated);
        showFeedback(
          `${itemId.toUpperCase()} menu is now ${nextVal ? 'VISIBLE' : 'HIDDEN'} in ${group === 'sidebar' ? 'Sidebar Drawer' : 'Bottom Navigation'}.`,
          'success'
        );
      } catch (err) {
        showFeedback(err.message || 'Failed to update visibility.', 'error');
      } finally {
        setSavingVisibility(false);
      }
    }
  };

  const handleShowAllMenus = async () => {
    const allVisible = {
      sidebar: {
        home: true,
        portal: true,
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
        home: false,
        portal: false,
        dashboard: false,
        messages: false,
        library: true,
        search: true,
        videos: true,
        live: true,
        register: false,
        faq: false,
        about: false,
        donate: false,
        install: false
      },
      sidebar_order: menuVisibility?.sidebar_order || sidebarMenuItems.map(i => i.id),
      bottom_order: menuVisibility?.bottom_order || bottomMenuItems.map(i => i.id)
    };
    if (onUpdateMenuVisibility) {
      setSavingVisibility(true);
      try {
        await onUpdateMenuVisibility(allVisible);
        showFeedback('All Sidebar menus and recommended Bottom Bar tabs are now VISIBLE.', 'success');
      } catch (err) {
        showFeedback(err.message || 'Failed to update visibility.', 'error');
      } finally {
        setSavingVisibility(false);
      }
    }
  };

  // Student Login Page Access Control List & Handlers
  const protectedPageItems = useMemo(() => [
    { id: 'dashboard', label: 'Student Dashboard', desc: 'Personal progress, learning streaks & bookmarks tracker', icon: <LayoutDashboard size={16} color="#0ea5e9" /> },
    { id: 'messages', label: 'Messages & Broadcasts', desc: 'Direct class announcements, updates & notifications', icon: <Mail size={16} color="#6366f1" /> },
    { id: 'live', label: 'Live Classes', desc: 'Google Meet live classroom links & active schedules', icon: <Radio size={16} color="#e11d48" /> },
    { id: 'library', label: 'Study Notes & Library', desc: 'Full digital reader, syllabus chapters and lessons', icon: <BookOpen size={16} color="#1a73e8" /> },
    { id: 'videos', label: 'Video Lessons Hub', desc: 'Interactive video lessons, recordings & YouTube lectures', icon: <YoutubeIcon size={16} color="#e50914" /> },
    { id: 'search', label: 'Audio Transcript Search', desc: 'Search spoken concepts across all class recordings', icon: <Search size={16} color="#0284c7" /> },
    { id: 'faq', label: 'Q&A Hub (FAQ)', desc: 'Frequently asked student questions and video answers', icon: <HelpCircle size={16} color="#f59e0b" /> },
    { id: 'about', label: 'About Me', desc: 'Teacher profile, mission and educational background', icon: <User size={16} color="#8b5cf6" /> },
    { id: 'philosophy', label: 'Teaching Philosophy', desc: 'Class principles, methodologies and core values', icon: <ScrollText size={16} color="#10b981" /> },
    { id: 'donate', label: 'Voluntary Support', desc: 'Support the project and digital Vedic educational initiative', icon: <Heart size={16} color="#e91e63" /> }
  ], []);

  const getIsPageProtected = (id) => {
    if (pageAccess && pageAccess[id] !== undefined) {
      return Boolean(pageAccess[id]);
    }
    return Boolean(DEFAULT_PROTECTED_PAGES[id]);
  };

  const [savingPageAccess, setSavingPageAccess] = useState(false);

  const handleTogglePageProtection = async (pageId) => {
    const currentVal = getIsPageProtected(pageId);
    const nextVal = !currentVal;
    const updated = {
      ...(pageAccess || DEFAULT_PROTECTED_PAGES),
      [pageId]: nextVal
    };

    if (onUpdatePageAccess) {
      setSavingPageAccess(true);
      try {
        await onUpdatePageAccess(updated);
        showFeedback(
          `${pageId.toUpperCase()} page now ${nextVal ? 'REQUIRES LOGIN' : 'HAS PUBLIC ACCESS'}.`,
          'success'
        );
      } catch (err) {
        showFeedback(err.message || 'Failed to update page access settings.', 'error');
      } finally {
        setSavingPageAccess(false);
      }
    }
  };

  const handleResetDefaultProtection = async () => {
    const defaults = {
      dashboard: true,
      messages: true,
      live: true,
      library: false,
      videos: false,
      search: false,
      faq: false,
      about: false,
      philosophy: false,
      donate: false
    };
    if (onUpdatePageAccess) {
      setSavingPageAccess(true);
      try {
        await onUpdatePageAccess(defaults);
        showFeedback('Page access controls reset to default (Dashboard, Messages & Live protected).', 'success');
      } catch (err) {
        showFeedback(err.message || 'Failed to reset page access settings.', 'error');
      } finally {
        setSavingPageAccess(false);
      }
    }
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

          <div className="admin-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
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
            className={`admin-main-tab-chip ${mainTab === 'books' ? 'active' : ''}`}
            onClick={() => setMainTab('books')}
          >
            <BookMarked size={17} color="#6366f1" />
            <span>Books</span>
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
            className={`admin-main-tab-chip ${mainTab === 'students' ? 'active' : ''}`}
            onClick={() => setMainTab('students')}
          >
            <GraduationCap size={17} color="#4f46e5" />
            <span>Students</span>
          </button>

          <button
            type="button"
            className={`admin-main-tab-chip ${mainTab === 'messages' ? 'active' : ''}`}
            onClick={() => setMainTab('messages')}
          >
            <Mail size={17} color="#3b82f6" />
            <span>Messages</span>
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

        {/* Messages Sub-Tabs Bar: In-App Message, WhatsApp, Templates */}
        {mainTab === 'messages' && (
          <div className="admin-sub-tabs-bar">
            <button
              type="button"
              className={`admin-sub-tab-chip ${messagesSubTab === 'inapp' ? 'active' : ''}`}
              onClick={() => setMessagesSubTab('inapp')}
            >
              <Mail size={15} />
              <span>1. In-App Message</span>
            </button>

            <button
              type="button"
              className={`admin-sub-tab-chip ${messagesSubTab === 'whatsapp' ? 'active' : ''}`}
              onClick={() => setMessagesSubTab('whatsapp')}
            >
              <MessageCircle size={15} color="#25D366" />
              <span>2. WhatsApp</span>
            </button>

            <button
              type="button"
              className={`admin-sub-tab-chip ${messagesSubTab === 'templates' ? 'active' : ''}`}
              onClick={() => setMessagesSubTab('templates')}
            >
              <Bookmark size={15} color="#6366f1" />
              <span>3. Templates</span>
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

            {/* 🧭 Navigation Menu Visibility Controls (Sidebar & Bottom Bar) */}
            <div className="general-quick-hub" style={{ marginTop: '1.25rem' }}>
              <div className="quick-hub-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h3 className="quick-hub-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Sliders size={20} color="#1a73e8" />
                    <span>Navigation Menu Visibility Controls</span>
                  </h3>
                  <p className="quick-hub-desc">
                    Show or hide individual menu items in the Sidebar Drawer and Mobile Bottom Navigation bar. Changes sync and persist instantly across the app.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleShowAllMenus}
                    style={{ fontSize: '0.82rem', padding: '0.42rem 0.85rem' }}
                    title="Turn ON all menu items across sidebar and bottom bar"
                    disabled={savingVisibility}
                  >
                    <RotateCcw size={14} />
                    <span>Show All Menus</span>
                  </button>
                </div>
              </div>

              {/* Grid with 2 Cards: Sidebar Drawer & Bottom Bar */}
              <div className="menu-visibility-container">
                {/* Column 1: Sidebar Drawer Menus */}
                <div className="menu-visibility-card">
                  <div className="menu-card-header">
                    <div className="menu-card-title-box">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h4 className="menu-card-title">📱 Sidebar Drawer Menus</h4>
                        <span className="menu-card-badge">DESKTOP & MOBILE</span>
                      </div>
                      <p className="menu-card-sub">Manage which items appear in the slide-out navigation drawer</p>
                    </div>
                  </div>

                  <div className="menu-items-list">
                    {orderedSidebarItems.map((item, idx) => {
                      const isVisible = menuVisibility?.sidebar?.[item.id] !== false;
                      return (
                        <div key={item.id} className={`menu-item-row ${isVisible ? 'is-visible' : 'is-hidden'}`}>
                          <div className="menu-item-left" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <div style={{ display: 'inline-flex', flexDirection: 'column', gap: 2, marginRight: 4 }}>
                              <button
                                type="button"
                                className="table-action-btn"
                                style={{ padding: '2px 4px', lineHeight: 1, border: 'none', background: 'transparent', cursor: idx === 0 ? 'not-allowed' : 'pointer', opacity: idx === 0 ? 0.35 : 1 }}
                                disabled={idx === 0 || savingVisibility}
                                onClick={() => handleMoveMenuItem('sidebar', idx, 'up')}
                                title={`Move "${item.label}" up in sidebar`}
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                className="table-action-btn"
                                style={{ padding: '2px 4px', lineHeight: 1, border: 'none', background: 'transparent', cursor: idx === orderedSidebarItems.length - 1 ? 'not-allowed' : 'pointer', opacity: idx === orderedSidebarItems.length - 1 ? 0.35 : 1 }}
                                disabled={idx === orderedSidebarItems.length - 1 || savingVisibility}
                                onClick={() => handleMoveMenuItem('sidebar', idx, 'down')}
                                title={`Move "${item.label}" down in sidebar`}
                              >
                                <ArrowDown size={12} />
                              </button>
                            </div>
                            <span className="menu-item-icon-box">{item.icon}</span>
                            <div className="menu-item-text">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span className="menu-item-name">{item.label}</span>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted, #94a3b8)', fontFamily: 'var(--font-mono)' }}>#{idx + 1}</span>
                              </div>
                              <span className="menu-item-desc">{item.desc}</span>
                            </div>
                          </div>
                          <div className="menu-item-right">
                            <button
                              type="button"
                              className={`menu-switch-btn ${isVisible ? 'active' : 'inactive'}`}
                              onClick={() => handleToggleMenuVisibility('sidebar', item.id)}
                              title={isVisible ? `Click to hide "${item.label}" from sidebar` : `Click to show "${item.label}" on sidebar`}
                              disabled={savingVisibility}
                            >
                              <span className="menu-switch-dot" />
                              {isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
                              <span>{isVisible ? 'Visible' : 'Hidden'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Column 2: Mobile Bottom Navigation Bar */}
                <div className="menu-visibility-card">
                  <div className="menu-card-header">
                    <div className="menu-card-title-box">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h4 className="menu-card-title">📱 Bottom Navigation Bar</h4>
                        <span className="menu-card-badge" style={{
                          background: visibleBottomCount >= 6 ? 'rgba(239, 68, 68, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                          color: visibleBottomCount >= 6 ? '#dc2626' : '#d97706'
                        }}>
                          {visibleBottomCount} / 6 ACTIVE
                        </span>
                      </div>
                      <p className="menu-card-sub">
                        Manage tabs in the floating bottom navigation bar on mobile (Maximum 6 pages allowed)
                      </p>
                    </div>
                  </div>

                  <div className="menu-items-list">
                    {orderedBottomItems.map((item, idx) => {
                      const isVisible = getIsBottomItemVisible(item.id);
                      return (
                        <div key={item.id} className={`menu-item-row ${isVisible ? 'is-visible' : 'is-hidden'}`}>
                          <div className="menu-item-left" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <div style={{ display: 'inline-flex', flexDirection: 'column', gap: 2, marginRight: 4 }}>
                              <button
                                type="button"
                                className="table-action-btn"
                                style={{ padding: '2px 4px', lineHeight: 1, border: 'none', background: 'transparent', cursor: idx === 0 ? 'not-allowed' : 'pointer', opacity: idx === 0 ? 0.35 : 1 }}
                                disabled={idx === 0 || savingVisibility}
                                onClick={() => handleMoveMenuItem('bottom', idx, 'up')}
                                title={`Move "${item.label}" up in bottom bar`}
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                className="table-action-btn"
                                style={{ padding: '2px 4px', lineHeight: 1, border: 'none', background: 'transparent', cursor: idx === orderedBottomItems.length - 1 ? 'not-allowed' : 'pointer', opacity: idx === orderedBottomItems.length - 1 ? 0.35 : 1 }}
                                disabled={idx === orderedBottomItems.length - 1 || savingVisibility}
                                onClick={() => handleMoveMenuItem('bottom', idx, 'down')}
                                title={`Move "${item.label}" down in bottom bar`}
                              >
                                <ArrowDown size={12} />
                              </button>
                            </div>
                            <span className="menu-item-icon-box">{item.icon}</span>
                            <div className="menu-item-text">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span className="menu-item-name">{item.label}</span>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted, #94a3b8)', fontFamily: 'var(--font-mono)' }}>#{idx + 1}</span>
                              </div>
                              <span className="menu-item-desc">{item.desc}</span>
                            </div>
                          </div>
                          <div className="menu-item-right">
                            <button
                              type="button"
                              className={`menu-switch-btn ${isVisible ? 'active' : 'inactive'}`}
                              onClick={() => handleToggleMenuVisibility('bottom', item.id)}
                              title={isVisible ? `Click to hide "${item.label}" from bottom bar` : `Click to show "${item.label}" on bottom bar`}
                              disabled={savingVisibility}
                            >
                              <span className="menu-switch-dot" />
                              {isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
                              <span>{isVisible ? 'Visible' : 'Hidden'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Student Login & Page Access Security Controls */}
            <div className="admin-quick-hub-card" style={{ marginTop: '1.75rem', marginBottom: '1.5rem' }}>
              <div className="quick-hub-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h3 className="quick-hub-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <ShieldCheck size={20} color="#10b981" />
                    <span>Student Login & Page Access Controls</span>
                  </h3>
                  <p className="quick-hub-desc">
                    Specify which pages require enrolled students to log in with their WhatsApp number and Date of Birth. Public pages remain accessible to all visitors without any login requirement.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleResetDefaultProtection}
                    style={{ fontSize: '0.82rem', padding: '0.42rem 0.85rem' }}
                    title="Reset to recommended protection: Dashboard, Messages & Live required"
                    disabled={savingPageAccess}
                  >
                    <RotateCcw size={14} />
                    <span>Reset Defaults</span>
                  </button>
                </div>
              </div>

              <div className="menu-visibility-card" style={{ marginTop: '1rem' }}>
                <div className="menu-card-header">
                  <div className="menu-card-title-box">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h4 className="menu-card-title">🔐 Page Security & Authentication Rules</h4>
                      <span className="menu-card-badge" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669' }}>
                        AUTHENTICATION RULES
                      </span>
                    </div>
                    <p className="menu-card-sub">
                      When "Login Required" is enabled, unauthenticated students will be prompted to log in before browsing the page.
                    </p>
                  </div>
                </div>

                <div className="menu-items-list">
                  {protectedPageItems.map(item => {
                    const isProtected = getIsPageProtected(item.id);
                    return (
                      <div key={item.id} className={`menu-item-row ${isProtected ? 'is-visible' : 'is-hidden'}`}>
                        <div className="menu-item-left">
                          <span className="menu-item-icon-box">{item.icon}</span>
                          <div className="menu-item-text">
                            <span className="menu-item-name">{item.label}</span>
                            <span className="menu-item-desc">{item.desc}</span>
                          </div>
                        </div>
                        <div className="menu-item-right">
                          <button
                            type="button"
                            className={`menu-switch-btn ${isProtected ? 'active' : 'inactive'}`}
                            onClick={() => handleTogglePageProtection(item.id)}
                            title={isProtected ? `Click to allow public access for "${item.label}"` : `Click to require login for "${item.label}"`}
                            disabled={savingPageAccess}
                          >
                            <span className="menu-switch-dot" />
                            {isProtected ? <Lock size={13} /> : <Unlock size={13} />}
                            <span>{isProtected ? 'Login Required' : 'Public Access'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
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
                <span>Database: SQLite (epata.db, students.db) & Portable JSON Files (chapters, master_data, live_classes)</span>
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

                          {/* Admin Management Actions: WhatsApp, Edit & Delete */}
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="table-action-btn whatsapp-action-btn"
                                onClick={() => handleOpenWhatsAppShare(chap)}
                                title="Share Chapter via WhatsApp"
                              >
                                <MessageCircle size={16} color="#25D366" />
                              </button>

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

        {/* Tab Books: Classical Astrology Books Library Manager */}
        {mainTab === 'books' && (
          <div className="admin-table-card">
            <BooksManager
              adminToken={api.getToken()}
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

        {/* Tab Students: Student Registration & Enrollment Manager */}
        {mainTab === 'students' && (
          <div className="admin-table-card">
            <StudentManager
              masterData={masterData}
              showFeedback={showFeedback}
              onMessageStudent={handleOpenWhatsAppForStudent}
              showLiveRegistration={showLiveRegistration}
              onToggleRegistrationVisibility={onToggleRegistrationVisibility}
            />
          </div>
        )}

        {/* Tab Messages: 3 Sub-tabs (1. In-App Message, 2. WhatsApp, 3. Templates) */}
        {mainTab === 'messages' && (
          <div className="admin-table-card">
            {messagesSubTab === 'inapp' && (
              <InAppMessageManager
                masterData={masterData}
                onTriggerTestPopup={onTriggerTestPopup}
                showFeedback={showFeedback}
                initialTemplate={composerInitialTemplate}
                onClearInitialTemplate={() => setComposerInitialTemplate(null)}
                onOpenTemplates={() => setMessagesSubTab('templates')}
              />
            )}

            {messagesSubTab === 'whatsapp' && (
              <WhatsAppManager
                chapters={chapters}
                masterData={masterData}
                selectedChapter={selectedWhatsAppChapter}
                onSelectChapter={setSelectedWhatsAppChapter}
                selectedBatch={selectedWhatsAppBatch}
                onSelectBatch={setSelectedWhatsAppBatch}
                recipientStudent={whatsAppRecipient}
                onClearRecipient={() => setWhatsAppRecipient(null)}
                showFeedback={showFeedback}
                onOpenTemplates={() => setMessagesSubTab('templates')}
                initialTemplate={composerWhatsAppTemplate}
                onClearInitialTemplate={() => setComposerWhatsAppTemplate(null)}
              />
            )}

            {messagesSubTab === 'templates' && (
              <MessageTemplatesManager
                onUseTemplate={handleUseTemplateInApp}
                onUseWhatsAppTemplate={handleUseTemplateInWhatsApp}
                showFeedback={showFeedback}
              />
            )}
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
              students={students}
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
