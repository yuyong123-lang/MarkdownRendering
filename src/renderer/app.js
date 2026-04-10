import { initEditor, getEditorContent, setEditorContent, onEditorChange, getEditorCursor } from './editor/editor.js';
import { renderMarkdown, renderInline } from './preview/renderer.js';
import { ModeController } from './mode/mode-controller.js';
import { ThemeManager } from './theme/theme-manager.js';
import { FontManager } from './theme/font-manager.js';
import { PrefsStore } from './utils/prefs-store.js';

const prefs = new PrefsStore();
const themeManager = new ThemeManager();
const fontManager = new FontManager();

let currentFilePath = null;
let modeController;

// ─── Init ──────────────────────────────────────────────────────

async function init() {
  await prefs.load();

  // Init editor
  const editorPane = document.getElementById('editor-pane');
  const wysiwygPane = document.getElementById('wysiwyg-editor');
  initEditor(editorPane, wysiwygPane, {
    fontSize: prefs.get('editorFontSize') || 15,
    showLineNumbers: prefs.get('showLineNumbers') !== false,
    wordWrap: prefs.get('wordWrap') !== false,
    theme: (await window.api.getSystemTheme()) ? 'dark' : 'light'
  });

  // Init mode controller
  modeController = new ModeController();
  const savedMode = prefs.get('mode') || 'split';
  modeController.switchTo(savedMode);
  updateModeButtons(savedMode);

  // Init themes
  await themeManager.loadAllThemes();
  populateThemeSelectors();

  const savedTheme = prefs.get('theme') || 'github-light';
  const savedCodeTheme = prefs.get('codeTheme') || 'github';
  themeManager.applyTheme(savedTheme);
  themeManager.applyCodeTheme(savedCodeTheme);
  updateThemeSelectors(savedTheme, savedCodeTheme);

  // Init fonts
  fontManager.apply({
    fontFamily: prefs.get('fontFamily') || "'Segoe UI', 'Noto Sans SC', sans-serif",
    fontSize: prefs.get('fontSize') || 16,
    lineHeight: prefs.get('lineHeight') || 1.6,
    codeFontFamily: prefs.get('codeFontFamily') || "'Fira Code', 'Consolas', monospace",
    codeFontSize: prefs.get('codeFontSize') || 14
  });

  // Bind events
  bindEditorEvents();
  bindToolbarEvents();
  bindMenuEvents();
  bindDividerDrag();
  bindPanelEvents();

  // Update status
  updateStatus();
}

// ─── Editor Events ──────────────────────────────────────────────

function bindEditorEvents() {
  onEditorChange(() => {
    modeController.onContentChange(getEditorContent());
    updateStatus();
  });
}

// ─── Toolbar Events ──────────────────────────────────────────────

function bindToolbarEvents() {
  document.getElementById('btn-new').addEventListener('click', newFile);
  document.getElementById('btn-open').addEventListener('click', openFile);
  document.getElementById('btn-save').addEventListener('click', saveFile);

  document.getElementById('btn-mode-split').addEventListener('click', () => switchMode('split'));
  document.getElementById('btn-mode-wysiwyg').addEventListener('click', () => switchMode('wysiwyg'));

  document.getElementById('select-theme').addEventListener('change', (e) => {
    themeManager.applyTheme(e.target.value);
    prefs.set('theme', e.target.value);
    prefs.save();
  });

  document.getElementById('select-code-theme').addEventListener('change', (e) => {
    themeManager.applyCodeTheme(e.target.value);
    prefs.set('codeTheme', e.target.value);
    prefs.save();
  });

  document.getElementById('btn-settings').addEventListener('click', toggleSettings);
  document.getElementById('btn-theme-editor').addEventListener('click', toggleThemeEditor);
  document.getElementById('btn-export').addEventListener('click', toggleExportMenu);

  document.getElementById('export-pdf').addEventListener('click', exportPDF);
  document.getElementById('export-html-btn').addEventListener('click', exportHTML);
}

// ─── Menu Events ──────────────────────────────────────────────────

function bindMenuEvents() {
  window.api.onMenuAction('menu-new', newFile);
  window.api.onMenuAction('menu-open', openFile);
  window.api.onMenuAction('menu-save', saveFile);
  window.api.onMenuAction('menu-save-as', () => saveFile(true));
  window.api.onMenuAction('menu-export-pdf', exportPDF);
  window.api.onMenuAction('menu-export-html', exportHTML);
  window.api.onMenuAction('menu-mode-split', () => switchMode('split'));
  window.api.onMenuAction('menu-mode-wysiwyg', () => switchMode('wysiwyg'));
  window.api.onMenuAction('menu-zoom-in', () => fontManager.adjustZoom(1));
  window.api.onMenuAction('menu-zoom-out', () => fontManager.adjustZoom(-1));
  window.api.onMenuAction('menu-zoom-reset', () => fontManager.resetZoom());
}

// ─── Panel Events ──────────────────────────────────────────────────

function bindPanelEvents() {
  document.getElementById('settings-close').addEventListener('click', () => {
    document.getElementById('settings-panel').classList.add('hidden');
  });
  document.getElementById('theme-editor-close').addEventListener('click', () => {
    document.getElementById('theme-editor-panel').classList.add('hidden');
  });
  document.addEventListener('click', (e) => {
    const exportMenu = document.getElementById('export-menu');
    if (!e.target.closest('#btn-export') && !e.target.closest('#export-menu')) {
      exportMenu.classList.add('hidden');
    }
  });
}

// ─── Divider Drag ──────────────────────────────────────────────

function bindDividerDrag() {
  const divider = document.getElementById('divider');
  const editorPane = document.getElementById('editor-pane');
  let isDragging = false;

  divider.addEventListener('mousedown', (e) => {
    isDragging = true;
    divider.classList.add('dragging');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const container = document.getElementById('split-mode');
    const rect = container.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const clamped = Math.max(0.2, Math.min(0.8, ratio));
    editorPane.style.width = `${clamped * 100}%`;
  });

  document.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      divider.classList.remove('dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
  });
}

// ─── File Operations ──────────────────────────────────────────

async function newFile() {
  setEditorContent('');
  currentFilePath = null;
  document.getElementById('file-name').textContent = '未命名';
}

async function openFile() {
  const result = await window.api.openFile();
  if (!result) return;
  currentFilePath = result.filePath;
  setEditorContent(result.content);
  document.getElementById('file-name').textContent = result.filePath.split(/[\\/]/).pop();
}

async function saveFile(saveAs = false) {
  const content = getEditorContent();
  if (!saveAs && currentFilePath) {
    currentFilePath = await window.api.saveFile(currentFilePath, content);
  } else {
    const filePath = await window.api.saveFile(null, content);
    if (filePath) {
      currentFilePath = filePath;
      document.getElementById('file-name').textContent = filePath.split(/[\\/]/).pop();
    }
  }
}

async function exportPDF() {
  const content = getEditorContent();
  const html = buildExportHTML(content);
  document.getElementById('export-menu').classList.add('hidden');
  const result = await window.api.exportPDF(html);
  if (result) console.log('PDF exported:', result);
}

async function exportHTML() {
  const content = getEditorContent();
  const html = buildExportHTML(content);
  document.getElementById('export-menu').classList.add('hidden');
  const result = await window.api.exportHTML(html);
  if (result) console.log('HTML exported:', result);
}

function buildExportHTML(mdText) {
  const rendered = renderMarkdown(mdText);
  const currentTheme = themeManager.getCurrentTheme();
  const themeType = currentTheme?.type || 'light';
  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme-type="${themeType}">
<head>
  <meta charset="UTF-8">
  <title>Markdown Export</title>
  <style>
    body { font-family: ${prefs.get('fontFamily')}; font-size: ${prefs.get('fontSize')}px; line-height: ${prefs.get('lineHeight')}; max-width: 980px; margin: 0 auto; padding: 45px; }
    code, pre { font-family: ${prefs.get('codeFontFamily')}; font-size: ${prefs.get('codeFontSize')}px; }
  </style>
  ${themeManager.getCurrentThemeCSS()}
  ${themeManager.getCurrentCodeThemeCSS()}
</head>
<body>
  <article class="markdown-body">${rendered}</article>
</body>
</html>`;
}

// ─── Mode ──────────────────────────────────────────────────────

function switchMode(mode) {
  modeController.switchTo(mode);
  updateModeButtons(mode);
  prefs.set('mode', mode);
  prefs.save();
  updateStatus();
}

function updateModeButtons(mode) {
  document.getElementById('btn-mode-split').classList.toggle('active', mode === 'split');
  document.getElementById('btn-mode-wysiwyg').classList.toggle('active', mode === 'wysiwyg');
  document.getElementById('status-mode').textContent = mode === 'split' ? '分栏模式' : '所见即所得';
}

// ─── Theme ──────────────────────────────────────────────────────

function populateThemeSelectors() {
  const themes = themeManager.getAllThemes();
  const codeThemes = themeManager.getCodeThemes();

  const mdSelect = document.getElementById('select-theme');
  mdSelect.innerHTML = '';
  const builtinGroup = document.createElement('optgroup');
  builtinGroup.label = '内置主题';
  const customGroup = document.createElement('optgroup');
  customGroup.label = '自定义主题';

  themes.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    if (t.isCustom) customGroup.appendChild(opt);
    else builtinGroup.appendChild(opt);
  });

  if (builtinGroup.childElementCount > 0) mdSelect.appendChild(builtinGroup);
  if (customGroup.childElementCount > 0) mdSelect.appendChild(customGroup);

  const codeSelect = document.getElementById('select-code-theme');
  codeSelect.innerHTML = '';
  codeThemes.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    codeSelect.appendChild(opt);
  });
}

function updateThemeSelectors(themeId, codeThemeId) {
  document.getElementById('select-theme').value = themeId;
  document.getElementById('select-code-theme').value = codeThemeId;
}

// ─── Panels ──────────────────────────────────────────────────────

function toggleSettings() {
  const panel = document.getElementById('settings-panel');
  panel.classList.toggle('hidden');
  document.getElementById('theme-editor-panel').classList.add('hidden');
  if (!panel.classList.contains('hidden')) {
    populateSettings();
  }
}

function toggleThemeEditor() {
  const panel = document.getElementById('theme-editor-panel');
  panel.classList.toggle('hidden');
  document.getElementById('settings-panel').classList.add('hidden');
  if (!panel.classList.contains('hidden')) {
    populateThemeEditor();
  }
}

function toggleExportMenu() {
  const menu = document.getElementById('export-menu');
  const btn = document.getElementById('btn-export');
  if (menu.classList.contains('hidden')) {
    const rect = btn.getBoundingClientRect();
    menu.style.top = `${rect.bottom + 4}px`;
    menu.style.right = `${window.innerWidth - rect.right}px`;
    menu.classList.remove('hidden');
  } else {
    menu.classList.add('hidden');
  }
}

// ─── Settings Panel ──────────────────────────────────────────────

function populateSettings() {
  const body = document.getElementById('settings-body');
  body.innerHTML = `
    <div class="settings-group">
      <h4>正文</h4>
      <div class="settings-row">
        <label>字号</label>
        <input type="range" id="set-font-size" min="12" max="32" step="1" value="${prefs.get('fontSize') || 16}">
        <span class="range-value" id="set-font-size-val">${prefs.get('fontSize') || 16}px</span>
      </div>
      <div class="settings-row">
        <label>行高</label>
        <input type="range" id="set-line-height" min="1.2" max="2.5" step="0.1" value="${prefs.get('lineHeight') || 1.6}">
        <span class="range-value" id="set-line-height-val">${prefs.get('lineHeight') || 1.6}</span>
      </div>
    </div>
    <div class="settings-group">
      <h4>代码块</h4>
      <div class="settings-row">
        <label>字号</label>
        <input type="range" id="set-code-font-size" min="10" max="24" step="1" value="${prefs.get('codeFontSize') || 14}">
        <span class="range-value" id="set-code-font-size-val">${prefs.get('codeFontSize') || 14}px</span>
      </div>
    </div>
    <div class="settings-group">
      <h4>编辑器</h4>
      <div class="settings-row">
        <label>字号</label>
        <input type="range" id="set-editor-font-size" min="12" max="24" step="1" value="${prefs.get('editorFontSize') || 15}">
        <span class="range-value" id="set-editor-font-size-val">${prefs.get('editorFontSize') || 15}px</span>
      </div>
    </div>
  `;

  // Bind range inputs
  bindRangeInput('set-font-size', 'set-font-size-val', 'fontSize', 'px');
  bindRangeInput('set-line-height', 'set-line-height-val', 'lineHeight', '');
  bindRangeInput('set-code-font-size', 'set-code-font-size-val', 'codeFontSize', 'px');
  bindRangeInput('set-editor-font-size', 'set-editor-font-size-val', 'editorFontSize', 'px');
}

function bindRangeInput(inputId, valId, prefKey, suffix) {
  const input = document.getElementById(inputId);
  const val = document.getElementById(valId);
  if (!input || !val) return;
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    val.textContent = v + suffix;
    prefs.set(prefKey, v);
    prefs.save();
    if (prefKey === 'editorFontSize') {
      // Update CM6 font size
      document.querySelectorAll('.cm-editor').forEach(el => {
        el.style.fontSize = v + 'px';
      });
    } else {
      fontManager.apply({
        fontFamily: prefs.get('fontFamily'),
        fontSize: prefs.get('fontSize'),
        lineHeight: prefs.get('lineHeight'),
        codeFontFamily: prefs.get('codeFontFamily'),
        codeFontSize: prefs.get('codeFontSize')
      });
    }
  });
}

// ─── Theme Editor Panel ──────────────────────────────────────────

function populateThemeEditor() {
  const body = document.getElementById('theme-editor-body');
  body.innerHTML = `
    <div class="theme-editor-group">
      <h4>基本信息</h4>
      <div class="settings-row">
        <label>主题名称</label>
        <input type="text" id="te-name" value="My Theme" style="width:160px;padding:4px 8px;border:1px solid var(--border-color);border-radius:4px;font-size:13px;background:var(--bg-primary);color:var(--text-primary);">
      </div>
      <div class="settings-row">
        <label>类型</label>
        <select id="te-type" style="width:160px;padding:4px 8px;border:1px solid var(--border-color);border-radius:4px;font-size:13px;">
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </div>
    </div>
    <div class="theme-editor-group">
      <h4>颜色</h4>
      ${makeColorRow('背景', 'te-c-bg', '#ffffff')}
      ${makeColorRow('文字', 'te-c-text', '#1f2328')}
      ${makeColorRow('标题', 'te-c-heading', '#1f2328')}
      ${makeColorRow('链接', 'te-c-link', '#0969da')}
      ${makeColorRow('代码背景', 'te-c-code-bg', '#f6f8fa')}
      ${makeColorRow('代码文字', 'te-c-code-text', '#1f2328')}
      ${makeColorRow('引用边框', 'te-c-quote-border', '#d0d7de')}
      ${makeColorRow('引用文字', 'te-c-quote-text', '#656d76')}
      ${makeColorRow('表格边框', 'te-c-table-border', '#d0d7de')}
      ${makeColorRow('斑马纹', 'te-c-table-stripe', '#f6f8fa')}
    </div>
    <div class="theme-editor-group">
      <h4>实时预览</h4>
      <div class="theme-preview" id="te-preview">
        <h3 style="margin-bottom:8px">标题预览</h3>
        <p>正文预览 <strong>粗体</strong> <em>斜体</em> <code>代码</code></p>
        <blockquote style="border-left:3px solid;margin:8px 0;padding-left:12px">引用文字预览</blockquote>
      </div>
    </div>
    <div class="theme-actions">
      <button class="primary" id="te-save">保存主题</button>
      <button id="te-export">导出 CSS</button>
      <button id="te-import">导入 CSS</button>
    </div>
  `;

  // Bind color inputs to live preview
  body.querySelectorAll('input[type="color"]').forEach(input => {
    input.addEventListener('input', updateThemePreview);
  });

  document.getElementById('te-save').addEventListener('click', saveCustomTheme);
  document.getElementById('te-export').addEventListener('click', exportCustomTheme);
  document.getElementById('te-import').addEventListener('click', importCustomTheme);
}

function makeColorRow(label, id, defaultValue) {
  return `<div class="color-row">
    <label>${label}</label>
    <input type="color" id="${id}" value="${defaultValue}">
    <span class="color-hex" id="${id}-hex">${defaultValue}</span>
  </div>`;
}

function updateThemePreview() {
  const preview = document.getElementById('te-preview');
  if (!preview) return;

  const bg = document.getElementById('te-c-bg').value;
  const text = document.getElementById('te-c-text').value;
  const heading = document.getElementById('te-c-heading').value;
  const link = document.getElementById('te-c-link').value;
  const codeBg = document.getElementById('te-c-code-bg').value;
  const codeText = document.getElementById('te-c-code-text').value;
  const quoteBorder = document.getElementById('te-c-quote-border').value;
  const quoteText = document.getElementById('te-c-quote-text').value;

  preview.style.background = bg;
  preview.style.color = text;
  preview.querySelectorAll('h3').forEach(el => el.style.color = heading);
  preview.querySelectorAll('a, [style*="link"]').forEach(el => el.style.color = link);
  preview.querySelectorAll('code').forEach(el => {
    el.style.background = codeBg;
    el.style.color = codeText;
  });
  preview.querySelectorAll('blockquote').forEach(el => {
    el.style.borderColor = quoteBorder;
    el.style.color = quoteText;
  });

  // Update hex displays
  document.querySelectorAll('.color-hex').forEach(el => {
    const input = document.getElementById(el.id.replace('-hex', ''));
    if (input) el.textContent = input.value;
  });
}

async function saveCustomTheme() {
  const name = document.getElementById('te-name').value || 'Custom Theme';
  const type = document.getElementById('te-type').value;
  const id = 'custom-' + Date.now();

  const themeData = {
    id,
    name,
    type,
    author: 'User',
    version: '1.0.0',
    isCustom: true,
    css: {
      markdown: `${id}/markdown.css`,
      code: 'atom-one-dark.css'
    },
    vars: {
      '--md-bg': document.getElementById('te-c-bg').value,
      '--md-text': document.getElementById('te-c-text').value,
      '--md-heading': document.getElementById('te-c-heading').value,
      '--md-link': document.getElementById('te-c-link').value,
      '--md-code-bg': document.getElementById('te-c-code-bg').value,
      '--md-code-text': document.getElementById('te-c-code-text').value,
      '--md-blockquote-border': document.getElementById('te-c-quote-border').value,
      '--md-blockquote-text': document.getElementById('te-c-quote-text').value,
      '--md-table-border': document.getElementById('te-c-table-border').value,
      '--md-table-stripe': document.getElementById('te-c-table-stripe').value
    }
  };

  await window.api.saveCustomTheme(themeData);
  await themeManager.loadAllThemes();
  populateThemeSelectors();
}

async function exportCustomTheme() {
  const vars = {};
  document.querySelectorAll('input[type="color"]').forEach(input => {
    if (input.id.startsWith('te-c-')) {
      vars[`--md-${input.id.replace('te-c-', '')}`] = input.value;
    }
  });

  let css = '/* Custom Theme */\n.markdown-body {\n';
  for (const [k, v] of Object.entries(vars)) {
    css += `  ${k}: ${v};\n`;
  }
  css += '}\n';

  const name = document.getElementById('te-name').value || 'custom-theme';
  await window.api.exportThemeCSS(css, name);
}

async function importCustomTheme() {
  const css = await window.api.importThemeCSS();
  if (!css) return;
  // Parse CSS and populate color inputs
  const colorMap = {
    '--md-bg': 'te-c-bg',
    '--md-text': 'te-c-text',
    '--md-heading': 'te-c-heading',
    '--md-link': 'te-c-link',
    '--md-code-bg': 'te-c-code-bg',
    '--md-code-text': 'te-c-code-text',
    '--md-blockquote-border': 'te-c-quote-border',
    '--md-blockquote-text': 'te-c-quote-text',
    '--md-table-border': 'te-c-table-border',
    '--md-table-stripe': 'te-c-table-stripe'
  };

  for (const [cssVar, inputId] of Object.entries(colorMap)) {
    const match = css.match(new RegExp(`${cssVar.replace('-', '\\-')}:\\s*([^;]+)`));
    if (match) {
      const el = document.getElementById(inputId);
      if (el) el.value = match[1].trim().startsWith('#') ? match[1].trim() : el.value;
    }
  }
  updateThemePreview();
}

// ─── Status ──────────────────────────────────────────────────────

function updateStatus() {
  const content = getEditorContent();
  const cursor = getEditorCursor();
  const words = content.length;

  document.getElementById('status-words').textContent = `${words} 字`;
  if (cursor) {
    document.getElementById('status-position').textContent = `行 ${cursor.line}, 列 ${cursor.col}`;
  }
}

// ─── Start ──────────────────────────────────────────────────────

init().catch(console.error);
