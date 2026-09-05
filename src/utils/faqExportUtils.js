/**
 * e-PATA Study Reader - FAQ & Q&A Export / Import Utilities
 * Supports UTF-8 BOM CSV & Formatted JSON with complete metadata
 */

export function exportFaqsToCsv(faqs = []) {
  const headers = [
    'id',
    'question_id',
    'language',
    'subject',
    'batch',
    'chapter',
    'topic',
    'sub_topic',
    'question',
    'student_name',
    'youtube_url',
    'start_time',
    'end_time',
    'docx_url',
    'pdf_url',
    'external_url',
    'status'
  ];

  const rows = faqs.map(f => [
    `"${(f.id || '').replace(/"/g, '""')}"`,
    `"${(f.question_id || f.id || '').replace(/"/g, '""')}"`,
    `"${(f.language || 'telugu').replace(/"/g, '""')}"`,
    `"${(f.subject || 'General').replace(/"/g, '""')}"`,
    `"${(f.batch || 'General').replace(/"/g, '""')}"`,
    `"${(f.chapter || 'General').replace(/"/g, '""')}"`,
    `"${(f.topic || 'General').replace(/"/g, '""')}"`,
    `"${(f.sub_topic || 'General').replace(/"/g, '""')}"`,
    `"${(f.question || '').replace(/"/g, '""')}"`,
    `"${(f.student_name || '').replace(/"/g, '""')}"`,
    `"${(f.youtube_url || '').replace(/"/g, '""')}"`,
    `"${(f.start_time || '').replace(/"/g, '""')}"`,
    `"${(f.end_time || '').replace(/"/g, '""')}"`,
    `"${(f.docx_url || '').replace(/"/g, '""')}"`,
    `"${(f.pdf_url || '').replace(/"/g, '""')}"`,
    `"${(f.external_url || '').replace(/"/g, '""')}"`,
    `"${(f.status || 'active').replace(/"/g, '""')}"`
  ].join(','));

  // UTF-8 BOM (\uFEFF) ensures Telugu, Kannada, and Hindi Unicode text opens cleanly in Excel
  const csvContent = "\uFEFF" + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.setAttribute('download', `epata_faqs_${dateStr}.csv`);
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    try {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {}
  }, 500);
}

export function exportFaqsToJson(faqs = []) {
  const jsonStr = JSON.stringify(faqs, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.setAttribute('download', `epata_faqs_${dateStr}.json`);
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    try {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {}
  }, 500);
}

export async function parseFaqsFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected.'));
    const isCsv = file.name.toLowerCase().endsWith('.csv');
    const isJson = file.name.toLowerCase().endsWith('.json');

    if (!isCsv && !isJson) {
      return reject(new Error('Unsupported file format. Please upload a .csv or .json file.'));
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target.result;
        let items = [];

        if (isJson) {
          const parsed = JSON.parse(text);
          items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.faqs) ? parsed.faqs : []);
        } else if (isCsv) {
          // Parse CSV with standard quoted string regex
          const lines = text.split(/\r\n|\n/).filter(l => l.trim());
          if (lines.length > 1) {
            const cleanHeaderLine = lines[0].replace(/^\uFEFF/, '');
            const headers = parseCsvRow(cleanHeaderLine);
            for (let i = 1; i < lines.length; i++) {
              const rowValues = parseCsvRow(lines[i]);
              const obj = {};
              headers.forEach((h, idx) => {
                const key = h.trim().toLowerCase();
                if (rowValues[idx] !== undefined) {
                  obj[key] = rowValues[idx];
                }
              });
              if (obj.question || obj.id) {
                items.push(obj);
              }
            }
          }
        }

        if (!items || items.length === 0) {
          return reject(new Error('No questions or FAQ entries found in the file.'));
        }

        resolve(items);
      } catch (err) {
        reject(new Error('Failed to parse file: ' + err.message));
      }
    };
    reader.onerror = () => reject(new Error('Error reading file.'));
    reader.readAsText(file);
  });
}

function parseCsvRow(rowText) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < rowText.length; i++) {
    const char = rowText[i];
    if (char === '"') {
      if (inQuotes && rowText[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}
