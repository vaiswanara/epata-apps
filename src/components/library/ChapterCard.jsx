import React, { useState, useEffect } from 'react';
import { Download, CheckCircle, CheckCircle2, BookOpen, FileDown, ExternalLink, Link2, Search } from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';
import { docxService } from '../../services/docxService';
import { pdfService } from '../../services/pdfService';
import { getChapterExternalLinks } from '../../utils/resourceUtils';
import { isChapterCompleted, toggleChapterCompleted } from '../../utils/studentProgressUtils';

export function ChapterCard({ chapter, language, subject, batch, onRead, onPlayVideo, onOpenResources, onSearchTranscript }) {
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [isCompleted, setIsCompleted] = useState(() => isChapterCompleted(chapter));

  useEffect(() => {
    const handleProgressUpdate = () => {
      setIsCompleted(isChapterCompleted(chapter));
    };
    window.addEventListener('epata_progress_updated', handleProgressUpdate);
    return () => window.removeEventListener('epata_progress_updated', handleProgressUpdate);
  }, [chapter]);

  const docxUrl = chapter.docx_url || chapter.url || chapter.doc_url || '';
  const isDocx = Boolean(docxUrl) && !docxUrl.toLowerCase().endsWith('.pdf');
  
  const links = getChapterExternalLinks(chapter);
  const hasExternal = links.length > 0;
  const singleLink = links.length === 1 ? links[0] : null;

  const transcriptUrl = chapter.transcript_url || '';
  const hasTranscript = Boolean(transcriptUrl.trim());

  const videoUrl = chapter.video_url || chapter.youtube_url || '';
  const hasVideo = Boolean(videoUrl.trim());
  const hasAnyResource = isDocx || hasVideo || hasExternal || hasTranscript;

  const docKey = `epata_doc_${(docxUrl || chapter.chapter).replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  useEffect(() => {
    try {
      if (docxUrl) {
        const offlineDoc = localStorage.getItem(docKey);
        if (offlineDoc) setIsSaved(true);
      }
    } catch {}
  }, [docKey, docxUrl]);

  // Main primary click on Chapter Title
  const handlePrimaryClick = (e) => {
    if (isDocx) {
      onRead(chapter);
    } else if (hasExternal) {
      if (links.length > 1 && onOpenResources) {
        onOpenResources(chapter);
      } else if (singleLink?.url) {
        window.open(singleLink.viewerUrl || singleLink.url, '_blank', 'noopener');
      }
    }
  };

  // Explicit User-Initiated Download for Offline Reading in App (DOCX)
  const handleToggleOffline = async (e) => {
    e.stopPropagation();
    if (!docxUrl || saving) return;

    if (isSaved) {
      const confirmRemove = window.confirm(`Remove "${chapter.chapter}" from offline downloads to free storage space?`);
      if (confirmRemove) {
        localStorage.removeItem(docKey);
        setIsSaved(false);
      }
      return;
    }

    setSaving(true);
    try {
      const doc = await docxService.loadFromUrl(docxUrl, chapter.title ? `${chapter.chapter}: ${chapter.title}` : chapter.chapter);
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
    if (!docxUrl || exportingPdf) return;

    setExportingPdf(true);
    try {
      await pdfService.exportChapterToPdf(chapter);
    } catch (err) {
      alert('Could not generate PDF: ' + err.message);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className={`chapter-card ${hasVideo ? 'has-video' : ''} ${isSaved ? 'is-saved' : ''} ${isCompleted ? 'is-completed' : ''}`} style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      {/* Row 1: Chapter Code Badge in front + Chapter Name / Title */}
      <div 
        className="chapter-card-header-row" 
        onClick={handlePrimaryClick}
        style={{ width: '100%', cursor: (isDocx || hasExternal) ? 'pointer' : 'default' }}
      >
        <div className="chapter-card-title-wrap">
          {chapter.chapter && (
            <span className="chapter-id-badge">{chapter.chapter}</span>
          )}
          <div className="chapter-card-title">
            {chapter.title || chapter.chapter}
          </div>
        </div>
      </div>

      {/* Row 2: Topic / Sub-topic Badge on Left + Action Buttons on Right */}
      <div className="chapter-card-bottom-row" style={{ display: 'flex', alignItems: 'center', justifyContent: (chapter.sub_topic || chapter.topic) ? 'space-between' : 'flex-end', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexShrink: 1 }}>
          {(chapter.sub_topic || chapter.topic) && (
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 600,
                padding: '2px 7px',
                borderRadius: '6px',
                background: 'rgba(99, 102, 241, 0.09)',
                color: 'var(--accent-color)',
                border: '1px solid rgba(99, 102, 241, 0.18)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '160px'
              }}
              title={chapter.sub_topic ? `${chapter.topic ? `${chapter.topic} › ` : ''}${chapter.sub_topic}` : chapter.topic}
            >
              {chapter.sub_topic || chapter.topic}
            </span>
          )}
        </div>

        <div className="chapter-card-actions">
          {/* Mark as Completed toggle button */}
          <button
            type="button"
            className={`btn-card-icon btn-complete-icon ${isCompleted ? 'completed' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              const nextState = toggleChapterCompleted(chapter);
              setIsCompleted(nextState);
            }}
            title={isCompleted ? 'Completed lesson (Click to mark incomplete)' : 'Mark lesson as completed'}
            aria-label={isCompleted ? 'Completed' : 'Mark Complete'}
          >
            <CheckCircle2 size={18} style={{ color: isCompleted ? '#16a34a' : 'var(--text-muted)' }} />
          </button>
          {/* 1. DOCX ACTIONS (Only shown if DOCX file exists) */}
          {isDocx && (
            <>
              {/* Read DOCX Notes in 3D Reader */}
              <button 
                type="button"
                className="btn-card-icon btn-read-icon" 
                onClick={(e) => {
                  e.stopPropagation();
                  onRead(chapter);
                }}
                title={`Read Notes: ${chapter.chapter} - ${chapter.title || ''}`}
                aria-label="Read Study Notes"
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
                title={exportingPdf ? 'Generating PDF...' : `Download PDF Notes: ${chapter.chapter}`}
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

          {/* 2. YOUTUBE VIDEO ICON (Shown if video_url exists) */}
          {hasVideo && (
            <button
              type="button"
              className="btn-card-icon btn-video-icon"
              onClick={(e) => {
                e.stopPropagation();
                onPlayVideo?.(chapter);
              }}
              title={`Watch Video: ${chapter.chapter} - ${chapter.title || ''}`}
              aria-label="Play YouTube Video"
            >
              <YoutubeIcon size={18} color="currentColor" />
            </button>
          )}

          {/* Audio Transcript Search Icon */}
          {hasTranscript && (
            <button
              type="button"
              className="btn-card-icon btn-transcript-icon"
              onClick={(e) => {
                e.stopPropagation();
                onSearchTranscript?.(chapter);
              }}
              title={`Search Audio Transcript: ${chapter.chapter} - ${chapter.title || ''}`}
              aria-label="Search Audio Transcript"
              style={{
                color: '#0284c7',
                background: 'rgba(2, 132, 199, 0.08)',
                borderColor: 'rgba(2, 132, 199, 0.25)'
              }}
            >
              <Search size={16} />
            </button>
          )}

          {/* 3. EXTERNAL RESOURCE LINK(S) (Placed after YouTube Video) */}
          {hasExternal && (
            links.length > 1 ? (
              // Multiple Links -> Open Resource Modal Popup
              <button
                type="button"
                className="btn-card-icon btn-external-icon"
                style={{ position: 'relative' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenResources?.(chapter);
                }}
                title={`View ${links.length} Study Resources: ${chapter.chapter}`}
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
              // Single Link -> Direct Native <a> Link for Safari & Mobile
              <a
                href={singleLink.viewerUrl || singleLink.url}
                target="_blank"
                rel="noopener"
                className="btn-card-icon btn-external-icon"
                onClick={(e) => e.stopPropagation()}
                title={`${singleLink.title || 'Open Resource'}: ${chapter.chapter}`}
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
