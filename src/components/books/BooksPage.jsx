import React, { useState, useEffect, useMemo } from 'react';
import { 
  Search, BookMarked, BookOpen, Globe, SlidersHorizontal, 
  X, Check, Sparkles, Filter, FileText, User, Calendar, Tag, AlertCircle, RefreshCw
} from 'lucide-react';
import { booksService } from '../../services/booksService';
import { BookReaderModal } from './BookReaderModal';

export function BooksPage({ onBackToHome }) {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  
  const [activeBookToRead, setActiveBookToRead] = useState(null);

  // Load books on mount
  const loadBooksData = async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await booksService.getBooks({}, forceRefresh);
      setBooks(data);
    } catch (err) {
      console.error('Failed to load books:', err);
      setError(err.message || 'Failed to load books library.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBooksData();

    const handleBooksUpdated = (e) => {
      if (e.detail && Array.isArray(e.detail)) {
        setBooks(e.detail);
      }
    };
    window.addEventListener('epata_books_updated', handleBooksUpdated);
    return () => window.removeEventListener('epata_books_updated', handleBooksUpdated);
  }, []);

  // Extract unique languages & categories
  const languagesList = useMemo(() => {
    const set = new Set(['all']);
    books.forEach(b => {
      if (b.language) set.add(b.language.trim());
    });
    // Ensure English, Telugu, Kannada are always standard options
    set.add('English');
    set.add('Telugu');
    set.add('Kannada');
    return Array.from(set);
  }, [books]);

  const categoriesList = useMemo(() => {
    const set = new Set(['all']);
    books.forEach(b => {
      if (b.category) set.add(b.category.trim());
    });
    return Array.from(set);
  }, [books]);

  // Filter books by search, language, category
  const filteredBooks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const targetLang = selectedLanguage.toLowerCase();
    const targetCat = selectedCategory.toLowerCase();

    return books.filter(book => {
      const bLang = (book.language || '').toLowerCase();
      const bCat = (book.category || '').toLowerCase();
      const bTitle = (book.title || '').toLowerCase();
      const bAuthor = (book.author || '').toLowerCase();
      const bDesc = (book.description || '').toLowerCase();
      const bTags = Array.isArray(book.tags) ? book.tags.join(' ').toLowerCase() : '';

      const matchLang = targetLang === 'all' || bLang === targetLang;
      const matchCat = targetCat === 'all' || bCat === targetCat;
      const matchSearch = !q || bTitle.includes(q) || bAuthor.includes(q) || bDesc.includes(q) || bTags.includes(q);

      return matchLang && matchCat && matchSearch;
    });
  }, [books, searchQuery, selectedLanguage, selectedCategory]);

  return (
    <div 
      className="books-gallery-screen"
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorY: 'contain'
      }}
    >
      <div className="video-gallery-container" style={{ maxWidth: 1100, margin: '0 auto', padding: '1.25rem 1rem 4rem' }}>
        {/* Header Branding - Uniform with Videos & Notes Pages */}
        <div className="library-header" style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
          <div 
            className="library-icon" 
            style={{ 
              background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
              boxShadow: '0 8px 20px rgba(99, 102, 241, 0.35)',
              margin: '0 auto 0.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 58,
              height: 58,
              borderRadius: 18
            }}
          >
            <BookMarked size={28} color="#ffffff" />
          </div>
          <h1 className="library-title" style={{ fontSize: '1.65rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
            e-PATA Books
          </h1>
          <p className="library-subtitle" style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', marginTop: '0.4rem', maxWidth: 540, margin: '0.4rem auto 0' }}>
            Classical Astrology reference texts, treatises, and study literature in English, Telugu, and Kannada.
          </p>
        </div>

        {/* Search Box */}
        <div className="video-controls-bar" style={{ marginBottom: '1.25rem' }}>
          <div className="video-search-wrapper" style={{ width: '100%' }}>
            <Search size={17} className="video-search-icon" />
            <input
              type="text"
              className="video-search-input"
              placeholder="Search classical books by title, author, or keywords..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button 
                type="button" 
                className="video-search-clear" 
                onClick={() => setSearchQuery('')}
                title="Clear Search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Filters Section (Language & Category Chips) */}
        <div className="library-filters expanded" style={{ marginBottom: '1.5rem', background: 'var(--card-bg, #ffffff)', padding: '1rem 1.25rem', borderRadius: 16, border: '1px solid var(--border-color, rgba(0,0,0,0.08))' }}>
          {/* Step 1: Language Filter */}
          <div className="filter-group" style={{ marginBottom: '0.85rem' }}>
            <div className="filter-label" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              <Globe size={15} color="#6366f1" />
              <span>Select Language</span>
            </div>
            <div className="selection-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {languagesList.map(lang => {
                const isSelected = lang.toLowerCase() === selectedLanguage.toLowerCase();
                return (
                  <button
                    key={lang}
                    type="button"
                    className={`selection-chip ${isSelected ? 'active' : ''}`}
                    onClick={() => setSelectedLanguage(lang)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 10,
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: isSelected ? '1.5px solid #6366f1' : '1px solid var(--border-color)',
                      background: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'var(--bg-app)',
                      color: isSelected ? '#6366f1' : 'var(--text-primary)',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    {lang === 'all' ? 'All Languages' : lang}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Category Filter */}
          {categoriesList.length > 2 && (
            <div className="filter-group">
              <div className="filter-label" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                <Filter size={15} color="#4f46e5" />
                <span>Select Category</span>
              </div>
              <div className="selection-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {categoriesList.map(cat => {
                  const isSelected = cat.toLowerCase() === selectedCategory.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`selection-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => setSelectedCategory(cat)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: 10,
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: isSelected ? '1.5px solid #4f46e5' : '1px solid var(--border-color)',
                        background: isSelected ? 'rgba(79, 70, 229, 0.12)' : 'var(--bg-app)',
                        color: isSelected ? '#4f46e5' : 'var(--text-primary)',
                        transition: 'all 0.18s ease'
                      }}
                    >
                      {cat === 'all' ? 'All Categories' : cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Content Header Counter */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
            Showing {filteredBooks.length} {filteredBooks.length === 1 ? 'Book' : 'Books'}
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => loadBooksData(true)}
            style={{ fontSize: '0.78rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 4, borderRadius: 8 }}
            title="Refresh Books from Server"
          >
            <RefreshCw size={13} className={loading ? 'spinning' : ''} />
            <span>Sync</span>
          </button>
        </div>

        {/* Loading Spinner */}
        {loading && books.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <div className="spinner" style={{ width: 36, height: 36, margin: '0 auto 0.75rem' }}></div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Loading classical astrology library...</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: 12, padding: '1.25rem', textAlign: 'center', marginBottom: '1.5rem' }}>
            <AlertCircle size={24} color="#ef4444" style={{ margin: '0 auto 0.5rem' }} />
            <p style={{ color: '#ef4444', fontWeight: 600, fontSize: '0.9rem', margin: 0 }}>{error}</p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => loadBooksData(true)}
              style={{ marginTop: '0.75rem', fontSize: '0.82rem', padding: '6px 14px' }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Books Grid */}
        {!loading && filteredBooks.length > 0 && (
          <div 
            className="books-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: '1.25rem'
            }}
          >
            {filteredBooks.map((book) => {
              const langColor = book.language?.toLowerCase() === 'telugu' ? '#e11d48' : (book.language?.toLowerCase() === 'kannada' ? '#d97706' : '#2563eb');

              return (
                <div 
                  key={book.id}
                  className="book-card-item"
                  style={{
                    background: 'var(--card-bg, #ffffff)',
                    border: '1px solid var(--border-color, rgba(0,0,0,0.08))',
                    borderRadius: 16,
                    padding: '1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.04)',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                    position: 'relative'
                  }}
                >
                  <div>
                    {/* Top Row: Language & Year Badges */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                      <span 
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '3px 9px',
                          borderRadius: 20,
                          background: `${langColor}15`,
                          color: langColor,
                          border: `1px solid ${langColor}30`
                        }}
                      >
                        {book.language || 'English'}
                      </span>

                      {book.category && (
                        <span 
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '3px 8px',
                            borderRadius: 8,
                            background: 'var(--bg-app)',
                            color: 'var(--text-secondary)'
                          }}
                        >
                          {book.category}
                        </span>
                      )}
                    </div>

                    {/* Book Title */}
                    <h3 
                      style={{ 
                        fontSize: '1.1rem', 
                        fontWeight: 800, 
                        color: 'var(--text-primary)', 
                        margin: '0 0 0.4rem',
                        lineHeight: 1.35 
                      }}
                    >
                      {book.title}
                    </h3>

                    {/* Author & Pages */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <User size={13} />
                        <span>{book.author || 'Classical Sage'}</span>
                      </div>
                      {book.pages > 0 && (
                        <>
                          <span>•</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <FileText size={13} />
                            <span>{book.pages} Pages</span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Description */}
                    {book.description && (
                      <p 
                        style={{ 
                          fontSize: '0.84rem', 
                          color: 'var(--text-secondary)', 
                          lineHeight: 1.5, 
                          marginBottom: '0.85rem',
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {book.description}
                      </p>
                    )}

                    {/* Tags */}
                    {Array.isArray(book.tags) && book.tags.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '1rem' }}>
                        {book.tags.slice(0, 4).map((tag, tIdx) => (
                          <span 
                            key={tIdx} 
                            style={{
                              fontSize: '0.68rem',
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: 'var(--bg-app)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-secondary)'
                            }}
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Read Book Action Button */}
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setActiveBookToRead(book)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      padding: '0.65rem 1rem',
                      borderRadius: 12,
                      background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      border: 'none',
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(99, 102, 241, 0.25)'
                    }}
                  >
                    <BookOpen size={16} />
                    <span>Read Book</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredBooks.length === 0 && (
          <div 
            style={{ 
              textAlign: 'center', 
              padding: '3rem 1.5rem', 
              background: 'var(--card-bg, #ffffff)', 
              borderRadius: 18, 
              border: '1px solid var(--border-color, rgba(0,0,0,0.08))',
              marginTop: '1rem'
            }}
          >
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(99, 102, 241, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <BookOpen size={26} color="#6366f1" />
            </div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.4rem', color: 'var(--text-primary)' }}>
              No Books Found
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', maxWidth: 380, margin: '0 auto 1.25rem' }}>
              {searchQuery ? `No classical books match "${searchQuery}".` : 'No books available for the selected filters.'}
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setSearchQuery('');
                setSelectedLanguage('all');
                setSelectedCategory('all');
              }}
              style={{ fontSize: '0.85rem', padding: '0.5rem 1.2rem', borderRadius: 10 }}
            >
              Reset Filters & View All
            </button>
          </div>
        )}
      </div>

      {/* In-App PDF Reader Modal */}
      {activeBookToRead && (
        <BookReaderModal
          isOpen={Boolean(activeBookToRead)}
          book={activeBookToRead}
          onClose={() => setActiveBookToRead(null)}
        />
      )}
    </div>
  );
}
