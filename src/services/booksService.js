/**
 * e-PATA Books Service
 * Manages fetching, local caching, CSV import/export parsing, and admin CRUD
 */

import { api } from './api';

const API_BASE = './api/books.php';
const CACHE_KEY = 'epata_cache_books';

export const booksService = {
  /**
   * Fetch all books with optional filters
   */
  async getBooks(params = {}, forceRefresh = false) {
    if (!forceRefresh) {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Background refresh
            this.fetchFromServer(params).then(fresh => {
              if (fresh && fresh.length > 0) {
                localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
                window.dispatchEvent(new CustomEvent('epata_books_updated', { detail: fresh }));
              }
            }).catch(() => {});
            return parsed;
          }
        }
      } catch (e) {}
    }

    const books = await this.fetchFromServer(params);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(books));
    } catch (e) {}
    return books;
  },

  /**
   * Internal direct fetch from server
   */
  async fetchFromServer(params = {}) {
    const query = new URLSearchParams();
    if (params.language && params.language !== 'all') query.append('lang', params.language);
    if (params.category && params.category !== 'all') query.append('category', params.category);
    if (params.batch && params.batch !== 'all') query.append('batch', params.batch);
    if (params.id) query.append('id', params.id);

    const url = `${API_BASE}?${query.toString()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return data.books || [];
  },

  /**
   * Get secure stream URL for a book
   */
  getBookStreamUrl(bookId) {
    if (!bookId) return '';
    return `${API_BASE}?action=stream&id=${encodeURIComponent(bookId)}`;
  },

  /**
   * Save (Create or Update) single book
   */
  async saveBook(bookData, token) {
    const headers = api.getAuthHeaders();
    const effectiveToken = token || api.getToken();
    if (effectiveToken) {
      headers['Authorization'] = `Bearer ${effectiveToken}`;
      headers['X-Auth-Token'] = effectiveToken;
      headers['X-Authorization'] = `Bearer ${effectiveToken}`;
    }

    const res = await fetch(API_BASE, {
      method: 'POST',
      headers,
      body: JSON.stringify(bookData)
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save book.');
    }

    // Refresh local cache
    await this.getBooks({}, true);
    return data.book;
  },

  /**
   * Delete book by ID
   */
  async deleteBook(bookId, token) {
    const headers = api.getAuthHeaders();
    const effectiveToken = token || api.getToken();
    if (effectiveToken) {
      headers['Authorization'] = `Bearer ${effectiveToken}`;
      headers['X-Auth-Token'] = effectiveToken;
      headers['X-Authorization'] = `Bearer ${effectiveToken}`;
    }

    const res = await fetch(`${API_BASE}?id=${encodeURIComponent(bookId)}`, {
      method: 'DELETE',
      headers
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to delete book.');
    }

    await this.getBooks({}, true);
    return true;
  },

  /**
   * Bulk import books from an array (e.g. from parsed CSV)
   */
  async bulkImportBooks(booksArray, token) {
    const headers = api.getAuthHeaders();
    const effectiveToken = token || api.getToken();
    if (effectiveToken) {
      headers['Authorization'] = `Bearer ${effectiveToken}`;
      headers['X-Auth-Token'] = effectiveToken;
      headers['X-Authorization'] = `Bearer ${effectiveToken}`;
    }

    const res = await fetch(`${API_BASE}?action=bulk_import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ books: booksArray })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to import books.');
    }

    await this.getBooks({}, true);
    return data;
  },

  /**
   * Get CSV export download URL
   */
  getExportCsvUrl() {
    return `${API_BASE}?action=export_csv`;
  },

  /**
   * Client-side CSV text parser into structured Book objects
   */
  parseCsvToBooks(csvText) {
    if (!csvText || typeof csvText !== 'string') return [];

    const lines = csvText.split(/\r\n|\n|\r/);
    if (lines.length < 2) return [];

    // Helper to parse CSV line respecting quotes
    const parseLine = (line) => {
      const result = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (c === ',' && !inQuotes) {
          result.push(cur.trim());
          cur = '';
        } else {
          cur += c;
        }
      }
      result.push(cur.trim());
      return result;
    };

    const header = parseLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9_]/g, '_'));
    const books = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const cols = parseLine(line);
      const bookObj = {};

      header.forEach((key, colIdx) => {
        if (cols[colIdx] !== undefined) {
          bookObj[key] = cols[colIdx];
        }
      });

      if (bookObj.title) {
        // Extract Google Drive ID if present in drive_url
        const driveUrl = bookObj.drive_url || bookObj.url || '';
        let driveId = bookObj.drive_id || '';
        if (!driveId && driveUrl) {
          const match = driveUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/);
          if (match && match[1]) {
            driveId = match[1];
          }
        }

        // Parse tags if comma-separated
        let tags = [];
        if (bookObj.tags) {
          tags = bookObj.tags.split(/[,|]/).map(t => t.trim()).filter(Boolean);
        }

        books.push({
          id: bookObj.id || `book_${Date.now()}_${i}`,
          title: bookObj.title,
          author: bookObj.author || '',
          language: bookObj.language || 'English',
          category: bookObj.category || 'Astrology Classical',
          batch: bookObj.batch || 'all',
          drive_id: driveId,
          drive_url: driveUrl,
          description: bookObj.description || '',
          pages: parseInt(bookObj.pages, 10) || 0,
          year: bookObj.year || 'Classic',
          tags: tags,
          sort_order: parseInt(bookObj.sort_order, 10) || i,
          status: bookObj.status || 'active'
        });
      }
    }

    return books;
  }
};
