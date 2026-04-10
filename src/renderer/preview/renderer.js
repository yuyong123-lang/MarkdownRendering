import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js';
import DOMPurify from 'dompurify';

// Configure marked with highlight.js
const markedInstance = new Marked(
  markedHighlight({
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      if (lang && hljs.getLanguage(lang)) {
        try {
          return hljs.highlight(code, { language: lang }).value;
        } catch { /* fallthrough */ }
      }
      try {
        return hljs.highlightAuto(code).value;
      } catch {
        return code;
      }
    }
  })
);

// Configure marked options
markedInstance.setOptions({
  gfm: true,
  breaks: false,
  pedantic: false
});

/**
 * Render full Markdown text to sanitized HTML
 */
export function renderMarkdown(mdText) {
  if (!mdText) return '';
  const rawHtml = markedInstance.parse(mdText);
  return DOMPurify.sanitize(rawHtml, {
    ADD_TAGS: ['code', 'pre', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
    ADD_ATTR: ['class', 'language']
  });
}

/**
 * Render inline Markdown (for WYSIWYG line-by-line rendering)
 */
export function renderInline(text) {
  if (!text) return '';
  const rawHtml = markedInstance.parseInline(text);
  return DOMPurify.sanitize(rawHtml);
}

export { markedInstance };
