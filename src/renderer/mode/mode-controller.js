import { renderMarkdown } from '../preview/renderer.js';
import { getActiveEditor } from '../editor/editor.js';
import { syncContentToWysiwyg, syncContentToSplit } from '../editor/editor.js';

export class ModeController {
  constructor() {
    this.currentMode = 'split';
    this.splitMode = document.getElementById('split-mode');
    this.wysiwygMode = document.getElementById('wysiwyg-mode');
    this.previewPane = document.querySelector('#preview-pane .markdown-body');
    this.lastContent = '';
    this.updateTimer = null;
  }

  switchTo(mode) {
    if (mode === this.currentMode) return;

    // Sync content before switching
    if (this.currentMode === 'split' && mode === 'wysiwyg') {
      syncContentToWysiwyg();
    } else if (this.currentMode === 'wysiwyg' && mode === 'split') {
      syncContentToSplit();
    }

    this.currentMode = mode;

    if (mode === 'split') {
      this.splitMode.classList.remove('hidden');
      this.wysiwygMode.classList.add('hidden');
      // Re-render preview with current content
      this.renderPreview(this.lastContent);
    } else {
      this.splitMode.classList.add('hidden');
      this.wysiwygMode.classList.remove('hidden');
    }
  }

  onContentChange(content) {
    this.lastContent = content;

    // Debounce rendering
    clearTimeout(this.updateTimer);
    this.updateTimer = setTimeout(() => {
      if (this.currentMode === 'split') {
        this.renderPreview(content);
      }
    }, 150);
  }

  renderPreview(mdText) {
    if (!this.previewPane) return;
    const html = renderMarkdown(mdText);
    this.previewPane.innerHTML = html;
  }

  getMode() {
    return this.currentMode;
  }
}
