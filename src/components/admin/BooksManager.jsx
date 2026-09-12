import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  BookMarked, Plus, Search, Upload, Download, Edit3, Trash2, 
  Eye, Check, X, AlertCircle, RefreshCw, FileText, Globe, Filter, Save
} from 'lucide-react';
import { booksService } from '../../services/booksService';
import { api } from '../../services/api';
import { BookReaderModal } from '../books/BookReaderModal';

export function BooksManager({ adminToken, showFeedback }) {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLang, setFilterLang] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');

  // Modal states
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [bookToEdit, setBookToEdit] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [bookToDelete, setBookToDelete] = useState(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvPreviewBooks, setCsvPreviewBooks] = useState([]);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [previewBook, setPreviewBook] = useState(null);

  const fileInputRef = useRef(null);

  // Form fields
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    language: 'English',
    category: 'Astrology Classical',
    batch: 'all',
    drive_id: '',
    drive_url: '',
    description: '',
    pages: '',
    year: 'Classic',
    tags: '',
    sort_order: 1,
    status: 'active'
  });

  const loadBooks = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const data = await booksService.getBooks({}, forceRefresh);
      setBooks(data);
    } catch (err) {
      showFeedback?.('Failed to load books: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBooks();
  }, []);

  const handleOpenAdd = () => {
    setBookToEdit(null);
    setModalError('');
    setFormData({
      title: '',
      author: '',
      language: 'English',
      category: 'Astrology Classical',
      batch: 'all',
      drive_id: '',
      drive_url: '',
      description: '',
      pages: '',
      year: 'Classic',
      tags: '',
      sort_order: books.length + 1,
      status: 'active'
    });
    setFormModalOpen(true);
  };

  const handleOpenEdit = (book) => {
    setBookToEdit(book);
    setModalError('');
    setFormData({
      title: book.title || '',
      author: book.author || '',
      language: book.language || 'English',
      category: book.category || 'Astrology Classical',
      batch: book.batch || 'all',
      drive_id: book.drive_id || '',
      drive_url: book.drive_url || (book.drive_id ? `https://drive.google.com/file/d/${book.drive_id}/view` : ''),
      description: book.description || '',
      pages: book.pages || '',
      year: book.year || 'Classic',
      tags: Array.isArray(book.tags) ? book.tags.join(', ') : (book.tags || ''),
      sort_order: book.sort_order || 1,
      status: book.status || 'active'
    });
    setFormModalOpen(true);
  };

  const handleSaveBook = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!formData.title.trim()) {
      setModalError('Book title is required.');
      return;
    }

    if (!formData.drive_url.trim() && !formData.drive_id.trim()) {
      setModalError('Google Drive URL or File ID is required.');
      return;
    }

    setSaving(true);
    try {
      const effectiveToken = adminToken || api.getToken();
      const payload = {
        id: bookToEdit ? bookToEdit.id : undefined,
        ...formData,
        pages: parseInt(formData.pages, 10) || 0,
        sort_order: parseInt(formData.sort_order, 10) || 0,
        tags: typeof formData.tags === 'string' ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : formData.tags
      };

      await booksService.saveBook(payload, effectiveToken);
      showFeedback?.(bookToEdit ? 'Book updated successfully!' : 'Book added successfully!', 'success');
      setFormModalOpen(false);
      loadBooks(true);
    } catch (err) {
      setModalError(err.message || 'Failed to save book.');
      showFeedback?.('Error saving book: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBook = async () => {
    if (!bookToDelete) return;
    setSaving(true);
    try {
      const effectiveToken = adminToken || api.getToken();
      await booksService.deleteBook(bookToDelete.id, effectiveToken);
      showFeedback?.('Book deleted successfully.', 'success');
      setDeleteModalOpen(false);
      setBookToDelete(null);
      loadBooks(true);
    } catch (err) {
      showFeedback?.('Error deleting book: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // CSV File Upload Handler
  const handleCsvFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        const parsed = booksService.parseCsvToBooks(text);
        if (parsed.length === 0) {
          showFeedback?.('No valid book entries found in CSV file.', 'error');
          return;
        }
        setCsvPreviewBooks(parsed);
        setCsvModalOpen(true);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmCsvImport = async () => {
    if (csvPreviewBooks.length === 0) return;
    setSaving(true);
    try {
      const effectiveToken = adminToken || api.getToken();
      await booksService.bulkImportBooks(csvPreviewBooks, effectiveToken);
      showFeedback?.(`Successfully imported ${csvPreviewBooks.length} books!`, 'success');
      setCsvModalOpen(false);
      setCsvPreviewBooks([]);
      loadBooks(true);
    } catch (err) {
      showFeedback?.('Error during CSV import: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // Filter books
  const filteredBooks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const targetLang = filterLang.toLowerCase();
    const targetCat = filterCategory.toLowerCase();

    return books.filter(b => {
      const bLang = (b.language || '').toLowerCase();
      const bCat = (b.category || '').toLowerCase();
      const bTitle = (b.title || '').toLowerCase();
      const bAuthor = (b.author || '').toLowerCase();

      const matchLang = targetLang === 'all' || bLang === targetLang;
      const matchCat = targetCat === 'all' || bCat === targetCat;
      const matchSearch = !q || bTitle.includes(q) || bAuthor.includes(q);

      return matchLang && matchCat && matchSearch;
    });
  }, [books, searchQuery, filterLang, filterCategory]);

  const categories = useMemo(() => {
    const set = new Set(['all']);
    books.forEach(b => { if (b.category) set.add(b.category); });
    return Array.from(set);
  }, [books]);

  return (
    <div className="admin-books-manager">
      {/* Top Controls Bar */}
      <div className="admin-section-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)' }}>
            <BookMarked size={22} color="#6366f1" />
            <span>Classical Astrology Books Library</span>
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: '0.3rem 0 0' }}>
            Manage classical PDF books stored in Google Drive. Streamed securely without exposing Drive URLs.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Export CSV */}
          <a
            href={booksService.getExportCsvUrl()}
            download="epata_books.csv"
            className="btn-secondary"
            style={{ fontSize: '0.84rem', padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
            title="Export all books to CSV spreadsheet"
          >
            <Download size={15} />
            <span>Export CSV</span>
          </a>

          {/* Import CSV */}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            style={{ fontSize: '0.84rem', padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}
            title="Bulk import books from CSV file"
          >
            <Upload size={15} />
            <span>Import CSV</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleCsvFileSelect}
            accept=".csv"
            style={{ display: 'none' }}
          />

          {/* Add Book Button */}
          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenAdd}
            style={{ fontSize: '0.84rem', padding: '0.45rem 1rem', display: 'flex', alignItems: 'center', gap: 6, background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 700 }}
          >
            <Plus size={16} />
            <span>Add Book</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1.25rem', background: 'var(--card-bg, #ffffff)', padding: '0.85rem 1rem', borderRadius: 12, border: '1px solid var(--border-color)' }}>
        {/* Search */}
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input
            type="text"
            className="input-field"
            placeholder="Search by book title or author..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', paddingLeft: 34, height: 38, fontSize: '0.85rem' }}
          />
        </div>

        {/* Language Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Globe size={15} color="var(--text-secondary)" />
          <select
            value={filterLang}
            onChange={(e) => setFilterLang(e.target.value)}
            className="input-field"
            style={{ height: 38, fontSize: '0.85rem', padding: '0 10px' }}
          >
            <option value="all">All Languages</option>
            <option value="English">English</option>
            <option value="Telugu">Telugu</option>
            <option value="Kannada">Kannada</option>
          </select>
        </div>

        {/* Category Filter */}
        {categories.length > 2 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Filter size={15} color="var(--text-secondary)" />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="input-field"
              style={{ height: 38, fontSize: '0.85rem', padding: '0 10px' }}
            >
              {categories.map(c => (
                <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>
              ))}
            </select>
          </div>
        )}

        <button
          type="button"
          className="btn-secondary"
          onClick={() => loadBooks(true)}
          style={{ height: 38, padding: '0 12px', display: 'flex', alignItems: 'center', gap: 4 }}
          title="Refresh table"
        >
          <RefreshCw size={14} className={loading ? 'spinning' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Books Table */}
      <div className="admin-table-container" style={{ background: 'var(--card-bg, #ffffff)', borderRadius: 14, border: '1px solid var(--border-color)', overflowX: 'auto' }}>
        <table className="admin-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'var(--bg-app)', borderBottom: '1px solid var(--border-color)' }}>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Order</th>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Book Title</th>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Author</th>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Language</th>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Category</th>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Drive ID</th>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Pages</th>
              <th style={{ padding: '10px 14px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && books.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem' }}>
                  <div className="spinner" style={{ width: 28, height: 28, margin: '0 auto 0.5rem' }}></div>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Loading books...</span>
                </td>
              </tr>
            ) : filteredBooks.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  No books found matching the current search/filter.
                </td>
              </tr>
            ) : (
              filteredBooks.map((b) => (
                <tr key={b.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px 14px', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    #{b.sort_order || 0}
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{b.title}</div>
                    {b.description && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', maxWidth: 280, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {b.description}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                    {b.author || '—'}
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <span style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 12,
                      background: b.language?.toLowerCase() === 'telugu' ? 'rgba(225, 29, 72, 0.1)' : (b.language?.toLowerCase() === 'kannada' ? 'rgba(217, 119, 6, 0.1)' : 'rgba(37, 99, 235, 0.1)'),
                      color: b.language?.toLowerCase() === 'telugu' ? '#e11d48' : (b.language?.toLowerCase() === 'kannada' ? '#d97706' : '#2563eb')
                    }}>
                      {b.language || 'English'}
                    </span>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {b.category || 'Astrology Classical'}
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: '0.76rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                    {b.drive_id ? `${b.drive_id.slice(0, 14)}...` : (b.drive_url ? 'URL set' : '—')}
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {b.pages || '—'}
                  </td>
                  <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                      {/* Preview Button */}
                      <button
                        type="button"
                        className="table-action-btn"
                        onClick={() => setPreviewBook(b)}
                        title="Preview In-App PDF Reader"
                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-app)', cursor: 'pointer' }}
                      >
                        <Eye size={14} color="#6366f1" />
                      </button>

                      {/* Edit Button */}
                      <button
                        type="button"
                        className="table-action-btn"
                        onClick={() => handleOpenEdit(b)}
                        title="Edit Book Details"
                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-app)', cursor: 'pointer' }}
                      >
                        <Edit3 size={14} color="#0ea5e9" />
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        className="table-action-btn"
                        onClick={() => {
                          setBookToDelete(b);
                          setDeleteModalOpen(true);
                        }}
                        title="Delete Book"
                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-app)', cursor: 'pointer' }}
                      >
                        <Trash2 size={14} color="#ef4444" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ADD / EDIT BOOK MODAL WITH PROPER CARD STYLING */}
      {formModalOpen && (
        <div className="modal-overlay" onClick={() => setFormModalOpen(false)}>
          <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {bookToEdit ? `Edit Book: ${bookToEdit.title}` : 'Add New Classical Book'}
              </h2>
              <button 
                type="button" 
                className="modal-close-btn" 
                onClick={() => setFormModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="modal-error-banner" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', background: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', padding: '0.75rem 1rem', borderRadius: 10, border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                <AlertCircle size={16} />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveBook} className="modal-form">
              {/* Row 1: Title */}
              <div className="form-group">
                <label className="form-label">Book Title *</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="e.g. Brihat Jataka"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />
              </div>

              {/* Row 2: Author, Language, Category */}
              <div className="form-row-3">
                <div className="form-group">
                  <label className="form-label">Author / Sage</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Varahamihira"
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Language *</label>
                  <select
                    className="form-select"
                    value={formData.language}
                    onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                  >
                    <option value="English">English</option>
                    <option value="Telugu">Telugu</option>
                    <option value="Kannada">Kannada</option>
                    <option value="Sanskrit">Sanskrit</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Category</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Astrology Classical"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  />
                </div>
              </div>

              {/* Row 3: Google Drive URL / ID */}
              <div className="form-group">
                <label className="form-label">Google Drive Share URL or File ID *</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="https://drive.google.com/file/d/1AbCdEfGhIjK.../view"
                  value={formData.drive_url || formData.drive_id}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData({ ...formData, drive_url: val, drive_id: val });
                  }}
                />
                <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                  Paste the Google Drive share link. Make sure the file permission is set to <strong>"Anyone with the link can view"</strong>.
                </p>
              </div>

              {/* Row 4: Description */}
              <div className="form-group">
                <label className="form-label">Description / Overview</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="Brief description of chapters, commentary, or significance of this classical text..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              {/* Row 5: Pages, Sort Order, Status, Batch */}
              <div className="form-row-3">
                <div className="form-group">
                  <label className="form-label">Total Pages</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="e.g. 320"
                    value={formData.pages}
                    onChange={(e) => setFormData({ ...formData, pages: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Sort Order</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="1"
                    value={formData.sort_order}
                    onChange={(e) => setFormData({ ...formData, sort_order: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Batch Scope</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="all"
                    value={formData.batch}
                    onChange={(e) => setFormData({ ...formData, batch: e.target.value })}
                  />
                </div>
              </div>

              {/* Row 6: Tags & Status */}
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Tags (comma-separated)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Parashara, Natal, Yogas"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="active">Active (Visible)</option>
                    <option value="inactive">Inactive (Hidden)</option>
                  </select>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setFormModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving}
                  style={{ background: '#6366f1', color: '#fff', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Save size={16} />
                  <span>{saving ? 'Saving...' : (bookToEdit ? 'Save Changes' : 'Add Book')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV BULK IMPORT PREVIEW MODAL */}
      {csvModalOpen && (
        <div className="modal-overlay" onClick={() => setCsvModalOpen(false)}>
          <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                Bulk Import Books ({csvPreviewBooks.length} items parsed)
              </h2>
              <button 
                type="button" 
                className="modal-close-btn" 
                onClick={() => setCsvModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 1rem' }}>
              Review parsed books from your CSV spreadsheet before confirming import:
            </p>

            <div style={{ maxHeight: '45vh', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 10, padding: '0.75rem', background: 'var(--bg-app)', marginBottom: '1.25rem' }}>
              {csvPreviewBooks.map((b, idx) => (
                <div key={idx} style={{ padding: '8px 10px', background: 'var(--card-bg, #ffffff)', borderRadius: 8, marginBottom: 6, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    {idx + 1}. {b.title}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', gap: 10, marginTop: 2 }}>
                    <span>Author: {b.author || '—'}</span>
                    <span>Lang: {b.language || 'English'}</span>
                    <span>Drive ID: {b.drive_id ? '✓ Valid' : '⚠️ Missing'}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setCsvModalOpen(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleConfirmCsvImport}
                disabled={saving || csvPreviewBooks.length === 0}
                style={{ background: '#6366f1', color: '#fff', padding: '0.5rem 1.25rem', borderRadius: 10, fontWeight: 700 }}
              >
                {saving ? 'Importing...' : `Confirm & Import ${csvPreviewBooks.length} Books`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteModalOpen && bookToDelete && (
        <div className="modal-overlay" onClick={() => setDeleteModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, textAlign: 'center', padding: '1.75rem 1.5rem' }}>
            <div style={{ width: 50, height: 50, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <Trash2 size={24} color="#ef4444" />
            </div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.5rem', color: 'var(--text-primary)' }}>
              Delete Book?
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: '0 0 1.5rem', lineHeight: 1.5 }}>
              Are you sure you want to delete "<strong>{bookToDelete.title}</strong>"? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setDeleteModalOpen(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleDeleteBook}
                disabled={saving}
                style={{ background: '#ef4444', color: '#fff', border: 'none', borderRadius: 10, padding: '0.5rem 1.25rem', fontWeight: 700 }}
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW IN-APP READER */}
      {previewBook && (
        <BookReaderModal
          isOpen={Boolean(previewBook)}
          book={previewBook}
          onClose={() => setPreviewBook(null)}
        />
      )}
    </div>
  );
}
