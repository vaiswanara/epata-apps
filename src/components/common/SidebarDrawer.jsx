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
  RotateCw
} from 'lucide-react';
import { YoutubeIcon } from './YoutubeIcon';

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
  searchCount = 0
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
    {
      id: 'home',
      label: 'Home',
      icon: <Home size={19} />,
      badge: null,
      onClick: () => handleNavClick('home')
    },
    {
      id: 'library',
      label: 'Notes',
      icon: <BookOpen size={19} />,
      badge: chaptersCount > 0 ? chaptersCount : null,
      onClick: () => handleNavClick('library')
    },
    {
      id: 'search',
      label: 'Search',
      icon: <Search size={19} />,
      badge: searchCount > 0 ? searchCount : null,
      onClick: () => handleNavClick('search')
    },
    {
      id: 'videos',
      label: 'Videos',
      icon: <YoutubeIcon size={19} color="currentColor" />,
      badge: videoCount > 0 ? videoCount : null,
      onClick: () => handleNavClick('videos')
    },
    {
      id: 'live',
      label: 'Live',
      icon: <Radio size={19} />,
      badge: 'LIVE',
      isLiveBadge: true,
      onClick: () => handleNavClick('live')
    },
    {
      id: 'faq',
      label: 'FAQ',
      icon: <HelpCircle size={19} />,
      badge: faqCount > 0 ? faqCount : null,
      onClick: () => handleNavClick('faq')
    },
    {
      id: 'donate',
      label: 'Donate',
      icon: <Heart size={19} color="#e91e63" />,
      badge: 'Support',
      isDonateBadge: true,
      onClick: () => handleNavClick('donate')
    },
    {
      id: 'install',
      label: 'Install',
      icon: <Smartphone size={19} color="#00bcd4" />,
      badge: 'PWA',
      onClick: handleInstallClick
    }
  ];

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
        aria-hidden={!isOpen}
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
          {/* Main Navigation List */}
          <div className="sidebar-section-label">MAIN NAVIGATION</div>
          <nav className="sidebar-nav-list">
            {navItems.map((item) => {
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
                          : ''
                      }`}
                    >
                      {item.isLiveBadge && <span className="sidebar-live-dot" />}
                      {item.badge}
                    </span>
                  )}
                  <ChevronRight size={15} className="sidebar-nav-arrow" />
                </button>
              );
            })}
          </nav>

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
