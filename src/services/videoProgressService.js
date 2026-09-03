/**
 * Video Progress & Resume Playback Service (Local Storage persistence)
 */

const STORAGE_KEY = 'epata_video_progress_v1';

export const videoProgressService = {
  /**
   * Get all saved video progress records
   */
  getAll() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch (e) {
      console.warn('Failed to read video progress from localStorage', e);
      return {};
    }
  },

  /**
   * Get progress for a specific video ID or chapter identifier
   */
  getProgress(key) {
    if (!key) return null;
    const all = this.getAll();
    return all[key] || null;
  },

  /**
   * Save playback progress
   */
  saveProgress(key, currentTime, duration) {
    if (!key || typeof currentTime !== 'number' || isNaN(currentTime)) return;
    try {
      const all = this.getAll();
      const dur = typeof duration === 'number' && !isNaN(duration) && duration > 0 ? duration : 0;
      const percent = dur > 0 ? Math.min(100, Math.round((currentTime / dur) * 100)) : 0;
      const isCompleted = percent >= 92;

      all[key] = {
        currentTime: Math.max(0, currentTime),
        duration: dur,
        percent,
        isCompleted,
        updatedAt: Date.now()
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      
      // Dispatch custom window event so UI cards update progress bar in real-time
      window.dispatchEvent(new CustomEvent('epata-video-progress-update', { 
        detail: { key, progress: all[key] } 
      }));
    } catch (e) {
      console.warn('Failed to save video progress to localStorage', e);
    }
  },

  /**
   * Reset progress for a specific video
   */
  clearProgress(key) {
    if (!key) return;
    try {
      const all = this.getAll();
      delete all[key];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      window.dispatchEvent(new CustomEvent('epata-video-progress-update', { 
        detail: { key, progress: null } 
      }));
    } catch (e) {
      console.warn('Failed to clear video progress', e);
    }
  },

  /**
   * Format seconds to mm:ss or hh:mm:ss string
   */
  formatTime(seconds) {
    if (!seconds || isNaN(seconds) || seconds < 0) return '00:00';
    const s = Math.floor(seconds);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;

    if (hrs > 0) {
      return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
};
