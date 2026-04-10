export class PrefsStore {
  constructor() {
    this.data = {};
  }

  async load() {
    try {
      this.data = await window.api.loadPrefs();
    } catch {
      this.data = this.defaults();
    }
  }

  defaults() {
    return {
      theme: 'github-light',
      codeTheme: 'github',
      fontSize: 16,
      fontFamily: "'Segoe UI', 'Noto Sans SC', sans-serif",
      lineHeight: 1.6,
      codeFontSize: 14,
      codeFontFamily: "'Fira Code', 'Consolas', monospace",
      editorFontSize: 15,
      showLineNumbers: true,
      wordWrap: true,
      mode: 'split',
      windowBounds: { width: 1200, height: 800 }
    };
  }

  get(key) {
    return this.data[key];
  }

  set(key, value) {
    this.data[key] = value;
  }

  async save() {
    try {
      await window.api.savePrefs(this.data);
    } catch (e) {
      console.error('Failed to save preferences:', e);
    }
  }
}
