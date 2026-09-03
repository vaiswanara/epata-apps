import { docxService } from './docxService';

export const pdfService = {
  /**
   * Generates a crystal-clear, high-resolution vector PDF using native browser print engine.
   * Ensures 100% Telugu/Kannada Unicode font fidelity, proper page breaks, and zero blank pages.
   */
  async exportChapterToPdf(chapter) {
    const chapterUrl = chapter.docx_url || chapter.url || chapter.doc_url || '';
    if (!chapterUrl) {
      throw new Error('DOCX URL not found for this chapter.');
    }

    const chapterId = chapter.chapter || 'Chapter';
    const chapterTitle = chapter.title || chapterId;

    // 1. Fetch DOCX and convert to clean HTML
    let docData = null;
    const docKey = `epata_doc_${(chapterUrl || chapter.chapter).replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    try {
      const cached = localStorage.getItem(docKey);
      if (cached) {
        docData = JSON.parse(cached);
      }
    } catch {}

    if (!docData) {
      docData = await docxService.loadFromUrl(chapterUrl, chapterTitle);
    }

    if (!docData || !docData.html) {
      throw new Error('Could not parse document content.');
    }

    // 2. Create an isolated hidden iframe for 100% crisp vector print/save-as-PDF
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.zIndex = '-1';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>${chapterId} - ${chapterTitle}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@400;500;600;700&family=Noto+Sans+Telugu:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            @page {
              size: A4 portrait;
              margin: 16mm 14mm 16mm 14mm;
            }
            * {
              box-sizing: border-box;
            }
            body {
              font-family: 'Noto Sans Kannada', 'Noto Sans Telugu', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
              color: #111111;
              line-height: 1.7;
              font-size: 11.5pt;
              margin: 0;
              padding: 0;
              background: #ffffff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .header-bar {
              border-bottom: 2.5px solid #1a73e8;
              padding-bottom: 10px;
              margin-bottom: 22px;
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
            }
            .header-title {
              font-size: 16pt;
              font-weight: 700;
              color: #1a73e8;
              margin: 0;
              line-height: 1.3;
            }
            .header-meta {
              font-size: 9.5pt;
              color: #5f6368;
              margin-top: 4px;
              font-weight: 600;
            }
            .logo-text {
              font-size: 16pt;
              font-weight: 800;
              color: #1a73e8;
              letter-spacing: 0.5px;
            }
            .content {
              font-size: 11.5pt;
              color: #202124;
            }
            h1, h2, h3, h4 {
              color: #1a73e8;
              page-break-after: avoid;
              break-after: avoid;
              margin-top: 1.4em;
              margin-bottom: 0.5em;
              line-height: 1.35;
              font-weight: 700;
            }
            p {
              margin: 0.75em 0;
              text-align: justify;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .text-center { text-align: center !important; }
            .text-right { text-align: right !important; }
            .text-justify { text-align: justify !important; }
            
            img {
              max-width: 100%;
              height: auto;
              display: block;
              margin: 16px auto;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin: 16px 0;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            th, td {
              border: 1px solid #d0d7de;
              padding: 8px 10px;
              font-size: 10.5pt;
              text-align: left;
            }
            th {
              background: #f6f8fa !important;
              font-weight: 700;
            }
            ul, ol {
              margin: 0.6em 0;
              padding-left: 1.8em;
            }
            li {
              margin-bottom: 0.35em;
            }
            .footer-bar {
              border-top: 1px solid #e0e0e0;
              padding-top: 8px;
              margin-top: 30px;
              font-size: 9pt;
              color: #888888;
              text-align: center;
              page-break-inside: avoid;
            }
          </style>
        </head>
        <body>
          <div class="header-bar">
            <div>
              <div class="header-title">${chapterId}: ${chapterTitle}</div>
              <div class="header-meta">
                ${chapter.language ? chapter.language.toUpperCase() : ''} 
                ${chapter.subject ? ' • ' + chapter.subject.toUpperCase() : ''} 
                ${chapter.batch ? ' • Batch ' + chapter.batch : ''}
              </div>
            </div>
            <div class="logo-text">e-PATA</div>
          </div>

          <div class="content">
            ${docData.html}
          </div>

          <div class="footer-bar">
            e-PATA Study Reader • Digital Study Material
          </div>
        </body>
      </html>
    `);
    doc.close();

    // Ensure Noto Sans fonts & images are loaded, then trigger PDF save
    const triggerPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (err) {
        console.error('Print trigger failed:', err);
      } finally {
        setTimeout(() => {
          if (iframe && iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        }, 5000);
      }
    };

    if (iframe.contentWindow.document.fonts && iframe.contentWindow.document.fonts.ready) {
      iframe.contentWindow.document.fonts.ready.then(() => {
        setTimeout(triggerPrint, 350);
      });
    } else {
      setTimeout(triggerPrint, 800);
    }

    return true;
  },

  /**
   * Direct download of the original DOCX file
   */
  async downloadOriginalDocx(chapter) {
    const chapterUrl = chapter.docx_url || chapter.url || chapter.doc_url || '';
    if (!chapterUrl) {
      throw new Error('DOCX URL not found for this chapter.');
    }

    const chapterId = chapter.chapter || 'Chapter';
    const chapterTitle = chapter.title || chapterId;
    const filename = `${chapterId}_${chapterTitle.replace(/[^a-zA-Z0-9_\u0C00-\u0C7F\u0C80-\u0CFF-]/g, '_')}.docx`;

    const res = await fetch(chapterUrl);
    if (!res.ok) throw new Error('Failed to fetch DOCX file from server.');

    const blob = await res.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
    return true;
  }
};
