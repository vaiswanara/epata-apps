import React, { useState } from 'react';
import { RefreshCw, Sparkles, CheckCircle, ArrowRight, ShieldCheck } from 'lucide-react';

export function ErrorPage({ 
  title = "App Update Available", 
  message = "A new version of e-PATA has been published with the latest study materials and performance improvements. Please update now to get the freshest content.",
  errorDetails = null,
  onDismiss = null
}) {
  const [updating, setUpdating] = useState(false);

  const handleUpdateApp = async () => {
    setUpdating(true);
    try {
      // 1. Clear Service Worker caches
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }

      // 2. Unregister or update existing service workers
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.update().catch(() => {});
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        }
      }
    } catch (err) {
      console.warn('Cache clearing notice:', err);
    } finally {
      // 3. Hard reload with cache buster query
      setTimeout(() => {
        const cleanUrl = window.location.origin + window.location.pathname + '?v=' + Date.now();
        window.location.replace(cleanUrl);
      }, 300);
    }
  };

  return (
    <div className="error-page-screen">
      <div className="error-page-card">
        
        {/* Animated Icon / Logo */}
        <div className="error-logo-wrapper">
          <img 
            src="icons/icon-512.png" 
            alt="e-PATA Logo" 
            className="error-app-logo"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = 'logo.png';
            }}
          />
        </div>

        {/* Update Badge */}
        <div className="error-update-badge">
          <Sparkles size={14} className="sparkle-icon" />
          <span>New Version Ready</span>
        </div>

        {/* Headings */}
        <h1 className="error-page-title">{title}</h1>
        <p className="error-page-subtitle">{message}</p>

        {/* Benefit Highlights */}
        <div className="error-features-list">
          <div className="error-feature-item">
            <CheckCircle size={16} className="feature-check-icon" />
            <span>Freshly updated chapters & study notes</span>
          </div>
          <div className="error-feature-item">
            <CheckCircle size={16} className="feature-check-icon" />
            <span>Latest video lessons & PDF enhancements</span>
          </div>
          <div className="error-feature-item">
            <CheckCircle size={16} className="feature-check-icon" />
            <span>Smoother performance and bug fixes</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="error-page-actions">
          <button 
            type="button" 
            className="btn-update-primary"
            onClick={handleUpdateApp}
            disabled={updating}
          >
            <RefreshCw size={18} className={updating ? 'spin-animation' : ''} />
            <span>{updating ? 'Updating Application...' : 'Update & Refresh App'}</span>
          </button>

          {onDismiss && (
            <button 
              type="button" 
              className="btn-update-dismiss"
              onClick={onDismiss}
            >
              Continue Anyway
            </button>
          )}
        </div>

        {/* Subtle Technical Details if in dev / error mode */}
        {errorDetails && (
          <details className="error-details-box">
            <summary>Technical Details</summary>
            <code>{typeof errorDetails === 'string' ? errorDetails : JSON.stringify(errorDetails, null, 2)}</code>
          </details>
        )}

        <div className="error-footer-note">
          <ShieldCheck size={14} />
          <span>e-PATA Study Reader • Safe & Instant Refresh</span>
        </div>

      </div>
    </div>
  );
}
