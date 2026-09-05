import React, { useEffect, useState, useRef, useCallback } from 'react';
import { X, ExternalLink, RotateCcw, CheckCircle2, Scissors, Play, Maximize2 } from 'lucide-react';
import { YoutubeIcon } from './YoutubeIcon';
import { videoProgressService } from '../../services/videoProgressService';
import { parseTimeToSeconds, formatSecondsToTime, formatClipDuration, extractYouTubeId } from '../../utils/timeUtils';

export function VideoModal({ 
  isOpen, 
  onClose, 
  chapter, 
  videoUrl, 
  startTime = 0, 
  endTime = 0, 
  isClip = false,
  title: customTitle = ''
}) {
  const targetUrl = videoUrl || chapter?.video_url || chapter?.youtube_url || '';
  const videoId = extractYouTubeId(targetUrl);
  const videoKey = videoId || chapter?.chapter || targetUrl;

  const startSec = parseTimeToSeconds(startTime);
  const endSec = parseTimeToSeconds(endTime);
  const hasClipBounds = isClip || (startSec > 0 || endSec > 0);

  const [resumedTime, setResumedTime] = useState(0);
  const [showResumeBanner, setShowResumeBanner] = useState(false);
  const [clipFinished, setClipFinished] = useState(false);
  const [unlimitedWatch, setUnlimitedWatch] = useState(false);

  const playerRef = useRef(null);
  const intervalRef = useRef(null);
  const containerId = useRef(`yt_player_${Math.random().toString(36).substring(2, 9)}`);

  // Close handler with ESC
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      onClose();
    }
  }, [onClose]);

  // Load YouTube IFrame API script once
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
  }, []);

  // Save progress helper (only for normal chapter lessons, not brief clips)
  const recordCurrentProgress = useCallback(() => {
    if (hasClipBounds) return;
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        const currentTime = playerRef.current.getCurrentTime();
        const duration = playerRef.current.getDuration();
        if (currentTime > 0) {
          videoProgressService.saveProgress(videoKey, currentTime, duration);
        }
      } catch (err) {}
    }
  }, [videoKey, hasClipBounds]);

  // Initialize Player when modal opens
  useEffect(() => {
    if (!isOpen || !targetUrl) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    document.body.classList.add('video-modal-open');
    setClipFinished(false);
    setUnlimitedWatch(false);

    let initialStart = 0;
    if (hasClipBounds && startSec > 0) {
      initialStart = startSec;
      setShowResumeBanner(false);
    } else {
      const saved = videoProgressService.getProgress(videoKey);
      const savedSec = (saved && !saved.isCompleted && saved.currentTime > 5) ? Math.floor(saved.currentTime) : 0;
      if (savedSec > 5) {
        setResumedTime(savedSec);
        setShowResumeBanner(true);
        initialStart = savedSec;
      } else {
        setShowResumeBanner(false);
        setResumedTime(0);
      }
    }

    const initPlayer = () => {
      if (!videoId) return;

      if (window.YT && window.YT.Player) {
        if (playerRef.current && typeof playerRef.current.destroy === 'function') {
          playerRef.current.destroy();
        }

        const playerVars = {
          autoplay: 1,
          start: initialStart,
          rel: 0,
          modestbranding: 1,
          enablejsapi: 1
        };

        if (endSec > startSec && !unlimitedWatch) {
          playerVars.end = endSec;
        }

        playerRef.current = new window.YT.Player(containerId.current, {
          videoId,
          playerVars,
          events: {
            onStateChange: (event) => {
              // 1 = PLAYING
              if (event.data === 1) {
                if (!intervalRef.current) {
                  intervalRef.current = setInterval(() => {
                    recordCurrentProgress();

                    // Check if clip has reached endSec
                    if (hasClipBounds && endSec > startSec && !unlimitedWatch && playerRef.current) {
                      try {
                        const cur = playerRef.current.getCurrentTime();
                        if (cur >= endSec) {
                          playerRef.current.pauseVideo();
                          setClipFinished(true);
                        }
                      } catch (e) {}
                    }
                  }, 1000);
                }
              } else {
                if (intervalRef.current) {
                  clearInterval(intervalRef.current);
                  intervalRef.current = null;
                }
                recordCurrentProgress();
              }

              // 0 = ENDED
              if (event.data === 0) {
                if (hasClipBounds && endSec > 0) {
                  setClipFinished(true);
                } else if (playerRef.current) {
                  const duration = playerRef.current.getDuration();
                  videoProgressService.saveProgress(videoKey, duration, duration);
                }
              }
            }
          }
        });
      }
    };

    if (window.YT && window.YT.Player) {
      setTimeout(initPlayer, 60);
    } else {
      window.onYouTubeIframeAPIReady = initPlayer;
    }

    return () => {
      recordCurrentProgress();
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        try {
          playerRef.current.destroy();
        } catch (e) {}
        playerRef.current = null;
      }
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      document.body.classList.remove('video-modal-open');
    };
  }, [isOpen, targetUrl, videoId, videoKey, startSec, endSec, hasClipBounds, unlimitedWatch, handleKeyDown, recordCurrentProgress]);

  const handleRestart = () => {
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      const seekTarget = hasClipBounds ? startSec : 0;
      playerRef.current.seekTo(seekTarget, true);
      playerRef.current.playVideo?.();
      setClipFinished(false);
      setShowResumeBanner(false);
    }
  };

  const handleContinueFullVideo = () => {
    setUnlimitedWatch(true);
    setClipFinished(false);
    if (playerRef.current && typeof playerRef.current.playVideo === 'function') {
      playerRef.current.playVideo();
    }
  };

  const handleModalClose = () => {
    recordCurrentProgress();
    onClose();
  };

  if (!isOpen || !targetUrl) return null;

  const displayTitle = customTitle || (chapter?.title 
    ? `${chapter.chapter ? chapter.chapter + ': ' : ''}${chapter.title}` 
    : (chapter?.chapter || 'Video Lesson'));

  // Build external URL with timestamp parameter
  let externalLink = targetUrl;
  if (startSec > 0) {
    const sep = targetUrl.includes('?') ? '&' : '?';
    externalLink = `${targetUrl}${sep}t=${startSec}s`;
  }

  // Fallback iframe source with clip params if API not ready
  let iframeFallbackSrc = targetUrl;
  if (videoId) {
    let queryParams = [`autoplay=1`];
    if (startSec > 0) queryParams.push(`start=${startSec}`);
    if (endSec > startSec && !unlimitedWatch) queryParams.push(`end=${endSec}`);
    iframeFallbackSrc = `https://www.youtube-nocookie.com/embed/${videoId}?${queryParams.join('&')}`;
  }

  return (
    <div className="video-modal-overlay" onClick={handleModalClose} role="dialog" aria-modal="true" aria-label={displayTitle}>
      <div className="video-modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Top Header Bar */}
        <div className="video-modal-header">
          <div className="video-modal-title-group">
            <div className={`video-modal-badge ${hasClipBounds ? 'clip-badge' : ''}`}>
              {hasClipBounds ? (
                <>
                  <Scissors size={15} color="#e11d48" />
                  <span>Q&A Video Clip</span>
                </>
              ) : (
                <>
                  <YoutubeIcon size={16} color="#ff0000" />
                  <span>Video Lesson</span>
                </>
              )}
            </div>
            <div className="video-modal-title" title={displayTitle}>
              {displayTitle}
            </div>
          </div>

          <div className="video-modal-actions">
            {hasClipBounds && endSec > startSec && (
              <div className="video-modal-time-tag" title="Video Clip Duration">
                ⏱️ {formatSecondsToTime(startSec)} - {formatSecondsToTime(endSec)} ({formatClipDuration(startSec, endSec)})
              </div>
            )}
            {targetUrl && (
              <a
                href={externalLink}
                target="_blank"
                rel="noopener noreferrer"
                className="video-modal-action-btn"
                title="Open directly on YouTube"
              >
                <ExternalLink size={17} />
              </a>
            )}
            <button
              className="video-modal-close-btn"
              onClick={handleModalClose}
              title="Close Video (Esc)"
              aria-label="Close Video Player"
              autoFocus
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Resumed Alert Banner */}
        {showResumeBanner && resumedTime > 0 && (
          <div className="video-resume-alert">
            <div className="video-resume-info">
              <CheckCircle2 size={16} color="#34a853" />
              <span>Resumed from <strong>{videoProgressService.formatTime(resumedTime)}</strong></span>
            </div>
            <button 
              type="button" 
              className="btn-restart-video"
              onClick={handleRestart}
              title="Restart video from beginning"
            >
              <RotateCcw size={13} />
              <span>Start from Beginning</span>
            </button>
          </div>
        )}

        {/* 16:9 Video Player Viewport */}
        <div className="video-player-wrapper">
          {videoId ? (
            <div id={containerId.current} className="video-iframe"></div>
          ) : (
            <iframe
              src={iframeFallbackSrc}
              title={displayTitle}
              className="video-iframe"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          )}

          {/* Clip Finished Overlay Banner */}
          {clipFinished && (
            <div className="video-clip-finished-overlay">
              <div className="clip-finished-card">
                <div className="clip-finished-icon">
                  <Scissors size={32} />
                </div>
                <h3 className="clip-finished-title">Question Clip Completed</h3>
                <p className="clip-finished-desc">
                  You have finished watching the specific explanation for this question ({formatSecondsToTime(startSec)} - {formatSecondsToTime(endSec)}).
                </p>
                <div className="clip-finished-actions">
                  <button type="button" className="btn-clip-replay" onClick={handleRestart}>
                    <RotateCcw size={16} />
                    <span>Replay Clip</span>
                  </button>
                  <button type="button" className="btn-clip-continue" onClick={handleContinueFullVideo}>
                    <Play size={16} />
                    <span>Continue Full Video</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
