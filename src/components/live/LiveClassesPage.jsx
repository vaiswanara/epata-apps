import React, { useState, useEffect, useMemo } from 'react';
import { Video, Calendar, Clock, User, ExternalLink, Copy, Check, ArrowLeft, Radio, BookOpen, AlertCircle, XCircle, AlertTriangle, Home, Menu, GraduationCap } from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';

// Helper to extract 11-character YouTube video/stream ID from all standard formats
export function extractYouTubeId(url) {
  if (!url || typeof url !== 'string') return null;
  const cleanUrl = url.trim();
  const match = cleanUrl.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=|live\/)|youtu\.be\/)([^"&?\/\s]{11})/i);
  return match ? match[1] : null;
}

export function LiveClassesPage({
  liveClasses = [],
  masterData = { languages: [], subjects: [] },
  onBackToLibrary,
  onGoHome,
  onOpenVideos,
  onOpenMenu,
  onOpenRegister
}) {
  const [filterLang, setFilterLang] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');
  const [copiedId, setCopiedId] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Keep a ticking clock every second for live countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Robust date parser supporting ISO (YYYY-MM-DD), Indian/UK (DD-MM-YYYY or DD/MM/YYYY), and standard dates
  function parseDateString(dateStr) {
    if (!dateStr || !dateStr.trim()) return null;
    const str = dateStr.trim();

    // 1. ISO format: YYYY-MM-DD or YYYY/MM/DD
    const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (isoMatch) {
      const year = parseInt(isoMatch[1], 10);
      const month = parseInt(isoMatch[2], 10) - 1;
      const day = parseInt(isoMatch[3], 10);
      return new Date(year, month, day);
    }

    // 2. Indian/UK format: DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10) - 1;
      const year = parseInt(dmyMatch[3], 10);
      return new Date(year, month, day);
    }

    // 3. Fallback standard parse
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
    return null;
  }

  function parseTime(timeStr) {
    if (!timeStr) return { hours: 7, minutes: 30 };
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
    if (!match) return { hours: 7, minutes: 30 };
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const ampm = match[3] ? match[3].toUpperCase() : null;

    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    return { hours, minutes };
  }

  function format12HourTime(timeStr) {
    if (!timeStr) return '07:30 AM';
    const str = String(timeStr).trim();

    // Already 12-hour format like 07:30 AM or 8:00 PM
    const match12 = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match12) {
      const h = parseInt(match12[1], 10);
      return `${String(h).padStart(2, '0')}:${match12[2]} ${match12[3].toUpperCase()}`;
    }

    // 24-hour format like 20:00 or 07:30
    const match24 = str.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (match24) {
      let h = parseInt(match24[1], 10);
      const m = match24[2];
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${String(h12).padStart(2, '0')}:${m} ${ampm}`;
    }

    return str;
  }

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function formatCardDate(classItem, occ) {
    let d = null;
    if (classItem.date && classItem.date.trim()) {
      d = parseDateString(classItem.date);
    } else if (occ) {
      d = occ;
    }

    if (d && !isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mmm = MONTH_NAMES[d.getMonth()];
      const yyyy = d.getFullYear();
      const day = classItem.day_of_week || DAY_NAMES[d.getDay()];
      return `${day}, ${dd}-${mmm}-${yyyy}`;
    }

    return classItem.day_of_week || 'Scheduled';
  }

  // Parse exact next occurrence strictly from CSV data
  const getNextOccurrence = (classItem) => {
    const st = (classItem.status || 'active').toLowerCase().trim();

    // STRICT: Do NOT count down to cancelled, postponed, or disabled sessions!
    if (st === 'cancelled' || st === 'cancel' || st === 'postponed' || st === 'postpone' || st === 'inactive' || st === 'off') {
      return null;
    }

    const now = currentTime;
    const parsedTime = parseTime(classItem.time || '07:30 AM');
    const durationMs = (classItem.duration_minutes || 90) * 60 * 1000;

    // 1. If explicit date is provided in CSV (takes precedence)
    if (classItem.date && classItem.date.trim()) {
      const parsedDate = parseDateString(classItem.date);
      if (parsedDate) {
        parsedDate.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);
        // Only return if session end time hasn't passed
        if (parsedDate.getTime() + durationMs > now.getTime()) {
          return parsedDate;
        }
      }
      return null;
    }

    // 2. Otherwise recurring day of week defined in CSV
    const dayName = (classItem.day_of_week || '').toLowerCase().trim();
    const dayMap = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
    if (dayMap[dayName] !== undefined) {
      const targetDay = dayMap[dayName];
      const target = new Date(now);
      target.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);

      let daysToAdd = (targetDay - now.getDay() + 7) % 7;
      if (daysToAdd === 0 && now.getTime() > target.getTime() + durationMs) {
        daysToAdd = 7;
      }
      target.setDate(now.getDate() + daysToAdd);
      return target;
    }

    return null;
  };

  // Find the next upcoming or currently live class strictly based on active CSV items
  const { nextClass, nextClassDate, isLiveNow, timeRemaining } = useMemo(() => {
    let nearest = null;
    let nearestDate = null;
    let currentlyLive = false;

    liveClasses.forEach(item => {
      const occ = getNextOccurrence(item);
      if (!occ) return;

      const durationMs = (item.duration_minutes || 90) * 60 * 1000;
      const startTime = occ.getTime();
      const endTime = startTime + durationMs;
      const nowMs = currentTime.getTime();

      // Check if session is happening right now (from 15 mins before start to endTime)
      if (nowMs >= startTime - (15 * 60 * 1000) && nowMs <= endTime) {
        nearest = item;
        nearestDate = occ;
        currentlyLive = true;
        return;
      }

      if (!currentlyLive && occ.getTime() > nowMs) {
        if (!nearestDate || occ.getTime() < nearestDate.getTime()) {
          nearest = item;
          nearestDate = occ;
        }
      }
    });

    let diff = 0;
    if (nearestDate) {
      diff = Math.max(0, nearestDate.getTime() - currentTime.getTime());
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    return {
      nextClass: nearest,
      nextClassDate: nearestDate,
      isLiveNow: currentlyLive,
      timeRemaining: { days, hours, minutes, seconds, totalMs: diff }
    };
  }, [liveClasses, currentTime]);

  // Check if nextClass is a YouTube Live stream
  const nextYouTubeId = useMemo(() => {
    return nextClass ? extractYouTubeId(nextClass.meet_url) : null;
  }, [nextClass]);

  // Filtered classes for the grid
  const filteredClasses = useMemo(() => {
    return (liveClasses || []).filter(c => {
      const st = (c.status || 'active').toLowerCase().trim();
      if (st === 'inactive' || st === 'off') return false;
      const matchLang = filterLang === 'all' || (c.language || '').toLowerCase() === filterLang.toLowerCase();
      const matchSub = filterSubject === 'all' || (c.subject || '').toLowerCase() === filterSubject.toLowerCase();
      return matchLang && matchSub;
    });
  }, [liveClasses, filterLang, filterSubject]);

  // Available subjects for the filter dropdown (strictly matching filterLang, deduplicated)
  const availableFilterSubjects = useMemo(() => {
    const allSubs = masterData?.subjects || [];
    let list = allSubs;
    if (filterLang !== 'all') {
      const curLang = filterLang.toLowerCase().trim();
      list = allSubs.filter(s => (s.language || '').toLowerCase().trim() === curLang);
    }
    const unique = [];
    const seen = new Set();
    list.forEach(s => {
      const id = (s.id || s.name || '').toLowerCase().trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        unique.push(s);
      }
    });
    return unique;
  }, [masterData, filterLang]);

  const handleFilterLangChange = (newLang) => {
    setFilterLang(newLang);
    if (filterSubject !== 'all') {
      const valid = (masterData?.subjects || []).filter(s =>
        newLang === 'all' || (s.language || '').toLowerCase().trim() === newLang.toLowerCase().trim()
      );
      if (!valid.some(s => (s.id || '').toLowerCase() === filterSubject.toLowerCase())) {
        setFilterSubject('all');
      }
    }
  };

  const handleCopyLink = (item) => {
    if (!item.meet_url) return;
    navigator.clipboard.writeText(item.meet_url);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Build Google Calendar Event URL
  const getCalendarUrl = (item) => {
    const occ = getNextOccurrence(item);
    if (!occ) return '#';
    const startStr = occ.toISOString().replace(/-|:|\.\d\d\d/g, '');
    const endDate = new Date(occ.getTime() + (item.duration_minutes || 90) * 60 * 1000);
    const endStr = endDate.toISOString().replace(/-|:|\.\d\d\d/g, '');

    const ytId = extractYouTubeId(item.meet_url);
    const platformName = ytId ? 'YouTube Live' : 'Google Meet';

    const title = encodeURIComponent(`e-PATA Live: ${item.title}`);
    const details = encodeURIComponent(
      `Live interactive class conducted by ${item.instructor || 'Vaiswanara'}.\n\nPlatform: ${platformName}\nTopic: ${item.topic || item.title}\nLink: ${item.meet_url || ''}\n\nJoin through e-PATA App.`
    );
    const location = encodeURIComponent(item.meet_url || platformName);

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startStr}/${endStr}&details=${details}&location=${location}`;
  };

  return (
    <div className="live-page-container">
      <main className="live-page-main">
        {/* Center Header Branding: Glowing Recording Icon, e-PATA Live Title & Subtitle */}
        <div className="library-header" style={{ marginBottom: '2rem' }}>
          <div className="library-icon live-glowing-icon">
            <div className="live-recording-badge">
              <Video size={28} strokeWidth={2.2} />
              <span className="live-rec-dot" />
            </div>
          </div>
          <h1 className="library-title">e-PATA Live</h1>
          <p className="library-subtitle">
            Interactive real-time study sessions on Google Meet &amp; YouTube Live
          </p>
          {onOpenRegister && (
            <div style={{ marginTop: '0.85rem' }}>
              <button
                type="button"
                onClick={onOpenRegister}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                  color: '#ffffff',
                  padding: '0.5rem 1.15rem',
                  borderRadius: 20,
                  border: 'none',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(99, 102, 241, 0.3)'
                }}
              >
                <GraduationCap size={16} />
                <span>Register for LIVE Classes</span>
              </button>
            </div>
          )}
        </div>
        {/* HERO COUNTDOWN / LIVE BANNER */}
        {nextClass ? (
          <section className={`live-hero-card ${isLiveNow ? 'is-live-pulse' : ''} ${nextYouTubeId ? 'is-youtube-hero' : ''}`}>
            <div className="live-hero-top-badge">
              {isLiveNow ? (
                <div className="live-status-pill live">
                  <span className="live-dot-blink" />
                  <span>{nextYouTubeId ? '🔴 YOUTUBE LIVE IN PROGRESS' : '🔴 SESSION IS LIVE NOW'}</span>
                </div>
              ) : (
                <div className="live-status-pill upcoming">
                  {nextYouTubeId ? <YoutubeIcon size={14} color="#e50914" /> : <Radio size={14} />}
                  <span>{nextYouTubeId ? 'UPCOMING YOUTUBE LIVE CLASS' : 'NEXT UPCOMING LIVE CLASS'}</span>
                </div>
              )}
            </div>

            <div className={`live-hero-grid ${isLiveNow && nextYouTubeId ? 'has-embed' : ''}`}>
              {/* Left Details */}
              <div className="live-hero-info">
                <div className="live-hero-meta-badges">
                  <span className="meta-badge lang">{nextClass.language?.toUpperCase()}</span>
                  <span className="meta-badge sub">{nextClass.subject?.toUpperCase()}</span>
                  {nextClass.batch && <span className="meta-badge batch">Batch {nextClass.batch}</span>}
                  <span className={`meta-badge platform ${nextYouTubeId ? 'youtube' : 'meet'}`}>
                    {nextYouTubeId ? 'YouTube Live' : 'Google Meet'}
                  </span>
                </div>

                <h2 className="live-hero-title">{nextClass.title}</h2>
                {nextClass.topic && (
                  <p className="live-hero-topic">
                    <strong>Topic:</strong> {nextClass.topic}
                  </p>
                )}

                <div className="live-hero-details-row">
                  <div className="detail-item">
                    <Calendar size={16} className="detail-icon" />
                    <span>{formatCardDate(nextClass, nextClassDate)}</span>
                  </div>
                  <div className="detail-item">
                    <Clock size={16} className="detail-icon" />
                    <span>{format12HourTime(nextClass.time)} IST ({nextClass.duration_minutes || 90} mins)</span>
                  </div>
                  <div className="detail-item">
                    <User size={16} className="detail-icon" />
                    <span>{nextClass.instructor || 'Vaiswanara'}</span>
                  </div>
                </div>

                {/* Primary CTA Buttons */}
                <div className="live-hero-actions">
                  {nextYouTubeId ? (
                    <a
                      href={nextClass.meet_url || `https://www.youtube.com/watch?v=${nextYouTubeId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-join-meet btn-youtube-action"
                    >
                      <YoutubeIcon size={19} color="#ffffff" />
                      <span>{isLiveNow ? 'Watch on YouTube' : 'Open YouTube Stream'}</span>
                      <ExternalLink size={15} style={{ marginLeft: 3 }} />
                    </a>
                  ) : (
                    <a
                      href={nextClass.meet_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-join-meet"
                    >
                      <Video size={19} />
                      <span>{isLiveNow ? 'Join Live Class on Google Meet' : 'Open Google Meet Room'}</span>
                      <ExternalLink size={15} style={{ marginLeft: 3 }} />
                    </a>
                  )}

                  <a
                    href={getCalendarUrl(nextClass)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-add-calendar"
                    title="Add to Google Calendar reminder"
                  >
                    <Calendar size={16} />
                    <span>Add to Calendar</span>
                  </a>

                  <button
                    type="button"
                    className="btn-copy-meet"
                    onClick={() => handleCopyLink(nextClass)}
                    title={nextYouTubeId ? 'Copy YouTube Stream Link' : 'Copy Google Meet Link'}
                  >
                    {copiedId === nextClass.id ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
                    <span>{copiedId === nextClass.id ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>

              {/* Right Countdown / Embedded YouTube Live Player */}
              <div className="live-hero-timer-col">
                <div className="countdown-box-wrapper">
                  <div className="countdown-header-label">
                    {isLiveNow ? (nextYouTubeId ? 'LIVE STREAM PLAYER' : 'LIVE IN PROGRESS') : 'COUNTDOWN TO CLASS'}
                  </div>

                  {isLiveNow ? (
                    nextYouTubeId ? (
                      /* EMBEDDED YOUTUBE LIVE PLAYER IFRAME */
                      <div className="live-youtube-embed-box">
                        <div className="live-iframe-wrapper">
                          <iframe
                            src={`https://www.youtube.com/embed/${nextYouTubeId}?autoplay=1&rel=0&modestbranding=1`}
                            title={nextClass.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            className="live-youtube-iframe"
                          />
                        </div>
                        <div className="live-youtube-subtext">
                          <span className="live-dot-blink" />
                          <span>Streaming live inside e-PATA. Tap fullscreen for best view.</span>
                        </div>
                      </div>
                    ) : (
                      /* GOOGLE MEET LIVE INDICATOR */
                      <div className="live-indicator-hero">
                        <div className="live-wave-bars">
                          <span /><span /><span /><span /><span />
                        </div>
                        <div className="live-now-text">Class Started! Click Open Google Meet to Enter</div>
                      </div>
                    )
                  ) : (
                    /* COUNTDOWN DIGITS */
                    <div className="countdown-digits-row">
                      <div className="countdown-digit-cell">
                        <div className="digit-val">{String(timeRemaining.days).padStart(2, '0')}</div>
                        <div className="digit-lbl">Days</div>
                      </div>
                      <div className="digit-separator">:</div>
                      <div className="countdown-digit-cell">
                        <div className="digit-val">{String(timeRemaining.hours).padStart(2, '0')}</div>
                        <div className="digit-lbl">Hours</div>
                      </div>
                      <div className="digit-separator">:</div>
                      <div className="countdown-digit-cell">
                        <div className="digit-val">{String(timeRemaining.minutes).padStart(2, '0')}</div>
                        <div className="digit-lbl">Minutes</div>
                      </div>
                      <div className="digit-separator">:</div>
                      <div className="countdown-digit-cell highlight">
                        <div className="digit-val">{String(timeRemaining.seconds).padStart(2, '0')}</div>
                        <div className="digit-lbl">Seconds</div>
                      </div>
                    </div>
                  )}

                  <div className="countdown-footer-note">
                    🕒 All class timings are shown in <strong>Indian Standard Time (IST)</strong>.
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <div className="no-live-scheduled-card">
            <Radio size={36} color="var(--primary-color)" />
            <h3 style={{ margin: '0.75rem 0 0.4rem 0', color: 'var(--text-primary)', fontWeight: 800 }}>
              No Active Live Classes Scheduled
            </h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Check back soon for upcoming session announcements or explore notes and recorded videos below.
            </p>
          </div>
        )}

        {/* SECTION: ALL WEEKLY SCHEDULES & SESSIONS */}
        <section className="live-schedules-section">
          <div className="schedules-header-bar">
            <div>
              <h2 className="schedules-section-title">Schedule & Live Sessions</h2>
              <p className="schedules-section-desc">Interactive classes conducted on Google Meet & YouTube Live</p>
            </div>

            {/* Filter controls */}
            <div className="schedules-filters">
              <select
                className="form-select live-filter-select"
                value={filterLang}
                onChange={(e) => handleFilterLangChange(e.target.value)}
              >
                <option value="all">All Languages</option>
                {(masterData.languages || []).map(l => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>

              <select
                className="form-select live-filter-select"
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
              >
                <option value="all">All Subjects</option>
                {availableFilterSubjects.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Grid of Class Cards */}
          <div className="live-cards-grid">
            {filteredClasses.length > 0 ? (
              filteredClasses.map((item) => {
                const st = (item.status || 'active').toLowerCase().trim();
                const isCancelled = st === 'cancelled' || st === 'cancel';
                const isPostponed = st === 'postponed' || st === 'postpone';
                const isItemNext = nextClass && nextClass.id === item.id;
                const occ = getNextOccurrence(item);
                const ytId = extractYouTubeId(item.meet_url);
                const isYouTube = !!ytId;

                return (
                  <div 
                    key={item.id} 
                    className={`live-class-card ${isItemNext && isLiveNow ? 'is-live-card' : ''} ${isCancelled ? 'is-cancelled-card' : ''} ${isPostponed ? 'is-postponed-card' : ''}`}
                  >
                    <div className="card-top-row">
                      <div className="card-badges">
                        <span className="card-badge lang">{item.language?.toUpperCase()}</span>
                        <span className="card-badge sub">{item.subject?.toUpperCase()}</span>
                        {item.batch && <span className="card-badge batch">Batch {item.batch}</span>}
                      </div>

                      {/* Status Badges */}
                      {isCancelled ? (
                        <span className="card-status-tag cancelled">
                          <XCircle size={12} />
                          <span>CANCELLED</span>
                        </span>
                      ) : isPostponed ? (
                        <span className="card-status-tag postponed">
                          <AlertTriangle size={12} />
                          <span>POSTPONED</span>
                        </span>
                      ) : isItemNext && isLiveNow ? (
                        <span className="card-live-now-badge">🔴 LIVE NOW</span>
                      ) : null}
                    </div>

                    <h3 className="card-class-title">{item.title}</h3>

                    {item.topic && (
                      <p className="card-class-topic">{item.topic}</p>
                    )}

                    {/* Notice for Cancelled or Postponed */}
                    {isCancelled && (
                      <div className="card-notice-banner cancelled">
                        <XCircle size={15} />
                        <span>This class session has been cancelled.</span>
                      </div>
                    )}
                    {isPostponed && (
                      <div className="card-notice-banner postponed">
                        <AlertTriangle size={15} />
                        <span>This class session is postponed to a later date.</span>
                      </div>
                    )}

                    <div className="card-meta-list">
                      <div className="card-meta-item">
                        <Calendar size={15} />
                        <span>{formatCardDate(item, occ)}</span>
                      </div>
                      <div className="card-meta-item">
                        <Clock size={15} />
                        <span>{format12HourTime(item.time)} IST • {item.duration_minutes || 90} mins</span>
                      </div>
                      <div className="card-meta-item">
                        <User size={15} />
                        <span>{item.instructor || 'Vaiswanara'}</span>
                      </div>
                    </div>

                    <div className="card-actions-footer">
                      {isCancelled ? (
                        <button className="btn-card-join disabled" disabled>
                          <span>Class Cancelled</span>
                        </button>
                      ) : isPostponed ? (
                        <button className="btn-card-join disabled" disabled>
                          <span>Class Postponed</span>
                        </button>
                      ) : (
                        <>
                          {isYouTube ? (
                            <a
                              href={item.meet_url || `https://www.youtube.com/watch?v=${ytId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-card-join youtube-card-btn"
                            >
                              <YoutubeIcon size={16} color="#ffffff" />
                              <span>Watch Live</span>
                              <ExternalLink size={13} style={{ marginLeft: 3 }} />
                            </a>
                          ) : (
                            <a
                              href={item.meet_url || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-card-join"
                            >
                              <Video size={16} />
                              <span>Join on Meet</span>
                              <ExternalLink size={13} style={{ marginLeft: 3 }} />
                            </a>
                          )}

                          <a
                            href={getCalendarUrl(item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-card-cal"
                            title="Add to Google Calendar"
                          >
                            <Calendar size={15} />
                          </a>

                          <button
                            type="button"
                            className="btn-card-copy"
                            onClick={() => handleCopyLink(item)}
                            title={isYouTube ? 'Copy YouTube Link' : 'Copy Meeting Link'}
                          >
                            {copiedId === item.id ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="no-filtered-classes">
                <AlertCircle size={28} color="var(--text-muted)" />
                <p>No live classes match your selected Language and Subject filter.</p>
              </div>
            )}
          </div>
        </section>

        {/* GUIDELINES & PROTOCOL FOR STUDENTS */}
        <section className="live-guidelines-box">
          <h3 className="guidelines-title">📌 Live Classroom Guidelines for Students:</h3>
          <ul className="guidelines-list">
            <li>
              <strong>Punctuality:</strong> Please join the session 5 minutes before the scheduled start time to ensure stable connectivity.
            </li>
            <li>
              <strong>Google Meet Sessions:</strong> Keep your microphone muted upon entry to minimize background noise. You can unmute when invited during Q&A or use the "Raise Hand" (✋) feature.
            </li>
            <li>
              <strong>YouTube Live Sessions:</strong> You can watch the high-definition live stream directly in the player above or open in YouTube to participate in the live chat.
            </li>
            <li>
              <strong>Recorded Archives:</strong> All live lectures are subsequently cataloged in the <strong>Videos</strong> tab for anytime revision.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
