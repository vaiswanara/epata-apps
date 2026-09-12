import React, { useEffect } from 'react';
import { 
  X, 
  Megaphone, 
  AlertTriangle, 
  Radio, 
  BookOpen, 
  Sparkles, 
  ExternalLink, 
  CheckCircle,
  Calendar,
  ArrowRight
} from 'lucide-react';
import { 
  dismissPopupMessage, 
  hasRecordedMessageView, 
  markMessageViewRecorded 
} from '../../utils/studentMessageUtils';
import { api } from '../../services/api';
import FormattedMessageText from './FormattedMessageText';

/**
 * Play a pleasant, soft notification chime using Web Audio API (zero external files required)
 */
function playChimeSound() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.35); // D6

    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.12, now + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now + 0.1);
    osc1.stop(now + 0.55);
    osc2.stop(now + 0.55);
  } catch {}
}

export function InAppMessageModal({
  message,
  onClose,
  onNavigate,
  onShowToast
}) {
  useEffect(() => {
    if (message) {
      playChimeSound();
      if (message.id && !hasRecordedMessageView(message.id)) {
        markMessageViewRecorded(message.id);
        api.recordMessageView(message.id).catch(() => {});
      }
    }
  }, [message]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && message) {
        handleSaveAndClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [message]);

  if (!message) return null;

  const msgType = (message.type || 'announcement').toLowerCase();

  const getTypeConfig = () => {
    switch (msgType) {
      case 'urgent':
        return {
          label: 'Urgent Alert',
          icon: <AlertTriangle size={17} />,
          class: 'type-urgent'
        };
      case 'live':
        return {
          label: 'Live Class Alert',
          icon: <Radio size={17} />,
          class: 'type-live'
        };
      case 'material':
        return {
          label: 'New Study Notes',
          icon: <BookOpen size={17} />,
          class: 'type-material'
        };
      case 'greeting':
        return {
          label: 'Special Notice',
          icon: <Sparkles size={17} />,
          class: 'type-greeting'
        };
      case 'announcement':
      default:
        return {
          label: 'Official Announcement',
          icon: <Megaphone size={17} />,
          class: 'type-announcement'
        };
    }
  };

  const typeConfig = getTypeConfig();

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

  const handleSaveAndClose = () => {
    dismissPopupMessage(message, true);
    if (onShowToast) {
      onShowToast('Message saved to your Messages Inbox.', 'success');
    }
    if (onClose) onClose();
  };

  const handleDismissOnly = () => {
    dismissPopupMessage(message, false);
    if (onClose) onClose();
  };

  const handleActionClick = () => {
    const actionUrl = (message.action_url || message.actionUrl || '').trim();
    if (!actionUrl) return;

    // First dismiss popup & save to inbox
    dismissPopupMessage(message, true);

    if (actionUrl.startsWith('http://') || actionUrl.startsWith('https://')) {
      window.open(actionUrl, '_blank', 'noopener,noreferrer');
    } else if (onNavigate) {
      let targetView = 'home';
      if (actionUrl.includes('view=library') || actionUrl.includes('library')) targetView = 'library';
      else if (actionUrl.includes('view=live') || actionUrl.includes('live')) targetView = 'live';
      else if (actionUrl.includes('view=videos') || actionUrl.includes('videos')) targetView = 'videos';
      else if (actionUrl.includes('view=faq') || actionUrl.includes('faq')) targetView = 'faq';
      else if (actionUrl.includes('view=dashboard') || actionUrl.includes('dashboard')) targetView = 'dashboard';
      else if (actionUrl.includes('view=search') || actionUrl.includes('search')) targetView = 'search';
      else if (actionUrl.includes('view=register') || actionUrl.includes('register')) targetView = 'register';
      
      onNavigate(targetView);
    }

    if (onClose) onClose();
  };

  const actionUrl = (message.action_url || message.actionUrl || '').trim();
  const actionLabel = (message.action_label || message.actionLabel || '').trim() || 'View Details';

  return (
    <div 
      className="inapp-msg-overlay" 
      onClick={handleSaveAndClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="inapp-dialog-title"
    >
      <div 
        className="inapp-msg-card" 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Optional Attached Banner Image */}
        {message.banner_url && (
          <img 
            src={message.banner_url} 
            alt={message.title || 'Message banner'} 
            className="inapp-msg-banner-hero"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        )}

        {/* Banner with type chip, date and close button */}
        <div className={`inapp-msg-banner ${typeConfig.class}`}>
          <div className="inapp-banner-meta">
            <span className={`inapp-type-badge ${typeConfig.class}`}>
              {typeConfig.icon}
              <span>{typeConfig.label}</span>
            </span>

            {message.created_at && (
              <span className="inapp-date-text">
                <Calendar size={13} />
                <span>{formatDate(message.created_at)}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            className="inapp-close-icon-btn"
            onClick={handleSaveAndClose}
            title="Close and save"
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </div>

        {/* Message Content Body */}
        <div className="inapp-msg-body">
          <h3 id="inapp-dialog-title" className="inapp-msg-title">
            {message.title}
          </h3>

          <div className="inapp-msg-content">
            <FormattedMessageText content={message.content} />
          </div>

          {actionUrl && (
            <div className="inapp-action-cta-box">
              <button
                type="button"
                className="inapp-cta-btn"
                onClick={handleActionClick}
              >
                <span>{actionLabel}</span>
                {actionUrl.startsWith('http') ? <ExternalLink size={16} /> : <ArrowRight size={16} />}
              </button>
            </div>
          )}
        </div>

        {/* Footer with action buttons */}
        <div className="inapp-msg-footer">
          <div className="inapp-footer-hint">
            <CheckCircle size={14} color="#10b981" />
            <span>Accessible anytime from "Messages" in the sidebar menu</span>
          </div>

          <div className="inapp-footer-actions">
            <button
              type="button"
              className="inapp-dismiss-btn"
              onClick={handleDismissOnly}
            >
              Skip for now
            </button>

            <button
              type="button"
              className="inapp-save-btn"
              onClick={handleSaveAndClose}
            >
              <CheckCircle size={15} />
              <span>Got it & Save</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
