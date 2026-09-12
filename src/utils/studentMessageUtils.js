/**
 * Student In-App Message Management & Local Storage Utilities
 * Provides offline-first, zero-login persistence for announcements,
 * notices, unread indicators, multi-select deletion, and JSON backup export/import.
 */

const STORAGE_KEY = 'epata_student_messages_v1';
const DISMISSED_KEY = 'epata_dismissed_popups_v1';
export const MESSAGES_UPDATE_EVENT = 'epata_messages_updated';

/**
 * Dispatch reactive update event to notify all components
 */
function notifyUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MESSAGES_UPDATE_EVENT));
  }
}

/**
 * Get all messages stored in student's LocalStorage
 */
export function getLocalMessages() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Save messages array to LocalStorage
 */
export function saveLocalMessages(messages) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    notifyUpdate();
  } catch (err) {
    console.error('Failed to save student messages to localStorage:', err);
  }
}

/**
 * Get list of message IDs whose popups have already been dismissed
 */
export function getDismissedPopupIds() {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Record a message ID as dismissed so popup is not shown again
 */
export function markPopupAsDismissed(messageId) {
  if (!messageId) return;
  try {
    const list = getDismissedPopupIds();
    if (!list.includes(messageId)) {
      list.push(messageId);
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(list));
    }
  } catch {}
}

/**
 * Synchronize server broadcast messages into local student inbox.
 * Preserves local status (is_read, is_starred) of already known messages.
 */
export function syncMessagesWithServer(serverMessages = []) {
  if (!Array.isArray(serverMessages) || serverMessages.length === 0) {
    return getLocalMessages();
  }

  const localList = getLocalMessages();
  const localMap = new Map();
  localList.forEach(m => {
    if (m && m.id) localMap.set(String(m.id), m);
  });

  let hasNew = false;
  const merged = [];

  // 1. Process server messages
  serverMessages.forEach(srv => {
    if (!srv || !srv.id) return;
    const id = String(srv.id);
    const existing = localMap.get(id);

    if (existing) {
      // Keep existing read & starred state, update content if changed
      merged.push({
        ...srv,
        is_read: Boolean(existing.is_read),
        is_starred: Boolean(existing.is_starred),
        received_at: existing.received_at || srv.created_at || new Date().toISOString()
      });
      localMap.delete(id);
    } else {
      // New incoming message!
      hasNew = true;
      merged.push({
        ...srv,
        is_read: false,
        is_starred: false,
        received_at: new Date().toISOString()
      });
    }
  });

  // 2. Keep any user-imported or custom local-only messages
  localMap.forEach(loc => {
    merged.push(loc);
  });

  // Sort by created_at / received_at descending
  merged.sort((a, b) => {
    const dateA = new Date(a.created_at || a.received_at || 0).getTime();
    const dateB = new Date(b.created_at || b.received_at || 0).getTime();
    return dateB - dateA;
  });

  saveLocalMessages(merged);
  return merged;
}

/**
 * Checks if a message has an expiration date and is already expired
 */
export function isMessageExpired(msg) {
  if (!msg || !msg.expires_at) return false;
  const exp = new Date(msg.expires_at).getTime();
  if (isNaN(exp)) return false;
  return exp < Date.now();
}

const VIEWED_IDS_KEY = 'epata_view_recorded_ids_v1';

export function hasRecordedMessageView(messageId) {
  try {
    const raw = sessionStorage.getItem(VIEWED_IDS_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(String(messageId));
  } catch {
    return false;
  }
}

export function markMessageViewRecorded(messageId) {
  if (!messageId) return;
  try {
    const raw = sessionStorage.getItem(VIEWED_IDS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.includes(String(messageId))) {
      list.push(String(messageId));
      sessionStorage.setItem(VIEWED_IDS_KEY, JSON.stringify(list));
    }
  } catch {}
}

/**
 * Finds the latest active un-dismissed popup message that should be displayed
 */
export function getActivePopupMessage(allMessages = []) {
  const dismissedIds = new Set(getDismissedPopupIds());

  for (const msg of allMessages) {
    if (!msg || !msg.id) continue;
    const isPopup = Boolean(msg.is_popup === 1 || msg.is_popup === '1' || msg.is_popup === true || msg.isPopup);
    const isActive = (msg.status || 'active').toLowerCase() === 'active';

    if (isPopup && isActive && !dismissedIds.has(String(msg.id))) {
      if (isMessageExpired(msg)) {
        continue; // message has expired
      }
      return msg;
    }
  }

  return null;
}

/**
 * Handle student closing/dismissing the popup modal:
 * 1. Mark popup as dismissed so it doesn't pop up again
 * 2. Ensure message is stored into student's local inbox
 * 3. Mark as read (or unread depending on preference, default is read since they viewed it)
 */
export function dismissPopupMessage(message, markRead = true) {
  if (!message || !message.id) return;
  const msgId = String(message.id);
  markPopupAsDismissed(msgId);

  const list = getLocalMessages();
  const existingIdx = list.findIndex(m => String(m.id) === msgId);

  if (existingIdx >= 0) {
    if (markRead) {
      list[existingIdx].is_read = true;
    }
  } else {
    list.unshift({
      ...message,
      is_read: markRead,
      is_starred: false,
      received_at: new Date().toISOString()
    });
  }

  saveLocalMessages(list);
}

/**
 * Get count of unread messages in local storage
 */
export function getUnreadMessagesCount() {
  const list = getLocalMessages();
  return list.filter(m => !m.is_read).length;
}

/**
 * Mark an individual message as read or unread
 */
export function markMessageReadStatus(messageId, isRead = true) {
  const list = getLocalMessages();
  const updated = list.map(m => {
    if (String(m.id) === String(messageId)) {
      return { ...m, is_read: isRead };
    }
    return m;
  });
  saveLocalMessages(updated);
}

/**
 * Mark all messages in inbox as read
 */
export function markAllMessagesAsRead() {
  const list = getLocalMessages();
  const updated = list.map(m => ({ ...m, is_read: true }));
  saveLocalMessages(updated);
}

/**
 * Toggle star / bookmark status of a message
 */
export function toggleMessageStar(messageId) {
  const list = getLocalMessages();
  const updated = list.map(m => {
    if (String(m.id) === String(messageId)) {
      return { ...m, is_starred: !m.is_starred };
    }
    return m;
  });
  saveLocalMessages(updated);
}

/**
 * Delete a single message from student's local inbox
 */
export function deleteLocalMessage(messageId) {
  const list = getLocalMessages();
  const updated = list.filter(m => String(m.id) !== String(messageId));
  saveLocalMessages(updated);
}

/**
 * Bulk delete messages by ID array
 */
export function deleteMultipleLocalMessages(messageIds = []) {
  if (!Array.isArray(messageIds) || messageIds.length === 0) return;
  const idsToDelete = new Set(messageIds.map(String));
  const list = getLocalMessages();
  const updated = list.filter(m => !idsToDelete.has(String(m.id)));
  saveLocalMessages(updated);
}

/**
 * Export all student messages as a downloadable JSON file
 */
export function exportMessagesAsJson() {
  const messages = getLocalMessages();
  const exportPayload = {
    app: 'e-PATA',
    version: '5.0',
    type: 'student_messages_backup',
    exported_at: new Date().toISOString(),
    total: messages.length,
    data: messages
  };

  const jsonStr = JSON.stringify(exportPayload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `epata_messages_backup_${dateStr}.json`;
  document.body.appendChild(link);
  link.click();

  setTimeout(() => {
    try {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {}
  }, 300);

  return messages.length;
}

/**
 * Import messages from JSON string (file upload content)
 * @param {string} jsonString - Content of JSON file
 * @param {'merge' | 'replace'} mode - Whether to merge or replace existing messages
 */
export function importMessagesFromJson(jsonString, mode = 'merge') {
  try {
    const parsed = JSON.parse(jsonString);
    let incoming = [];

    if (Array.isArray(parsed)) {
      incoming = parsed;
    } else if (parsed && Array.isArray(parsed.data)) {
      incoming = parsed.data;
    } else if (parsed && Array.isArray(parsed.messages)) {
      incoming = parsed.messages;
    } else {
      throw new Error('Invalid backup file format. Expected a JSON array of messages.');
    }

    if (mode === 'replace') {
      saveLocalMessages(incoming);
      return { success: true, count: incoming.length };
    }

    // Merge mode (default)
    const current = getLocalMessages();
    const existingMap = new Map(current.map(m => [String(m.id), m]));

    incoming.forEach(m => {
      if (m && m.id) {
        existingMap.set(String(m.id), m);
      }
    });

    const merged = Array.from(existingMap.values());
    merged.sort((a, b) => {
      const dateA = new Date(a.created_at || a.received_at || 0).getTime();
      const dateB = new Date(b.created_at || b.received_at || 0).getTime();
      return dateB - dateA;
    });

    saveLocalMessages(merged);
    return { success: true, count: merged.length, imported: incoming.length };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
