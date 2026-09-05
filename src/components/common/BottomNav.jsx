import React, { useState } from 'react';
import { Menu, BookOpen, RotateCw, Radio, Search } from 'lucide-react';
import { YoutubeIcon } from './YoutubeIcon';

export function BottomNav({ currentView, onChangeView, onOpenSidebar, onHardRefresh, videoCount = 0, searchCount = 0 }) {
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

  const navItems = [
    {
      id: 'menu',
      label: 'Menu',
      icon: (active) => <Menu size={20} strokeWidth={2.2} />,
      onClick: onOpenSidebar
    },
    {
      id: 'library',
      label: 'Notes',
      icon: (active) => <BookOpen size={19} strokeWidth={active ? 2.5 : 1.9} />,
      onClick: () => onChangeView('library')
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
      icon: (active) => <Radio size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? '#e11d48' : 'currentColor'} />,
      onClick: () => onChangeView('live')
    },
    {
      id: 'search',
      label: 'Search',
      badge: searchCount > 0 ? searchCount : null,
      icon: (active) => <Search size={19} strokeWidth={active ? 2.5 : 1.9} color={active ? 'var(--accent-color, #1a73e8)' : 'currentColor'} />,
      onClick: () => onChangeView('search')
    }
  ];

  return (
    <nav className="bottom-floating-nav" aria-label="Mobile Bottom Navigation">
      <div className="bottom-nav-inner">
        {navItems.map((item) => {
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
