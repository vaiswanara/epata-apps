import React, { useEffect, useState } from 'react';
import {
  X,
  Search,
  Home,
  BookOpen,
  Video,
  Radio,
  HelpCircle,
  Heart,
  Smartphone,
  ExternalLink,
  Sparkles,
  ChevronRight,
  RotateCw,
  User,
  ScrollText,
  GraduationCap,
  LayoutDashboard,
  Mail,
  UserCheck,
  BookMarked
} from 'lucide-react';
import { YoutubeIcon } from './YoutubeIcon';
import { isStudentLoggedIn } from '../../utils/studentAuthUtils';

export function SidebarDrawer({
  isOpen,
  onClose,
  currentView = 'home',
  onNavigate,
  onInstallApp,
  onHardRefresh,
  chaptersCount = 0,
  videoCount = 0,
  faqCount = 0,
  searchCount = 0,
  unreadMessagesCount = 0,
  showLiveRegistration = true,
  menuVisibility = null,
  studentUser = null,
  onLogout = null,
  pageAccess = null
}) {
  const [isSyncing, setIsSyncing] = useState(false);

  // Close on Escape key (mobile drawer mode)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && window.innerWidth < 1024) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background scroll when sidebar is open on mobile
  useEffect(() => {
    if (isOpen && window.innerWidth < 1024) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const handleNavClick = (viewTarget) => {
    if (onNavigate) {
      onNavigate(viewTarget);
    }
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  const handleInstallClick = () => {
    if (window.innerWidth < 1024) {
      onClose();
    }
    if (onInstallApp) {
      onInstallApp();
    }
  };

  const handleSyncClick = () => {
    setIsSyncing(true);
    if (onHardRefresh) {
      onHardRefresh();
    } else {
      window.location.reload();
    }
  };

  const navItems = [
    // Main Navigation Group
    {
      id: 'home',
      group: 'main',
      label: 'Home',
      icon: <Home size={19} />,
      badge: null,
      onClick: () => handleNavClick('home')
    },
    ...(isStudentLoggedIn() ? [{
      id: 'books',
      group: 'main',
      label: 'Books',
      icon: <BookMarked size={19} color="#6366f1" />,
      badge: 'LIBRARY',
      onClick: () => handleNavClick('books')
    }] : []),
    {
      id: 'library',
      group: 'main',
      label: 'Notes',
      icon: <BookOpen size={19} />,
      badge: chaptersCount > 0 ? chaptersCount : null,
      onClick: () => handleNavClick('library')
    },
    {
      id: 'search',
      group: 'main',
      label: 'Search',
      icon: <Search size={19} />,
      badge: searchCount > 0 ? searchCount : null,
      onClick: () => handleNavClick('search')
    },
    {
      id: 'videos',
      group: 'main',
      label: 'Videos',
      icon: <YoutubeIcon size={19} color="currentColor" />,
      badge: videoCount > 0 ? videoCount : null,
      onClick: () => handleNavClick('videos')
    },
    {
      id: 'live',
      group: 'main',
      label: 'Live',
      icon: <Radio size={19} />,
      badge: 'LIVE',
      isLiveBadge: true,
      onClick: () => handleNavClick('live')
    },
    {
      id: 'register',
      group: 'main',
      label: 'Live Registration',
      icon: <GraduationCap size={19} color="#6366f1" />,
      badge: 'NEW',
      onClick: () => handleNavClick('register')
    },
    {
      id: 'faq',
      group: 'main',
      label: 'FAQ',
      icon: <HelpCircle size={19} />,
      badge: faqCount > 0 ? faqCount : null,
      onClick: () => handleNavClick('faq')
    },
    {
      id: 'about',
      group: 'main',
      label: 'About Me',
      icon: <User size={19} color="#8b5cf6" />,
      badge: null,
      onClick: () => handleNavClick('about')
    },
    {
      id: 'donate',
      group: 'main',
      label: 'Donate',
      icon: <Heart size={19} color="#e91e63" />,
      badge: 'Support',
      isDonateBadge: true,
      onClick: () => handleNavClick('donate')
    },
    {
      id: 'install',
      group: 'main',
      label: 'Install',
      icon: <Smartphone size={19} color="#00bcd4" />,
      badge: 'PWA',
      onClick: handleInstallClick
    },

    // Student Navigation Group
    {
      id: 'portal',
      group: 'student',
      label: 'Student Portal',
      icon: <UserCheck size={19} color="#8b5cf6" />,
      badge: studentUser ? 'VERIFIED' : null,
      isPortalBadge: Boolean(studentUser),
      onClick: () => handleNavClick('portal')
    },
    {
      id: 'dashboard',
      group: 'student',
      label: 'Dashboard',
      icon: <LayoutDashboard size={19} color="#0ea5e9" />,
      badge: 'TRACK',
      onClick: () => handleNavClick('dashboard')
    },
    {
      id: 'messages',
      group: 'student',
      label: 'Messages',
      icon: <Mail size={19} color="#3b82f6" />,
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : null,
      isMessagesBadge: unreadMessagesCount > 0,
      onClick: () => handleNavClick('messages')
    }
  ];

  const customOrder = Array.isArray(menuVisibility?.sidebar_order) ? menuVisibility.sidebar_order : null;

  const getOrderedItems = (items) => {
    if (!customOrder || customOrder.length === 0) return items;
    return [...items].sort((a, b) => {
      const idxA = customOrder.indexOf(a.id);
      const idxB = customOrder.indexOf(b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });
  };

  const visibleNavItems = navItems.filter((item) => {
    if (menuVisibility?.sidebar && menuVisibility.sidebar[item.id] === false) {
      return false;
    }
    return true;
  });

  const mainNavItems = getOrderedItems(visibleNavItems.filter((item) => item.group === 'main'));
  const studentNavItems = getOrderedItems(visibleNavItems.filter((item) => item.group === 'student'));

  const renderNavItem = (item) => {
    const isActive = currentView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
        onClick={item.onClick}
      >
        <span className="sidebar-nav-icon">{item.icon}</span>
        <span className="sidebar-nav-label">{item.label}</span>
        {item.badge && (
          <span
            className={`sidebar-nav-badge ${
              item.isLiveBadge
                ? 'live-badge'
                : item.isDonateBadge
                ? 'donate-badge'
                : item.isMessagesBadge
                ? 'messages-unread-glow-badge'
                : item.isPortalBadge
                ? 'portal-verified-badge'
                : ''
            }`}
            style={item.isPortalBadge ? { background: 'rgba(16, 185, 129, 0.15)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.3)' } : {}}
          >
            {item.isLiveBadge && <span className="sidebar-live-dot" />}
            {item.badge}
          </span>
        )}
        <ChevronRight size={15} className="sidebar-nav-arrow" />
      </button>
    );
  };

  return (
    <>
      {/* Backdrop overlay with blur */}
      <div
        className={`app-sidebar-backdrop ${isOpen ? 'active' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out Sidebar Drawer */}
      <aside
        className={`app-sidebar-drawer ${isOpen ? 'open' : ''}`}
        aria-label="Main Navigation Menu"
      >
        {/* Brand Header */}
        <div className="sidebar-header">
          <div className="sidebar-brand-wrapper" onClick={() => handleNavClick('home')} role="button" tabIndex={0}>
            <div className="sidebar-logo-box">
              <img
                src="icons/icon-512.png"
                alt="e-PATA Logo"
                className="sidebar-logo-img"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = 'logo.png';
                }}
              />
            </div>
            <div className="sidebar-brand-info">
              <div className="sidebar-brand-title">
                e-PATA <span className="sidebar-brand-version">v2.0</span>
              </div>
              <div className="sidebar-brand-subtitle">Study Reader & Learning Hub</div>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            title="Close Menu"
            aria-label="Close Navigation Menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Navigation Area */}
        <div className="sidebar-nav-content">
          {/* Authenticated Student Profile Card */}
          {studentUser && (
            <div style={{
              margin: '0.6rem 0.85rem 0.85rem',
              padding: '0.75rem 0.85rem',
              background: 'linear-gradient(135deg, rgba(26, 115, 232, 0.08) 0%, rgba(99, 102, 241, 0.12) 100%)',
              border: '1px solid rgba(26, 115, 232, 0.22)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                <div style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #1a73e8, #4338ca)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  flexShrink: 0
                }}>
                  {(studentUser.first_name || studentUser.full_name || 'S')[0].toUpperCase()}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}>
                    {studentUser.full_name || studentUser.first_name || 'Enrolled Student'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    Batch: {studentUser.batch_name || studentUser.batch || 'General'}
                  </div>
                </div>
              </div>
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.innerWidth < 1024) onClose();
                    onLogout();
                  }}
                  title="Logout student from this device"
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#dc2626',
                    padding: '0.24rem 0.55rem',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  Logout
                </button>
              )}
            </div>
          )}

          {/* 1. Main Navigation Section */}
          {mainNavItems.length > 0 && (
            <div className="sidebar-nav-section">
              <div className="sidebar-section-label">MAIN NAVIGATION</div>
              <nav className="sidebar-nav-list">
                {mainNavItems.map(renderNavItem)}
              </nav>
            </div>
          )}

          {/* 2. Student Navigation Section */}
          {studentNavItems.length > 0 && (
            <div className="sidebar-nav-section" style={{ marginTop: mainNavItems.length > 0 ? '0.65rem' : 0 }}>
              <div className="sidebar-divider" style={{ margin: '0.65rem 0.5rem 0.85rem' }} />
              <div className="sidebar-section-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>STUDENT NAVIGATION</span>
                {studentUser && (
                  <span style={{
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(16, 185, 129, 0.16)',
                    color: '#059669',
                    letterSpacing: '0.02em'
                  }}>
                    LOGGED IN
                  </span>
                )}
              </div>
              <nav className="sidebar-nav-list">
                {studentNavItems.map(renderNavItem)}
              </nav>
            </div>
          )}

          {/* External Links Section */}
          <div className="sidebar-divider" />
          <div className="sidebar-section-label">EXTERNAL RESOURCES</div>
          <div className="sidebar-external-list">
            <a
              href="https://vaiswanara.com/jyotisha"
              target="_blank"
              rel="noopener noreferrer"
              className="sidebar-external-item"
              onClick={() => {
                if (window.innerWidth < 1024) onClose();
              }}
            >
              <div className="sidebar-external-icon-box jyotisha-icon">
                <Sparkles size={18} />
              </div>
              <div className="sidebar-external-info">
                <div className="sidebar-external-title">Jyotisha</div>
                <div className="sidebar-external-subtitle">vaiswanara.com/jyotisha</div>
              </div>
              <ExternalLink size={16} className="sidebar-external-link-icon" />
            </a>

            {/* App Sync & Refresh styled identically right under Jyotisha */}
            <button
              type="button"
              className="sidebar-external-item"
              onClick={() => {
                handleSyncClick();
                if (window.innerWidth < 1024) onClose();
              }}
              title="Hard Refresh & Sync Study Materials"
              style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              <div className="sidebar-external-icon-box" style={{ background: 'linear-gradient(135deg, rgba(26, 115, 232, 0.15), rgba(66, 133, 244, 0.25))', color: '#1a73e8' }}>
                <RotateCw size={18} className={isSyncing ? 'spin-anim' : ''} />
              </div>
              <div className="sidebar-external-info">
                <div className="sidebar-external-title">App Sync & Refresh</div>
                <div className="sidebar-external-subtitle">Hard refresh & update cache</div>
              </div>
            </button>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-footer-text">
            © {new Date().getFullYear()} <strong>e-PATA</strong> • Digital Vedic Sanctuary
          </div>
        </div>
      </aside>
    </>
  );
}
