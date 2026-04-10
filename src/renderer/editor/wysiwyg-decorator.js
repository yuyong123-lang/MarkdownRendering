import { ViewPlugin, Decoration, WidgetType } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { renderInline } from '../preview/renderer.js';

/**
 * Rendered block widget for WYSIWYG mode.
 * Replaces a raw Markdown line with its rendered HTML equivalent.
 */
class RenderedBlockWidget extends WidgetType {
  constructor(html, isHeading) {
    super();
    this.html = html;
    this.isHeading = isHeading;
  }

  toDOM() {
    const div = document.createElement('div');
    div.className = 'cm-wysiwyg-rendered';
    div.innerHTML = this.html;
    return div;
  }

  eq(other) {
    return other instanceof RenderedBlockWidget && other.html === this.html;
  }
}

/**
 * Detect if a line is a Markdown heading
 */
function getHeadingLevel(text) {
  const match = text.match(/^(#{1,6})\s+/);
  return match ? match[1].length : 0;
}

/**
 * Check if a line is "renderable" (not empty, not just whitespace)
 */
function isRenderableLine(text) {
  return text.trim().length > 0;
}

/**
 * WYSIWYG decoration plugin.
 * - Cursor line: show raw Markdown source
 * - Other lines: replace with rendered HTML widgets
 */
export function createWysiwygPlugin() {
  return ViewPlugin.fromClass(class {
    constructor(view) {
      this.decorations = this.buildDecorations(view);
    }

    update(update) {
      if (update.docChanged || update.viewportChanged || update.selectionSet) {
        this.decorations = this.buildDecorations(update.view);
      }
    }

    buildDecorations(view) {
      const builder = new RangeSetBuilder();
      const cursorPos = view.state.selection.main.head;
      const cursorLine = view.state.doc.lineAt(cursorPos).number;

      for (let i = 1; i <= view.state.doc.lines; i++) {
        const line = view.state.doc.line(i);

        // Skip the cursor line — keep it as raw Markdown for editing
        if (i === cursorLine) continue;

        // Skip empty lines
        if (!isRenderableLine(line.text)) continue;

        // Render the line as HTML
        const headingLevel = getHeadingLevel(line.text);
        let html;

        if (headingLevel > 0) {
          // Render headings with proper styling
          html = renderInline(line.text);
        } else {
          html = renderInline(line.text);
        }

        if (html && html !== line.text) {
          try {
            const widget = Decoration.widget({
              widget: new RenderedBlockWidget(html, headingLevel > 0),
              block: true,
            });
            builder.add(line.from, line.from, widget);

            // Hide the original line
            const hideDec = Decoration.replace({
              from: line.from,
              to: line.to
            });
            builder.add(line.from, line.to, hideDec);
          } catch {
            // Skip if range building fails
          }
        }
      }

      try {
        return builder.finish();
      } catch {
        return Decoration.none;
      }
    }
  }, {
    decorations: v => v.decorations
  });
}
