import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, Maximize2, Minimize2, ZoomIn, ZoomOut, RotateCcw, 
  ChevronLeft, ChevronRight, BookOpen, AlertCircle, RefreshCw,
  Sun, Moon, Shield
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { booksService } from '../../services/booksService';
import { getStudentUser } from '../../utils/studentAuthUtils';

// Configure Mozilla PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '3.11.174'}/pdf.worker.min.js`;

export function BookReaderModal({ isOpen, book, onClose }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [themeMode, setThemeMode] = useState('light'); // 'light' or 'dark'
  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [error, setError] = useState('');
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [fitMode, setFitMode] = useState('width'); // 'width' or 'custom'
  const [controlsVisible, setControlsVisible] = useState(true);
  const [showTip, setShowTip] = useState(true);

  const containerRef = useRef(null);
  const canvasRefs = useRef({});
  const touchStartRef = useRef({ x: 0, y: 0, time: 0 });
  const isDraggingRef = useRef(false);
  const studentUser = getStudentUser();

  const streamUrl = book ? booksService.getBookStreamUrl(book.id) : '';

  // Auto-dismiss initial helper tip after 4 seconds
  useEffect(() => {
    if (isOpen) {
      setControlsVisible(true);
      setShowTip(true);
      const tipTimer = setTimeout(() => setShowTip(false), 4500);
      return () => clearTimeout(tipTimer);
    }
  }, [isOpen]);

  // Load PDF Document via Canvas Engine
  useEffect(() => {
    if (!isOpen || !book) {
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setError('');
      return;
    }

    setLoading(true);
    setLoadingProgress(10);
    setError('');
    document.body.classList.add('pdf-modal-open');
    document.body.style.overflow = 'hidden';

    let isCancelled = false;
    let loadingTask = null;

    const loadPdf = async () => {
      try {
        const streamUrl = booksService.getBookStreamUrl(book.id);
        if (!streamUrl) throw new Error('No valid book stream URL available.');

        loadingTask = pdfjsLib.getDocument({
          url: streamUrl,
          cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
          cMapPacked: true,
        });

        loadingTask.onProgress = (progress) => {
          if (progress.total > 0) {
            const percent = Math.round((progress.loaded / progress.total) * 100);
            setLoadingProgress(percent);
          }
        };

        const doc = await loadingTask.promise;
        if (isCancelled) return;

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoading(false);
        setLoadingProgress(100);
      } catch (err) {
        if (isCancelled) return;
        console.warn('Book PDF load error:', err);
        setError(err.message || 'Failed to load book PDF from secure stream.');
        setLoading(false);
      }
    };

    loadPdf();

    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);

    return () => {
      isCancelled = true;
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        loadingTask.destroy();
      }
      document.body.classList.remove('pdf-modal-open');
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, book, onClose]);

  // Render a specific page onto Canvas
  const renderPage = useCallback(async (pageNum, canvas) => {
    if (!pdfDoc || !canvas) return;

    try {
      const page = await pdfDoc.getPage(pageNum);
      const containerWidth = containerRef.current ? containerRef.current.clientWidth - 36 : 380;
      
      const unscaledViewport = page.getViewport({ scale: 1 });
      let calculatedScale = scale;

      if (fitMode === 'width') {
        calculatedScale = Math.min(2.5, Math.max(0.6, (containerWidth / unscaledViewport.width) * scale));
      }

      const outputScale = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: calculatedScale });

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext('2d');
      const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

      const renderContext = {
        canvasContext: ctx,
        transform: transform,
        viewport: viewport
      };

      await page.render(renderContext).promise;
    } catch (err) {
      console.warn(`Render error page ${pageNum}:`, err);
    }
  }, [pdfDoc, scale, fitMode]);

  // Re-render visible pages on scale or fit change
  useEffect(() => {
    if (!pdfDoc) return;
    for (let i = 1; i <= numPages; i++) {
      const canvas = canvasRefs.current[i];
      if (canvas) {
        renderPage(i, canvas);
      }
    }
  }, [pdfDoc, numPages, renderPage]);

  // Track page on scroll
  const handleScroll = (e) => {
    const container = e.target;
    const scrollTop = container.scrollTop;
    const pageElements = Object.entries(canvasRefs.current);

    for (let i = 0; i < pageElements.length; i++) {
      const [pNum, canvas] = pageElements[i];
      if (canvas) {
        const top = canvas.offsetTop;
        const height = canvas.clientHeight;
        if (scrollTop >= top - 120 && scrollTop < top + height) {
          setCurrentPage(Number(pNum));
          break;
        }
      }
    }
  };

  // Tap-to-toggle detection (Single Tap vs Scroll/Drag)
  const handlePointerDown = (e) => {
    if (e.button && e.button !== 0) return;
    if (e.target.closest('button, a, input, select, .pdf-action-btn, .btn-page-nav')) {
      return;
    }
    touchStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now()
    };
    isDraggingRef.current = false;
  };

  const handlePointerMove = (e) => {
    if (!touchStartRef.current.time) return;
    const dx = Math.abs(e.clientX - touchStartRef.current.x);
    const dy = Math.abs(e.clientY - touchStartRef.current.y);
    if (dx > 8 || dy > 8) {
      isDraggingRef.current = true;
    }
  };

  const handlePointerUp = (e) => {
    if (!touchStartRef.current.time) return;
    const duration = Date.now() - touchStartRef.current.time;
    const dx = Math.abs(e.clientX - touchStartRef.current.x);
    const dy = Math.abs(e.clientY - touchStartRef.current.y);

    if (!isDraggingRef.current && duration < 380 && dx < 8 && dy < 8) {
      setControlsVisible(prev => !prev);
      setShowTip(false);
    }
    touchStartRef.current = { x: 0, y: 0, time: 0 };
    isDraggingRef.current = false;
  };

  const handleZoomIn = () => {
    setFitMode('custom');
    setScale(prev => Math.min(prev + 0.2, 3.0));
  };

  const handleZoomOut = () => {
    setFitMode('custom');
    setScale(prev => Math.max(prev - 0.2, 0.5));
  };

  const handleResetZoom = () => {
    setFitMode('width');
    setScale(1.0);
  };

  const scrollToPage = (pageNum) => {
    const canvas = canvasRefs.current[pageNum];
    if (canvas && containerRef.current) {
      containerRef.current.scrollTo({
        top: canvas.offsetTop - 10,
        behavior: 'smooth'
      });
      setCurrentPage(pageNum);
    }
  };

  if (!isOpen || !book) return null;

  const watermarkText = studentUser 
    ? `Licensed to: ${studentUser.name || 'Student'} • ${studentUser.whatsapp_number || studentUser.id || 'e-PATA'}`
    : 'e-PATA Classical Astrology Library • Private Study Material';

  return (
    <div className={`pdf-modal-overlay ${isFullscreen ? 'fullscreen-mode' : ''}`} onClick={onClose}>
      <div 
        className={`pdf-modal-container book-reader-theme-${themeMode} ${isFullscreen ? 'fullscreen' : ''}`}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          background: themeMode === 'dark' ? '#121620' : '#ffffff',
          color: themeMode === 'dark' ? '#f0f3f8' : '#1e293b'
        }}
      >
        {/* Top Header Toolbar - Animated Hide/Show */}
        <div 
          className="pdf-modal-header"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 40,
            background: themeMode === 'dark' ? 'rgba(24, 31, 46, 0.95)' : 'rgba(248, 250, 253, 0.95)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderColor: themeMode === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
            transform: controlsVisible ? 'translateY(0)' : 'translateY(-110%)',
            opacity: controlsVisible ? 1 : 0,
            pointerEvents: controlsVisible ? 'auto' : 'none',
            transition: 'transform 0.32s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease',
            boxShadow: themeMode === 'dark' ? '0 4px 24px rgba(0, 0, 0, 0.45)' : '0 2px 14px rgba(0, 0, 0, 0.08)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pdf-modal-title-group">
            <div className="pdf-icon-badge" style={{ background: 'rgba(99, 102, 241, 0.12)' }}>
              <BookOpen size={18} color="#6366f1" />
            </div>
            <div className="pdf-modal-titles">
              <h3 className="pdf-modal-title" style={{ color: themeMode === 'dark' ? '#ffffff' : '#0f172a' }}>
                {book.title}
              </h3>
              <p className="pdf-modal-subtitle">
                {[book.author ? `By ${book.author}` : '', book.language, book.category].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>

          <div className="pdf-modal-actions">
            {/* Theme Toggle Button */}
            <button
              type="button"
              className="pdf-action-btn icon-only"
              onClick={() => setThemeMode(prev => prev === 'light' ? 'dark' : 'light')}
              title={themeMode === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              aria-label="Toggle Reader Theme"
            >
              {themeMode === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            {/* Zoom Controls */}
            {!error && pdfDoc && (
              <div className="pdf-zoom-group">
                <button
                  type="button"
                  className="pdf-action-btn icon-only"
                  onClick={handleZoomOut}
                  title="Zoom Out (-)"
                  aria-label="Zoom Out"
                >
                  <ZoomOut size={16} />
                </button>
                <button
                  type="button"
                  className="pdf-action-btn icon-only"
                  onClick={handleResetZoom}
                  title="Fit to Width / Reset Zoom"
                  aria-label="Fit to Width"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  className="pdf-action-btn icon-only"
                  onClick={handleZoomIn}
                  title="Zoom In (+)"
                  aria-label="Zoom In"
                >
                  <ZoomIn size={16} />
                </button>
              </div>
            )}

            {/* Fullscreen Toggle */}
            <button 
              type="button" 
              className="pdf-action-btn icon-only"
              onClick={() => setIsFullscreen(!isFullscreen)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>

            {/* Close Button */}
            <button 
              type="button" 
              className="pdf-action-btn close-btn" 
              onClick={onClose}
              title="Close Book Reader"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Floating Page Navigator Bar - Animated Hide/Show */}
        {numPages > 1 && !error && (
          <div 
            className="pdf-page-indicator-bar"
            style={{
              position: 'absolute',
              bottom: '18px',
              left: '50%',
              transform: controlsVisible ? 'translateX(-50%) translateY(0)' : 'translateX(-50%) translateY(80px)',
              opacity: controlsVisible ? 1 : 0,
              pointerEvents: controlsVisible ? 'auto' : 'none',
              transition: 'transform 0.32s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease',
              zIndex: 40,
              background: themeMode === 'dark' ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              border: `1px solid ${themeMode === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
              borderRadius: '30px',
              boxShadow: themeMode === 'dark' ? '0 8px 24px rgba(0,0,0,0.5)' : '0 4px 20px rgba(0,0,0,0.12)',
              padding: '0.35rem 0.85rem'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              type="button" 
              className="btn-page-nav"
              disabled={currentPage <= 1}
              onClick={() => scrollToPage(Math.max(1, currentPage - 1))}
              title="Previous Page"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="page-indicator-text" style={{ color: themeMode === 'dark' ? '#e2e8f0' : '#1e293b' }}>
              Page {currentPage} of {numPages}
            </span>
            <button 
              type="button" 
              className="btn-page-nav"
              disabled={currentPage >= numPages}
              onClick={() => scrollToPage(Math.min(numPages, currentPage + 1))}
              title="Next Page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Floating Tap-to-Toggle Notification / Hint */}
        {showTip && !loading && !error && (
          <div 
            style={{
              position: 'absolute',
              top: '72px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 35,
              background: themeMode === 'dark' ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.88)',
              color: '#ffffff',
              padding: '0.4rem 1rem',
              borderRadius: '20px',
              fontSize: '0.78rem',
              fontWeight: 600,
              boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
              pointerEvents: 'none',
              animation: 'fadeIn 0.3s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            <span>💡 Tap anywhere on screen to hide/show toolbar</span>
          </div>
        )}

        {/* Main Book Reader Canvas Viewport */}
        <div 
          className="pdf-modal-body" 
          ref={containerRef}
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{
            position: 'relative',
            flex: 1,
            width: '100%',
            height: '100%',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            background: themeMode === 'dark' ? '#0b0f19' : '#f1f5f9',
            paddingTop: '4.75rem',
            paddingBottom: '4.5rem',
            paddingLeft: '0.5rem',
            paddingRight: '0.5rem',
            cursor: 'default'
          }}
        >
          {/* Loading Indicator */}
          {loading && (
            <div className="pdf-loading-overlay">
              <div className="spinner" style={{ width: 40, height: 40, marginBottom: '0.85rem' }}></div>
              <p style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.94rem', margin: 0 }}>
                Loading Classical Astrology Book... {loadingProgress > 0 ? `${loadingProgress}%` : ''}
              </p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '0.35rem' }}>
                Secure encrypted reader session
              </p>
            </div>
          )}

          {/* Canvas Multi-Page Responsive Rendering */}
          {!error && pdfDoc && (
            <div 
              className="pdf-canvas-pages-container" 
              style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '1.5rem', 
                width: '100%',
                userSelect: 'none',
                WebkitUserSelect: 'none'
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              {Array.from({ length: numPages }, (_, index) => {
                const pageNum = index + 1;
                return (
                  <div 
                    key={pageNum} 
                    className="pdf-page-card"
                    style={{
                      position: 'relative',
                      background: '#ffffff',
                      borderRadius: '8px',
                      boxShadow: themeMode === 'dark' ? '0 6px 20px rgba(0, 0, 0, 0.5)' : '0 4px 16px rgba(0, 0, 0, 0.12)',
                      overflow: 'hidden',
                      display: 'flex',
                      justifyContent: 'center'
                    }}
                  >
                    <canvas
                      ref={(el) => { canvasRefs.current[pageNum] = el; }}
                      className="pdf-page-canvas"
                    />

                    {/* Subtle Anti-Piracy Watermark */}
                    <div 
                      style={{
                        position: 'absolute',
                        bottom: '8px',
                        right: '12px',
                        fontSize: '9px',
                        color: 'rgba(0, 0, 0, 0.22)',
                        pointerEvents: 'none',
                        fontWeight: 600,
                        letterSpacing: '0.4px'
                      }}
                    >
                      {watermarkText}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Error / Fallback State */}
          {error && (
            <div className="pdf-fallback-box" style={{ padding: '2.5rem 1.5rem', textAlign: 'center', margin: 'auto', maxWidth: 480 }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
                <AlertCircle size={28} color="#ef4444" />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.5rem', color: themeMode === 'dark' ? '#ffffff' : '#0f172a' }}>
                Unable to Open Book
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: '1.55', marginBottom: '1.5rem' }}>
                {error}
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setLoading(true);
                  setError('');
                  const streamUrl = booksService.getBookStreamUrl(book.id);
                  pdfjsLib.getDocument(streamUrl).promise.then(doc => {
                    setPdfDoc(doc);
                    setNumPages(doc.numPages);
                    setLoading(false);
                  }).catch(e => {
                    setError(e.message);
                    setLoading(false);
                  });
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', borderRadius: '12px' }}
              >
                <RefreshCw size={16} />
                <span>Retry Loading</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
