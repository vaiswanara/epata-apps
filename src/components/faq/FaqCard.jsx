import React, { useState, useEffect } from 'react';
import { Download, CheckCircle, BookOpen, FileDown, ExternalLink, Link2 } from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';
import { docxService } from '../../services/docxService';
import { pdfService } from '../../services/pdfService';
import { getChapterExternalLinks } from '../../utils/resourceUtils';

export function FaqCard({ 
  faq, 
  index, 
  onPlayClip, 
  onOpenDocx, 
  onOpenResources,
  isHighlighted = false 
}) {
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const questionId = faq.question_id || faq.id || `Q${String(index + 1).padStart(2, '0')}`;
  const docxUrl = faq.docx_url || '';
  const isDocx = Boolean(docxUrl) && !docxUrl.toLowerCase().endsWith('.pdf');
  
  const links = getChapterExternalLinks(faq);
  const hasExternal = links.length > 0;
  const singleLink = links.length === 1 ? links[0] : null;

  const videoUrl = faq.youtube_url || faq.video_url || '';
  const hasVideo = Boolean(videoUrl.trim());
  const hasPdf = Boolean(faq.pdf_url) || (Boolean(docxUrl) && docxUrl.toLowerCase().endsWith('.pdf'));
  const hasAnyResource = isDocx || hasVideo || hasExternal || hasPdf;

  const docKey = `epata_faq_doc_${(docxUrl || questionId).replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  useEffect(() => {
    try {
      if (docxUrl) {
        const offlineDoc = localStorage.getItem(docKey);
        if (offlineDoc) setIsSaved(true);
      }
    } catch {}
  }, [docKey, docxUrl]);

  // Main primary click on Question Title
  const handlePrimaryClick = () => {
    if (isDocx && onOpenDocx) {
      onOpenDocx(faq);
    } else if (hasExternal) {
      if (links.length > 1 && onOpenResources) {
        onOpenResources(faq);
      } else if (singleLink?.url) {
        window.open(singleLink.viewerUrl || singleLink.url, '_blank', 'noopener');
      }
    } else if (hasVideo && onPlayClip) {
      onPlayClip(faq);
    }
  };

  // Explicit User-Initiated Download for Offline Reading (DOCX)
  const handleToggleOffline = async (e) => {
    e.stopPropagation();
    if (!docxUrl || saving) return;

    if (isSaved) {
      const confirmRemove = window.confirm(`Remove "${questionId}" from offline downloads?`);
      if (confirmRemove) {
        localStorage.removeItem(docKey);
        setIsSaved(false);
      }
      return;
    }

    setSaving(true);
    try {
      const doc = await docxService.loadFromUrl(docxUrl, faq.question ? `${questionId}: ${faq.question}` : questionId);
      localStorage.setItem(docKey, JSON.stringify(doc));
      setIsSaved(true);
    } catch (err) {
      alert('Could not download document for offline reading: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Generate / Download as Printable PDF from DOCX
  const handleExportPdf = async (e) => {
    e.stopPropagation();
    if (faq.pdf_url && !isDocx) {
      window.open(faq.pdf_url, '_blank', 'noopener');
      return;
    }
    if (!docxUrl || exportingPdf) return;

    setExportingPdf(true);
    try {
      await pdfService.exportChapterToPdf({
        chapter: questionId,
        title: faq.question,
        docx_url: docxUrl
      });
    } catch (err) {
      alert('Could not generate PDF: ' + err.message);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div 
      className={`chapter-card ${hasVideo ? 'has-video' : ''} ${isSaved ? 'is-saved' : ''} ${isHighlighted ? 'chapter-card-highlighted' : ''}`} 
      id={`faq-card-${faq.id || questionId}`}
      style={{ display: 'flex', flexDirection: 'column', width: '100%' }}
    >
      {/* Row 1: Complete Question Title (Full Width) */}
      <div 
        className="chapter-card-header-row" 
        onClick={handlePrimaryClick}
        style={{ width: '100%', cursor: (isDocx || hasExternal || hasVideo) ? 'pointer' : 'default' }}
      >
        <div className="chapter-card-title">
          {faq.question}
        </div>
      </div>

      {/* Row 2: Question ID Badge (e.g. Q01, KA01) + Topic Badge on Left + Action Buttons on Right */}
      <div className="chapter-card-bottom-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <div className="chapter-id-badge">{questionId}</div>
          {(faq.topic || faq.sub_topic) && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.72rem',
              color: 'var(--primary-color, #1a73e8)',
              background: 'rgba(26, 115, 232, 0.08)',
              padding: '2px 7px',
              borderRadius: 6,
              fontWeight: 600
            }}>
              <span>🏷️ {faq.topic}</span>
              {faq.sub_topic && (
                <>
                  <span style={{ opacity: 0.5 }}>›</span>
                  <span>{faq.sub_topic}</span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="chapter-card-actions">
          {/* 1. DOCX ACTIONS (Only shown if DOCX file exists) */}
          {isDocx && (
            <>
              {/* Read DOCX in 3D Reader */}
              <button 
                type="button"
                className="btn-card-icon btn-read-icon" 
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDocx?.(faq);
                }}
                title={`Read Document: ${questionId} - ${faq.question || ''}`}
                aria-label="Read Study Document"
              >
                <BookOpen size={18} />
              </button>

              {/* Offline Download DOCX */}
              <button
                type="button"
                className={`btn-card-icon btn-offline-card ${isSaved ? 'saved' : ''}`}
                onClick={handleToggleOffline}
                title={isSaved ? 'Downloaded (Click to remove from offline)' : 'Download for Offline Reading'}
                disabled={saving}
                aria-label="Download Offline"
              >
                {saving ? (
                  <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>...</span>
                ) : isSaved ? (
                  <CheckCircle size={18} />
                ) : (
                  <Download size={18} />
                )}
              </button>

              {/* Generate / Download PDF from DOCX */}
              <button
                type="button"
                className="btn-card-icon btn-pdf-icon"
                onClick={handleExportPdf}
                title={exportingPdf ? 'Generating PDF...' : `Download PDF: ${questionId}`}
                disabled={exportingPdf}
                aria-label="Export PDF"
              >
                {exportingPdf ? (
                  <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#d93025' }}>...</span>
                ) : (
                  <FileDown size={18} />
                )}
              </button>
            </>
          )}

          {/* Direct PDF button if pdf_url exists without DOCX */}
          {!isDocx && hasPdf && (
            <a
              href={faq.pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-card-icon btn-pdf-icon"
              onClick={(e) => e.stopPropagation()}
              title={`Download PDF: ${questionId}`}
              aria-label="Download PDF"
            >
              <FileDown size={18} />
            </a>
          )}

          {/* 2. YOUTUBE VIDEO CLIP ICON (Shown if youtube_url exists) */}
          {hasVideo && (
            <button
              type="button"
              className="btn-card-icon btn-video-icon"
              onClick={(e) => {
                e.stopPropagation();
                onPlayClip?.(faq);
              }}
              title={`Watch Video Clip: ${questionId} - ${faq.question || ''}`}
              aria-label="Play YouTube Clip"
            >
              <YoutubeIcon size={18} color="currentColor" />
            </button>
          )}

          {/* 3. EXTERNAL RESOURCE LINK(S) */}
          {hasExternal && (
            links.length > 1 ? (
              // Multiple Links -> Open Resource Modal Popup
              <button
                type="button"
                className="btn-card-icon btn-external-icon"
                style={{ position: 'relative' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenResources?.(faq);
                }}
                title={`View ${links.length} Study Resources: ${questionId}`}
                aria-label="Open Study Resources"
              >
                <Link2 size={17} />
                <span style={{
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  width: 15,
                  height: 15,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1.5px solid var(--bg-surface)'
                }}>
                  {links.length}
                </span>
              </button>
            ) : (
              // Single Link -> Direct Native <a> Link
              <a
                href={singleLink.viewerUrl || singleLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-card-icon btn-external-icon"
                onClick={(e) => e.stopPropagation()}
                title={`${singleLink.title || 'Open Resource'}: ${questionId}`}
                aria-label="Open External Resource"
              >
                <ExternalLink size={17} />
              </a>
            )
          )}

          {/* Placeholder if no document, video, or external link is attached */}
          {!hasAnyResource && (
            <span className="card-coming-soon-tag">Coming Soon</span>
          )}
        </div>
      </div>
    </div>
  );
}
