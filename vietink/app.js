import { createEditor, eraserSizes, paintBrushPreview } from './editor.js?v=0.11.0';

const icons = {
  new: '<path d="M12 19H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8l4 4v4m-5-8v5h5m0 5v7m-3.5-3.5h7"/>',
  fullscreen: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  exit: '<path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  undo: '<path d="M8 5 4 9l4 4m-4-4h10a5 5 0 0 1 0 10h-1"/>',
  redo: '<path d="m16 5 4 4-4 4m4-4H10a5 5 0 0 0 0 10h1"/>',
  pen: '<path d="m5 19 3-1 10-10-3-3L5 15l-1 5 1-1Zm9-13 3 3m-3-4 2-2 4 4-2 2M8 18l-3-3"/>',
  fountain: '<path d="m4 20 7.5-2 7-7-5.5-5.5-7 7L4 20Zm9-14.5 2.5-2.5L21 8.5 18.5 11M4 20l5.6-5.6"/><circle cx="11" cy="13" r="1.45"/>',
  pencil: '<path d="m4 20 1-5L16 4l4 4L9 19l-5 1Zm10-14 4 4M5 15l4 4m-2-2L16 8"/>',
  marker: '<path d="m3 19 4-1 2-2-3-3-2 2-1 4Zm3-6 9-9 5 5-9 9-5-5Zm7-7 5 5M3 21h9"/>',
  eraser: '<path d="m11 20-7-7a2 2 0 0 1 0-2.8l6.7-6.7a2 2 0 0 1 2.8 0l7 7a2 2 0 0 1 0 2.8l-6.7 6.7H11ZM8 7.5l8.5 8.5M12 20h8"/>',
  select: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="2.6 3"/><path d="m9 9 2.2 6 1.3-2.5L15 11 9 9Z"/>',
  shapes: '<path d="m7.5 4 4.5 7H3l4.5-7Z"/><rect x="3.5" y="14.5" width="6" height="6" rx=".75"/><circle cx="17.5" cy="15.5" r="4"/>',
  laser: '<path d="m5 19 4-4m6-6 4-4m-2 4V5m-8 12 4-4m-3 5 2-2"/><circle cx="6" cy="7" r="1.5"/><path d="M4 21h8"/>',
  hand: '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 1 1 3 0v7-5a1.5 1.5 0 1 1 3 0v6-3a1.5 1.5 0 1 1 3 0v7a5 5 0 0 1-5 5h-2a5 5 0 0 1-4-2L4 14a1.5 1.5 0 0 1 2-2l2 2v-2Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  paper: '<path d="M6 3h9l4 4v14H6zM9 10h7m-7 4h7m-7 4h7"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14m-7-7v14"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  line: '<path d="m5 19 14-14"/>', rect: '<rect x="4" y="6" width="16" height="12" rx="1.5"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8" ry="6"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M7 7l1 13h8l1-13M9 7V4h6v3"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  notebook: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 1 4 18.5zM12 3h5.5A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5H12"/>',
  move: '<path d="M12 3v18M3 12h18m-3-3 3 3-3 3M9 6l3-3 3 3m0 12-3 3-3-3"/>',
  duplicate: '<rect x="8" y="8" width="11" height="11" rx="1.5"/><path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H16"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="1.8"/><path d="m21 16-4.5-4.5L9 19"/>',
  page: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
  prev: '<path d="m14 6-6 6 6 6"/>',
  next: '<path d="m10 6 6 6-6 6"/>',
  pdf: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M9 13h6m-6 4h4"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

const $ = (id) => document.getElementById(id);

function bindTap(el, handler) {
  if (!el) return;
  const run = (event) => {
    if (el.disabled) return;
    handler(event);
  };
  // pointerdown responds immediately on phones; click alone is often swallowed
  // when a nearby canvas uses setPointerCapture / touch-action: none.
  el.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target !== el && !el.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    run(event);
  });
  el.addEventListener('click', (event) => {
    // Keyboard / accessibility activation
    if (event.detail === 0) run(event);
  });
}

/** Wire every toolbar/dock control via delegation so SVG hits still work. */
function wireChromeClicks() {
  const map = new Map();
  const register = (id, fn) => { const el = $(id); if (el) map.set(el, fn); };

  register('undo', () => editor.undo());
  register('redo', () => editor.redo());
  register('more-redo', () => { editor.redo(); closePanel(true); });
  register('zoom-out', () => editor.zoomBy(1 / 1.2));
  register('zoom-in', () => editor.zoomBy(1.2));
  register('zoom-fit', () => editor.fit());
  register('page-prev', () => editor.goToPage(state.pageIndex - 1));
  register('page-next', () => editor.goToPage(state.pageIndex + 1));
  register('page-add', () => editor.addPage(true));
  register('page-delete', () => {
    if (state.pageCount <= 1) return;
    if (confirm('Xóa trang hiện tại?')) editor.deletePage();
  });
  register('library-toggle', () => {
    if ($('library-panel').hidden) openLibrary();
    else closeLibrary();
  });
  register('doc-menu', () => {
    if ($('doc-sheet').hidden) openDocSheet();
    else closeDocSheet();
  });
  register('toolbar-collapse', () => {
    const ribbon = document.querySelector('.ribbon');
    const collapsed = ribbon.classList.toggle('toolbar-collapsed');
    $('toolbar-collapse').setAttribute('aria-pressed', collapsed ? 'true' : 'false');
  });
  register('new', () => editor.newNote(state?.notebookId));
  register('export-pdf', () => editor.exportPdf().catch(err => alert(err.message || String(err))));
  register('insert-image', () => $('image-input').click());
  register('import-pdf', () => $('pdf-input').click());
  register('fullscreen', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (_) {}
  });
  register('bg-adjust', () => activate('bg'));
  register('bg-stretch', () => activate('bg-stretch'));
  register('bg-reset', () => editor.setBackgroundTransform());
  register('bg-clear', () => {
    if (confirm('Gỡ nền PDF trang hiện tại?')) editor.clearBackground();
  });
  register('delete-selection', () => editor.deleteSelection());
  register('duplicate-selection', () => editor.duplicateSelection());
  register('doc-close', () => closeDocSheet());
  register('library-close', () => closeLibrary());

  const onChromePointer = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const btn = event.target.closest('button, [data-mode], [data-nib], [data-shape], [data-fill], [data-eraser-size], [data-color], [data-close-panel]');
    if (!btn) return;
    // Let range inputs / selects work normally
    if (event.target.closest('input, select, textarea, label.dash')) return;

    // Mode tools
    if (btn.hasAttribute('data-mode') || btn.id === 'pen') {
      event.preventDefault();
      event.stopPropagation();
      activate(btn.id === 'pen' ? nib : btn.dataset.mode);
      closePanel(true);
      return;
    }
    if (btn.hasAttribute('data-nib')) {
      event.preventDefault();
      event.stopPropagation();
      nib = btn.dataset.nib;
      activate(nib);
      savePreferences();
      return;
    }
    if (btn.hasAttribute('data-shape')) {
      event.preventDefault();
      event.stopPropagation();
      shape = btn.dataset.shape;
      if (btn.dataset.stroke) shapeStroke = btn.dataset.stroke;
      for (const cell of all('.shape-cell')) cell.setAttribute('aria-pressed', cell === btn);
      applyShapeStyle();
      activate(shape);
      return;
    }
    if (btn.hasAttribute('data-fill')) {
      event.preventDefault();
      event.stopPropagation();
      shapeFillMode = btn.dataset.fill;
      if (shapeFillMode === 'custom') {
        const input = $('shape-fill-color');
        input.hidden = false;
        input.click();
      }
      applyShapeStyle();
      if (Object.hasOwn(shapeNames, mode)) activate(shape);
      return;
    }
    if (btn.hasAttribute('data-eraser-size')) {
      event.preventDefault();
      event.stopPropagation();
      updateEraserSize(Number(btn.dataset.eraserSize));
      return;
    }
    if (btn.hasAttribute('data-color')) {
      event.preventDefault();
      event.stopPropagation();
      setColor(btn.dataset.color);
      return;
    }
    if (btn.hasAttribute('data-close-panel')) {
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
      return;
    }

    // Panel toggles
    if (btn.id === 'brush-options' || btn.id === 'eraser-options' || btn.id === 'shape-options' || btn.id === 'more-options') {
      event.preventDefault();
      event.stopPropagation();
      const panelId = btn.getAttribute('aria-controls');
      const panel = $(panelId);
      const wasOpen = openedPanel?.button === btn;
      closePanel();
      if (wasOpen) return;
      if (btn.id === 'brush-options') activate(nib);
      if (btn.id === 'eraser-options') activate('eraser');
      openedPanel = { button: btn, panel };
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      positionPanel();
      return;
    }

    const fn = map.get(btn);
    if (fn) {
      event.preventDefault();
      event.stopPropagation();
      fn(event);
    }
  };

  for (const root of [document.querySelector('.ribbon'), document.querySelector('.statusbar'), $('doc-sheet'), $('library-panel'), $('brush-panel'), $('eraser-panel'), $('shape-panel'), $('more-panel'), $('bg-strip'), $('selection-strip')]) {
    if (!root) continue;
    root.addEventListener('pointerdown', onChromePointer, true);
  }
  // Backdrop closes sheets
  const bd = $('sheet-backdrop');
  if (bd) {
    bd.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      closeDocSheet();
      closePanel();
      closeLibrary();
    });
  }
}


const all = (selector) => [...document.querySelectorAll(selector)];
for (const host of all('[data-icon]')) host.insertAdjacentHTML('afterbegin', icon(host.dataset.icon));

const nibNames = { pen: 'Bút bi', fountain: 'Bút mực', pencil: 'Bút chì', marker: 'Dạ quang' };
const shapeNames = {
  line: 'Đường thẳng', arrow: 'Mũi tên', double_arrow: 'Hai mũi tên',
  circle: 'Hình tròn', ellipse: 'Hình elip', square: 'Hình vuông', rect: 'Hình chữ nhật',
  triangle: 'Tam giác', right_triangle: 'Tam giác vuông', diamond: 'Hình thoi',
  pentagon: 'Ngũ giác', hexagon: 'Lục giác', heptagon: 'Thất giác', octagon: 'Bát giác', star: 'Hình sao',
};
let shapeStroke = 'solid';
let shapeFillMode = 'none'; // none | pen | custom
let shapeFillColor = '#c7d7ea';

const colors = [
  ['#1e3a8a', 'Navy'], ['#186b5f', 'Xanh ngọc'], ['#276cc2', 'Xanh lam'],
  ['#8255b0', 'Tím'], ['#da5760', 'Đỏ hồng'], ['#f0b941', 'Vàng'],
  ['#111111', 'Đen'], ['#697884', 'Xám'],
  ['#a2aeb9', 'Bạc'], ['#ffffff', 'Trắng'], ['#24a1b9', 'Xanh lơ'],
  ['#78a64d', 'Xanh lá'], ['#e28046', 'Cam'], ['#c25592', 'Hồng'], ['#805f50', 'Nâu'],
];
const brushes = {
  pen: { color: colors[0][0], width: 3, dashed: false },
  fountain: { color: colors[2][0], width: 6, dashed: false },
  pencil: { color: '#697884', width: 2, dashed: false },
  marker: { color: '#f0b941', width: 6, dashed: false },
};
const preferenceKey = 'ink-study-tools-v1';
let mode = 'pen';
let nib = 'pen';
let eraserSize = eraserSizes.initial;
let shape = 'line';
let openedPanel = null;
let state;
const canvas = $('paper-canvas');
const eraserCursor = $('eraser-cursor');

try {
  const preferences = JSON.parse(localStorage.getItem(preferenceKey));
  if (Object.hasOwn(brushes, preferences?.nib)) nib = preferences.nib;
  if (Number.isFinite(preferences?.eraserSize)) {
    eraserSize = Math.min(eraserSizes.max, Math.max(eraserSizes.min, Math.round(preferences.eraserSize)));
  }
  for (const [kind, brush] of Object.entries(brushes)) {
    const saved = preferences?.brushes?.[kind];
    if (typeof saved?.color === 'string' && /^#[0-9a-f]{6}$/i.test(saved.color)) brush.color = saved.color;
    if (Number.isFinite(saved?.width)) brush.width = Math.min(20, Math.max(1, saved.width));
    if (typeof saved?.dashed === 'boolean') brush.dashed = saved.dashed;
  }
  if (Array.isArray(preferences?.recentColors)) {
    recentColors = preferences.recentColors.filter(color => /^#[0-9a-f]{6}$/i.test(color)).slice(0, 6);
  }
  if (typeof preferences?.palmRejection === 'boolean') palmRejection = preferences.palmRejection;
} catch {
  // The drawing tools are still usable when local storage is unavailable.
}

function savePreferences() {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({ nib, brushes, eraserSize, recentColors, palmRejection }));
  } catch {
    // A storage restriction should not prevent the user from drawing.
  }
}

function renderState(next) {
  state = next;
  if (document.activeElement !== $('title')) $('title').value = next.title;
  $('paper').value = next.paper;
  $('zoom-fit').title = `Vừa trang · đang ${Math.round(next.zoom * 100)}%`;
  $('zoom-fit').setAttribute('aria-label', $('zoom-fit').title);
  $('undo').disabled = !next.canUndo;
  $('redo').disabled = !next.canRedo;
  $('more-redo').disabled = !next.canRedo;
  $('selection-strip').hidden = next.selectedCount === 0;
  $('selection-count').textContent = `Đã chọn ${next.selectedCount} đối tượng`;
  if (next.selectedCount && mode !== 'select') activate('select');
  const pageLabel = $('page-label');
  if (pageLabel) pageLabel.textContent = `${next.pageIndex + 1} / ${next.pageCount}`;
  const prevBtn = $('page-prev');
  const nextBtn = $('page-next');
  if (prevBtn) prevBtn.disabled = next.pageIndex <= 0;
  if (nextBtn) nextBtn.disabled = next.pageIndex >= next.pageCount - 1;
  const delPage = $('page-delete');
  if (delPage) delPage.disabled = next.pageCount <= 1;
  const saveStatus = $('save-status');
  const message = next.saved
    ? 'Đã lưu'
    : next.saveError ? 'Chưa lưu được' : 'Đang lưu';
  saveStatus.title = message;
  saveStatus.setAttribute('aria-label', message);
  saveStatus.dataset.state = next.saveError ? 'error' : next.saved ? 'saved' : 'saving';
  if (next.library) renderLibraryTree(next.library);
  const bgStrip = $('bg-strip');
  const bgBtn = $('bg-adjust');
  if (bgStrip) bgStrip.hidden = !next.hasBackground;
  if (bgBtn) bgBtn.hidden = !next.hasBackground;
  const stretch = $('bg-stretch');
  if (stretch) stretch.setAttribute('aria-pressed', mode === 'bg-stretch');
}

const editor = createEditor(canvas, {
  onChange: renderState,
});

function activate(next) {
  if (next !== mode) eraserCursor.hidden = true;
  mode = next;
  canvas.dataset.tool = next;
  editor.setTool(next);
  editor.setBrush(brushes[nib]);
  for (const button of all('[data-mode]')) {
    const selected = button.id === 'pen'
      ? Object.hasOwn(brushes, next)
      : button.dataset.mode === next;
    button.setAttribute('aria-pressed', selected);
  }
  const shapeButton = $('shape-options');
  const shapeActive = Object.hasOwn(shapeNames, mode);
  shapeButton.setAttribute('aria-pressed', shapeActive);
  const shapeSvg = shapeButton.querySelector('svg');
  if (shapeSvg) shapeSvg.outerHTML = icon(shapeActive ? shape : 'shapes');
  const more = $('more-options');
  const actionIcon = mode === 'pan' ? 'hand' : mode === 'laser' ? 'laser' : 'more';
  const moreSvg = more?.querySelector('svg');
  if (moreSvg) moreSvg.outerHTML = icon(actionIcon);
  const moreLabel = more?.querySelector('span');
  if (moreLabel) moreLabel.textContent = mode === 'pan' ? 'Cuộn' : mode === 'laser' ? 'Laser' : 'Thêm';
  if (more) more.setAttribute('aria-pressed', actionIcon !== 'more');
  updateBrush();
  if (Object.hasOwn(shapeNames, next)) applyShapeStyle();
}

function updateBrush() {
  const brush = brushes[nib];
  const penButton = $('pen');
  const penSvg = penButton.querySelector('svg');
  if (penSvg) penSvg.outerHTML = icon(nib);
  penButton.title = `${nibNames[nib]} (B)`;
  penButton.setAttribute('aria-label', nibNames[nib]);
  penButton.style.setProperty('--brush-color', brush.color);
  const rgb = Number.parseInt(brush.color.slice(1), 16);
  const brightness = 0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255);
  penButton.toggleAttribute('data-light-ink', brightness > 173);
  $('pen-label').textContent = nibNames[nib];
  $('stroke-width').value = brush.width;
  $('stroke-size').value = `${brush.width} px`;
  $('dashed').checked = brush.dashed;
  paintBrushPreview($('preview-stroke'), { ...brush, type: nib, w: brush.width });
  colorInput.value = brush.color;
  for (const button of all('[data-color]')) {
    button.setAttribute('aria-pressed', button.dataset.color === brush.color);
  }
  for (const button of all('[data-nib]')) button.setAttribute('aria-pressed', button.dataset.nib === nib);
  for (const button of all('[data-shape]')) button.setAttribute('aria-pressed', button.dataset.shape === shape);
}

function setColor(color) {
  brushes[nib].color = color;
  activate(Object.hasOwn(shapeNames, mode) ? mode : nib);
  savePreferences();
}

function addSwatches(container, palette) {
  for (const [color, label] of palette) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.style.setProperty('--ink', color);
    button.dataset.color = color;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.onclick = () => setColor(color);
    container.append(button);
  }
}

addSwatches($('quick-colors'), colors.slice(0, 5));
addSwatches($('swatches'), colors);
renderRecent();
const custom = document.createElement('label');
custom.className = 'swatch custom-swatch';
custom.style.setProperty('--ink', 'conic-gradient(#ef606e, #ffc652, #56c759, #3b81e0, #ae65d0, #ef606e)');
custom.title = 'Màu tùy chỉnh';
const colorInput = document.createElement('input');
colorInput.type = 'color';
colorInput.setAttribute('aria-label', 'Màu tùy chỉnh');
colorInput.oninput = () => setColor(colorInput.value);
custom.append(colorInput);
$('swatches').append(custom);

function closePanel(restoreFocus = false) {
  if (!openedPanel) return;
  const { button, panel } = openedPanel;
  panel.hidden = true;
  button.setAttribute('aria-expanded', 'false');
  if (restoreFocus) button.focus();
  openedPanel = null;
  document.body.classList.remove('sheet-open');
  const backdrop = $('sheet-backdrop');
  if (backdrop) backdrop.hidden = true;
}

function positionPanel() {
  if (!openedPanel) return;
  const { button, panel } = openedPanel;
  const narrow = window.innerWidth < 720;
  document.body.classList.toggle('sheet-open', narrow);
  const bd3 = $('sheet-backdrop'); if (bd3) { bd3.hidden = !narrow; bd3.style.pointerEvents = narrow ? 'auto' : 'none'; }
  if (narrow) {
    panel.style.left = '0';
    panel.style.right = '0';
    panel.style.top = 'auto';
    panel.style.bottom = '0';
    panel.style.width = '100%';
    panel.style.setProperty('--panel-height', '40dvh');
    return;
  }
  const rect = button.getBoundingClientRect();
  const anchor = button.closest('.split-tool')?.getBoundingClientRect() ?? rect;
  const left = anchor.left + (anchor.width - panel.offsetWidth) / 2;
  const top = rect.bottom + 8;
  panel.style.left = `${Math.max(8, Math.min(left, innerWidth - panel.offsetWidth - 8))}px`;
  panel.style.right = 'auto';
  panel.style.width = '';
  if (button.hasAttribute('data-panel-up')) {
    panel.style.top = 'auto';
    panel.style.bottom = `${Math.max(8, innerHeight - rect.top + 8)}px`;
    panel.style.setProperty('--panel-height', `calc(${Math.max(120, rect.top - 16)}px)`);
  } else {
    panel.style.bottom = 'auto';
    panel.style.top = `${top}px`;
    panel.style.setProperty('--panel-height', `calc(100dvh - ${top + 8}px - env(safe-area-inset-bottom))`);
  }
}

for (const [buttonId, panelId, activateTool] of [
  ['brush-options', 'brush-panel', () => activate(nib)],
  ['eraser-options', 'eraser-panel', () => activate('eraser')],
  ['shape-options', 'shape-panel'],
  ['more-options', 'more-panel'],
]) {
  const button = $(buttonId);
  const panel = $(panelId);
  bindTap(button, () => {
    const wasOpen = openedPanel?.button === button;
    closePanel();
    if (wasOpen) return;
    activateTool?.();
    openedPanel = { button, panel };
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    positionPanel();
    panel.tabIndex = -1;
    try { panel.focus({ preventScroll: true }); } catch (_) {}
  });
}
for (const button of all('[data-close-panel]')) button.onclick = () => closePanel(true);
document.addEventListener('pointerdown', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  // Never treat toolbar / dock presses as "outside"
  if (target.closest('.ribbon, .statusbar, .doc-sheet, .library-panel, .panel')) return;
  if (openedPanel && !openedPanel.panel.contains(target) && !openedPanel.button.contains(target)) closePanel();
}, true);
window.addEventListener('resize', positionPanel);
document.querySelector('.ribbon').addEventListener('scroll', positionPanel);

for (const button of all('[data-mode]')) {
  bindTap(button, () => {
    activate(button.id === 'pen' ? nib : button.dataset.mode);
    closePanel(true);
  });
}
for (const button of all('[data-nib]')) {
  button.onclick = () => {
    nib = button.dataset.nib;
    activate(nib);
    savePreferences();
  };
}
for (const button of all('[data-shape]')) {
  button.onclick = () => {
    shape = button.dataset.shape;
    if (button.dataset.stroke) shapeStroke = button.dataset.stroke;
    for (const cell of all('.shape-cell')) {
      cell.setAttribute('aria-pressed', cell === button);
    }
    applyShapeStyle();
    activate(shape);
  };
}

function currentShapeFill() {
  if (shapeFillMode === 'pen') return brushes[nib].color;
  if (shapeFillMode === 'custom') return shapeFillColor;
  return null;
}

function applyShapeStyle() {
  const fill = currentShapeFill();
  editor.setBrush({
    ...brushes[nib],
    dashed: shapeStroke === 'dashed',
    strokeStyle: shapeStroke,
    shapeFill: fill,
  });
  for (const chip of all('[data-fill]')) {
    chip.setAttribute('aria-pressed', chip.dataset.fill === shapeFillMode);
  }
}

for (const chip of all('[data-fill]')) {
  chip.onclick = () => {
    shapeFillMode = chip.dataset.fill;
    if (shapeFillMode === 'custom') {
      const input = $('shape-fill-color');
      input.hidden = false;
      input.click();
    }
    applyShapeStyle();
    if (Object.hasOwn(shapeNames, mode)) activate(shape);
  };
}
$('shape-fill-color').oninput = (event) => {
  shapeFillColor = event.target.value;
  shapeFillMode = 'custom';
  applyShapeStyle();
  if (Object.hasOwn(shapeNames, mode)) activate(shape);
};

$('stroke-width').oninput = (event) => {
  brushes[nib].width = Number(event.target.value);
  activate(nib);
  savePreferences();
};
$('dashed').onchange = (event) => {
  brushes[nib].dashed = event.target.checked;
  activate(nib);
  savePreferences();
};

function updateEraserSize(size) {
  eraserSize = size;
  editor.setEraserSize(size);
  canvas.parentElement.style.setProperty('--eraser-size', `${size}px`);
  $('eraser-panel').style.setProperty('--eraser-size', `${size}px`);
  $('eraser-width').value = size;
  $('eraser-size').value = `${size} px`;
  for (const button of all('[data-eraser-size]')) {
    button.setAttribute('aria-pressed', Number(button.dataset.eraserSize) === size);
  }
}

const eraserSlider = $('eraser-width');
eraserSlider.min = eraserSizes.min;
eraserSlider.max = eraserSizes.max;
eraserSlider.oninput = () => {
  updateEraserSize(eraserSlider.valueAsNumber);
  savePreferences();
};
for (const button of all('[data-eraser-size]')) {
  button.onclick = () => {
    updateEraserSize(Number(button.dataset.eraserSize));
    savePreferences();
  };
}
updateEraserSize(eraserSize);

function moveEraserCursor(event) {
  const invertedPen = event.pointerType === 'pen' && (event.buttons & 32) !== 0;
  eraserCursor.hidden = mode !== 'eraser' && !invertedPen;
  if (eraserCursor.hidden) return;
  const half = eraserSize / 2;
  eraserCursor.style.transform = `translate3d(${event.offsetX - half}px, ${event.offsetY - half}px, 0)`;
}
for (const name of ['pointerdown', 'pointermove']) {
  canvas.addEventListener(name, moveEraserCursor);
}
for (const name of ['pointerleave', 'pointercancel']) {
  canvas.addEventListener(name, () => { eraserCursor.hidden = true; });
}
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerType !== 'mouse') eraserCursor.hidden = true;
});

bindTap($('undo'), () => editor.undo());
bindTap($('redo'), () => editor.redo());
$('more-redo').onclick = () => {
  editor.redo();
  closePanel(true);
};
$('paper').onchange = () => editor.setPaper($('paper').value);
$('title').oninput = () => editor.setTitle($('title').value);
$('title').onblur = () => { $('title').value = state.title; };
$('title').onkeydown = (event) => { if (event.key === 'Enter') event.target.blur(); };
$('new').onclick = () => {
  editor.newNote(state?.notebookId);
};
$('export-pdf').onclick = () => {
  editor.exportPdf().catch(err => alert(err.message || String(err)));
};
$('delete-selection').onclick = () => editor.deleteSelection();
$('duplicate-selection').onclick = () => editor.duplicateSelection();
$('page-prev').onclick = () => editor.goToPage(state.pageIndex - 1);
$('page-next').onclick = () => editor.goToPage(state.pageIndex + 1);
$('page-add').onclick = () => editor.addPage(true);
$('page-delete').onclick = () => {
  if (state.pageCount <= 1) return;
  if (confirm('Xóa trang hiện tại?')) editor.deletePage();
};
$('insert-image').onclick = () => $('image-input').click();
$('image-input').onchange = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    await editor.insertImageFile(file);
    activate('select');
  } catch (err) {
    alert(err.message || String(err));
  }
};
$('zoom-out').onclick = () => editor.zoomBy(1 / 1.2);
$('zoom-in').onclick = () => editor.zoomBy(1.2);
bindTap($('zoom-fit'), () => editor.fit());
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('fullscreen').focus();
  }
};
document.addEventListener('fullscreenchange', () => {
  const full = Boolean(document.fullscreenElement);
  const button = $('fullscreen');
  button.innerHTML = icon(full ? 'exit' : 'fullscreen');
  button.title = full ? 'Thoát toàn màn hình' : 'Toàn màn hình';
  button.setAttribute('aria-label', button.title);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!$('library-panel').hidden) {
      closeLibrary();
      $('library-toggle').focus();
      return;
    }
    if (openedPanel) closePanel(true);
    else editor.clearSelection();
    return;
  }
  if (event.target.matches('input, textarea, select, [contenteditable]')) return;
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key === 'z' || key === 'y') {
      event.preventDefault();
      if (event.shiftKey || key === 'y') editor.redo();
      else editor.undo();
    }
    if (key === 'd') {
      event.preventDefault();
      editor.duplicateSelection();
    }
    return;
  }
  if (event.altKey) return;
  if (key === 'delete' || key === 'backspace') editor.deleteSelection();
  if (key === 'b') activate(nib);
  if (key === 'e') activate('eraser');
  if (key === 'v') activate('select');
});


function formatUpdated(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleString('vi-VN', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function renderLibraryTree(library) {
  const tree = $('library-tree');
  if (!tree || !library) return;
  tree.textContent = '';
  for (const notebook of library.notebooks) {
    const block = document.createElement('section');
    block.className = 'notebook-block';
    block.dataset.notebookId = notebook.id;

    const head = document.createElement('div');
    head.className = 'notebook-head';
    const nameInput = document.createElement('input');
    nameInput.className = 'notebook-name';
    nameInput.value = notebook.name;
    nameInput.title = 'Đổi tên sổ';
    nameInput.setAttribute('aria-label', 'Tên sổ tay');
    nameInput.onchange = () => {
      if (!editor.renameNotebook(notebook.id, nameInput.value)) nameInput.value = notebook.name;
    };
    const delNb = document.createElement('button');
    delNb.type = 'button';
    delNb.className = 'tool icon-only notebook-delete';
    delNb.title = 'Xóa sổ (cần còn sổ khác và ghi chú)';
    delNb.setAttribute('aria-label', 'Xóa sổ');
    delNb.innerHTML = icon('trash');
    delNb.onclick = () => {
      if (!confirm(`Xóa sổ "${notebook.name}" và mọi ghi chú trong sổ?`)) return;
      if (!editor.deleteNotebook(notebook.id)) alert('Không xóa được. Cần còn ít nhất một sổ và một ghi chú.');
    };
    head.append(nameInput, delNb);

    const list = document.createElement('div');
    list.className = 'notebook-notes';
    const notes = library.notes.filter(n => n.notebookId === notebook.id);
    if (!notes.length) {
      const empty = document.createElement('div');
      empty.className = 'note-item-meta';
      empty.style.padding = '.45rem';
      empty.textContent = 'Chưa có ghi chú';
      list.append(empty);
    }
    for (const note of notes) {
      const row = document.createElement('div');
      row.className = 'note-item';
      row.setAttribute('role', 'treeitem');
      if (note.active) row.setAttribute('aria-current', 'page');
      const body = document.createElement('button');
      body.type = 'button';
      body.className = 'note-item-body';
      body.style.cssText = 'border:0;background:transparent;text-align:left;width:100%;padding:0;cursor:pointer;color:inherit';
      body.innerHTML = `<span class="note-item-title"></span><span class="note-item-meta"></span>`;
      body.querySelector('.note-item-title').textContent = note.title || 'Không tiêu đề';
      body.querySelector('.note-item-meta').textContent = `${note.pageCount || 1} trang · ${formatUpdated(note.updatedAt)}`;
      body.onclick = () => {
        editor.openNote(note.id);
        closeLibrary();
      };
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'tool icon-only note-delete';
      del.title = 'Xóa ghi chú';
      del.setAttribute('aria-label', 'Xóa ghi chú');
      del.innerHTML = icon('trash');
      del.onclick = (event) => {
        event.stopPropagation();
        if (!confirm(`Xóa ghi chú "${note.title}"?`)) return;
        if (!editor.deleteNote(note.id)) alert('Cần giữ lại ít nhất một ghi chú.');
      };
      row.append(body, del);
      list.append(row);
    }

    block.append(head, list);
    tree.append(block);
  }
}

function openLibrary() {
  closePanel();
  $('library-panel').hidden = false;
  $('library-toggle').setAttribute('aria-expanded', 'true');
  if (!$('library-backdrop')) {
    const backdrop = document.createElement('button');
    backdrop.id = 'library-backdrop';
    backdrop.className = 'library-backdrop';
    backdrop.type = 'button';
    backdrop.setAttribute('aria-label', 'Đóng sổ tay');
    backdrop.onclick = closeLibrary;
    document.body.append(backdrop);
  }
  $('library-backdrop').hidden = false;
}

function closeLibrary() {
  $('library-panel').hidden = true;
  $('library-toggle').setAttribute('aria-expanded', 'false');
  const backdrop = $('library-backdrop');
  if (backdrop) backdrop.hidden = true;
}

bindTap($('library-toggle'), () => {
  if ($('library-panel').hidden) openLibrary();
  else closeLibrary();
});
$('library-close').onclick = closeLibrary;
$('notebook-add').onclick = () => {
  const name = prompt('Tên sổ tay mới', 'Sổ mới');
  if (name === null) return;
  editor.createNotebook(name);
};
$('note-add').onclick = () => {
  const notebookId = state?.notebookId;
  editor.newNote(notebookId);
};


$('import-pdf').onclick = () => $('pdf-input').click();
$('pdf-input').onchange = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const result = await editor.importPdfFile(file);
    activate('bg-stretch');
    alert('Đã nạp PDF. Bấm Chèn dòng, đặt chuột hoặc tay vào chỗ cần tách rồi kéo xuống.');
  } catch (err) {
    alert(err.message || String(err));
  }
};
$('bg-adjust').onclick = () => activate('bg');
$('bg-stretch').onclick = () => activate('bg-stretch');
$('bg-reset').onclick = () => editor.setBackgroundTransform();
$('bg-clear').onclick = () => {
  if (confirm('Gỡ nền PDF trang hiện tại?')) editor.clearBackground();
};

function openDocSheet() {
  closePanel();
  closeLibrary();
  $('doc-sheet').hidden = false;
  const bd = $('sheet-backdrop'); if (bd) { bd.hidden = false; bd.style.pointerEvents = 'auto'; }
  $('doc-menu').setAttribute('aria-expanded', 'true');
}
function closeDocSheet() {
  $('doc-sheet').hidden = true;
  const bd2 = $('sheet-backdrop'); if (bd2) { bd2.hidden = true; bd2.style.pointerEvents = 'none'; }
  $('doc-menu').setAttribute('aria-expanded', 'false');
}
bindTap($('doc-menu'), () => {
  if ($('doc-sheet').hidden) openDocSheet();
  else closeDocSheet();
});
$('doc-close').onclick = closeDocSheet;
$('sheet-backdrop').onclick = () => {
  closeDocSheet();
  closePanel();
  closeLibrary();
};

$('toolbar-collapse').onclick = () => {
  const ribbon = document.querySelector('.ribbon');
  const collapsed = ribbon.classList.toggle('toolbar-collapsed');
  $('toolbar-collapse').setAttribute('aria-pressed', collapsed ? 'true' : 'false');
};

const palm = $('palm-reject');
if (palm) {
  palm.onchange = () => {
    try { editor.setPalmRejection?.(palm.checked); } catch (_) {}
    canvas.dataset.palm = palm.checked ? '1' : '0';
  };
}


// Ensure no leftover overlay blocks taps after load / bfcache
function forceChromeInteractive() {
  for (const id of ['sheet-backdrop', 'library-backdrop', 'doc-sheet', 'library-panel', 'brush-panel', 'eraser-panel', 'shape-panel', 'more-panel', 'selection-strip', 'bg-strip']) {
    const el = $(id);
    if (el) {
      el.hidden = true;
      el.style.pointerEvents = 'none';
    }
  }
  document.body.classList.remove('sheet-open');
  if (eraserCursor) {
    eraserCursor.hidden = true;
    eraserCursor.style.width = '';
    eraserCursor.style.height = '';
    eraserCursor.style.transform = '';
  }
  document.querySelectorAll('.tool[aria-expanded="true"]').forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
  openedPanel = null;
  // Restore chrome hit-testing
  for (const sel of ['.ribbon', '.statusbar', '.toolbar', '.view-actions']) {
    document.querySelectorAll(sel).forEach((node) => {
      node.style.pointerEvents = 'auto';
      node.style.zIndex = '100';
    });
  }
}
forceChromeInteractive();
window.addEventListener('pageshow', forceChromeInteractive);
wireChromeClicks();

activate(nib);
renderState(editor.getState());
