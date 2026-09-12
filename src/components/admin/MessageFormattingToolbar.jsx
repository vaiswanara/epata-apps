import React from 'react';
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  Link,
  Code
} from 'lucide-react';

export function MessageFormattingToolbar({
  textareaRef,
  value,
  onChange
}) {
  const insertFormatting = (prefix, suffix = '', defaultText = '') => {
    const textarea = textareaRef?.current;
    if (!textarea) return;

    const start = textarea.selectionStart || 0;
    const end = textarea.selectionEnd || 0;
    const selectedText = value.substring(start, end);
    const textToInsert = selectedText || defaultText;

    const before = value.substring(0, start);
    const after = value.substring(end);

    const replacement = `${prefix}${textToInsert}${suffix}`;
    const nextValue = `${before}${replacement}${after}`;

    onChange(nextValue);

    setTimeout(() => {
      textarea.focus();
      const newCursorStart = start + prefix.length;
      const newCursorEnd = newCursorStart + textToInsert.length;
      textarea.setSelectionRange(newCursorStart, newCursorEnd);
    }, 10);
  };

  const handleBold = () => insertFormatting('**', '**', 'bold text');
  const handleItalic = () => insertFormatting('*', '*', 'italic text');
  const handleUnderline = () => insertFormatting('__', '__', 'underlined text');
  const handleBulletList = () => insertFormatting('\n* ', '', 'Key point');
  const handleNumberedList = () => insertFormatting('\n1. ', '', 'First step');
  const handleQuote = () => insertFormatting('\n> ', '', 'Important note');
  const handleLink = () => insertFormatting('[Link Title](', ')', 'https://');

  return (
    <div className="msg-formatting-toolbar">
      <button
        type="button"
        className="msg-fmt-btn"
        onClick={handleBold}
        title="Bold (**text**)"
      >
        <Bold size={15} />
      </button>

      <button
        type="button"
        className="msg-fmt-btn"
        onClick={handleItalic}
        title="Italic (*text*)"
      >
        <Italic size={15} />
      </button>

      <button
        type="button"
        className="msg-fmt-btn"
        onClick={handleUnderline}
        title="Underline (__text__)"
      >
        <Underline size={15} />
      </button>

      <span className="msg-fmt-divider" />

      <button
        type="button"
        className="msg-fmt-btn"
        onClick={handleBulletList}
        title="Bullet List (* item)"
      >
        <List size={15} />
      </button>

      <button
        type="button"
        className="msg-fmt-btn"
        onClick={handleNumberedList}
        title="Numbered List (1. item)"
      >
        <ListOrdered size={15} />
      </button>

      <span className="msg-fmt-divider" />

      <button
        type="button"
        className="msg-fmt-btn"
        onClick={handleQuote}
        title="Quote / Highlight (> text)"
      >
        <Quote size={15} />
      </button>

      <button
        type="button"
        className="msg-fmt-btn"
        onClick={handleLink}
        title="Hyperlink ([Title](URL))"
      >
        <Link size={15} />
      </button>
    </div>
  );
}

export default MessageFormattingToolbar;
