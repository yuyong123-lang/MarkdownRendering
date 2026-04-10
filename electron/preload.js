const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // File operations
  openFile: () => ipcRenderer.invoke('open-file'),
  saveFile: (filePath, content) => ipcRenderer.invoke('save-file', filePath, content),

  // Export
  exportPDF: (htmlContent) => ipcRenderer.invoke('export-pdf', htmlContent),
  exportHTML: (htmlContent) => ipcRenderer.invoke('export-html', htmlContent),

  // Preferences
  loadPrefs: () => ipcRenderer.invoke('load-prefs'),
  savePrefs: (prefs) => ipcRenderer.invoke('save-prefs', prefs),

  // Themes
  getBuiltinThemes: () => ipcRenderer.invoke('get-builtin-themes'),
  getCustomThemes: () => ipcRenderer.invoke('get-custom-themes'),
  saveCustomTheme: (themeData) => ipcRenderer.invoke('save-custom-theme', themeData),
  deleteCustomTheme: (themeId) => ipcRenderer.invoke('delete-custom-theme', themeId),
  importThemeCSS: () => ipcRenderer.invoke('import-theme-css'),
  exportThemeCSS: (css, themeName) => ipcRenderer.invoke('export-theme-css', css, themeName),
  readThemeCSS: (relativePath, isCustom) => ipcRenderer.invoke('read-theme-css', relativePath, isCustom),
  getThemePath: (relativePath, isCustom) => ipcRenderer.invoke('get-theme-path', relativePath, isCustom),

  // System
  getSystemTheme: () => ipcRenderer.invoke('get-system-theme'),

  // Menu events
  onMenuAction: (channel, callback) => {
    const validChannels = [
      'menu-new', 'menu-open', 'menu-save', 'menu-save-as',
      'menu-export-pdf', 'menu-export-html',
      'menu-mode-split', 'menu-mode-wysiwyg',
      'menu-zoom-in', 'menu-zoom-out', 'menu-zoom-reset',
      'menu-about'
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, callback);
    }
  }
});
