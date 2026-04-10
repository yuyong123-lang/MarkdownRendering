export class ThemeManager {
  constructor() {
    this.builtinThemes = [];
    this.customThemes = [];
    this.currentThemeId = null;
    this.currentCodeThemeId = null;
  }

  async loadAllThemes() {
    const [builtin, custom] = await Promise.all([
      window.api.getBuiltinThemes(),
      window.api.getCustomThemes()
    ]);

    this.builtinThemes = (builtin.themes || []).map(t => ({ ...t, isCustom: false }));
    this.customThemes = (custom.themes || []).map(t => ({ ...t, isCustom: true }));
  }

  getAllThemes() {
    return [...this.builtinThemes, ...this.customThemes];
  }

  getCodeThemes() {
    return [
      { id: 'github', name: 'GitHub', css: 'code/github.css' },
      { id: 'github-dark', name: 'GitHub Dark', css: 'code/github-dark.css' },
      { id: 'atom-one-dark', name: 'Atom One Dark', css: 'code/atom-one-dark.css' },
      { id: 'vs2015', name: 'VS 2015', css: 'code/vs2015.css' }
    ];
  }

  async applyTheme(themeId) {
    const allThemes = this.getAllThemes();
    const theme = allThemes.find(t => t.id === themeId);
    if (!theme) return;

    this.currentThemeId = themeId;
    const isCustom = theme.isCustom;
    const cssPath = theme.css?.markdown || theme.cssPath;

    if (cssPath) {
      // Read CSS via IPC and inject as <style> (avoids file:// URL blocking)
      let styleEl = document.getElementById('markdown-theme-style');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'markdown-theme-style';
        document.head.appendChild(styleEl);
      }

      const css = await window.api.readThemeCSS(cssPath, isCustom);
      if (css) {
        styleEl.textContent = css;
      }

      // Clear the old <link> if present
      const link = document.getElementById('markdown-theme-css');
      if (link) link.href = '';
    }

    // Update data-theme-type attribute
    document.documentElement.setAttribute('data-theme-type', theme.type || 'light');

    // Apply CSS vars if available
    if (theme.vars) {
      const body = document.querySelector('.markdown-body');
      if (body) {
        body.setAttribute('data-theme', themeId);
        for (const [key, value] of Object.entries(theme.vars)) {
          document.documentElement.style.setProperty(key, value);
        }
      }
    }
  }

  async applyCodeTheme(codeThemeId) {
    this.currentCodeThemeId = codeThemeId;
    const codeThemes = this.getCodeThemes();
    const theme = codeThemes.find(t => t.id === codeThemeId);
    if (!theme) return;

    // Read CSS via IPC and inject as <style>
    let styleEl = document.getElementById('code-theme-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'code-theme-style';
      document.head.appendChild(styleEl);
    }

    const css = await window.api.readThemeCSS(theme.css, false);
    if (css) {
      styleEl.textContent = css;
    }

    // Clear the old <link> if present
    const link = document.getElementById('code-theme-css');
    if (link) link.href = '';
  }

  getCurrentTheme() {
    const all = this.getAllThemes();
    return all.find(t => t.id === this.currentThemeId);
  }

  getCurrentThemeCSS() {
    const theme = this.getCurrentTheme();
    if (!theme) return '';
    return `<link rel="stylesheet" href="code/${theme.css?.markdown || 'github-light.css'}">`;
  }

  getCurrentCodeThemeCSS() {
    const codeThemes = this.getCodeThemes();
    const theme = codeThemes.find(t => t.id === this.currentCodeThemeId);
    if (!theme) return '';
    return `<link rel="stylesheet" href="${theme.css}">`;
  }
}
