import { prepare, layout } from '@chenglou/pretext';

/**
 * Virtual Scroll Manager for Markdown preview pane.
 * Uses Pretext to precompute block heights without DOM reflow,
 * then only renders blocks visible in the viewport.
 */
export class VirtualScrollManager {
  constructor(container) {
    this.container = container;
    this.blocks = [];         // { type, html, textContent, computedHeight, el }
    this.offsets = [];        // Cumulative offset for each block
    this.totalHeight = 0;
    this.viewportStart = 0;
    this.viewportEnd = 0;
    this.sentinel = null;     // Hidden element to set total scroll height
    this.contentEl = null;    // Container for visible block elements
    this.font = '16px sans-serif';
    this.lineHeight = 25.6;   // 16px * 1.6
    this.containerWidth = 800;
    this._onScroll = this._onScroll.bind(this);
  }

  init() {
    // Create structure: sentinel (sets scroll height) + content (holds visible blocks)
    this.sentinel = document.createElement('div');
    this.sentinel.style.cssText = 'width:1px;height:1px;visibility:hidden;position:absolute;';

    this.contentEl = document.createElement('div');
    this.contentEl.style.cssText = 'position:relative;';

    this.container.style.position = 'relative';
    this.container.style.overflow = 'auto';
    this.container.innerHTML = '';
    this.container.appendChild(this.sentinel);
    this.container.appendChild(this.contentEl);

    this.container.addEventListener('scroll', this._onScroll, { passive: true });
  }

  destroy() {
    this.container.removeEventListener('scroll', this._onScroll);
  }

  /**
   * Configure font and layout parameters.
   */
  configure({ fontSize = 16, fontFamily = 'sans-serif', lineHeight = 1.6, containerWidth }) {
    this.font = `${fontSize}px ${fontFamily}`;
    this.lineHeight = fontSize * lineHeight;
    if (containerWidth) this.containerWidth = containerWidth;
  }

  /**
   * Rebuild block list from rendered HTML.
   * Parses the HTML into blocks, computes heights with Pretext.
   */
  rebuild(htmlContent) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${htmlContent}</div>`, 'text/html');
    const children = doc.body.firstElementChild.children;

    this.blocks = [];
    let offset = 0;

    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      const block = {
        type: this._getBlockType(el),
        html: el.outerHTML,
        textContent: el.textContent,
        computedHeight: 0,
        tag: el.tagName.toLowerCase()
      };

      // Compute height
      block.computedHeight = this._computeHeight(block);
      this.blocks.push(block);

      this.offsets.push(offset);
      offset += block.computedHeight;
    }

    this.totalHeight = offset;

    // Set sentinel height to enable proper scrolling
    this.sentinel.style.height = `${this.totalHeight}px`;

    // Trigger initial render
    this._renderVisible();
  }

  _getBlockType(el) {
    const tag = el.tagName.toLowerCase();
    if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)) return 'heading';
    if (tag === 'pre') return 'code';
    if (tag === 'blockquote') return 'blockquote';
    if (tag === 'table') return 'table';
    if (tag === 'hr') return 'hr';
    if (tag === 'ul' || tag === 'ol') return 'list';
    if (tag === 'img') return 'image';
    return 'text';
  }

  _computeHeight(block) {
    const padding = 16; // block margin/padding

    if (block.type === 'code') {
      const lineCount = (block.textContent.match(/\n/g) || []).length + 1;
      return lineCount * 20 + 32; // 20px code line height + 32px padding
    }

    if (block.type === 'heading') {
      const sizes = { h1: 2, h2: 1.5, h3: 1.25, h4: 1, h5: 0.875, h6: 0.85 };
      const scale = sizes[block.tag] || 1;
      return Math.round(16 * scale * 1.25) + 24 + 16;
    }

    if (block.type === 'hr') return 24;
    if (block.type === 'table') return 80;

    // For text blocks, use Pretext for accurate height calculation
    if (block.textContent && block.textContent.trim()) {
      try {
        const prepared = prepare(block.textContent, this.font);
        const { height } = layout(prepared, this.containerWidth - 48, this.lineHeight);
        return height + padding;
      } catch {
        // Fallback: estimate based on character count
        const charWidth = 8;
        const charsPerLine = Math.floor((this.containerWidth - 48) / charWidth);
        const lineCount = Math.ceil(block.textContent.length / charsPerLine) || 1;
        return lineCount * this.lineHeight + padding;
      }
    }

    return this.lineHeight + padding;
  }

  _onScroll() {
    this._renderVisible();
  }

  _renderVisible() {
    const scrollTop = this.container.scrollTop;
    const viewportHeight = this.container.clientHeight;
    const buffer = viewportHeight; // Render one extra screenful above and below

    const viewStart = Math.max(0, scrollTop - buffer);
    const viewEnd = scrollTop + viewportHeight + buffer;

    // Find visible range using binary search
    let startIdx = this._findBlockIndex(viewStart);
    let endIdx = this._findBlockIndex(viewEnd);

    // Clear and rebuild content
    this.contentEl.innerHTML = '';

    for (let i = startIdx; i <= endIdx && i < this.blocks.length; i++) {
      const block = this.blocks[i];
      const div = document.createElement('div');
      div.innerHTML = block.html;
      div.style.position = 'absolute';
      div.style.top = `${this.offsets[i]}px`;
      div.style.width = '100%';
      this.contentEl.appendChild(div);
    }
  }

  _findBlockIndex(scrollPos) {
    let lo = 0, hi = this.offsets.length - 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const blockEnd = this.offsets[mid] + (this.blocks[mid]?.computedHeight || 0);
      if (blockEnd < scrollPos) {
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return Math.max(0, Math.min(lo, this.blocks.length - 1));
  }
}
