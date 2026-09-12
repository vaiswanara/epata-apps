import React, { useState } from 'react';
import { 
  Home, 
  User, 
  BookOpen, 
  Radio, 
  Heart, 
  Menu, 
  ArrowLeft, 
  Sparkles, 
  Compass, 
  Brain, 
  Calendar, 
  Award,
  CheckCircle2,
  ScrollText
} from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';

export function AboutMePage({ 
  onGoHome, 
  onOpenPhilosophy,
  onOpenLibrary, 
  onOpenVideos, 
  onOpenLive,
  onOpenDonate,
  onOpenMenu 
}) {
  const [activeLang, setActiveLang] = useState('en');

  return (
    <div 
      className="about-screen donate-screen"
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorY: 'contain'
      }}
    >
      <div className="about-container donate-container">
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

          {/* Right Side Top Corner Actions: My Philosophy & Menu */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {onOpenPhilosophy && (
              <button 
                type="button" 
                className="donate-nav-btn"
                onClick={onOpenPhilosophy}
                title="Read My Philosophy & Vision"
                style={{
                  background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.12) 0%, rgba(139, 92, 246, 0.12) 100%)',
                  border: '1px solid rgba(236, 72, 153, 0.35)',
                  color: '#ec4899',
                  fontWeight: 700,
                  gap: '0.45rem'
                }}
              >
                <ScrollText size={17} color="#ec4899" />
                <span>My Philosophy</span>
              </button>
            )}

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

        {/* Profile Card */}
        <div className="donate-card">
          {/* Header Profile / Author Avatar */}
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div 
              style={{
                width: '68px',
                height: '68px',
                margin: '0 auto 0.75rem',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(168, 85, 247, 0.2))',
                border: '2px solid rgba(99, 102, 241, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#6366f1',
                boxShadow: '0 4px 16px rgba(99, 102, 241, 0.15)'
              }}
            >
              <User size={34} />
            </div>
            <h1 className="donate-title" style={{ marginBottom: '0.35rem' }}>
              {activeLang === 'en' && 'About Me'}
              {activeLang === 'kn' && 'ನನ್ನ ಬಗ್ಗೆ'}
              {activeLang === 'te' && 'నా గురించి'}
            </h1>
            <div className="author-name" style={{ fontSize: '1.25rem', marginBottom: '0.2rem' }}>
              {activeLang === 'en' && 'Srikanth Dharmavaram (Vaiswanara)'}
              {activeLang === 'kn' && 'ಶ್ರೀಕಾಂತ್ ಧರ್ಮವರಂ (ವೈಶ್ವಾನರ)'}
              {activeLang === 'te' && 'శ్రీకాంత్ ధర్మవరం (వైశ్వానర)'}
            </div>
            <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
              {activeLang === 'en' && 'Seeker • Teacher • Student of the Mind'}
              {activeLang === 'kn' && 'ಅನ್ವೇಷಕ • ಗುರು • ಮನಸ್ಸಿನ ವಿದ್ಯಾರ್ಥಿ'}
              {activeLang === 'te' && 'అన్వేషకుడు • ఉపాధ్యాయుడు • మనస్సు యొక్క విద్యార్థి'}
            </p>
          </div>

          {/* =========================================================================
              ENGLISH CONTENT
             ========================================================================= */}
          {activeLang === 'en' && (
            <div className="donate-article">
              <p>
                Namaste! I am <strong>Srikanth Dharmavaram (Vaiswanara)</strong>, a humble student of Vedic knowledge dedicated to sharing the timeless wisdom of Vedic Astrology and its connection with the human mind. My approach integrates insights from ancient scriptures such as the <em>Bhagavad Gita</em>, <em>Upanishads</em>, and <em>Puranas</em> with practical psychological understanding to help individuals understand themselves and life more deeply.
              </p>

              {/* Mission Box */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <Compass size={19} color="#2563eb" />
                  <span>My Mission</span>
                </div>
                <p style={{ marginBottom: '0.5rem' }}>
                  I believe that true knowledge should be shared freely and without barriers. The purpose of this initiative is not merely to predict events, but to help individuals:
                </p>
                <ul className="about-feature-list">
                  <li>Understand the deeper nature of the mind and human experience.</li>
                  <li>Develop clarity, self-restraint, resilience, contentment, and inner balance.</li>
                  <li>Reduce inner conflict and approach life with greater awareness and responsibility.</li>
                  <li>Apply Vedic wisdom meaningfully in modern life.</li>
                </ul>
              </div>

              {/* What I Offer Grid */}
              <div style={{ marginTop: '0.75rem' }}>
                <div className="about-section-heading">
                  <Sparkles size={19} color="#7c3aed" />
                  <span>What I Offer</span>
                </div>

                <div className="about-class-grid">
                  {/* Astrology Classes */}
                  <div className="about-class-card">
                    <div className="about-badge-highlight">
                      <Calendar size={13} />
                      <span>Every Sunday • 7:30 AM IST</span>
                    </div>
                    <h3 className="about-class-title">
                      <Award size={18} />
                      <span>Vedic Astrology Classes</span>
                    </h3>
                    <ul className="about-feature-list">
                      <li>Conducted every Sunday at 7:30 AM IST via <strong>Google Meet</strong>.</li>
                      <li>A structured course covering <strong>100+ topics</strong>, available freely through YouTube sessions.</li>
                      <li>Practical lessons designed to help students approach astrology with clarity, discrimination, and responsibility.</li>
                      <li>Guidance focused not only on astrology, but also on understanding life and the mind through dharmic principles.</li>
                    </ul>
                  </div>

                  {/* Psychology Relevant to Astrology */}
                  <div className="about-class-card">
                    <div className="about-badge-highlight" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#059669' }}>
                      <Calendar size={13} />
                      <span>Every Saturday • 7:30 AM IST</span>
                    </div>
                    <h3 className="about-class-title" style={{ color: '#059669' }}>
                      <Brain size={18} />
                      <span>Psychology Relevant to Astrology</span>
                    </h3>
                    <ul className="about-feature-list">
                      <li>Conducted every Saturday at 7:30 AM IST via <strong>Google Meet</strong>.</li>
                      <li>Integrates teachings from the Bhagavad Gita, Upanishads, and Puranas with psychological understanding.</li>
                      <li>Focuses on strengthening the mind, improving self-restraint, developing confidence, and cultivating peace in daily life.</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* My Beliefs */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <CheckCircle2 size={19} color="#d97706" />
                  <span>My Beliefs</span>
                </div>
                <p>
                  I encourage students to focus on the understanding and transformation gained through learning. <strong>There is no need to subscribe, like, or promote my videos or pages.</strong> The greatest satisfaction for me is when students sincerely apply what they learn in their own lives and share that wisdom naturally with others.
                </p>
              </div>

              {/* A Charitable Initiative */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <Heart size={19} color="#e11d48" />
                  <span>A Charitable Initiative</span>
                </div>
                <p>
                  All classes and learning materials are offered completely free of charge. Those who feel benefited may support this initiative voluntarily. Such support helps sustain these free programs and basic necessities required to continue this work.
                </p>
              </div>

              {/* Join Me on This Journey */}
              <div style={{ marginTop: '0.75rem' }}>
                <p>
                  <strong>Join Me on This Journey:</strong> Whether you wish to explore the depth of Vedic Astrology, understand the workings of the mind, or cultivate greater clarity and peace in life, I warmly welcome you to join this journey of learning and self-inquiry.
                </p>
                <p style={{ marginTop: '0.65rem' }}>
                  Together, let us strive to live with greater awareness, balance, responsibility, and inner harmony in today’s complex world.
                </p>
              </div>

              {/* Author Signature */}
              <div className="donate-signature-block">
                <div className="namaste-icon">🙏</div>
                <div style={{ fontSize: '0.94rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>With Gratitude,</div>
                <div className="author-name">Srikanth Dharmavaram (Vaiswanara)</div>
                <div className="author-tagline">
                  Seeker • Teacher • Student of the Mind
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              KANNADA CONTENT
             ========================================================================= */}
          {activeLang === 'kn' && (
            <div className="donate-article kannada-text">
              <p>
                ನಮಸ್ಕಾರ! ನಾನು <strong>ಶ್ರೀಕಾಂತ್ ಧರ್ಮವರಂ (ವೈಶ್ವಾನರ)</strong>. ವೇದಜ್ಞಾನವನ್ನು ವಿನಮ್ರವಾಗಿ ಅಧ್ಯಯನ ಮಾಡುತ್ತಿರುವ ವಿದ್ಯಾರ್ಥಿಯಾಗಿ, ವೇದ ಜ್ಯೋತಿಷ್ಯ ಮತ್ತು ಮಾನವ ಮನಸ್ಸಿನ ನಡುವಿನ ಆಳವಾದ ಸಂಬಂಧವನ್ನು ಹಂಚಿಕೊಳ್ಳಲು ಪ್ರಯತ್ನಿಸುತ್ತಿದ್ದೇನೆ. ಭಗವದ್ಗೀತೆ, ಉಪನಿಷತ್ತುಗಳು ಮತ್ತು ಪುರಾಣಗಳಂತಹ ಭಾರತೀಯ ಆಧ್ಯಾತ್ಮಿಕ ಗ್ರಂಥಗಳ ಬೋಧನೆಗಳನ್ನು ಮನೋವಿಜ್ಞಾನಾತ್ಮಕ ಅರಿವಿನೊಂದಿಗೆ ಸಂಯೋಜಿಸಿ, ವ್ಯಕ್ತಿಗಳು ತಮ್ಮನ್ನು ತಾವು ಮತ್ತು ಜೀವನವನ್ನು ಇನ್ನಷ್ಟು ಆಳವಾಗಿ ಅರಿತುಕೊಳ್ಳಲು ಸಹಾಯ ಮಾಡುವುದೇ ನನ್ನ ಉದ್ದೇಶ.
              </p>

              {/* ಧ್ಯೇಯ Box */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <Compass size={19} color="#2563eb" />
                  <span>ನನ್ನ ಧ್ಯೇಯ</span>
                </div>
                <p style={{ marginBottom: '0.5rem' }}>
                  ನಿಜವಾದ ಜ್ಞಾನ ಎಲ್ಲರಿಗೂ ಮುಕ್ತವಾಗಿ ಮತ್ತು ಯಾವುದೇ ಅಡೆತಡೆಗಳಿಲ್ಲದೆ ಲಭ್ಯವಾಗಬೇಕು ಎಂದು ನಾನು ನಂಬುತ್ತೇನೆ. ಈ ಕಾರ್ಯದ ಉದ್ದೇಶ ಕೇವಲ ಭವಿಷ್ಯವನ್ನು ಹೇಳುವುದು ಮಾತ್ರವಲ್ಲ; ವ್ಯಕ್ತಿಗಳು:
                </p>
                <ul className="about-feature-list">
                  <li>ಮನಸ್ಸಿನ ಮತ್ತು ಜೀವನದ ಸ್ವಭಾವವನ್ನು ಆಳವಾಗಿ ಅರಿತುಕೊಳ್ಳಲು,</li>
                  <li>ಆತ್ಮನಿಗ್ರಹ, ಧೈರ್ಯ, ಸಮತೋಲನ ಮತ್ತು ಸಂತೃಪ್ತಿಯನ್ನು ಅಭಿವೃದ್ಧಿಪಡಿಸಲು,</li>
                  <li>ಆಂತರಿಕ ಸಂಘರ್ಷವನ್ನು ಕಡಿಮೆ ಮಾಡಿ ಸ್ಪಷ್ಟತೆ ಮತ್ತು ಜವಾಬ್ದಾರಿಯುತ ಜೀವನ ನಡೆಸಲು,</li>
                  <li>ಆಧುನಿಕ ಜೀವನದಲ್ಲಿ ವೇದಜ್ಞಾನವನ್ನು ಅರ್ಥಪೂರ್ಣವಾಗಿ ಅನ್ವಯಿಸಿಕೊಳ್ಳಲು ಸಹಾಯ ಮಾಡುವುದು.</li>
                </ul>
              </div>

              {/* ಸೇವೆಗಳು Grid */}
              <div style={{ marginTop: '0.75rem' }}>
                <div className="about-section-heading">
                  <Sparkles size={19} color="#7c3aed" />
                  <span>ನಾನು ನೀಡುವ ಸೇವೆಗಳು</span>
                </div>

                <div className="about-class-grid">
                  {/* ವೇದ ಜ್ಯೋತಿಷ್ಯ ತರಗತಿಗಳು */}
                  <div className="about-class-card">
                    <div className="about-badge-highlight">
                      <Calendar size={13} />
                      <span>ಪ್ರತಿ ಭಾನುವಾರ • ಬೆಳಿಗ್ಗೆ 7:30 IST</span>
                    </div>
                    <h3 className="about-class-title">
                      <Award size={18} />
                      <span>ವೇದ ಜ್ಯೋತಿಷ್ಯ ತರಗತಿಗಳು</span>
                    </h3>
                    <ul className="about-feature-list">
                      <li>ಪ್ರತಿ ಭಾನುವಾರ ಬೆಳಿಗ್ಗೆ 7:30 ISTಕ್ಕೆ <strong>Google Meet</strong> ಮೂಲಕ ನಡೆಯುತ್ತವೆ.</li>
                      <li><strong>100ಕ್ಕೂ ಹೆಚ್ಚು ವಿಷಯಗಳನ್ನು</strong> ಒಳಗೊಂಡ ಸಂರಚಿತ ಕೋರ್ಸ್ — ಉಚಿತ YouTube sessions ರೂಪದಲ್ಲಿ ಲಭ್ಯ.</li>
                      <li>ಜ್ಯೋತಿಷ್ಯವನ್ನು ಸ್ಪಷ್ಟತೆ, ವಿವೇಕ ಮತ್ತು ಜವಾಬ್ದಾರಿಯುತ ದೃಷ್ಟಿಯಿಂದ ಅಧ್ಯಯನ ಮಾಡಲು ಪ್ರಾಯೋಗಿಕ ಮಾರ್ಗದರ್ಶನ.</li>
                      <li>ಕೇವಲ ಜ್ಯೋತಿಷ್ಯವಷ್ಟೇ ಅಲ್ಲ, ಧಾರ್ಮಿಕ ದೃಷ್ಟಿಯಿಂದ ಜೀವನ ಮತ್ತು ಮನಸ್ಸನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವ ಪ್ರಯತ್ನ.</li>
                    </ul>
                  </div>

                  {/* ಜ್ಯೋತಿಷ್ಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಮನೋವಿಜ್ಞಾನ */}
                  <div className="about-class-card">
                    <div className="about-badge-highlight" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#059669' }}>
                      <Calendar size={13} />
                      <span>ಪ್ರತಿ ಶನಿವಾರ • ಬೆಳಿಗ್ಗೆ 7:30 IST</span>
                    </div>
                    <h3 className="about-class-title" style={{ color: '#059669' }}>
                      <Brain size={18} />
                      <span>ಜ್ಯೋತಿಷ್ಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಮನೋವಿಜ್ಞಾನ</span>
                    </h3>
                    <ul className="about-feature-list">
                      <li>ಪ್ರತಿ ಶನಿವಾರ ಬೆಳಿಗ್ಗೆ 7:30 ISTಕ್ಕೆ <strong>Google Meet</strong> ಮೂಲಕ ನಡೆಯುತ್ತದೆ.</li>
                      <li>ಭಗವದ್ಗೀತೆ, ಉಪನಿಷತ್ತುಗಳು ಮತ್ತು ಪುರಾಣಗಳ ಬೋಧನೆಗಳನ್ನು ಮನೋವಿಜ್ಞಾನಾತ್ಮಕ ಅರಿವಿನೊಂದಿಗೆ ಸಂಯೋಜಿಸುತ್ತದೆ.</li>
                      <li>ಮನಸ್ಸಿನ ದೃಢತೆ, ಆತ್ಮನಿಗ್ರಹ, ಆತ್ಮವಿಶ್ವಾಸ ಮತ್ತು ಶಾಂತ ಜೀವನದ ಮೇಲಿನ ಗಮನ.</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* ನನ್ನ ನಂಬಿಕೆ */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <CheckCircle2 size={19} color="#d97706" />
                  <span>ನನ್ನ ನಂಬಿಕೆ</span>
                </div>
                <p>
                  ವಿದ್ಯಾರ್ಥಿಗಳು ನನ್ನ videos ಅಥವಾ pagesಗಳನ್ನು ಪ್ರಚಾರ ಮಾಡುವುದಕ್ಕಿಂತ, ಅವರು ಕಲಿತ ಜ್ಞಾನವನ್ನು ತಮ್ಮ ಜೀವನದಲ್ಲಿ ಪ್ರಾಮಾಣಿಕವಾಗಿ ಅನುಸರಿಸುವುದು ನನಗೆ ಹೆಚ್ಚಿನ ಸಂತೋಷ ನೀಡುತ್ತದೆ. ಅವರು ಪಡೆದ ಜ್ಞಾನವನ್ನು ಸಹಜವಾಗಿ ಇತರರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳುವ ಮೂಲಕ ಜ್ಞಾನವು ವಿಸ್ತರಿಸಬೇಕು ಎಂದು ನಾನು ಆಶಿಸುತ್ತೇನೆ.
                </p>
              </div>

              {/* ಸೇವಾ ಕಾರ್ಯ */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <Heart size={19} color="#e11d48" />
                  <span>ಸೇವಾ ಕಾರ್ಯ</span>
                </div>
                <p>
                  ನನ್ನ ಎಲ್ಲಾ ತರಗತಿಗಳು ಮತ್ತು ಅಧ್ಯಯನ ಸಾಮಗ್ರಿಗಳು ಸಂಪೂರ್ಣ ಉಚಿತವಾಗಿವೆ. ಈ ಕಾರ್ಯದಿಂದ ಉಪಯೋಗ ಪಡೆದವರು ಸ್ವಯಂಪ್ರೇರಿತವಾಗಿ ಸಹಾಯ ಮಾಡಬಹುದು. ಆ ಸಹಾಯ ಈ ಉಚಿತ ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ಮತ್ತು ಅವುಗಳ ನಿರಂತರತೆಗೆ ಅಗತ್ಯವಾದ ಮೂಲಭೂತ ಅಗತ್ಯಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಉಪಯೋಗವಾಗುತ್ತದೆ.
                </p>
              </div>

              {/* ಈ ಪ್ರಯಾಣದಲ್ಲಿ ನನ್ನೊಂದಿಗೆ ಸೇರಿ */}
              <div style={{ marginTop: '0.75rem' }}>
                <p>
                  <strong>ಈ ಪ್ರಯಾಣದಲ್ಲಿ ನನ್ನೊಂದಿಗೆ ಸೇರಿ:</strong> ನೀವು ವೇದ ಜ್ಯೋತಿಷ್ಯದ ಆಳವನ್ನು ಅನ್ವೇಷಿಸಲು ಬಯಸುತ್ತೀರಾ, ಮನಸ್ಸಿನ ಸ್ವಭಾವವನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಾ, ಅಥವಾ ಜೀವನದಲ್ಲಿ ಇನ್ನಷ್ಟು ಸ್ಪಷ್ಟತೆ ಮತ್ತು ಶಾಂತಿಯನ್ನು ಬೆಳೆಸಿಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಾ — ಈ ಆತ್ಮಪರಿಶೀಲನೆ ಮತ್ತು ಅಧ್ಯಯನದ ಪ್ರಯಾಣಕ್ಕೆ ನಿಮಗೆ ಹಾರ್ದಿಕ ಸ್ವಾಗತ.
                </p>
                <p style={{ marginTop: '0.65rem' }}>
                  ನಾವು ಒಟ್ಟಾಗಿ ಇನ್ನಷ್ಟು ಜಾಗೃತಿ, ಸಮತೋಲನ, ಜವಾಬ್ದಾರಿ ಮತ್ತು ಆಂತರಿಕ ಶಾಂತಿಯೊಂದಿಗೆ ಬದುಕಲು ಪ್ರಯತ್ನಿಸೋಣ.
                </p>
              </div>

              {/* Author Signature */}
              <div className="donate-signature-block">
                <div className="namaste-icon">🙏</div>
                <div style={{ fontSize: '0.94rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>ಕೃತಜ್ಞತೆಯಿಂದ,</div>
                <div className="author-name">ಶ್ರೀಕಾಂತ್ ಧರ್ಮವರಂ (ವೈಶ್ವಾನರ)</div>
                <div className="author-tagline">
                  ಅನ್ವೇಷಕ • ಗುರು • ಮನಸ್ಸಿನ ವಿದ್ಯಾರ್ಥಿ
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TELUGU CONTENT
             ========================================================================= */}
          {activeLang === 'te' && (
            <div className="donate-article telugu-text">
              <p>
                నమస్తే! నేను <strong>శ్రీకాంత్ ధర్మవరం (వైశ్వానర)</strong>. వేద జ్ఞానాన్ని వినమ్రంగా అధ్యయనం చేస్తూ, వేద జ్యోతిష్యం మరియు మనస్సు మధ్య ఉన్న లోతైన సంబంధాన్ని పంచుకోవడానికి ప్రయత్నిస్తున్న ఒక సాధారణ విద్యార్థిని. భగవద్గీత, ఉపనిషత్తులు, పురాణాలు వంటి భారతీయ ఆధ్యాత్మిక గ్రంథాల బోధనలను మనోవిజ్ఞాన అవగాహనతో అనుసంధానిస్తూ, మనిషి తనను తాను మరియు జీవితాన్ని మరింత లోతుగా అర్థం చేసుకోవడానికి సహాయపడడం నా ప్రయత్నం.
              </p>

              {/* నా లక్ష్యం Box */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <Compass size={19} color="#2563eb" />
                  <span>నా లక్ష్యం</span>
                </div>
                <p style={{ marginBottom: '0.5rem' }}>
                  నిజమైన జ్ఞానం ఎలాంటి అడ్డంకులు లేకుండా అందరికీ అందుబాటులో ఉండాలని నేను విశ్వసిస్తాను. ఈ కార్యక్రమం యొక్క ఉద్దేశ్యం కేవలం భవిష్యత్తును చెప్పడం మాత్రమే కాదు; వ్యక్తులు:
                </p>
                <ul className="about-feature-list">
                  <li>మనస్సు మరియు జీవిత స్వభావాన్ని లోతుగా అర్థం చేసుకోవడం,</li>
                  <li>ఆత్మనిగ్రహం, ధైర్యం, స్థిరత్వం మరియు సంతృప్తిని అభివృద్ధి చేసుకోవడం,</li>
                  <li>అంతర్మథనాన్ని తగ్గించి, స్పష్టత మరియు బాధ్యతతో జీవించడం,</li>
                  <li>ఆధునిక జీవితంలో వేద జ్ఞానాన్ని సార్థకంగా అన్వయించుకోవడం.</li>
                </ul>
              </div>

              {/* నేను అందించేది Grid */}
              <div style={{ marginTop: '0.75rem' }}>
                <div className="about-section-heading">
                  <Sparkles size={19} color="#7c3aed" />
                  <span>నేను అందించేది</span>
                </div>

                <div className="about-class-grid">
                  {/* వేద జ్యోతిష్య తరగతులు */}
                  <div className="about-class-card">
                    <div className="about-badge-highlight">
                      <Calendar size={13} />
                      <span>ప్రతి ఆదివారం • ఉదయం 7:30 IST</span>
                    </div>
                    <h3 className="about-class-title">
                      <Award size={18} />
                      <span>వేద జ్యోతిష్య తరగతులు</span>
                    </h3>
                    <ul className="about-feature-list">
                      <li>ప్రతి ఆదివారం ఉదయం 7:30 IST కి <strong>Google Meet</strong> ద్వారా నిర్వహించబడతాయి.</li>
                      <li><strong>100కు పైగా అంశాలతో</strong> కూడిన నిర్మిత కోర్సు — ఉచిత YouTube sessions రూపంలో అందుబాటులో ఉంటుంది.</li>
                      <li>జ్యోతిష్యాన్ని స్పష్టత, వివేకం మరియు బాధ్యతతో అధ్యయనం చేయడానికి ప్రాయోగిక మార్గదర్శనం.</li>
                      <li>కేవలం జ్యోతిష్యం మాత్రమే కాకుండా, ధార్మిక దృష్టితో జీవితం మరియు మనస్సును అర్థం చేసుకునే ప్రయత్నం.</li>
                    </ul>
                  </div>

                  {/* జ్యోతిష్యానికి సంబంధించిన మనోవిజ్ఞాన శిక్షణ */}
                  <div className="about-class-card">
                    <div className="about-badge-highlight" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#059669' }}>
                      <Calendar size={13} />
                      <span>ప్రతి శనివారం • ఉదయం 7:30 IST</span>
                    </div>
                    <h3 className="about-class-title" style={{ color: '#059669' }}>
                      <Brain size={18} />
                      <span>జ్యోతిష్యానికి సంబంధించిన మనోవిజ్ఞాన శిక్షణ</span>
                    </h3>
                    <ul className="about-feature-list">
                      <li>ప్రతి శనివారం ఉదయం 7:30 IST కి <strong>Google Meet</strong> ద్వారా నిర్వహించబడుతుంది.</li>
                      <li>భగవద్గీత, ఉపనిషత్తులు మరియు పురాణాల బోధనలను మనోవిజ్ఞాన అవగాహనతో అనుసంధానిస్తుంది.</li>
                      <li>మనస్సు దృఢత్వం, ఆత్మనిగ్రహం, విశ్వాసం మరియు మానసిక ప్రశాంతత పెంపుపై దృష్టి సారిస్తుంది.</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* నా నమ్మకం */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <CheckCircle2 size={19} color="#d97706" />
                  <span>నా నమ్మకం</span>
                </div>
                <p>
                  విద్యార్థులు నా videos లేదా pages ని ప్రచారం చేయడం కంటే, నేర్చుకున్న విషయాలను తమ జీవితంలో నిజాయితీగా ఆచరించడం నాకు ఎక్కువ ఆనందాన్ని ఇస్తుంది. వారు పొందిన జ్ఞానాన్ని సహజంగా ఇతరులతో పంచుకోవడం ద్వారా జ్ఞానం విస్తరించాలని నేను ఆశిస్తాను.
                </p>
              </div>

              {/* సేవా కార్యక్రమం */}
              <div className="about-section-box">
                <div className="about-section-heading">
                  <Heart size={19} color="#e11d48" />
                  <span>సేవా కార్యక్రమం</span>
                </div>
                <p>
                  నా తరగతులు మరియు అధ్యయన సామగ్రి పూర్తిగా ఉచితంగా అందించబడుతున్నాయి. ఈ కార్యక్రమం ద్వారా ఉపయోగం పొందిన వారు స్వచ్ఛందంగా సహాయం చేయవచ్చు. ఆ సహాయం ఈ ఉచిత కార్యక్రమాలను మరియు వాటి నిర్వహణకు అవసరమైన ప్రాథమిక అవసరాలను కొనసాగించడానికి ఉపయోగపడుతుంది.
                </p>
              </div>

              {/* ఈ ప్రయాణంలో నాతో చేరండి */}
              <div style={{ marginTop: '0.75rem' }}>
                <p>
                  <strong>ఈ ప్రయాణంలో నాతో చేరండి:</strong> మీరు వేద జ్యోతిష్యాన్ని లోతుగా అధ్యయనం చేయాలనుకుంటున్నారా, మనస్సు స్వభావాన్ని అర్థం చేసుకోవాలనుకుంటున్నారా, లేక జీవితంలో మరింత స్పష్టత మరియు ప్రశాంతత కోరుకుంటున్నారా — ఈ ఆత్మపరిశీలన మరియు అధ్యయన ప్రయాణంలో మీకు స్వాగతం.
                </p>
                <p style={{ marginTop: '0.65rem' }}>
                  మనమందరం కలిసి మరింత అవగాహన, సమతుల్యత, బాధ్యత మరియు అంతరశాంతితో జీవించడానికి ప్రయత్నిద్దాం.
                </p>
              </div>

              {/* Author Signature */}
              <div className="donate-signature-block">
                <div className="namaste-icon">🙏</div>
                <div style={{ fontSize: '0.94rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>కృతజ్ఞతలతో,</div>
                <div className="author-name">శ్రీకాంత్ ధర్మవరం (వైశ్వానర)</div>
                <div className="author-tagline">
                  అన్వేషకుడు • ఉపాధ్యాయుడు • మనస్సు యొక్క విద్యార్థి
                </div>
              </div>
            </div>
          )}

          {/* Quick Hub Navigation Links */}
          <div className="about-quick-links-bar">
            {onOpenPhilosophy && (
              <button 
                type="button" 
                className="donate-nav-btn"
                onClick={onOpenPhilosophy}
                style={{ color: '#ec4899' }}
              >
                <ScrollText size={16} />
                <span>
                  {activeLang === 'en' && 'My Philosophy'}
                  {activeLang === 'kn' && 'ನನ್ನ ತತ್ವ'}
                  {activeLang === 'te' && 'నా సిద్ధాంతం / తత్త్వం'}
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
