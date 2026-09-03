import React, { useEffect } from 'react';
import { X, FileText, Globe, Link2, BookOpen } from 'lucide-react';
import { YoutubeIcon } from './YoutubeIcon';

export function ExternalLinksModal({ isOpen, chapter, links, onClose }) {
  useEffect(() => {
    if (isOpen) {
      const handleEsc = (e) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';

      return () => {
        window.removeEventListener('keydown', handleEsc);
        document.body.style.overflow = '';
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen || !chapter || !links || links.length === 0) return null;

  const getDomain = (url) => {
    try {
      const u = new URL(url.startsWith('http') ? url : `https://${url}`);
      return u.hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  };

  const getResourceIcon = (url, isPdf) => {
    const lower = (url || '').toLowerCase();
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
      return <YoutubeIcon size={24} color="#e50914" />;
    }
    if (isPdf || lower.endsWith('.pdf') || lower.includes('.pdf?') || lower.includes('/pdf')) {
      return <FileText size={24} color="#d93025" />;
    }
    if (lower.endsWith('.docx') || lower.endsWith('.doc')) {
      return <BookOpen size={24} color="#1a73e8" />;
    }
    return <Globe size={24} color="#0284c7" />;
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 2300, padding: '1rem' }}>
      <div 
        className="modal-card external-links-modal-card" 
        onClick={(e) => e.stopPropagation()}
        style={{ 
          maxWidth: '480px', 
          width: '100%', 
          borderRadius: '22px', 
          overflow: 'hidden',
          background: 'var(--bg-surface)',
          boxShadow: '0 20px 45px rgba(0, 0, 0, 0.28)'
        }}
      >
        {/* Header */}
        <div style={{ padding: '1.25rem 1.4rem 1rem', borderBottom: '1px solid var(--border-color)' }}>
          {/* Top Bar: Chapter ID Badge + Close Button */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: 'rgba(2, 132, 199, 0.1)',
              border: '1px solid rgba(2, 132, 199, 0.25)',
              padding: '0.25rem 0.65rem',
              borderRadius: '8px',
              color: '#0284c7',
              fontSize: '0.82rem',
              fontWeight: 800,
              fontFamily: 'var(--font-mono)'
            }}>
              <Link2 size={14} />
              <span>{chapter.chapter}</span>
            </div>

            <button 
              type="button" 
              className="icon-btn" 
              onClick={onClose}
              title="Close"
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: 'var(--bg-app)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}
            >
              <X size={17} />
            </button>
          </div>

          {/* Full Chapter Title */}
          <h2 style={{
            margin: 0,
            fontSize: '1.18rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            lineHeight: 1.35,
            wordBreak: 'break-word'
          }}>
            {chapter.title || 'Study & Reference Materials'}
          </h2>

          <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {links.length} Available {links.length === 1 ? 'Resource' : 'Resources'} • Tap card to open
          </p>
        </div>

        {/* Minimal, Ultra-Clean Clickable Resource List */}
        <div style={{
          padding: '1.1rem 1.25rem 1.4rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          maxHeight: '62vh',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch'
        }}>
          {links.map((item, idx) => {
            const rawUrl = item.url;
            const targetUrl = item.viewerUrl || rawUrl;
            const domain = getDomain(rawUrl);
            const isPdf = Boolean(item.isPdf);

            return (
              <a
                key={idx}
                href={targetUrl}
                target="_blank"
                rel="noopener"
                className="external-resource-row"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  padding: '1rem 1.15rem',
                  borderRadius: '16px',
                  background: 'var(--bg-app)',
                  border: '1px solid var(--border-color)',
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  cursor: 'pointer',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              >
                {/* Left: Clean Icon Box */}
                <div style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  background: isPdf ? 'rgba(217, 48, 37, 0.08)' : 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {getResourceIcon(rawUrl, isPdf)}
                </div>

                {/* Center: Title + Domain */}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{
                    fontWeight: 700,
                    fontSize: '0.96rem',
                    color: 'var(--text-primary)',
                    lineHeight: 1.35,
                    marginBottom: 3,
                    wordBreak: 'break-word'
                  }}>
                    {item.title || `Resource #${idx + 1}`}
                  </div>

                  {domain && (
                    <div style={{
                      fontSize: '0.78rem',
                      color: 'var(--text-secondary)',
                      fontFamily: 'var(--font-mono)'
                    }}>
                      {domain}
                    </div>
                  )}
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
