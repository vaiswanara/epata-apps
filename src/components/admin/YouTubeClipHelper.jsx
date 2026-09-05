import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, Scissors, Clock, Check, RotateCcw, AlertCircle } from 'lucide-react';
import { extractYouTubeId, parseTimeToSeconds, formatSecondsToTime, formatClipDuration } from '../../utils/timeUtils';

export function YouTubeClipHelper({
  videoUrl,
  startTime,
  endTime,
  onSetStartTime,
  onSetEndTime
}) {
  const videoId = extractYouTubeId(videoUrl);
  const playerRef = useRef(null);
  const intervalRef = useRef(null);
  const containerId = useRef(`clip_helper_yt_${Math.random().toString(36).substring(2, 9)}`);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [startFeedback, setStartFeedback] = useState(false);
  const [endFeedback, setEndFeedback] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [previewingClip, setPreviewingClip] = useState(false);

  // Load YouTube IFrame API script once if not already present
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
  }, []);

  // Initialize player when videoId changes
  useEffect(() => {
    if (!videoId) {
      setPlayerReady(false);
      return;
    }

    let isMounted = true;

    const initPlayer = () => {
      if (!isMounted || !videoId) return;

      if (window.YT && window.YT.Player) {
        if (playerRef.current && typeof playerRef.current.destroy === 'function') {
          playerRef.current.destroy();
        }

        const initialSec = parseTimeToSeconds(startTime) || 0;

        playerRef.current = new window.YT.Player(containerId.current, {
          videoId,
          playerVars: {
            autoplay: 0,
            start: initialSec,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1
          },
          events: {
            onReady: (event) => {
              if (isMounted) {
                setPlayerReady(true);
                try {
                  const d = event.target.getDuration();
                  if (d > 0) setDuration(d);
                } catch (e) {}
              }
            },
            onStateChange: (event) => {
              if (!isMounted) return;
              // 1 = PLAYING
              if (event.data === 1) {
                setIsPlaying(true);
                if (!intervalRef.current) {
                  intervalRef.current = setInterval(() => {
                    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
                      try {
                        const cur = playerRef.current.getCurrentTime();
                        setCurrentTime(cur);

                        // If previewing clip and reached endTime, pause
                        const endSec = parseTimeToSeconds(endTime);
                        if (previewingClip && endSec > 0 && cur >= endSec) {
                          playerRef.current.pauseVideo();
                          setPreviewingClip(false);
                        }
                      } catch (e) {}
                    }
                  }, 400);
                }
              } else {
                setIsPlaying(false);
                if (intervalRef.current) {
                  clearInterval(intervalRef.current);
                  intervalRef.current = null;
                }
                if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
                  try {
                    setCurrentTime(playerRef.current.getCurrentTime());
                  } catch (e) {}
                }
              }
            }
          }
        });
      }
    };

    if (window.YT && window.YT.Player) {
      setTimeout(initPlayer, 80);
    } else {
      window.onYouTubeIframeAPIReady = initPlayer;
    }

    return () => {
      isMounted = false;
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
    };
  }, [videoId]);

  // Handle Set Start Time Button Click
  const handleCaptureStartTime = () => {
    let sec = currentTime;
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        sec = playerRef.current.getCurrentTime();
      } catch (e) {}
    }
    const formatted = formatSecondsToTime(sec);
    onSetStartTime(formatted);
    setStartFeedback(true);
    setTimeout(() => setStartFeedback(false), 2000);
  };

  // Handle Set End Time Button Click
  const handleCaptureEndTime = () => {
    let sec = currentTime;
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        sec = playerRef.current.getCurrentTime();
      } catch (e) {}
    }
    const formatted = formatSecondsToTime(sec);
    onSetEndTime(formatted);
    setEndFeedback(true);
    setTimeout(() => setEndFeedback(false), 2000);
  };

  // Handle Clear Start & End Timestamps
  const handleClearTimes = () => {
    onSetStartTime('');
    onSetEndTime('');
    setStartFeedback(false);
    setEndFeedback(false);
    setPreviewingClip(false);
  };

  // Handle Play/Pause toggle
  const handleTogglePlay = () => {
    if (playerRef.current) {
      try {
        if (isPlaying) {
          playerRef.current.pauseVideo();
        } else {
          playerRef.current.playVideo();
        }
      } catch (e) {}
    }
  };

  // Handle Preview Clip (from startTime to endTime)
  const handlePreviewClip = () => {
    const sSec = parseTimeToSeconds(startTime);
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      setPreviewingClip(true);
      playerRef.current.seekTo(sSec, true);
      playerRef.current.playVideo();
    }
  };

  if (!videoId) {
    return (
      <div className="clip-helper-placeholder">
        <Clock size={20} className="text-secondary" />
        <span>Enter a valid YouTube video link above to enable the interactive video player and 1-click timestamp capture.</span>
      </div>
    );
  }

  const sSec = parseTimeToSeconds(startTime);
  const eSec = parseTimeToSeconds(endTime);
  const clipDuration = formatClipDuration(startTime, endTime);

  return (
    <div className="clip-helper-container">
      <div className="clip-helper-player-row">
        {/* Interactive Video Frame */}
        <div className="clip-helper-frame-wrap">
          <div id={containerId.current} className="clip-helper-iframe"></div>
        </div>

        {/* Live Controls & Set Timestamp Actions */}
        <div className="clip-helper-controls-panel">
          <div className="clip-helper-status-header">
            <div className="clip-helper-time-display">
              <span className="live-dot-pulse"></span>
              <span>Current Time: <strong>{formatSecondsToTime(currentTime)}</strong></span>
              {duration > 0 && <span className="text-muted"> / {formatSecondsToTime(duration)}</span>}
            </div>

            <div className="clip-helper-header-actions">
              <button
                type="button"
                className={`btn-play-pause ${isPlaying ? 'playing' : ''}`}
                onClick={handleTogglePlay}
                title={isPlaying ? 'Pause Video' : 'Play Video'}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                className="btn-clear-timestamps"
                onClick={handleClearTimes}
                title="Clear captured timestamps to configure fresh clip"
                disabled={!startTime && !endTime}
              >
                <RotateCcw size={13} />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <p className="clip-helper-instructions">
            Play the video. Click <strong>"Set Start Time"</strong> when the question begins, and <strong>"Set End Time"</strong> when the answer concludes:
          </p>

          <div className="clip-helper-action-buttons">
            <button
              type="button"
              className={`btn-capture-time btn-capture-start ${startFeedback ? 'captured' : ''}`}
              onClick={handleCaptureStartTime}
              title="Set current video playback position as Start Time"
            >
              {startFeedback ? <Check size={16} /> : <Scissors size={16} />}
              <span>{startFeedback ? 'Start Time Saved!' : '⏱️ Set as Start Time'}</span>
            </button>

            <button
              type="button"
              className={`btn-capture-time btn-capture-end ${endFeedback ? 'captured' : ''}`}
              onClick={handleCaptureEndTime}
              title="Set current video playback position as End Time"
            >
              {endFeedback ? <Check size={16} /> : <Clock size={16} />}
              <span>{endFeedback ? 'End Time Saved!' : '⏱️ Set as End Time'}</span>
            </button>
          </div>

          {/* Current Captured Timestamps Display */}
          <div className="clip-captured-summary">
            <div className="captured-time-pill">
              <span className="pill-lbl">Start:</span>
              <span className="pill-val">{startTime || '00:00'}</span>
            </div>
            <span className="pill-arrow">➔</span>
            <div className="captured-time-pill">
              <span className="pill-lbl">End:</span>
              <span className="pill-val">{endTime || '00:00'}</span>
            </div>
            {clipDuration && (
              <span className="captured-duration-badge">
                ({clipDuration})
              </span>
            )}
          </div>

          {/* Preview Clip Button */}
          {sSec >= 0 && eSec > sSec && (
            <button
              type="button"
              className="btn-preview-captured-clip"
              onClick={handlePreviewClip}
              title="Test play this exact clip in the player above"
            >
              <Play size={14} fill="currentColor" />
              <span>{previewingClip ? 'Playing Clip...' : `Test Play Clip (${startTime} - ${endTime})`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
