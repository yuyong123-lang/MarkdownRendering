import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, dropCursor, highlightActiveLine, rectangularSelection, crosshairCursor } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { oneDark } from '@codemirror/theme-one-dark';
import { defaultHighlightStyle, syntaxHighlighting, indentOnInput, bracketMatching, foldGutter, foldKeymap } from '@codemirror/language';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { lintKeymap } from '@codemirror/lint';

const basicSetup = [
  lineNumbers(),
  highlightActiveLineGutter(),
  highlightSpecialChars(),
  history(),
  foldGutter(),
  drawSelection(),
  dropCursor(),
  EditorState.allowMultipleSelections.of(true),
  indentOnInput(),
  syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
  bracketMatching(),
  closeBrackets(),
  autocompletion(),
  rectangularSelection(),
  crosshairCursor(),
  highlightActiveLine(),
  highlightSelectionMatches(),
  keymap.of([
    ...closeBracketsKeymap,
    ...defaultKeymap,
    ...searchKeymap,
    ...historyKeymap,
    ...foldKeymap,
    ...completionKeymap,
    ...lintKeymap
  ])
];

let splitEditor = null;
let wysiwygEditor = null;
let changeCallback = null;

export function initEditor(splitContainer, wysiwygContainer, opts = {}) {
  const { fontSize = 15, showLineNumbers = true, wordWrap = true, theme = 'light' } = opts;

  const baseExtensions = [
    ...basicSetup,
    markdown({ base: markdownLanguage, codeLanguages: languages }),
    EditorView.lineWrapping,
    EditorView.theme({
      '&': { height: '100%', fontSize: `${fontSize}px` },
      '.cm-scroller': { overflow: 'auto' },
      '&.cm-focused': { outline: 'none' }
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged && changeCallback) {
        changeCallback();
      }
    })
  ];

  // Split mode editor
  splitEditor = new EditorView({
    state: EditorState.create({
      doc: getInitialContent(),
      extensions: baseExtensions
    }),
    parent: splitContainer
  });

  // WYSIWYG mode editor (separate instance, same content synced)
  wysiwygEditor = new EditorView({
    state: EditorState.create({
      doc: '',
      extensions: baseExtensions
    }),
    parent: wysiwygContainer
  });
}

function getInitialContent() {
  return `# Markdown Renderer

欢迎使用 Markdown 渲染器！

## 功能

- **左右分栏模式**：左侧编辑，右侧实时预览
- **所见即所得模式**：类 Typora 的混合编辑体验
- **主题切换**：内置多套主题，支持自定义
- **字体设置**：调整字号、行高、字体

## 代码示例

\`\`\`javascript
function hello(name) {
  console.log(\`Hello, \${name}!\`);
}
\`\`\`

## 表格

| 功能 | 状态 |
|------|------|
| 分栏模式 | ✓ |
| WYSIWYG | ✓ |
| 主题系统 | ✓ |
| 导出 | ✓ |

> 这是一个引用示例

---

**粗体** *斜体* ~~删除线~~ \`行内代码\`

[链接示例](https://example.com)

![图片](https://via.placeholder.com/150)
`;
}

export function getEditorContent() {
  const active = getActiveEditor();
  return active ? active.state.doc.toString() : '';
}

export function setEditorContent(content) {
  if (splitEditor) {
    splitEditor.dispatch({
      changes: { from: 0, to: splitEditor.state.doc.length, insert: content }
    });
  }
  if (wysiwygEditor) {
    wysiwygEditor.dispatch({
      changes: { from: 0, to: wysiwygEditor.state.doc.length, insert: content }
    });
  }
}

export function onEditorChange(callback) {
  changeCallback = callback;
}

export function getEditorCursor() {
  const editor = getActiveEditor();
  if (!editor) return null;
  const pos = editor.state.selection.main.head;
  const line = editor.state.doc.lineAt(pos);
  return { line: line.number, col: pos - line.from + 1 };
}

export function getActiveEditor() {
  const splitMode = document.getElementById('split-mode');
  if (splitMode && !splitMode.classList.contains('hidden')) {
    return splitEditor;
  }
  return wysiwygEditor;
}

export function syncContentToWysiwyg() {
  if (splitEditor && wysiwygEditor) {
    const content = splitEditor.state.doc.toString();
    wysiwygEditor.dispatch({
      changes: { from: 0, to: wysiwygEditor.state.doc.length, insert: content }
    });
  }
}

export function syncContentToSplit() {
  if (wysiwygEditor && splitEditor) {
    const content = wysiwygEditor.state.doc.toString();
    splitEditor.dispatch({
      changes: { from: 0, to: splitEditor.state.doc.length, insert: content }
    });
  }
}

export { splitEditor, wysiwygEditor };
