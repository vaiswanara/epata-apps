const fs = require('fs');
const path = require('path');

const baseDir = path.resolve(__dirname, '..');
const csvPath = path.join(baseDir, 'api/data/test.csv');
const jsonPath = path.join(baseDir, 'api/data/chapters.json');
const distJsonPath = path.join(baseDir, 'dist/api/data/chapters.json');

const csvText = fs.readFileSync(csvPath, 'utf-8');
const lines = csvText.split(/\r?\n/).filter(l => l.trim());

const pdfMap = {};
for (let i = 1; i < lines.length; i++) {
  const line = lines[i];
  const commaIdx = line.indexOf(',');
  if (commaIdx !== -1) {
    const chapterId = line.substring(0, commaIdx).trim();
    const pdfUrl = line.substring(commaIdx + 1).trim();
    if (chapterId && pdfUrl) {
      pdfMap[chapterId.toUpperCase()] = pdfUrl;
    }
  }
}

console.log('PDF Map entries found in test.csv:', Object.keys(pdfMap).length);

const chapters = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
let updatedCount = 0;

for (const ch of chapters) {
  const code = (ch.chapter || '').toUpperCase().trim();
  if (pdfMap[code]) {
    ch.pdf_url = pdfMap[code];
    updatedCount++;
    console.log(`Updated ${ch.chapter}: ${ch.title} -> ${ch.pdf_url}`);
  }
}

fs.writeFileSync(jsonPath, JSON.stringify(chapters, null, 4), 'utf-8');
console.log(`Wrote updated data to ${jsonPath}`);

if (fs.existsSync(path.dirname(distJsonPath))) {
  fs.writeFileSync(distJsonPath, JSON.stringify(chapters, null, 4), 'utf-8');
  console.log(`Synced updated data to ${distJsonPath}`);
}

console.log(`\nALL DONE! Successfully updated ${updatedCount} chapters.`);
