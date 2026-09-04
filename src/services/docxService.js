import mammoth from 'mammoth';
import JSZip from 'jszip';

const transformParagraph = (paragraph) => {
  if (paragraph.alignment) {
    const align = paragraph.alignment.toLowerCase();
    if (align === 'center') {
      return { ...paragraph, styleName: 'Centered' };
    }
    if (align === 'right') {
      return { ...paragraph, styleName: 'Right' };
    }
    if (align === 'both' || align === 'justify') {
      return { ...paragraph, styleName: 'Justify' };
    }
  }
  return paragraph;
};

const mammothOptions = {
  transformDocument: mammoth.transforms.paragraph(transformParagraph),
  styleMap: [
    "p[style-name='Centered'] => p.text-center:fresh",
    "p[style-name='Center'] => p.text-center:fresh",
    "p[style-name='centered'] => p.text-center:fresh",
    "p[style-name='center'] => p.text-center:fresh",
    "p[style-name='Title'] => h1.text-center:fresh",
    "p[style-name='Subtitle'] => h2.text-center:fresh",
    "p[style-name='Right'] => p.text-right:fresh",
    "p[style-name='right'] => p.text-right:fresh",
    "p[style-name='Justify'] => p.text-justify:fresh",
    "p[style-name='justify'] => p.text-justify:fresh",
    "r[style-name='Strong'] => strong",
    "r[style-name='Emphasis'] => em"
  ],
  convertImage: mammoth.images.imgElement((image) => {
    return image.read("base64").then((imageBuffer) => {
      return {
        src: `data:${image.contentType};base64,${imageBuffer}`
      };
    });
  })
};

/**
 * Robust XML alignment extractor:
 * Parses word/document.xml to extract exact <w:jc w:val="center|right|both|left"/> attributes
 * and maps them directly to generated HTML elements.
 */
async function enrichAlignmentsFromDocx(arrayBuffer, html) {
  try {
    const zip = await JSZip.loadAsync(arrayBuffer);
    const docXmlFile = zip.file('word/document.xml');
    if (!docXmlFile) return html;

    const docXmlText = await docXmlFile.async('text');
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(docXmlText, 'application/xml');

    // Extract all <w:p> elements
    const xmlParas = Array.from(xmlDoc.getElementsByTagName('w:p'));
    const alignments = [];

    xmlParas.forEach((p) => {
      // Check paragraph alignment
      const jc = p.getElementsByTagName('w:jc')[0];
      const val = jc ? jc.getAttribute('w:val') : null;

      // Extract raw text for matching
      const tTags = p.getElementsByTagName('w:t');
      let text = '';
      for (let i = 0; i < tTags.length; i++) {
        text += tTags[i].textContent;
      }
      text = text.trim();

      if (text.length > 0) {
        alignments.push({ text: text.slice(0, 40), align: val });
      }
    });

    // Parse HTML and match alignments
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    const htmlElements = Array.from(tempDiv.children);

    htmlElements.forEach((el) => {
      const elText = (el.textContent || '').trim().slice(0, 40);
      if (!elText) return;

      const matched = alignments.find(a => a.text === elText || elText.startsWith(a.text) || a.text.startsWith(elText));
      if (matched && matched.align) {
        const align = matched.align.toLowerCase();
        if (align === 'center') {
          el.classList.add('text-center');
        } else if (align === 'right') {
          el.classList.add('text-right');
        } else if (align === 'both' || align === 'justify') {
          el.classList.add('text-justify');
        } else if (align === 'left') {
          el.classList.add('text-left');
        }
      }
    });

    return tempDiv.innerHTML;
  } catch (err) {
    console.warn('Could not extract XML alignments, using Mammoth fallback:', err);
    return html;
  }
}

export const docxService = {
  async loadFromUrl(url, customName = '') {
    if (!url) throw new Error('No URL provided');

    // Auto-fix typo if someone inputs epata-notes.dev instead of epata-notes.pages.dev
    let normalizedUrl = url.trim();
    if (normalizedUrl.includes('epata-notes.dev') && !normalizedUrl.includes('epata-notes.pages.dev')) {
      normalizedUrl = normalizedUrl.replace('epata-notes.dev', 'epata-notes.pages.dev');
    }

    let response = null;
    let lastError = null;

    // Try direct fetch
    try {
      response = await fetch(normalizedUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (err) {
      lastError = err;
    }

    // Try CORS proxy fallback if needed
    if (!response || !response.ok) {
      const proxies = [
        (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
        (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`
      ];

      for (const proxyFn of proxies) {
        try {
          const proxyUrl = proxyFn(normalizedUrl);
          const proxyRes = await fetch(proxyUrl);
          if (proxyRes.ok) {
            response = proxyRes;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }
    }

    if (!response || !response.ok) {
      throw new Error(`Failed to download document from URL: ${lastError ? lastError.message : 'Network error'}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer }, mammothOptions);
    const enrichedHtml = await enrichAlignmentsFromDocx(arrayBuffer, result.value || '<p>No content found in document.</p>');
    const name = customName || url.split('/').pop().replace(/\.docx$/i, '');

    return {
      name,
      html: enrichedHtml,
      messages: result.messages
    };
  },

  async loadFromFile(file) {
    if (!file) throw new Error('No file selected');
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer }, mammothOptions);
    const enrichedHtml = await enrichAlignmentsFromDocx(arrayBuffer, result.value || '<p>No content found in document.</p>');
    const name = file.name.replace(/\.docx$/i, '');

    return {
      name,
      html: enrichedHtml,
      messages: result.messages
    };
  },

  getSampleDocument() {
    return {
      name: 'Sample Astrology Study Notes',
      html: `
        <h1 class="text-center">ಜ್ಯೋತಿಷ್ಯ ಶಾಸ್ತ್ರ ಪರಿಚಯ</h1>
        <h3 class="text-center">ಅಧ್ಯಾಯ ೧ : ಮೂಲ ತತ್ವಗಳು</h3>
        <p>ಜಾತಕವನ್ನು ಕೇವಲ ನೋಡುವುದಕ್ಕಿಂತ ಅದನ್ನು 'ಓದುವ' ಕಲೆ ಸಿದ್ಧಿಸಬೇಕು. ಜ್ಯೋತಿಷ್ಯವು ಕಣ್ಣಿನಂತಿದ್ದು ಬದುಕಿನ ದಾರಿ ತೋರಿಸುತ್ತದೆ. ಈ ನಿಟ್ಟಿನಲ್ಲಿ ಬೋಧಕರು ಉಲ್ಲೇಖಿಸುವ 'ಅಪ್ರತ್ಯಕ್ಷಾಣಿ ಶಾಸ್ತ್ರಾಣಿ ವಿವಾದಸ್ತೇಷು ಕೇವಲಂ, ಪ್ರತ್ಯಕ್ಷಂ ಜ್ಯೋತಿಷಂ ಶಾಸ್ತ್ರಂ ಚಂದ್ರಾರ್ಕೌ ಯತ್ರ ಸಾಕ್ಷಿಣೌ' ಎಂಬ ಶ್ಲೋಕವು ಜ್ಯೋತಿಷ್ಯವು ಸೂರ್ಯ-ಚಂದ್ರರ ಸಾಕ್ಷಿಯಿರುವ ಪ್ರತ್ಯಕ್ಷ ವಿಜ್ಞಾನ ಎಂಬುದನ್ನು ದೃಢಪಡಿಸುತ್ತದೆ.</p>
        <p class="text-center"><strong>— ಶ್ಲೋಕ ಸಾರಾಂಶ —</strong></p>
        <p>೧. ಲಗ್ನ: ವ್ಯಕ್ತಿಯ ಮೂಲ ಅಸ್ತಿತ್ವ ಮತ್ತು ದೇಹದ ಸ್ಥಿತಿ.<br/>
        ೨. ಮನಸ್ಸು (ಚಂದ್ರ): ವ್ಯಕ್ತಿಯ ಭಾವನಾತ್ಮಕ ಜಗತ್ತು ಮತ್ತು ಗ್ರಹಿಕೆ.<br/>
        ೩. ಕರ್ಮ: ಮನುಷ್ಯ ಬಯಸಿದ್ದು ಪಡೆಯುವ ಹಾದಿಯಲ್ಲಿ ಪ್ರಾರಬ್ಧದ ಪಾತ್ರ.<br/>
        ೪. ಗೈಡೆನ್ಸ್: ಗ್ರಹಗಳ ಸೂಚನೆಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಂಡು ವ್ಯಕ್ತಿಯ ದೌರ್ಬಲ್ಯಗಳನ್ನು ಹೋಗಲಾడಿಸುವ ಮಾರ್ಗದರ್ಶನ.</p>
      `,
      messages: []
    };
  }
};
