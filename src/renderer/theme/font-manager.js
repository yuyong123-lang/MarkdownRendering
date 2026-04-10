export class FontManager {
  constructor() {
    this.currentSettings = {};
  }

  apply(settings) {
    this.currentSettings = { ...this.currentSettings, ...settings };

    // Apply to markdown body
    const markdownBody = document.querySelector('.markdown-body');
    if (markdownBody) {
      if (settings.fontFamily) markdownBody.style.fontFamily = settings.fontFamily;
      if (settings.fontSize) markdownBody.style.fontSize = settings.fontSize + 'px';
      if (settings.lineHeight) markdownBody.style.lineHeight = settings.lineHeight;
    }

    // Apply to code blocks
    document.querySelectorAll('pre code, .hljs').forEach(el => {
      if (settings.codeFontFamily) el.style.fontFamily = settings.codeFontFamily;
      if (settings.codeFontSize) el.style.fontSize = settings.codeFontSize + 'px';
    });

    // Apply to WYSIWYG editor
    document.querySelectorAll('#wysiwyg-editor .cm-editor').forEach(el => {
      if (settings.fontFamily) el.style.fontFamily = settings.fontFamily;
      if (settings.fontSize) el.style.fontSize = settings.fontSize + 'px';
    });
  }

  adjustZoom(direction) {
    const current = this.currentSettings.fontSize || 16;
    const newSize = Math.max(12, Math.min(32, current + direction));
    this.apply({ fontSize: newSize });
    return newSize;
  }

  resetZoom() {
    this.apply({ fontSize: 16 });
    return 16;
  }

  getSettings() {
    return { ...this.currentSettings };
  }
}
