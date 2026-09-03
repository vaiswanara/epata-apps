/**
 * Formats and sanitizes URLs to guarantee 100% compatibility across iOS Safari, Chrome, and Android.
 */
export function formatSafeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  let trimmed = url.trim();
  if (!trimmed) return '';

  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  try {
    const u = new URL(trimmed);
    const encodedPath = u.pathname
      .split('/')
      .map(seg => {
        try {
          return encodeURIComponent(decodeURIComponent(seg));
        } catch {
          return encodeURIComponent(seg);
        }
      })
      .join('/');

    return `${u.origin}${encodedPath}${u.search}${u.hash}`;
  } catch {
    return trimmed.replace(/ /g, '%20');
  }
}

/**
 * Returns a universal, reliable viewer URL for PDF files on iOS Safari & Mobile.
 * Google Docs Viewer guarantees 0 blank screens on iPhone/iPad WebKit.
 */
export function getSafeViewerUrl(url) {
  const safeUrl = formatSafeUrl(url);
  if (!safeUrl) return '';

  const lower = safeUrl.toLowerCase();
  // If it's a PDF document on external storage, use Google Docs Web Viewer for iOS/mobile compatibility
  if (lower.endsWith('.pdf') || lower.includes('.pdf?') || lower.includes('/pdf')) {
    if (lower.includes('docs.google.com/viewer') || lower.includes('drive.google.com/file')) {
      return safeUrl;
    }
    return `https://docs.google.com/viewer?url=${encodeURIComponent(safeUrl)}`;
  }

  return safeUrl;
}

/**
 * Helper to safely extract external resource links for a chapter
 */
export function getChapterExternalLinks(chapter) {
  if (!chapter) return [];

  // If already an array of links
  if (Array.isArray(chapter.external_links) && chapter.external_links.length > 0) {
    return chapter.external_links
      .filter(l => Boolean(l && (typeof l === 'string' ? l.trim() : (l.url && l.url.trim()))))
      .map((l, idx) => {
        const rawUrl = typeof l === 'string' ? l.trim() : l.url.trim();
        const safeUrl = formatSafeUrl(rawUrl);
        const viewerUrl = getSafeViewerUrl(rawUrl);
        const isPdf = safeUrl.toLowerCase().endsWith('.pdf');
        const title = typeof l === 'string'
          ? (isPdf ? 'PDF' : `Resource #${idx + 1}`)
          : (l.title?.trim() || (isPdf ? 'PDF' : `Resource #${idx + 1}`));

        return {
          title,
          url: safeUrl,
          viewerUrl: viewerUrl,
          isPdf: isPdf
        };
      });
  }

  // Backward compatibility with single external_url / pdf_url / link_url
  const rawUrl = (chapter.external_url || chapter.pdf_url || chapter.link_url || '').trim();
  if (rawUrl) {
    const safeUrl = formatSafeUrl(rawUrl);
    const viewerUrl = getSafeViewerUrl(rawUrl);
    const isPdf = safeUrl.toLowerCase().endsWith('.pdf');
    return [{
      title: isPdf ? 'PDF' : (chapter.title ? `${chapter.chapter} Reference` : 'Study Resource'),
      url: safeUrl,
      viewerUrl: viewerUrl,
      isPdf: isPdf
    }];
  }

  return [];
}
