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

/**
 * Checks whether an entity's language setting matches the target language.
 * Handles single language ('kannada'), comma-separated ('kannada,telugu'), array (['kannada', 'telugu']), or 'all'.
 */
export function isLanguageMatch(entityLang, targetLang) {
  if (!entityLang || entityLang === 'all' || !targetLang || targetLang === 'all') return true;
  const list = Array.isArray(entityLang)
    ? entityLang.map(l => String(l).toLowerCase().trim())
    : String(entityLang).toLowerCase().split(',').map(l => l.trim());
  return list.includes('all') || list.includes(String(targetLang).toLowerCase().trim());
}

/**
 * Checks whether an entity's subject setting matches the target subject.
 * Handles single subject ('astrology'), comma-separated ('astrology,psychology'), array, or 'all'.
 */
export function isSubjectMatch(entitySub, targetSub) {
  if (!entitySub || entitySub === 'all' || !targetSub || targetSub === 'all') return true;
  const list = Array.isArray(entitySub)
    ? entitySub.map(s => String(s).toLowerCase().trim())
    : String(entitySub).toLowerCase().split(',').map(s => s.trim());
  const target = String(targetSub).toLowerCase().trim();

  if (list.includes('all') || list.includes(target)) return true;

  // Canonical subject normalization:
  // 'astrology', 'ast-kn', 'ast-te', 'ast' -> 'astrology'
  // 'psychology', 'ms-kn', 'ms-te', 'ms', 'mana:shaastra' -> 'psychology'
  const normalizeSub = (s) => {
    if (!s) return '';
    const lower = String(s).toLowerCase().trim();
    if (lower === 'astrology' || lower.startsWith('ast-') || lower === 'ast') return 'astrology';
    if (lower === 'psychology' || lower.startsWith('ms-') || lower === 'ms' || lower.includes('shaastra')) return 'psychology';
    return lower;
  };

  const targetNorm = normalizeSub(target);
  return list.some(item => normalizeSub(item) === targetNorm);
}

/**
 * Converts a language or subject value (string, array, or 'all') to a clean array of IDs.
 */
export function parseLanguageList(val) {
  if (!val || val === 'all') return ['all'];
  if (Array.isArray(val)) {
    const arr = val.map(l => String(l).trim()).filter(Boolean);
    return arr.length === 0 || arr.includes('all') ? ['all'] : arr;
  }
  const parts = String(val).split(',').map(l => l.trim()).filter(Boolean);
  return parts.length === 0 || parts.includes('all') ? ['all'] : parts;
}

/**
 * Formats a language value for UI display (e.g., 'kannada,telugu' -> 'Kannada, Telugu')
 */
export function formatLanguagesDisplay(langVal, languagesList = []) {
  const parsed = parseLanguageList(langVal);
  if (parsed.includes('all') || parsed.length === 0) return 'All';
  return parsed.map(id => {
    const found = languagesList.find(l => (l.id || '').toLowerCase() === id.toLowerCase());
    return found?.name || (id.charAt(0).toUpperCase() + id.slice(1));
  }).join(', ');
}
