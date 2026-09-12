/**
 * Centralized Batch Management & Date Window Utilities for e-PATA
 * Determines active, upcoming, expired, or disabled status based on start_date and end_date.
 */

/**
 * Formats a YYYY-MM-DD date string to a localized readable format (e.g. 15 Jan 2025)
 */
export function formatBatchDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const trimmed = dateStr.trim();
  if (!trimmed) return '';
  try {
    const parts = trimmed.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    }
  } catch {}
  return trimmed;
}

/**
 * Formats the start and end dates into a readable duration string
 */
export function formatBatchDuration(startDate, endDate) {
  const s = (startDate || '').trim();
  const e = (endDate || '').trim();

  if (s && e) {
    return `${formatBatchDate(s)} – ${formatBatchDate(e)}`;
  }
  if (s) {
    return `From ${formatBatchDate(s)}`;
  }
  if (e) {
    return `Until ${formatBatchDate(e)}`;
  }
  return 'Always Active';
}

/**
 * Computes the full status and visual properties for a batch based on its dates & manual status.
 * Returns: { status: 'active'|'upcoming'|'expired'|'inactive', label, badgeClass, isLive, tooltip }
 */
export function getBatchDateStatus(batch, currentDateStr = null) {
  if (!batch) {
    return {
      status: 'inactive',
      label: 'Disabled',
      badgeClass: 'draft',
      isLive: false,
      tooltip: 'Batch not available.'
    };
  }

  // 1. If admin manually set status to 'inactive'
  if ((batch.status || 'active').toLowerCase() === 'inactive') {
    return {
      status: 'inactive',
      label: 'Disabled',
      badgeClass: 'draft',
      isLive: false,
      tooltip: 'Manually disabled by admin. Click to enable.'
    };
  }

  // 2. Compute date window against today (in YYYY-MM-DD format)
  const todayStr = currentDateStr || new Date().toISOString().split('T')[0];
  const startDate = (batch.start_date || '').trim();
  const endDate = (batch.end_date || '').trim();

  // Upcoming: start_date is set and in the future
  if (startDate && todayStr < startDate) {
    return {
      status: 'upcoming',
      label: 'Upcoming',
      badgeClass: 'upcoming',
      isLive: false,
      tooltip: `Batch scheduled to start on ${formatBatchDate(startDate)}.`
    };
  }

  // Expired: end_date is set and in the past
  if (endDate && todayStr > endDate) {
    return {
      status: 'expired',
      label: 'Expired',
      badgeClass: 'expired',
      isLive: false,
      tooltip: `Batch concluded on ${formatBatchDate(endDate)}.`
    };
  }

  // Currently within the active date range (or no range specified)
  return {
    status: 'active',
    label: 'Active',
    badgeClass: 'published',
    isLive: true,
    tooltip: startDate || endDate
      ? `Currently active (${formatBatchDuration(startDate, endDate)}).`
      : 'Currently active (No date restrictions).'
  };
}

/**
 * Simple boolean check: is this batch currently active and available to students?
 */
export function isBatchActive(batch, currentDateStr = null) {
  return getBatchDateStatus(batch, currentDateStr).isLive;
}
