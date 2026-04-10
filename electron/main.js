const { app, BrowserWindow, ipcMain, dialog, Menu, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;

const PREFS_PATH = path.join(app.getPath('userData'), 'preferences.json');
const CUSTOM_THEMES_DIR = path.join(app.getPath('userData'), 'custom-themes');

let mainWindow;

function loadPreferences() {
  try {
    return JSON.parse(fs.readFileSync(PREFS_PATH, 'utf-8'));
  } catch {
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
}

function savePreferences(prefs) {
  fs.writeFileSync(PREFS_PATH, JSON.stringify(prefs, null, 2), 'utf-8');
}

function ensureCustomThemesDir() {
  if (!fs.existsSync(CUSTOM_THEMES_DIR)) {
    fs.mkdirSync(CUSTOM_THEMES_DIR, { recursive: true });
  }
}

// Resolve themes path: in dev use source, in prod use resources
function getThemesBasePath() {
  if (DEV_SERVER_URL) {
    return path.join(__dirname, '..', 'themes');
  }
  // In production, themes are bundled alongside
  return path.join(__dirname, '..', 'themes');
}

function createWindow() {
  const prefs = loadPreferences();
  const { width, height } = prefs.windowBounds || { width: 1200, height: 800 };

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 800,
    minHeight: 600,
    title: 'Markdown Renderer',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  if (DEV_SERVER_URL) {
    mainWindow.loadURL(DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('resize', () => {
    const bounds = mainWindow.getBounds();
    const prefs = loadPreferences();
    prefs.windowBounds = { width: bounds.width, height: bounds.height };
    savePreferences(prefs);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ─── IPC Handlers ──────────────────────────────────────────────

// File operations
ipcMain.handle('open-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }],
    properties: ['openFile']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const filePath = result.filePaths[0];
  const content = fs.readFileSync(filePath, 'utf-8');
  return { filePath, content };
});

ipcMain.handle('save-file', async (event, filePath, content) => {
  if (!filePath) {
    const result = await dialog.showSaveDialog(mainWindow, {
      filters: [{ name: 'Markdown', extensions: ['md'] }]
    });
    if (result.canceled) return null;
    filePath = result.filePath;
  }
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
});

// Export
ipcMain.handle('export-pdf', async (event, htmlContent) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (result.canceled) return null;

  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
  const pdf = await win.webContents.printToPDF({
    marginsType: 1,
    pageSize: 'A4',
    printBackground: true
  });
  fs.writeFileSync(result.filePath, pdf);
  win.close();
  return result.filePath;
});

ipcMain.handle('export-html', async (event, htmlContent) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    filters: [{ name: 'HTML', extensions: ['html'] }]
  });
  if (result.canceled) return null;
  fs.writeFileSync(result.filePath, htmlContent, 'utf-8');
  return result.filePath;
});

// Preferences
ipcMain.handle('load-prefs', () => loadPreferences());
ipcMain.handle('save-prefs', (event, prefs) => savePreferences(prefs));

// Theme management
ipcMain.handle('get-builtin-themes', () => {
  const manifestPath = path.join(getThemesBasePath(), 'manifest.json');
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  } catch {
    return { themes: [] };
  }
});

ipcMain.handle('get-custom-themes', () => {
  ensureCustomThemesDir();
  const manifestPath = path.join(CUSTOM_THEMES_DIR, 'manifest.json');
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  } catch {
    return { themes: [] };
  }
});

ipcMain.handle('save-custom-theme', (event, themeData) => {
  ensureCustomThemesDir();
  const themeDir = path.join(CUSTOM_THEMES_DIR, themeData.id);
  if (!fs.existsSync(themeDir)) {
    fs.mkdirSync(themeDir, { recursive: true });
  }

  fs.writeFileSync(
    path.join(themeDir, 'theme.json'),
    JSON.stringify(themeData, null, 2),
    'utf-8'
  );

  const css = generateThemeCSS(themeData);
  fs.writeFileSync(path.join(themeDir, 'markdown.css'), css, 'utf-8');

  const manifestPath = path.join(CUSTOM_THEMES_DIR, 'manifest.json');
  let manifest = { themes: [] };
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  } catch { /* empty */ }

  const idx = manifest.themes.findIndex(t => t.id === themeData.id);
  if (idx >= 0) {
    manifest.themes[idx] = themeData;
  } else {
    manifest.themes.push(themeData);
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

  return { success: true };
});

ipcMain.handle('delete-custom-theme', (event, themeId) => {
  const themeDir = path.join(CUSTOM_THEMES_DIR, themeId);
  if (fs.existsSync(themeDir)) {
    fs.rmSync(themeDir, { recursive: true, force: true });
  }

  const manifestPath = path.join(CUSTOM_THEMES_DIR, 'manifest.json');
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    manifest.themes = manifest.themes.filter(t => t.id !== themeId);
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  } catch { /* empty */ }

  return { success: true };
});

ipcMain.handle('import-theme-css', async (event) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    filters: [{ name: 'CSS', extensions: ['css'] }],
    properties: ['openFile']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return fs.readFileSync(result.filePaths[0], 'utf-8');
});

ipcMain.handle('export-theme-css', async (event, css, themeName) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `${themeName}.css`,
    filters: [{ name: 'CSS', extensions: ['css'] }]
  });
  if (result.canceled) return null;
  fs.writeFileSync(result.filePath, css, 'utf-8');
  return result.filePath;
});

// Read theme CSS file
ipcMain.handle('read-theme-css', (event, relativePath, isCustom) => {
  const basePath = isCustom ? CUSTOM_THEMES_DIR : getThemesBasePath();
  const fullPath = path.join(basePath, relativePath);
  try {
    return fs.readFileSync(fullPath, 'utf-8');
  } catch {
    return null;
  }
});

// Theme CSS path for renderer
ipcMain.handle('get-theme-path', (event, relativePath, isCustom) => {
  const basePath = isCustom ? CUSTOM_THEMES_DIR : getThemesBasePath();
  return path.join(basePath, relativePath);
});

function generateThemeCSS(themeData) {
  const vars = themeData.vars || {};
  let css = `.markdown-body[data-theme="${themeData.id}"] {\n`;
  for (const [key, value] of Object.entries(vars)) {
    css += `  ${key}: ${value};\n`;
  }
  css += '}\n';
  return css;
}

// System theme
ipcMain.handle('get-system-theme', () => nativeTheme.shouldUseDarkColors);

// ─── Menu ──────────────────────────────────────────────────────

function buildMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        { label: '新建', accelerator: 'CmdOrCtrl+N', click: () => mainWindow.webContents.send('menu-new') },
        { label: '打开...', accelerator: 'CmdOrCtrl+O', click: () => mainWindow.webContents.send('menu-open') },
        { type: 'separator' },
        { label: '保存', accelerator: 'CmdOrCtrl+S', click: () => mainWindow.webContents.send('menu-save') },
        { label: '另存为...', accelerator: 'CmdOrCtrl+Shift+S', click: () => mainWindow.webContents.send('menu-save-as') },
        { type: 'separator' },
        { label: '导出 PDF', click: () => mainWindow.webContents.send('menu-export-pdf') },
        { label: '导出 HTML', click: () => mainWindow.webContents.send('menu-export-html') }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { label: '分栏模式', type: 'radio', id: 'split-mode', click: () => mainWindow.webContents.send('menu-mode-split') },
        { label: '所见即所得', type: 'radio', id: 'wysiwyg-mode', click: () => mainWindow.webContents.send('menu-mode-wysiwyg') },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { label: '放大', accelerator: 'CmdOrCtrl+=', click: () => mainWindow.webContents.send('menu-zoom-in') },
        { label: '缩小', accelerator: 'CmdOrCtrl+-', click: () => mainWindow.webContents.send('menu-zoom-out') },
        { label: '重置缩放', accelerator: 'CmdOrCtrl+0', click: () => mainWindow.webContents.send('menu-zoom-reset') }
      ]
    },
    {
      label: '帮助',
      submenu: [
        { label: '关于', click: () => mainWindow.webContents.send('menu-about') }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ─── App Lifecycle ─────────────────────────────────────────────

app.whenReady().then(() => {
  buildMenu();
  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
