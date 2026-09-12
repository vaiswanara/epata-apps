import React, { useState, useMemo } from 'react';
import { 
  Home, 
  User, 
  BookOpen, 
  Radio, 
  Heart, 
  Menu, 
  ArrowLeft, 
  Sparkles, 
  ScrollText, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  HelpCircle, 
  Layers, 
  Check, 
  X 
} from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';
import philosophyData from '../../data/philosophyData.json';

// Helper to format inline markdown like **bold** and *italic*
function renderFormattedText(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="highlight-text">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function MyPhilosophyPage({ 
  onGoHome, 
  onOpenAbout,
  onOpenLibrary, 
  onOpenVideos, 
  onOpenLive, 
  onOpenDonate, 
  onOpenMenu 
}) {
  const [activeLang, setActiveLang] = useState('en');
  const [searchQuery, setSearchQuery] = useState('');
  const [openSectionIndices, setOpenSectionIndices] = useState(() => new Set([0, 1])); // First 2 open by default
  const [isAllExpanded, setIsAllExpanded] = useState(false);

  const currentDoc = philosophyData[activeLang] || philosophyData.en;

  // Toggle individual section
  const handleToggleSection = (index) => {
    setOpenSectionIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  // Expand / Collapse All
  const handleToggleAll = () => {
    if (isAllExpanded) {
      setOpenSectionIndices(new Set());
      setIsAllExpanded(false);
    } else {
      const all = new Set(currentDoc.sections.map((_, i) => i));
      setOpenSectionIndices(all);
      setIsAllExpanded(true);
    }
  };

  // Filter sections by search query
  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return currentDoc.sections;
    const q = searchQuery.toLowerCase().trim();
    return currentDoc.sections.filter((sec) => {
      if (sec.title.toLowerCase().includes(q)) return true;
      return sec.items.some((item) => {
        if (item.type === 'p') return item.text.toLowerCase().includes(q);
        if (item.type === 'ul') return item.items.some(it => it.toLowerCase().includes(q));
        return false;
      });
    });
  }, [currentDoc, searchQuery]);

  return (
    <div 
      className="philosophy-screen donate-screen"
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorY: 'contain'
      }}
    >
      <div className="philosophy-container donate-container">
        {/* Top Navigation Bar */}
        <div className="donate-top-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <button 
            type="button" 
            className="donate-nav-btn"
            onClick={onGoHome}
            title="Go to Home"
          >
            <ArrowLeft size={17} />
            <span>Home</span>
          </button>

          {onOpenMenu && (
            <button 
              type="button" 
              className="donate-nav-btn secondary"
              onClick={onOpenMenu}
              title="Open Navigation Menu"
            >
              <Menu size={18} />
              <span>Menu</span>
            </button>
          )}
        </div>

        {/* Language Tabs Strip */}
        <div className="donate-lang-tabs-wrapper">
          <div className="donate-lang-tabs">
            <button 
              type="button"
              className={`donate-lang-tab ${activeLang === 'en' ? 'active' : ''}`}
              onClick={() => setActiveLang('en')}
            >
              <span>English</span>
            </button>
            <button 
              type="button"
              className={`donate-lang-tab ${activeLang === 'kn' ? 'active' : ''}`}
              onClick={() => setActiveLang('kn')}
            >
              <span>ಕನ್ನಡ</span>
            </button>
            <button 
              type="button"
              className={`donate-lang-tab ${activeLang === 'te' ? 'active' : ''}`}
              onClick={() => setActiveLang('te')}
            >
              <span>తెలుగు</span>
            </button>
          </div>
        </div>

        {/* Main Card */}
        <div className="donate-card">
          {/* Header Profile / Identity */}
          <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
            <div 
              style={{
                width: '68px',
                height: '68px',
                margin: '0 auto 0.75rem',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.15), rgba(99, 102, 241, 0.18))',
                border: '2px solid rgba(236, 72, 153, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ec4899',
                boxShadow: '0 4px 16px rgba(236, 72, 153, 0.12)'
              }}
            >
              <ScrollText size={34} />
            </div>
            
            <h1 className="donate-title" style={{ marginBottom: '0.35rem' }}>
              {currentDoc.title || 'My Philosophy'}
            </h1>
            
            <p style={{ margin: '0 auto 0.5rem', fontSize: '1rem', color: '#6366f1', fontWeight: 700, maxWidth: 700 }}>
              {currentDoc.subtitle}
            </p>

            <div className="author-name" style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Srikanth Dharmavaram (Vaiswanara)
            </div>
          </div>

          {/* Student Questions Preamble Box */}
          {currentDoc.introQuestions && currentDoc.introQuestions.length > 0 && (
            <div className="philosophy-questions-box">
              <div className="philosophy-questions-title">
                <HelpCircle size={18} />
                <span>
                  {activeLang === 'en' && 'Questions Often Asked by Students:'}
                  {activeLang === 'kn' && 'ವಿದ್ಯಾರ್ಥಿಗಳು ನನ್ನನ್ನು ಆಗಾಗ ಕೇಳುವ ಪ್ರಶ್ನೆಗಳು:'}
                  {activeLang === 'te' && 'విద్యార్థులు నన్ను తరచుగా అడిగే ప్రశ్నలు:'}
                </span>
              </div>
              <ul className="philosophy-questions-list">
                {currentDoc.introQuestions.map((q, idx) => (
                  <li key={idx}>“{q}”</li>
                ))}
              </ul>
              {currentDoc.introNote && (
                <p style={{ marginTop: '0.85rem', marginBottom: 0, fontSize: '0.92rem', color: 'var(--text-secondary)', fontStyle: 'normal', lineHeight: 1.6 }}>
                  {currentDoc.introNote}
                </p>
              )}
            </div>
          )}

          {/* Search & Expansion Toolbar */}
          <div className="philosophy-toolbar">
            <div className="philosophy-search-box">
              <Search size={16} className="philosophy-search-icon" />
              <input
                type="text"
                className="philosophy-search-input"
                placeholder={
                  activeLang === 'en' ? 'Search questions & topics...' :
                  activeLang === 'kn' ? 'ಪ್ರಶ್ನೆಗಳು ಅಥವಾ ವಿಷಯಗಳನ್ನು ಹುಡುಕಿ...' :
                  'ప్రశ్నలు లేదా విషయాలను వెతకండి...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-secondary)'
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="donate-nav-btn secondary"
              onClick={handleToggleAll}
              style={{ fontSize: '0.84rem' }}
            >
              <Layers size={15} />
              <span>
                {isAllExpanded ? (
                  activeLang === 'en' ? 'Collapse All' :
                  activeLang === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ಕುಗ್ಗಿಸಿ' :
                  'అన్నీ కుదించు'
                ) : (
                  activeLang === 'en' ? 'Expand All' :
                  activeLang === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ವಿಸ್ತರಿಸಿ' :
                  'అన్నీ విస్తరించు'
                )}
              </span>
            </button>
          </div>

          {/* Accordion List of 22 Topics */}
          <div className="philosophy-accordion">
            {filteredSections.map((sec, idx) => {
              const isOpen = searchQuery.trim().length > 0 || openSectionIndices.has(idx);
              const numStr = String(idx + 1).padStart(2, '0');

              return (
                <div key={idx} className={`philosophy-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="philosophy-header-btn"
                    onClick={() => handleToggleSection(idx)}
                    aria-expanded={isOpen}
                  >
                    <div className="philosophy-header-title-wrap">
                      <span className="philosophy-badge">{numStr}</span>
                      <span className="philosophy-title-text">{sec.title}</span>
                    </div>
                    {isOpen ? <ChevronUp size={18} color="#6366f1" /> : <ChevronDown size={18} color="var(--text-secondary)" />}
                  </button>

                  {isOpen && (
                    <div className="philosophy-body">
                      {sec.items.map((item, itemIdx) => {
                        if (item.type === 'ul') {
                          return (
                            <ul key={itemIdx} className="about-feature-list" style={{ margin: '0.3rem 0 0.5rem 1.25rem' }}>
                              {item.items.map((bullet, bIdx) => (
                                <li key={bIdx}>{renderFormattedText(bullet)}</li>
                              ))}
                            </ul>
                          );
                        }
                        return (
                          <p key={itemIdx} style={{ margin: 0 }}>
                            {renderFormattedText(item.text)}
                          </p>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {filteredSections.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-secondary)' }}>
                <p style={{ fontSize: '1.05rem', margin: 0 }}>
                  {activeLang === 'en' && `No topics found matching "${searchQuery}"`}
                  {activeLang === 'kn' && `"${searchQuery}" ಗೆ ಹೊಂದಿಕೆಯಾಗುವ ಯಾವುದೇ ವಿಷಯಗಳು ಕಂಡುಬಂದಿಲ್ಲ`}
                  {activeLang === 'te' && `"${searchQuery}" కి సరిపోలే అంశాలు ఏవీ కనిపించలేదు`}
                </p>
              </div>
            )}
          </div>

          {/* Author Signature & Core Principle */}
          <div className="donate-signature-block">
            <div className="namaste-icon">🙏</div>
            <p style={{ fontWeight: 700, color: '#1e3a8a', fontSize: '1.05rem', marginBottom: '0.4rem', lineHeight: 1.6 }}>
              {activeLang === 'en' && '“Learn deeply. Think independently. Live responsibly. Seek Divine Grace. Help others.”'}
              {activeLang === 'kn' && '“ಆಳವಾಗಿ ಕಲಿಯಿರಿ. ಸ್ವತಂತ್ರವಾಗಿ ಯೋಚಿಸಿ. ಜವಾಬ್ದಾರಿಯುತವಾಗಿ ಬದುಕಿ. ದೈವಿಕ ಕೃಪೆಯನ್ನು ಹುಡುಕಿ. ಇತರರಿಗೆ ಸಹಾಯ ಮಾಡಿ.”'}
              {activeLang === 'te' && '“లోతుగా నేర్చుకోండి. స్వతంత్రంగా ఆలోచించండి. బాధ్యతాయుతంగా జీవించండి. దైవకృపను అన్వేషించండి. ఇతరులకు సహాయం చేయండి.”'}
            </p>
            <div className="author-name">Srikanth Dharmavaram (Vaiswanara)</div>
            <div className="author-tagline">
              {activeLang === 'en' && 'Seeker • Teacher • Student of the Mind'}
              {activeLang === 'kn' && 'ಅನ್ವೇಷಕ • ಗುರು • ಮನಸ್ಸಿನ ವಿದ್ಯಾರ್ಥಿ'}
              {activeLang === 'te' && 'అన్వేషకుడు • ఉపాధ్యాయుడు • మనస్సు యొక్క విద్యార్థి'}
            </div>
          </div>

          {/* Quick Hub Navigation Links */}
          <div className="about-quick-links-bar">
            {onOpenAbout && (
              <button 
                type="button" 
                className="donate-nav-btn"
                onClick={onOpenAbout}
                style={{ color: '#6366f1' }}
              >
                <User size={16} />
                <span>
                  {activeLang === 'en' && 'About Me'}
                  {activeLang === 'kn' && 'ನನ್ನ ಬಗ್ಗೆ'}
                  {activeLang === 'te' && 'నా గురించి'}
                </span>
              </button>
            )}

            {onOpenLibrary && (
              <button 
                type="button" 
                className="donate-nav-btn"
                onClick={onOpenLibrary}
                style={{ color: '#2563eb' }}
              >
                <BookOpen size={16} />
                <span>
                  {activeLang === 'en' && 'Study Notes'}
                  {activeLang === 'kn' && 'ಟಿಪ್ಪಣಿಗಳು'}
                  {activeLang === 'te' && 'నోట్స్ (పాఠాలు)'}
                </span>
              </button>
            )}

            {onOpenVideos && (
              <button 
                type="button" 
                className="donate-nav-btn video-btn"
                onClick={onOpenVideos}
                style={{ color: '#e50914' }}
              >
                <YoutubeIcon size={16} color="currentColor" />
                <span>
                  {activeLang === 'en' && 'Free Videos'}
                  {activeLang === 'kn' && 'ವಿಡಿಯೋಗಳು'}
                  {activeLang === 'te' && 'వీడియోలు'}
                </span>
              </button>
            )}

            {onOpenLive && (
              <button 
                type="button" 
                className="donate-nav-btn"
                onClick={onOpenLive}
                style={{ color: '#e50914' }}
              >
                <Radio size={16} />
                <span>
                  {activeLang === 'en' && 'Live Classes'}
                  {activeLang === 'kn' && 'ನೇರ ತರಗತಿಗಳು'}
                  {activeLang === 'te' && 'ప్రత్యక్ష తరగతులు'}
                </span>
              </button>
            )}

            {onOpenDonate && (
              <button 
                type="button" 
                className="donate-nav-btn"
                onClick={onOpenDonate}
                style={{ color: '#e91e63' }}
              >
                <Heart size={16} />
                <span>
                  {activeLang === 'en' && 'Voluntary Support'}
                  {activeLang === 'kn' && 'ಸ್ವಯಂಪ್ರೇರಿತ ಬೆಂಬಲ'}
                  {activeLang === 'te' && 'స్వచ్ఛంద సహకారం'}
                </span>
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
