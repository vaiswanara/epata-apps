/**
 * Time and Video Timestamp Utilities for e-PATA
 */

/**
 * Parse time string (e.g. "14:25", "01:15:30", "120s", "14m25s", or raw seconds 865) into total seconds
 */
export function parseTimeToSeconds(timeStr) {
  if (timeStr === undefined || timeStr === null) return 0;
  if (typeof timeStr === 'number') return Math.max(0, Math.floor(timeStr));

  const str = String(timeStr).trim().toLowerCase();
  if (!str) return 0;

  // Case 1: Pure number (e.g. "865" or "120")
  if (/^\d+$/.test(str)) {
    return parseInt(str, 10);
  }

  // Case 2: YouTube format like "1h20m15s", "15m30s", "45s"
  const hMatch = str.match(/(\d+)\s*h/);
  const mMatch = str.match(/(\d+)\s*m/);
  const sMatch = str.match(/(\d+)\s*s/);
  if (hMatch || mMatch || sMatch) {
    let total = 0;
    if (hMatch) total += parseInt(hMatch[1], 10) * 3600;
    if (mMatch) total += parseInt(mMatch[1], 10) * 60;
    if (sMatch) total += parseInt(sMatch[1], 10);
    return total;
  }

  // Case 3: Colon format "HH:MM:SS" or "MM:SS"
  const parts = str.split(':').map(p => parseInt(p, 10));
  if (parts.some(isNaN)) return 0;

  if (parts.length === 3) {
    // HH:MM:SS
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 2) {
    // MM:SS
    return parts[0] * 60 + parts[1];
  } else if (parts.length === 1) {
    return parts[0];
  }

  return 0;
}

/**
 * Format total seconds to MM:SS or HH:MM:SS
 */
export function formatSecondsToTime(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;

  const pad = (n) => String(n).padStart(2, '0');

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Calculate clip duration between start & end and return human readable string
 * e.g. "3m 45s clip" or "45s clip"
 */
export function formatClipDuration(startVal, endVal) {
  const startSec = parseTimeToSeconds(startVal);
  const endSec = parseTimeToSeconds(endVal);

  if (endSec <= startSec) return '';

  const diff = endSec - startSec;
  const hours = Math.floor(diff / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;

  const parts = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);

  return `${parts.join(' ')} clip`;
}

/**
 * Robust YouTube video ID extractor
 */
export function extractYouTubeId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i;
  const match = trimmed.match(ytRegex);
  return (match && match[1]) ? match[1] : null;
}
