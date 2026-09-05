import React from 'react';
import {
  BookOpen,
  Search, FileDown, WifiOff,
  ArrowRight, ShieldLock, Bookmark, Smartphone, Heart, Video,
  Sparkles, ExternalLink, HelpCircle, Menu
} from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';

export function HomePage({
  onOpenMenu,
  onExploreLibrary,
  onOpenVideos,
  onOpenSearch,
  onOpenLive,
  onOpenFaq,
  onOpenAdmin,
  onInstallApp,
  onOpenDonate,
  chaptersCount = 0,
  languagesCount = 0,
  subjectsCount = 0,
  faqsCount = 0
}) {
  return (
    <div className="home-screen">
      <div className="home-container">

        {/* Hero Welcome Card */}
        <div className="home-hero-card">
          <div className="home-hero-logo-wrapper">
            <img
              src="icons/icon-512.png"
              alt="e-PATA Logo"
              className="home-hero-logo"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = 'logo.png';
              }}
            />
          </div>

          <div className="home-hero-content">
            <div className="home-badge-pill">
              <span className="home-badge-dot"></span>
              <span>Online Learning & Study Notes Portal</span>
            </div>

            <h1 className="home-hero-title">
              Welcome to <span className="gradient-text">e-PATA</span>
            </h1>

            <p className="home-hero-desc">
              Your comprehensive digital sanctuary for studying Vedic Astrology, Psychology, and advanced educational notes. Read smoothly across Kannada, Telugu, and English.
            </p>

            {/* Quick Stats Strip */}
            <div className="home-stats-strip">
              <div className="home-stat-chip">
                <span className="stat-num">{chaptersCount > 0 ? chaptersCount : '260+'}</span>
                <span className="stat-label">Chapters</span>
              </div>
              <div className="home-stat-divider">•</div>
              <div className="home-stat-chip">
                <span className="stat-num">{languagesCount > 0 ? languagesCount : 2}</span>
                <span className="stat-label">Languages</span>
              </div>
              <div className="home-stat-divider">•</div>
              <div className="home-stat-chip">
                <span className="stat-num">{subjectsCount > 0 ? subjectsCount : 2}</span>
                <span className="stat-label">Subjects</span>
              </div>
              <div className="home-stat-divider">•</div>
              <div className="home-stat-chip">
                <span className="stat-num">{faqsCount > 0 ? faqsCount : 'Q&A'}</span>
                <span className="stat-label">FAQ</span>
              </div>
            </div>

            <div className="home-explore-label">
              <span>Explore</span>
            </div>

            <div className="home-hero-actions-row">
              <button
                type="button"
                className="btn-hero-action btn-hero-live"
                onClick={onOpenLive}
                title="Live Classes on Google Meet"
              >
                <Video size={17} />
                <span>Live</span>
              </button>

              <button
                type="button"
                className="btn-hero-action btn-hero-video"
                onClick={onOpenVideos}
                title="Watch Video Lessons"
              >
                <YoutubeIcon size={17} color="currentColor" />
                <span>Videos</span>
              </button>

              <button
                type="button"
                className="btn-hero-action btn-hero-notes"
                onClick={onExploreLibrary}
                title="Read Study Notes"
              >
                <BookOpen size={17} />
                <span>Notes</span>
              </button>
            </div>
          </div>
        </div>

        {/* Features & Capabilities Grid */}
        <div className="home-features-section">
          <div className="features-header">
            <div className="features-tag">Key Features & Capabilities</div>
            <h2 className="features-title">What You Can Do with e-PATA</h2>
            <p className="features-subtitle">
              Engineered with modern digital learning tools for an effortless and distraction-free study experience:
            </p>
          </div>

          <div className="features-grid">

            {/* e-PATA Audio Transcript Search */}
            <div className="feature-card" onClick={onOpenSearch} style={{ cursor: 'pointer' }}>
              <div className="feature-icon-box" style={{ background: 'var(--badge-bg, rgba(26, 115, 232, 0.1))', color: 'var(--accent-color, #1a73e8)' }}>
                <Search size={24} />
              </div>
              <div className="feature-content">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <h3 className="feature-card-title" style={{ margin: 0 }}>e-PATA Search</h3>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, background: 'var(--badge-bg, #e8f0fe)', color: 'var(--badge-text, #1967d2)', padding: '2px 7px', borderRadius: 10 }}>NEW</span>
                </div>
                <p className="feature-card-desc">
                  Search spoken lectures across audio and video classes with bilingual phonetic search and synchronized karaoke follow-along playback.
                </p>
                <div className="feature-action-link" style={{ color: 'var(--accent-color, #1a73e8)' }}>
                  <span>Open Audio Search</span>
                  <ArrowRight size={14} />
                </div>
              </div>
            </div>

            {/* 1. Google Meet LIVE Classes */}
            <div className="feature-card" onClick={onOpenLive}>
              <div className="feature-icon-box" style={{ background: 'rgba(225, 29, 72, 0.1)', color: '#e11d48' }}>
                <Video size={22} />
              </div>
              <h3 className="feature-card-title">Google Meet LIVE Classes</h3>
              <p className="feature-card-desc">
                Attend interactive weekend live classes in Psychology and Vedic Astrology with real-time countdown, live Q&A, and direct Meet access.
              </p>
            </div>

            {/* 2. Interactive Video Hub */}
            <div className="feature-card" onClick={onOpenVideos || onExploreLibrary}>
              <div className="feature-icon-box red">
                <YoutubeIcon size={22} color="#e50914" />
              </div>
              <h3 className="feature-card-title">Interactive Video Hub</h3>
              <p className="feature-card-desc">
                Watch chapter-specific video lectures in high-definition video gallery with thumbnail preview, full-screen playback, and aligned notes.
              </p>
            </div>

            {/* 3. 3D Interactive Reader (Notes) */}
            <div className="feature-card" onClick={onExploreLibrary}>
              <div className="feature-icon-box blue">
                <BookOpen size={22} />
              </div>
              <h3 className="feature-card-title">Study Notes & 3D Reader</h3>
              <p className="feature-card-desc">
                Immerse yourself with realistic 3D page-flip animations, dark/light reading themes, adjustable fonts, and distraction-free viewing.
              </p>
            </div>

            {/* 4. 1-Click PDF Download */}
            <div className="feature-card" onClick={onExploreLibrary}>
              <div className="feature-icon-box orange">
                <FileDown size={22} />
              </div>
              <h3 className="feature-card-title">1-Click PDF Download</h3>
              <p className="feature-card-desc">
                Export and download complete study materials as clean, printable A4 PDFs with full Kannada, Telugu, and English font fidelity.
              </p>
            </div>

            {/* 5. e-Jyotisha Astrology Companion App */}
            <a
              href="https://vaiswanara.com/jyotisha"
              target="_blank"
              rel="noopener noreferrer"
              className="feature-card jyotisha-feature-card"
              title="Open e-Jyotisha Astrology Web App (vaiswanara.com/jyotisha)"
            >
              <div className="feature-card-header-row">
                <div className="feature-icon-box jyotisha">
                  <Sparkles size={22} />
                </div>
                <span className="jyotisha-pill-badge">
                  Web App <ExternalLink size={11} />
                </span>
              </div>
              <h3 className="feature-card-title">e-Jyotisha Astrology App</h3>
              <p className="feature-card-desc">
                Interactive Vedic Astrology portal by Vaiswanara for students. Explore real-time calculations, ephemeris, and astrological learning tools.
              </p>
              <div className="jyotisha-card-footer">
                <span className="jyotisha-link-text">vaiswanara.com/jyotisha</span>
                <span className="jyotisha-open-btn">
                  Launch <ArrowRight size={13} />
                </span>
              </div>
            </a>

            {/* 6. Offline Reading Anywhere */}
            <div className="feature-card" onClick={onExploreLibrary}>
              <div className="feature-icon-box green">
                <WifiOff size={22} />
              </div>
              <h3 className="feature-card-title">Offline Reading Anywhere</h3>
              <p className="feature-card-desc">
                Save chapters to your device cache with a single tap to continue studying on the go, even with zero internet connectivity.
              </p>
            </div>

            {/* 7. Highlights & Bookmarks */}
            <div className="feature-card" onClick={onExploreLibrary}>
              <div className="feature-icon-box purple">
                <Bookmark size={22} />
              </div>
              <h3 className="feature-card-title">Highlights & Bookmarks</h3>
              <p className="feature-card-desc">
                Highlight essential concepts, bookmark important topics, and automatically resume reading right where you previously left off.
              </p>
            </div>

            {/* 8. Support the Journey (Donate) */}
            <div className="feature-card donate-card-highlight" onClick={onOpenDonate}>
              <div className="feature-icon-box pink">
                <Heart size={22} color="#e91e63" />
              </div>
              <h3 className="feature-card-title">Support the Journey</h3>
              <p className="feature-card-desc">
                Learn about Amṛta Vṛtti and support this free educational initiative with voluntary offerings.
              </p>
            </div>

            {/* 9. Installable PWA App */}
            <div className="feature-card" onClick={onInstallApp || onExploreLibrary}>
              <div className="feature-icon-box teal">
                <Smartphone size={22} />
              </div>
              <h3 className="feature-card-title">Installable PWA App</h3>
              <p className="feature-card-desc">
                Add directly to your Home Screen on Android, iPhone/iPad, and PC for instant, lightning-fast 1-tap study access.
              </p>
            </div>

          </div>
        </div>

        {/* Bottom Banner */}
        <div className="home-bottom-banner">
          <div className="bottom-banner-content">
            <h3>Start Your Learning Journey Today</h3>
            <p>Select your language, subject, and batch to dive straight into your study curriculum.</p>
          </div>
          <button
            type="button"
            className="btn-banner-start"
            onClick={onExploreLibrary}
          >
            <span>Explore Library</span>
            <ArrowRight size={16} />
          </button>
        </div>

        {/* Footer with Namaste Admin Trigger */}
        <div className="home-footer">
          <p>© {new Date().getFullYear()} e-PATA • Modern Digital Learning Platform</p>
          <div className="namaste-admin-wrapper">
            <button
              type="button"
              className="btn-namaste-admin"
              onClick={onOpenAdmin}
              title="Admin Portal"
              aria-label="Admin Portal"
            >
              🙏
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
