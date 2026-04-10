# Markdown Renderer

A modern desktop Markdown editor & renderer built with **Electron** + **Vite** + **CodeMirror 6** + **Pretext**.

## Features

- **Dual Editing Modes**
  - **Split Mode** — side-by-side CodeMirror editor and live preview
  - **WYSIWYG Mode** — what you see is what you get editing experience
- **Rich Theme System**
  - 5 built-in themes: GitHub Light / Dark, Solarized Light / Dark, Newsprint
  - 4 code highlight themes: GitHub, GitHub Dark, Atom One Dark, VS 2015
  - Custom theme editor — create, import, and export your own CSS themes
- **CodeMirror 6 Editor** — fast, extensible, with line numbers, word wrap, and more
- **Pretext Layout Engine** — high-quality typographic rendering for Markdown content
- **Export** — export documents to PDF or standalone HTML
- **File Operations** — create, open, save Markdown files with native dialogs
- **Preferences** — persistent settings for theme, font, line height, editor options
- **Keyboard Shortcuts** — full menu with accelerators (Ctrl+N/O/S, zoom, etc.)

## Screenshots

> _Screenshots coming soon_

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop Shell | Electron 33 |
| Build Tool | Vite 8 |
| Editor | CodeMirror 6 |
| Markdown Parser | marked 18 + marked-highlight |
| Code Highlighting | highlight.js 11 |
| Layout Engine | @chenglou/pretext |
| HTML Sanitization | DOMPurify 3 |
| Packaging | electron-builder (NSIS) |

## Project Structure

```
MarkdownRendering/
├── electron/               # Electron main process
│   ├── main.js             # Main process: window, IPC, menus
│   └── preload.js          # Context bridge API
├── src/
│   └── renderer/           # Renderer process (frontend)
│       ├── app.js          # Application entry point
│       ├── app.css         # Global styles
│       ├── editor/         # CodeMirror editor setup
│       ├── preview/        # Markdown preview & virtual scroll
│       ├── mode/           # Split / WYSIWYG mode controller
│       ├── theme/          # Theme manager & custom theme editor
│       ├── settings/       # Settings panel
│       └── utils/          # Preferences store & utilities
├── themes/                 # Built-in theme CSS files
│   ├── manifest.json       # Theme registry
│   ├── markdown/           # Markdown body themes (5)
│   └── code/               # Code block highlight themes (4)
├── assets/                 # App icons & media
├── index.html              # Main HTML entry
├── vite.config.js          # Vite configuration
└── package.json            # Dependencies & build scripts
```

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **npm** >= 9

### Install Dependencies

```bash
npm install
```

### Development (with hot reload)

```bash
npm run dev
```

This starts the Vite dev server on `http://localhost:3000` and launches Electron with live reload.

### Build for Production

```bash
# Build frontend only
npm run build

# Build & package as Windows installer (.exe)
npm run electron:build
```

The installer will be generated in the `release/` directory.

### Preview Production Build

```bash
npm run preview
```

Builds the frontend and launches Electron to test the production bundle locally.

## Usage

1. **Open a file** — click the folder icon or press `Ctrl+O`
2. **Edit** — use Split Mode for live preview or WYSIWYG Mode for direct editing
3. **Switch themes** — use the theme dropdowns in the toolbar
4. **Customize themes** — click the palette icon to open the theme editor
5. **Export** — click the export icon to save as PDF or HTML
6. **Settings** — click the gear icon to adjust fonts, sizes, and more

### Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+N` | New file |
| `Ctrl+O` | Open file |
| `Ctrl+S` | Save file |
| `Ctrl+Shift+S` | Save as... |
| `Ctrl+=` | Zoom in |
| `Ctrl+-` | Zoom out |
| `Ctrl+0` | Reset zoom |
| `F11` | Toggle fullscreen |

## Configuration

Preferences are stored in the user data directory:

- **Windows:** `%APPDATA%/markdown-renderer/preferences.json`
- **macOS:** `~/Library/Application Support/markdown-renderer/preferences.json`
- **Linux:** `~/.config/markdown-renderer/preferences.json`

Custom themes are saved alongside preferences in the `custom-themes/` subdirectory.

## Build Targets

The project is configured for multi-platform builds via electron-builder:

| Platform | Format | Command |
|---|---|---|
| Windows | NSIS installer (.exe) | `npm run electron:build` |
| macOS | DMG | _requires macOS host_ |
| Linux | AppImage | _requires Linux host_ |

## License

MIT
