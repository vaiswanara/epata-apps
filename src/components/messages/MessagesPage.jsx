import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Mail,
  Search,
  CheckSquare,
  Square,
  Trash2,
  Download,
  Upload,
  Star,
  CheckCircle2,
  AlertTriangle,
  Radio,
  BookOpen,
  Sparkles,
  Megaphone,
  ExternalLink,
  ArrowRight,
  Copy,
  Share2,
  X,
  Calendar,
  Filter
} from 'lucide-react';
import {
  getLocalMessages,
  markMessageReadStatus,
  markAllMessagesAsRead,
  toggleMessageStar,
  deleteLocalMessage,
  deleteMultipleLocalMessages,
  exportMessagesAsJson,
  importMessagesFromJson,
  MESSAGES_UPDATE_EVENT
} from '../../utils/studentMessageUtils';
import { ConfirmModal } from '../common/ConfirmModal';
import FormattedMessageText from '../common/FormattedMessageText';

export function MessagesPage({
  onNavigate,
  onOpenSidebar
}) {
  const [messages, setMessages] = useState(() => getLocalMessages());
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all', 'unread', 'urgent', 'announcement', 'live', 'starred'
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [activeDetailMessage, setActiveDetailMessage] = useState(null);

  // Modals & Feedback
  const [confirmDeleteModal, setConfirmDeleteModal] = useState({
    isOpen: false,
    ids: [],
    title: '',
    message: ''
  });
  const [toastMessage, setToastMessage] = useState({ text: '', type: '' });
  const fileInputRef = useRef(null);

  const showToast = (text, type = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage({ text: '', type: '' }), 3500);
  };

  // Keep synced with local storage events
  useEffect(() => {
    const handleUpdate = () => {
      setMessages(getLocalMessages());
    };
    window.addEventListener(MESSAGES_UPDATE_EVENT, handleUpdate);
    return () => window.removeEventListener(MESSAGES_UPDATE_EVENT, handleUpdate);
  }, []);

  // Filter and Search Logic
  const filteredMessages = useMemo(() => {
    return messages.filter((msg) => {
      if (!msg) return false;

      // 1. Category Filter
      if (activeFilter === 'unread' && msg.is_read) return false;
      if (activeFilter === 'starred' && !msg.is_starred) return false;
      if (activeFilter === 'urgent' && (msg.type || '').toLowerCase() !== 'urgent') return false;
      if (activeFilter === 'announcement' && (msg.type || '').toLowerCase() !== 'announcement') return false;
      if (activeFilter === 'live' && (msg.type || '').toLowerCase() !== 'live') return false;

      // 2. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = (msg.title || '').toLowerCase().includes(q);
        const contentMatch = (msg.content || '').toLowerCase().includes(q);
        if (!titleMatch && !contentMatch) return false;
      }

      return true;
    });
  }, [messages, activeFilter, searchQuery]);

  // Counts
  const counts = useMemo(() => {
    const total = messages.length;
    const unread = messages.filter(m => !m.is_read).length;
    const urgent = messages.filter(m => (m.type || '').toLowerCase() === 'urgent').length;
    const starred = messages.filter(m => Boolean(m.is_starred)).length;
    return { total, unread, urgent, starred };
  }, [messages]);

  // Selection handlers
  const isAllSelected = filteredMessages.length > 0 && filteredMessages.every(m => selectedIds.has(String(m.id)));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      const next = new Set(selectedIds);
      filteredMessages.forEach(m => next.add(String(m.id)));
      setSelectedIds(next);
    }
  };

  const handleToggleSelectItem = (id) => {
    const sId = String(id);
    const next = new Set(selectedIds);
    if (next.has(sId)) {
      next.delete(sId);
    } else {
      next.add(sId);
    }
    setSelectedIds(next);
  };

  // Bulk Delete
  const handlePromptBulkDelete = () => {
    if (selectedIds.size === 0) return;
    setConfirmDeleteModal({
      isOpen: true,
      ids: Array.from(selectedIds),
      title: 'Delete Selected Messages?',
      message: `Are you sure you want to permanently delete ${selectedIds.size} selected message(s) from your inbox?`
    });
  };

  // Single Delete
  const handlePromptSingleDelete = (msg) => {
    setConfirmDeleteModal({
      isOpen: true,
      ids: [String(msg.id)],
      title: 'Delete Message?',
      message: `Are you sure you want to delete "${msg.title}"?`
    });
  };

  const handleConfirmDelete = () => {
    deleteMultipleLocalMessages(confirmDeleteModal.ids);
    setSelectedIds(prev => {
      const next = new Set(prev);
      confirmDeleteModal.ids.forEach(id => next.delete(id));
      return next;
    });
    setConfirmDeleteModal({ isOpen: false, ids: [], title: '', message: '' });
    showToast('Selected messages deleted successfully.');
  };

  // Bulk Mark Read
  const handleMarkSelectedAsRead = () => {
    selectedIds.forEach(id => markMessageReadStatus(id, true));
    showToast('Marked selected messages as read.');
  };

  const handleMarkAllAsRead = () => {
    markAllMessagesAsRead();
    showToast('All messages marked as read.');
  };

  // Export JSON
  const handleExport = () => {
    const count = exportMessagesAsJson();
    showToast(`${count} message(s) exported to JSON backup.`);
  };

  // Import JSON
  const handleTriggerImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const res = importMessagesFromJson(text, 'merge');
      if (res.success) {
        showToast(`${res.imported || res.count} message(s) imported successfully!`, 'success');
      } else {
        showToast(res.error || 'Failed to import messages. Please select a valid JSON backup file.', 'error');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  // Copy text to clipboard
  const handleCopyMessage = (msg) => {
    const text = `${msg.title}\n\n${msg.content}`;
    navigator.clipboard.writeText(text).then(() => {
      showToast('Message copied to clipboard.');
    }).catch(() => {
      showToast('Failed to copy to clipboard.', 'error');
    });
  };

  // Share via WhatsApp
  const handleWhatsAppShare = (msg) => {
    const text = encodeURIComponent(`*${msg.title}*\n\n${msg.content}\n\n_e-PATA Study Reader_`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  // Open card details
  const handleOpenDetail = (msg) => {
    markMessageReadStatus(msg.id, true);
    setActiveDetailMessage(msg);
  };

  // Type rendering helpers
  const renderTypeBadge = (type) => {
    const t = (type || 'announcement').toLowerCase();
    switch (t) {
      case 'urgent':
        return (
          <span className="inapp-type-badge type-urgent">
            <AlertTriangle size={12} />
            <span>Urgent</span>
          </span>
        );
      case 'live':
        return (
          <span className="inapp-type-badge type-live">
            <Radio size={12} />
            <span>Live Class</span>
          </span>
        );
      case 'material':
        return (
          <span className="inapp-type-badge type-material">
            <BookOpen size={12} />
            <span>Study Notes</span>
          </span>
        );
      case 'greeting':
        return (
          <span className="inapp-type-badge type-greeting">
            <Sparkles size={12} />
            <span>Special Notice</span>
          </span>
        );
      case 'announcement':
      default:
        return (
          <span className="inapp-type-badge type-announcement">
            <Megaphone size={12} />
            <span>Announcement</span>
          </span>
        );
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const datePart = d.toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
      const timePart = d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      return `${datePart} • ${timePart}`;
    } catch {
      return dateStr;
    }
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const day = String(d.getDate()).padStart(2, '0');
      const month = d.toLocaleDateString('en-US', { month: 'short' });
      return `${day}, ${month}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div
      className="msg-page-screen"
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorY: 'contain'
      }}
    >
      <div className="msg-page-container">
        {/* Toast Notification */}
        {toastMessage.text && (
          <div style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 99999,
            background: toastMessage.type === 'error' ? '#ef4444' : '#10b981',
            color: '#ffffff',
            padding: '0.75rem 1.25rem',
            borderRadius: '12px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            fontSize: '0.88rem',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            animation: 'inappSlideUp 0.25s ease'
          }}>
            {toastMessage.type === 'error' ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Hidden File Input for JSON Restore */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".json"
          style={{ display: 'none' }}
        />

        {/* Centered Uniform Header Branding (Identical to e-PATA Videos & Notes) */}
        <div className="library-header" style={{ marginBottom: '1.75rem' }}>
          <div
            className="library-icon"
            style={{
              background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
              color: '#ffffff',
              boxShadow: '0 10px 25px -4px rgba(59, 130, 246, 0.45)'
            }}
          >
            <Mail size={30} color="#ffffff" />
          </div>
          <h1 className="library-title">e-PATA Messages</h1>
          <p className="library-subtitle">
            Official announcements, live class alerts, and study notifications.
          </p>

          {/* Action Buttons Row directly under subtitle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.65rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            {counts.unread > 0 && (
              <button
                type="button"
                className="msg-btn primary"
                onClick={handleMarkAllAsRead}
                title="Mark all messages as read"
              >
                <CheckCircle2 size={15} />
                <span>Mark All as Read ({counts.unread})</span>
              </button>
            )}

            <button
              type="button"
              className="msg-btn"
              onClick={handleExport}
              title="Download JSON Backup"
            >
              <Download size={15} />
              <span>Export</span>
            </button>

            <button
              type="button"
              className="msg-btn"
              onClick={handleTriggerImport}
              title="Restore from JSON Backup"
            >
              <Upload size={15} />
              <span>Import</span>
            </button>
          </div>
        </div>

        {/* Toolbar Panel: Search, Category Chips & Bulk Actions */}
        <div className="msg-toolbar-panel">
          {/* Search and Category Chips */}
          <div className="msg-search-filter-row">
            <div className="msg-search-box">
              <Search size={16} className="msg-search-icon" />
              <input
                type="text"
                placeholder="Search messages by title or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#94a3b8'
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="msg-filter-chips">
              <button
                type="button"
                className={`msg-filter-chip ${activeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setActiveFilter('all')}
              >
                <span>All</span>
                <span style={{ opacity: 0.8 }}>({counts.total})</span>
              </button>

              {counts.unread > 0 && (
                <button
                  type="button"
                  className={`msg-filter-chip ${activeFilter === 'unread' ? 'active' : ''}`}
                  onClick={() => setActiveFilter('unread')}
                >
                  <span>Unread</span>
                  <span style={{ opacity: 0.9, fontWeight: 700 }}>({counts.unread})</span>
                </button>
              )}

              {counts.urgent > 0 && (
                <button
                  type="button"
                  className={`msg-filter-chip ${activeFilter === 'urgent' ? 'active' : ''}`}
                  onClick={() => setActiveFilter('urgent')}
                >
                  <AlertTriangle size={13} color="#ef4444" />
                  <span>Urgent Alerts</span>
                </button>
              )}

              <button
                type="button"
                className={`msg-filter-chip ${activeFilter === 'announcement' ? 'active' : ''}`}
                onClick={() => setActiveFilter('announcement')}
              >
                <Megaphone size={13} color="#3b82f6" />
                <span>Announcements</span>
              </button>

              <button
                type="button"
                className={`msg-filter-chip ${activeFilter === 'live' ? 'active' : ''}`}
                onClick={() => setActiveFilter('live')}
              >
                <Radio size={13} color="#ec4899" />
                <span>Live Classes</span>
              </button>

              {counts.starred > 0 && (
                <button
                  type="button"
                  className={`msg-filter-chip ${activeFilter === 'starred' ? 'active' : ''}`}
                  onClick={() => setActiveFilter('starred')}
                >
                  <Star size={13} color="#f59e0b" fill="#f59e0b" />
                  <span>Starred ({counts.starred})</span>
                </button>
              )}
            </div>
          </div>

          {/* Bulk Selection and Action Row */}
          <div className="msg-bulk-actions-row">
            <label className="msg-select-all-label">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={handleToggleSelectAll}
              />
              <span>
                {selectedIds.size > 0
                  ? `${selectedIds.size} Selected`
                  : `Select All`
                }
              </span>
            </label>

            {selectedIds.size > 0 && (
              <div className="msg-bulk-btn-group">
                <button
                  type="button"
                  className="msg-btn primary"
                  onClick={handleMarkSelectedAsRead}
                >
                  <CheckCircle2 size={14} />
                  <span>Mark as Read</span>
                </button>

                <button
                  type="button"
                  className="msg-btn danger"
                  onClick={handlePromptBulkDelete}
                >
                  <Trash2 size={14} />
                  <span>Delete Selected ({selectedIds.size})</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Messages Cards List */}
        {filteredMessages.length === 0 ? (
          <div className="msg-empty-state">
            <div className="msg-empty-icon-box">
              <Mail size={36} />
            </div>
            <h3 className="msg-empty-title">No Messages Found</h3>
            <p className="msg-empty-desc">
              {searchQuery || activeFilter !== 'all'
                ? 'No messages matched your current search or category filter. Try clearing filters.'
                : 'Your inbox is currently empty. Teacher announcements, live class alerts, and study notes updates will appear here.'}
            </p>
          </div>
        ) : (
          <div className="msg-cards-list">
            {filteredMessages.map((msg) => {
              const isSelected = selectedIds.has(String(msg.id));
              const isUnread = !msg.is_read;
              const msgType = (msg.type || 'announcement').toLowerCase();

              const typeColor = {
                urgent: '#ef4444', live: '#a855f7', material: '#10b981',
                greeting: '#f59e0b', announcement: '#3b82f6'
              }[msgType] || '#3b82f6';

              const typeIcon = {
                urgent: <AlertTriangle size={14} />, live: <Radio size={14} />,
                material: <BookOpen size={14} />, greeting: <Sparkles size={14} />,
                announcement: <Megaphone size={14} />
              }[msgType] || <Megaphone size={14} />;

              return (
                <div
                  key={msg.id}
                  className={`msg-card-2row ${isUnread ? 'unread' : ''} ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleOpenDetail(msg)}
                >
                  {/* Selection Checkbox */}
                  <div
                    className="msg-2row-check"
                    onClick={(e) => { e.stopPropagation(); handleToggleSelectItem(msg.id); }}
                  >
                    <input type="checkbox" checked={isSelected} onChange={() => {}} aria-label="Select message" />
                  </div>

                  {/* Main 2-row container */}
                  <div className="msg-2row-main">
                    {/* Row 1: Subject (first row) + Date in DD, MMM (no year) at the right */}
                    <div className="msg-2row-row1">
                      <div className="msg-2row-title-box">
                        {isUnread && <span className="msg-2row-unread-dot" />}
                        <span className={`msg-2row-title ${isUnread ? 'unread' : ''}`}>{msg.title}</span>
                      </div>
                      <span className="msg-2row-date">{formatShortDate(msg.created_at)}</span>
                    </div>

                    {/* Row 2: Message body + star, broadcast, delete buttons at the end */}
                    <div className="msg-2row-row2">
                      <span className="msg-2row-snippet">{msg.content}</span>
                      <div className="msg-2row-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`msg-2row-action-btn ${msg.is_starred ? 'starred' : ''}`}
                          onClick={() => toggleMessageStar(msg.id)}
                          title={msg.is_starred ? 'Remove Star' : 'Star'}
                        >
                          <Star size={15} fill={msg.is_starred ? '#f59e0b' : 'none'} />
                        </button>

                        <button
                          type="button"
                          className="msg-2row-action-btn broadcast"
                          onClick={() => handleOpenDetail(msg)}
                          title="View Message / Share"
                        >
                          <Megaphone size={15} />
                        </button>

                        <button
                          type="button"
                          className="msg-2row-action-btn delete"
                          onClick={() => handlePromptSingleDelete(msg)}
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Detailed Message Reader Modal */}
        {activeDetailMessage && (
          <div
            className="inapp-msg-overlay"
            onClick={() => setActiveDetailMessage(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="inapp-msg-card"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: 620 }}
            >
              {/* Optional Attached Banner Image */}
              {activeDetailMessage.banner_url && (
                <img
                  src={activeDetailMessage.banner_url}
                  alt={activeDetailMessage.title || 'Message banner'}
                  className="inapp-msg-banner-hero"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              )}

              <div className="inapp-msg-banner type-announcement" style={{ borderBottom: '1px solid var(--border)' }}>
                <div className="inapp-banner-meta">
                  {renderTypeBadge(activeDetailMessage.type)}
                  {activeDetailMessage.created_at && (
                    <span className="inapp-date-text">
                      <Calendar size={13} />
                      <span>{formatDate(activeDetailMessage.created_at)}</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="inapp-close-icon-btn"
                  onClick={() => setActiveDetailMessage(null)}
                  title="Close"
                >
                  <X size={19} />
                </button>
              </div>

              <div className="inapp-msg-body">
                <h3 className="inapp-msg-title" style={{ fontSize: '1.35rem' }}>
                  {activeDetailMessage.title}
                </h3>

                <div className="inapp-msg-content" style={{ fontSize: '1rem', lineHeight: 1.7 }}>
                  <FormattedMessageText content={activeDetailMessage.content} />
                </div>

                {activeDetailMessage.action_url && (
                  <div className="inapp-action-cta-box">
                    <button
                      type="button"
                      className="inapp-cta-btn"
                      onClick={() => {
                        const url = (activeDetailMessage.action_url || '').trim();
                        setActiveDetailMessage(null);
                        if (url.startsWith('http')) {
                          window.open(url, '_blank', 'noopener,noreferrer');
                        } else if (onNavigate) {
                          let targetView = 'home';
                          if (url.includes('library')) targetView = 'library';
                          else if (url.includes('live')) targetView = 'live';
                          else if (url.includes('videos')) targetView = 'videos';
                          else if (url.includes('faq')) targetView = 'faq';
                          else if (url.includes('dashboard')) targetView = 'dashboard';
                          onNavigate(targetView);
                        }
                      }}
                    >
                      <span>{activeDetailMessage.action_label || 'Open Link'}</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Footer: Star + Type icon + Delete only */}
              <div className="inapp-msg-footer">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className={`msg-icon-action-btn ${activeDetailMessage.is_starred ? 'active-star' : ''}`}
                    onClick={() => { toggleMessageStar(activeDetailMessage.id); setActiveDetailMessage(null); }}
                    title={activeDetailMessage.is_starred ? 'Remove Star' : 'Star this message'}
                  >
                    <Star size={16} fill={activeDetailMessage.is_starred ? '#f59e0b' : 'none'} />
                  </button>

                  <button
                    type="button"
                    className="msg-icon-action-btn"
                    style={{ color: '#64748b' }}
                    title={`Type: ${activeDetailMessage.type || 'Announcement'}`}
                    onClick={() => {}}
                  >
                    {(() => {
                      const t = (activeDetailMessage.type || 'announcement').toLowerCase();
                      if (t === 'urgent') return <AlertTriangle size={16} />;
                      if (t === 'live') return <Radio size={16} />;
                      if (t === 'material') return <BookOpen size={16} />;
                      if (t === 'greeting') return <Sparkles size={16} />;
                      return <Megaphone size={16} />;
                    })()}
                  </button>

                  <button
                    type="button"
                    className="msg-icon-action-btn delete"
                    onClick={() => { setActiveDetailMessage(null); handlePromptSingleDelete(activeDetailMessage); }}
                    title="Delete message"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  className="inapp-save-btn"
                  onClick={() => setActiveDetailMessage(null)}
                >
                  <span>Close</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={confirmDeleteModal.isOpen}
          title={confirmDeleteModal.title}
          message={confirmDeleteModal.message}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDeleteModal({ isOpen: false, ids: [], title: '', message: '' })}
          confirmText="Yes, Delete"
          isDanger={true}
        />
      </div>
    </div>
  );
}
