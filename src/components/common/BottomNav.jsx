import React, { useState } from 'react';
import { 
  Menu, BookOpen, RotateCw, Radio, Search, Home, 
  LayoutDashboard, GraduationCap, HelpCircle, User, Heart, Smartphone,
  UserCheck, Mail, BookMarked
} from 'lucide-react';
import { YoutubeIcon } from './YoutubeIcon';
import { isStudentLoggedIn } from '../../utils/studentAuthUtils';

export function BottomNav({ 
  currentView, 
  onChangeView, 
  onOpenSidebar, 
  onHardRefresh, 
  onInstallApp = null,
  chaptersCount = 0,
  videoCount = 0, 
  faqCount = 0,
  searchCount = 0, 
  menuVisibility = null 
}) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Never show bottom nav during active DOCX reading or Admin dashboard
  if (currentView === 'reader' || currentView === 'admin') {
    return null;
  }

  const handleRefreshClick = () => {
    setIsRefreshing(true);
    if (onHardRefresh) {
      onHardRefresh();
    } else {
      window.location.reload();
    }
  };

  const DEFAULT_BOTTOM_IDS = new Set(['menu', 'library', 'videos', 'live', 'search']);

  const navItems = [
    {
      id: 'menu',
      label: 'Menu',
      icon: (active) => <Menu size={19} strokeWidth={active ? 2.5 : 2.1} />,
      onClick: onOpenSidebar
    },
    {
      id: 'home',
      label: 'Home',
      icon: (active) => <Home size={19} strokeWidth={active ? 2.5 : 2} />,
      onClick: () => onChangeView('home')
    },
    {
      id: 'portal',
      label: 'Portal',
      icon: (active) => <UserCheck size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#8b5cf6' : 'currentColor'} />,
      onClick: () => onChangeView('portal')
    },
    {
      id: 'dashboard',
      label: 'Dashboard',
      badge: 'TRACK',
      icon: (active) => <LayoutDashboard size={19} strokeWidth={active ? 2.5 : 2} color={active ? '#0ea5e9' : 'currentColor'} />,
      onClick: () => onChangeView('dashboard')
    },
    {
      id: 'messages',
      label: 'Messages',
      icon: (active) => <Mail size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#3b82f6' : 'currentColor'} />,
      onClick: () => onChangeView('messages')
    },
    ...(isStudentLoggedIn() ? [{
      id: 'books',
      label: 'Books',
      icon: (active) => <BookMarked size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#6366f1' : 'currentColor'} />,
      onClick: () => onChangeView('books')
    }] : []),
    {
      id: 'library',
      label: 'Notes',
      badge: chaptersCount > 0 ? chaptersCount : null,
      icon: (active) => <BookOpen size={19} strokeWidth={active ? 2.5 : 1.9} />,
      onClick: () => onChangeView('library')
    },
    {
      id: 'search',
      label: 'Search',
      badge: searchCount > 0 ? searchCount : null,
      icon: (active) => <Search size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? 'var(--accent-color, #1a73e8)' : 'currentColor'} />,
      onClick: () => onChangeView('search')
    },
    {
      id: 'videos',
      label: 'Videos',
      badge: videoCount > 0 ? videoCount : null,
      icon: (active) => <YoutubeIcon size={19} color={active ? '#e50914' : 'currentColor'} />,
      onClick: () => onChangeView('videos')
    },
    {
      id: 'live',
      label: 'Live',
      badge: 'LIVE',
      icon: (active) => <Radio size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#e11d48' : 'currentColor'} />,
      onClick: () => onChangeView('live')
    },
    {
      id: 'register',
      label: 'Register',
      badge: 'NEW',
      icon: (active) => <GraduationCap size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#6366f1' : 'currentColor'} />,
      onClick: () => onChangeView('register')
    },
    {
      id: 'faq',
      label: 'FAQ',
      badge: faqCount > 0 ? faqCount : null,
      icon: (active) => <HelpCircle size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#f59e0b' : 'currentColor'} />,
      onClick: () => onChangeView('faq')
    },
    {
      id: 'about',
      label: 'About',
      icon: (active) => <User size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#8b5cf6' : 'currentColor'} />,
      onClick: () => onChangeView('about')
    },
    {
      id: 'donate',
      label: 'Donate',
      badge: 'Support',
      icon: (active) => <Heart size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#e91e63' : 'currentColor'} />,
      onClick: () => onChangeView('donate')
    },
    {
      id: 'install',
      label: 'Install',
      badge: 'PWA',
      icon: (active) => <Smartphone size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#00bcd4' : 'currentColor'} />,
      onClick: onInstallApp || onOpenSidebar
    }
  ];

  const customBottomOrder = Array.isArray(menuVisibility?.bottom_order) ? menuVisibility.bottom_order : null;

  const orderedNavItems = customBottomOrder && customBottomOrder.length > 0
    ? [...navItems].sort((a, b) => {
        const idxA = customBottomOrder.indexOf(a.id);
        const idxB = customBottomOrder.indexOf(b.id);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return 0;
      })
    : navItems;

  const visibleNavItems = orderedNavItems.filter((item) => {
    if (menuVisibility?.bottom) {
      if (menuVisibility.bottom[item.id] !== undefined) {
        return Boolean(menuVisibility.bottom[item.id]);
      }
      return DEFAULT_BOTTOM_IDS.has(item.id);
    }
    return DEFAULT_BOTTOM_IDS.has(item.id);
  }).slice(0, 6); // Enforce max 6 items on mobile bottom bar

  if (visibleNavItems.length === 0) {
    return null;
  }

  return (
    <nav className="bottom-floating-nav" aria-label="Mobile Bottom Navigation">
      <div className="bottom-nav-inner">
        {visibleNavItems.map((item) => {
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-tab ${isActive ? 'active' : ''} ${item.id === 'videos' && isActive ? 'videos-active' : ''} ${item.id === 'sync' ? 'sync-tab' : ''}`}
              onClick={item.onClick}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              title={item.id === 'sync' ? 'Hard Refresh & Sync Data' : item.label}
            >
              <div className="bottom-nav-icon-box">
                {item.icon(isActive)}
                {item.badge && !isActive && (
                  <span className="bottom-nav-badge">{item.badge}</span>
                )}
              </div>
              <span className="bottom-nav-label">{item.label}</span>
              {isActive && <span className="bottom-nav-active-pill"></span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
