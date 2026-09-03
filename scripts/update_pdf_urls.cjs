const fs = require('fs');
const path = require('path');

const baseDir = path.resolve(__dirname, '..');
const jsonPath = path.join(baseDir, 'api/data/chapters.json');
const distJsonPath = path.join(baseDir, 'dist/api/data/chapters.json');
const chaptersCsvPath = path.join(baseDir, 'api/data/chapters.csv');

// 1. Standardize chapters.json with external_url
const chapters = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));

const updatedChapters = chapters.map(ch => {
  const docx_url = ch.docx_url !== undefined ? ch.docx_url : (ch.url || '');
  const external_url = ch.external_url !== undefined ? ch.external_url : (ch.pdf_url || ch.link_url || '');
  const video_url = ch.video_url || ch.youtube_url || '';
  const status = (ch.status || 'ON').toUpperCase().trim();

  return {
    language: ch.language || ch.lang || '',
    subject: ch.subject || '',
    batch: ch.batch || '',
    chapter: ch.chapter || '',
    title: ch.title || '',
    docx_url: docx_url,
    video_url: video_url,
    external_url: external_url,
    status: status
  };
});

fs.writeFileSync(jsonPath, JSON.stringify(updatedChapters, null, 4), 'utf-8');
console.log(`Saved standardized chapters to ${jsonPath}`);

if (fs.existsSync(path.dirname(distJsonPath))) {
  fs.writeFileSync(distJsonPath, JSON.stringify(updatedChapters, null, 4), 'utf-8');
  console.log(`Saved standardized chapters to ${distJsonPath}`);
}

// 2. Export updated CSV with external_url
const headers = ['language', 'subject', 'batch', 'chapter', 'title', 'docx_url', 'video_url', 'external_url', 'status'];
const rows = [headers.join(',')];

for (const ch of updatedChapters) {
  const row = headers.map(h => {
    let val = ch[h] || '';
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      val = '"' + val.replace(/"/g, '""') + '"';
    }
    return val;
  });
  rows.push(row.join(','));
}

fs.writeFileSync(chaptersCsvPath, rows.join('\n'), 'utf-8');
console.log(`Saved updated CSV to ${chaptersCsvPath} (${updatedChapters.length} rows)`);
