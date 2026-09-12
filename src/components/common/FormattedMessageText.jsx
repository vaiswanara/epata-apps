import React, { useMemo } from 'react';

/**
 * Escapes raw HTML characters to prevent XSS
 */
function escapeHtml(text) {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Parses inline formatting tokens:
 * - **bold** or __bold__
 * - *italic* or _italic_
 * - <u>underline</u> or ~underline~
 * - [link text](url)
 * - raw URLs https://...
 */
function parseInlineFormatting(text) {
  if (!text) return '';

  let html = escapeHtml(text);

  // Markdown links: [title](url)
  html = html.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\?[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="msg-inline-link">$1</a>'
  );

  // Raw URLs (not already part of an anchor tag)
  html = html.replace(
    /(^|[\s(])(https?:\/\/[^\s)<>]+)/g,
    '$1<a href="$2" target="_blank" rel="noopener noreferrer" class="msg-inline-link">$2</a>'
  );

  // Bold: **text**
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Underline: __text__
  html = html.replace(/__([^_]+)__/g, '<u class="msg-inline-underline">$1</u>');

  // Italic: *text* (when not part of a bullet)
  html = html.replace(/(^|[^*])\*([^*]+)\*([^*]|$)/g, '$1<em>$2</em>$3');

  // Strikethrough: ~~text~~
  html = html.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  // Code / Monospace: `text`
  html = html.replace(/`([^`]+)`/g, '<code class="msg-inline-code">$1</code>');

  return html;
}

/**
 * Parses block level elements:
 * - Bullet lists (*, -, •)
 * - Numbered lists (1., 2.)
 * - Blockquotes (> note)
 * - Paragraphs
 */
function parseMessageBlocks(rawText) {
  if (!rawText) return [];

  const lines = rawText.split('\n');
  const blocks = [];
  let currentList = null; // { type: 'ul' | 'ol', items: [] }

  const flushList = () => {
    if (currentList) {
      blocks.push(currentList);
      currentList = null;
    }
  };

  lines.forEach((line) => {
    const trimmed = line.trim();

    // 1. Bullet list items: *, -, •
    const bulletMatch = trimmed.match(/^([*\-•])\s+(.+)$/);
    if (bulletMatch) {
      if (!currentList || currentList.type !== 'ul') {
        flushList();
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(parseInlineFormatting(bulletMatch[2]));
      return;
    }

    // 2. Numbered list items: 1., 2.
    const numMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
    if (numMatch) {
      if (!currentList || currentList.type !== 'ol') {
        flushList();
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push(parseInlineFormatting(numMatch[2]));
      return;
    }

    // Not a list item
    flushList();

    // 3. Blockquote: > note
    if (trimmed.startsWith('&gt;') || trimmed.startsWith('>')) {
      const quoteContent = trimmed.replace(/^(&gt;|>)\s*/, '');
      blocks.push({
        type: 'quote',
        html: parseInlineFormatting(quoteContent)
      });
      return;
    }

    // 4. Empty line / spacer
    if (!trimmed) {
      blocks.push({ type: 'empty' });
      return;
    }

    // 5. Normal paragraph
    blocks.push({
      type: 'p',
      html: parseInlineFormatting(line)
    });
  });

  flushList();
  return blocks;
}

export function FormattedMessageText({ content, className = '' }) {
  const blocks = useMemo(() => parseMessageBlocks(content), [content]);

  if (!content) return null;

  return (
    <div className={`formatted-msg-body ${className}`}>
      {blocks.map((b, idx) => {
        if (b.type === 'ul') {
          return (
            <ul key={idx} className="msg-rich-list bullet-list">
              {b.items.map((item, i) => (
                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
              ))}
            </ul>
          );
        }
        if (b.type === 'ol') {
          return (
            <ol key={idx} className="msg-rich-list numbered-list">
              {b.items.map((item, i) => (
                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
              ))}
            </ol>
          );
        }
        if (b.type === 'quote') {
          return (
            <blockquote key={idx} className="msg-rich-quote" dangerouslySetInnerHTML={{ __html: b.html }} />
          );
        }
        if (b.type === 'empty') {
          return <div key={idx} className="msg-rich-spacer" />;
        }
        return (
          <p key={idx} className="msg-rich-p" dangerouslySetInnerHTML={{ __html: b.html }} />
        );
      })}
    </div>
  );
}

export default FormattedMessageText;
