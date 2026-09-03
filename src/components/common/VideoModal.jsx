import React, { useEffect, useState, useRef, useCallback } from 'react';
import { X, ExternalLink, RotateCcw, CheckCircle2 } from 'lucide-react';
import { YoutubeIcon } from './YoutubeIcon';
import { videoProgressService } from '../../services/videoProgressService';

/**
 * Extract YouTube Video ID and initial embed metadata
 */
export function getYouTubeMeta(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = trimmed.match(ytRegex);
  if (match && match[1]) {
    return { videoId: match[1] };
  }
  return null;
}

export function VideoModal({ isOpen, onClose, chapter, videoUrl }) {
  const targetUrl = videoUrl || chapter?.video_url || chapter?.youtube_url || '';
  const ytMeta = getYouTubeMeta(targetUrl);
  const videoKey = ytMeta?.videoId || chapter?.chapter || targetUrl;

  const [resumedTime, setResumedTime] = useState(0);
  const [showResumeBanner, setShowResumeBanner] = useState(false);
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

  // Save progress helper
  const recordCurrentProgress = useCallback(() => {
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        const currentTime = playerRef.current.getCurrentTime();
        const duration = playerRef.current.getDuration();
        if (currentTime > 0) {
          videoProgressService.saveProgress(videoKey, currentTime, duration);
        }
      } catch (err) {
        // Player might be unmounted
      }
    }
  }, [videoKey]);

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

    // Check saved progress
    const saved = videoProgressService.getProgress(videoKey);
    const startSec = (saved && !saved.isCompleted && saved.currentTime > 5) ? Math.floor(saved.currentTime) : 0;
    
    if (startSec > 5) {
      setResumedTime(startSec);
      setShowResumeBanner(true);
    } else {
      setShowResumeBanner(false);
      setResumedTime(0);
    }

    const initPlayer = () => {
      if (!ytMeta?.videoId) return;

      if (window.YT && window.YT.Player) {
        // Cleanup existing
        if (playerRef.current && typeof playerRef.current.destroy === 'function') {
          playerRef.current.destroy();
        }

        playerRef.current = new window.YT.Player(containerId.current, {
          videoId: ytMeta.videoId,
          playerVars: {
            autoplay: 1,
            start: startSec,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1
          },
          events: {
            onStateChange: (event) => {
              // 1 = PLAYING
              if (event.data === 1) {
                if (!intervalRef.current) {
                  intervalRef.current = setInterval(recordCurrentProgress, 2000);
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
                if (playerRef.current) {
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
      // Small timeout to ensure DOM container is mounted
      setTimeout(initPlayer, 50);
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
  }, [isOpen, targetUrl, ytMeta?.videoId, videoKey, handleKeyDown, recordCurrentProgress]);

  const handleRestart = () => {
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      playerRef.current.seekTo(0, true);
      videoProgressService.saveProgress(videoKey, 0, playerRef.current.getDuration?.() || 0);
      setShowResumeBanner(false);
    }
  };

  const handleModalClose = () => {
    recordCurrentProgress();
    onClose();
  };

  if (!isOpen || !targetUrl) return null;

  const displayTitle = chapter?.title 
    ? `${chapter.chapter ? chapter.chapter + ': ' : ''}${chapter.title}` 
    : (chapter?.chapter || 'Video Lesson');

  return (
    <div className="video-modal-overlay" onClick={handleModalClose} role="dialog" aria-modal="true" aria-label={displayTitle}>
      <div className="video-modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Top Header Bar */}
        <div className="video-modal-header">
          <div className="video-modal-title-group">
            <div className="video-modal-badge">
              <YoutubeIcon size={16} color="#ff0000" />
              <span>Video Lesson</span>
            </div>
            <div className="video-modal-title" title={displayTitle}>
              {displayTitle}
            </div>
          </div>

          <div className="video-modal-actions">
            {targetUrl && (
              <a
                href={targetUrl}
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
              title="Restart video from 00:00"
            >
              <RotateCcw size={13} />
              <span>Start from Beginning</span>
            </button>
          </div>
        )}

        {/* 16:9 Video Player Viewport */}
        <div className="video-player-wrapper">
          {ytMeta?.videoId ? (
            <div id={containerId.current} className="video-iframe"></div>
          ) : (
            <iframe
              src={targetUrl}
              title={displayTitle}
              className="video-iframe"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          )}
        </div>
      </div>
    </div>
  );
}
