const storageKey = 'vietink-trial-2026-v2';
const paperWidth = 900;
const paperKinds = new Set(['lines', 'grid', 'dots', 'blank']);
const shapeKinds = new Set([
  'line', 'arrow',
  'circle', 'ellipse', 'square', 'rect', 'parallelogram', 'diamond',
  'triangle', 'right_triangle',
  'cube', 'cylinder', 'sphere', 'tetrahedron', 'pyramid',
]);

const brushKinds = new Set(['pen', 'fountain', 'pencil', 'marker']);
const tools = new Set([...brushKinds, ...shapeKinds, 'eraser', 'select', 'laser', 'pan', 'bg', 'bg-stretch']);
const pointEpsilon = 1e-8;
export const eraserSizes = Object.freeze({ min: 6, max: 72, initial: 24 });

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const subtract = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const scale = (point, factor) => ({ x: point.x * factor, y: point.y * factor });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const length = point => Math.hypot(point.x, point.y);
const lerp = (a, b, t) => add(a, scale(subtract(b, a), t));

function blankPage(paper = 'lines') {
  return { paper, height: 3200, marks: [], bg: null };
}

function normalizeBg(bg) {
  if (!bg || typeof bg.src !== 'string') return null;
  const layers = Array.isArray(bg.layers)
    ? bg.layers.filter(l => l && typeof l.src === 'string').map(l => ({
        src: l.src,
        w: Number.isFinite(l.w) ? l.w : 0,
        h: Number.isFinite(l.h) ? l.h : 0,
      }))
    : null;
  return {
    src: bg.src,
    layers: layers && layers.length ? layers : undefined,
    x: Number.isFinite(bg.x) ? bg.x : 0,
    y: Number.isFinite(bg.y) ? bg.y : 0,
    scaleX: Number.isFinite(bg.scaleX) ? clamp(bg.scaleX, 0.15, 6) : (Number.isFinite(bg.scale) ? clamp(bg.scale, 0.15, 6) : 1),
    scaleY: Number.isFinite(bg.scaleY) ? clamp(bg.scaleY, 0.15, 8) : (Number.isFinite(bg.scale) ? clamp(bg.scale, 0.15, 8) : 1),
    w: Number.isFinite(bg.w) ? bg.w : 0,
    h: Number.isFinite(bg.h) ? bg.h : 0,
    gaps: Array.isArray(bg.gaps)
      ? bg.gaps.filter(g => Number.isFinite(g?.at) && Number.isFinite(g?.amount) && g.amount > 0)
        .map(g => ({ at: g.at, amount: g.amount }))
      : [],
  };
}


function blankNote() {
  return { title: 'Ghi chú mới', pages: [blankPage()], pageIndex: 0 };
}

function normalizeNote(doc) {
  if (!doc || typeof doc !== 'object') return blankNote();
  // Migrate single-page notes from v1
  if (Array.isArray(doc.marks) && !Array.isArray(doc.pages)) {
    return {
      title: typeof doc.title === 'string' ? doc.title : 'Ghi chú mới',
      pages: [{
        paper: paperKinds.has(doc.paper) ? doc.paper : 'lines',
        height: Number.isFinite(doc.height) ? Math.max(600, doc.height) : 3200,
        marks: Array.isArray(doc.marks) ? doc.marks : [],
      }],
      pageIndex: 0,
    };
  }
  const pages = Array.isArray(doc.pages) && doc.pages.length
    ? doc.pages.map(p => ({
        paper: paperKinds.has(p?.paper) ? p.paper : 'lines',
        height: Number.isFinite(p?.height) ? Math.max(600, p.height) : 3200,
        marks: Array.isArray(p?.marks) ? p.marks : [],
        bg: normalizeBg(p?.bg),
      }))
    : [blankPage()];
  const pageIndex = clamp(Number.isFinite(doc.pageIndex) ? doc.pageIndex : 0, 0, pages.length - 1);
  return {
    title: typeof doc.title === 'string' ? doc.title : 'Ghi chú mới',
    pages,
    pageIndex,
  };
}


const libraryKey = 'vietink-library-v1';

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function serializePages(pages) {
  return pages.map(p => ({
    ...p,
    marks: p.marks.map((mark) => mark.type === 'fountain'
      ? { ...mark, type: 'pen', nib: 'fountain' }
      : mark),
  }));
}

function defaultLibrary() {
  const nbId = uid('nb');
  const noteId = uid('note');
  const now = Date.now();
  return {
    version: 1,
    notebooks: [{ id: nbId, name: 'Sổ chính', createdAt: now }],
    notes: [{
      id: noteId,
      notebookId: nbId,
      title: 'Ghi chú mới',
      pages: [blankPage()],
      pageIndex: 0,
      updatedAt: now,
    }],
    activeNoteId: noteId,
    cameras: {},
  };
}

function saveLibrary(lib) {
  localStorage.setItem(libraryKey, JSON.stringify(lib));
}

function sanitizeLibrary(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.notebooks) || !Array.isArray(raw.notes)) return null;
  const notebooks = raw.notebooks
    .filter(nb => nb && typeof nb.id === 'string' && typeof nb.name === 'string')
    .map(nb => ({ id: nb.id, name: nb.name || 'Sổ tay', createdAt: Number(nb.createdAt) || Date.now() }));
  if (!notebooks.length) return null;
  const notebookIds = new Set(notebooks.map(nb => nb.id));
  const notes = [];
  for (const item of raw.notes) {
    if (!item || typeof item.id !== 'string') continue;
    const normalized = normalizeNote(item);
    const notebookId = notebookIds.has(item.notebookId) ? item.notebookId : notebooks[0].id;
    notes.push({
      id: item.id,
      notebookId,
      title: normalized.title,
      pages: normalized.pages,
      pageIndex: normalized.pageIndex,
      updatedAt: Number(item.updatedAt) || Date.now(),
    });
  }
  if (!notes.length) {
    const noteId = uid('note');
    notes.push({
      id: noteId,
      notebookId: notebooks[0].id,
      title: 'Ghi chú mới',
      pages: [blankPage()],
      pageIndex: 0,
      updatedAt: Date.now(),
    });
  }
  let activeNoteId = typeof raw.activeNoteId === 'string' ? raw.activeNoteId : notes[0].id;
  if (!notes.some(n => n.id === activeNoteId)) activeNoteId = notes[0].id;
  const cameras = raw.cameras && typeof raw.cameras === 'object' ? raw.cameras : {};
  return { version: 1, notebooks, notes, activeNoteId, cameras };
}

function loadLibrary() {
  try {
    const parsed = JSON.parse(localStorage.getItem(libraryKey));
    const ok = sanitizeLibrary(parsed);
    if (ok) return ok;
  } catch {
  }
  const legacy = loadNote();
  const lib = defaultLibrary();
  if (legacy?.note) {
    const note = lib.notes[0];
    lib.notes[0] = {
      ...note,
      title: legacy.note.title,
      pages: legacy.note.pages,
      pageIndex: legacy.note.pageIndex,
      updatedAt: Date.now(),
    };
    if (legacy.camera) lib.cameras[note.id] = legacy.camera;
  }
  saveLibrary(lib);
  return lib;
}

function currentPage(note) {
  return note.pages[note.pageIndex];
}

function rectangle(a, b) {
  return {
    left: Math.min(a.x, b.x), right: Math.max(a.x, b.x),
    top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y),
  };
}

function inflate(rect, margin) {
  return {
    left: rect.left - margin, right: rect.right + margin,
    top: rect.top - margin, bottom: rect.bottom + margin,
  };
}

function overlaps(a, b) {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}

function contains(rect, point) {
  return overlaps(rect, rectangle(point, point));
}

function distanceToSegment(point, start, end) {
  const delta = subtract(end, start);
  const t = clamp(dot(subtract(point, start), delta) / (dot(delta, delta) || 1), 0, 1);
  return length(subtract(point, lerp(start, end, t)));
}

function ruleWidth(mark) {
  if (mark.type === 'image') return 0;
  return mark.w * (mark.type === 'marker' ? 3 : mark.type === 'pencil' ? 0.85 : 1);
}

function dashPattern(mark) {
  return [Math.max(4, mark.w * 3), Math.max(3, mark.w * 2)];
}

function inkLerp(a, b, t) {
  const point = lerp(a, b, t);
  if (a.weight !== undefined && b.weight !== undefined) {
    point.weight = a.weight + (b.weight - a.weight) * t;
  }
  return point;
}

function regularPolygon(center, rx, ry, sides, rotation = -Math.PI / 2) {
  return Array.from({ length: sides + 1 }, (_, i) => {
    const theta = rotation + (i / sides) * 2 * Math.PI;
    return { x: center.x + Math.cos(theta) * rx, y: center.y + Math.sin(theta) * ry };
  });
}

function starPolygon(center, rx, ry, points = 5) {
  const out = [];
  for (let i = 0; i < points * 2; i++) {
    const radiusScale = i % 2 === 0 ? 1 : 0.45;
    const theta = -Math.PI / 2 + (i / (points * 2)) * 2 * Math.PI;
    out.push({
      x: center.x + Math.cos(theta) * rx * radiusScale,
      y: center.y + Math.sin(theta) * ry * radiusScale,
    });
  }
  out.push(out[0]);
  return out;
}

function arrowHead(from, to, size = 14) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return [
    {
      x: to.x - size * Math.cos(angle - Math.PI / 6),
      y: to.y - size * Math.sin(angle - Math.PI / 6),
    },
    to,
    {
      x: to.x - size * Math.cos(angle + Math.PI / 6),
      y: to.y - size * Math.sin(angle + Math.PI / 6),
    },
  ];
}

function pointsForShape(mark) {
  const start = mark.pts[0];
  const end = mark.pts.at(-1);
  if (!start || !end) return [];
  const type = mark.type;
  if (type === 'line' || type === 'arrow' || type === 'double_arrow') {
    return [start, end];
  }
  let left = Math.min(start.x, end.x);
  let right = Math.max(start.x, end.x);
  let top = Math.min(start.y, end.y);
  let bottom = Math.max(start.y, end.y);
  if (type === 'square' || type === 'circle') {
    const side = Math.max(right - left, bottom - top);
    if (end.x < start.x) left = start.x - side;
    else right = start.x + side;
    if (end.y < start.y) top = start.y - side;
    else bottom = start.y + side;
  }
  const a = { x: left, y: top };
  const b = { x: right, y: top };
  const c = { x: right, y: bottom };
  const d = { x: left, y: bottom };
  const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const rx = (right - left) / 2;
  const ry = (bottom - top) / 2;
  if (type === 'rect' || type === 'square') return [a, b, c, d, a];
  if (type === 'parallelogram') {
    const skew = (right - left) * 0.28;
    return [
      { x: left + skew, y: top },
      { x: right, y: top },
      { x: right - skew, y: bottom },
      { x: left, y: bottom },
      { x: left + skew, y: top },
    ];
  }
  if (type === 'triangle') return [{ x: center.x, y: top }, c, d, { x: center.x, y: top }];
  if (type === 'right_triangle') return [a, c, d, a];
  if (type === 'diamond') {
    return [
      { x: center.x, y: top },
      { x: right, y: center.y },
      { x: center.x, y: bottom },
      { x: left, y: center.y },
      { x: center.x, y: top },
    ];
  }
  if (type === 'cube') {
    const dx = (right - left) * 0.28;
    const dy = (bottom - top) * 0.18;
    const f1 = { x: left, y: top + dy };
    const f2 = { x: right - dx, y: top + dy };
    const f3 = { x: right - dx, y: bottom };
    const f4 = { x: left, y: bottom };
    const b1 = { x: left + dx, y: top };
    const b2 = { x: right, y: top };
    const b3 = { x: right, y: bottom - dy };
    return [f1, f2, b2, b3, f3, f4, f1, b1, b2];
  }
  if (type === 'pyramid') {
    const apex = { x: center.x, y: top };
    const baseL = { x: left, y: bottom };
    const baseR = { x: right, y: bottom };
    const baseBack = { x: center.x + rx * 0.35, y: bottom - ry * 0.35 };
    return [apex, baseL, baseR, apex, baseBack];
  }
  if (type === 'tetrahedron') {
    const apex = { x: center.x, y: top };
    const p1 = { x: left, y: bottom };
    const p2 = { x: right, y: bottom };
    const p3 = { x: center.x, y: center.y + ry * 0.35 };
    return [apex, p1, p2, apex, p3];
  }
  if (type === 'cylinder') {
    const stepsC = 28;
    const topRing = Array.from({ length: stepsC + 1 }, (_, i) => {
      const t = i / stepsC * 2 * Math.PI;
      return { x: center.x + Math.cos(t) * rx, y: top + ry * 0.22 + Math.sin(t) * ry * 0.22 };
    });
    return [...topRing, { x: center.x + rx, y: bottom - ry * 0.22 }, { x: center.x - rx, y: bottom - ry * 0.22 }];
  }
  if (type === 'sphere') {
    const stepsS = clamp(Math.ceil(Math.PI * (rx + ry) / 5), 24, 120);
    return Array.from({ length: stepsS + 1 }, (_, i) => {
      const theta = i / stepsS * 2 * Math.PI;
      return { x: center.x + Math.cos(theta) * rx, y: center.y + Math.sin(theta) * ry };
    });
  }

  const steps = clamp(Math.ceil(Math.PI * (rx + ry) / 5), 24, 160);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const theta = i / steps * 2 * Math.PI;
    return { x: center.x + Math.cos(theta) * rx, y: center.y + Math.sin(theta) * ry };
  });
}

// Quadratic reconstruction softens pointer-message corners. Saving its sampled
// outline lets the eraser split a curve without rebuilding or warping the ends.

function edgesForSpatialShape(mark) {
  const start = mark.pts[0];
  const end = mark.pts.at(-1);
  if (!start || !end) return { solid: [], dashed: [] };
  const left = Math.min(start.x, end.x);
  const right = Math.max(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const bottom = Math.max(start.y, end.y);
  const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const rx = (right - left) / 2;
  const ry = (bottom - top) / 2;
  const type = mark.type;
  if (type === 'cube') {
    const dx = (right - left) * 0.28;
    const dy = (bottom - top) * 0.18;
    const f1 = { x: left, y: top + dy };
    const f2 = { x: right - dx, y: top + dy };
    const f3 = { x: right - dx, y: bottom };
    const f4 = { x: left, y: bottom };
    const b1 = { x: left + dx, y: top };
    const b2 = { x: right, y: top };
    const b3 = { x: right, y: bottom - dy };
    const b4 = { x: left + dx, y: bottom - dy };
    return {
      solid: [[f1,f2],[f2,f3],[f3,f4],[f4,f1],[f2,b2],[b2,b3],[b3,f3],[f1,b1],[b1,b2]],
      dashed: [[b1,b4],[b4,b3],[b4,f4]],
    };
  }
  if (type === 'pyramid') {
    const apex = { x: center.x, y: top };
    const baseL = { x: left, y: bottom };
    const baseR = { x: right, y: bottom };
    const baseBack = { x: center.x + rx * 0.35, y: bottom - ry * 0.35 };
    return {
      solid: [[apex,baseL],[apex,baseR],[baseL,baseR],[apex,baseBack],[baseR,baseBack]],
      dashed: [[baseL,baseBack]],
    };
  }
  if (type === 'tetrahedron') {
    const apex = { x: center.x, y: top };
    const p1 = { x: left, y: bottom };
    const p2 = { x: right, y: bottom };
    const p3 = { x: center.x, y: center.y + ry * 0.35 };
    return {
      solid: [[apex,p1],[apex,p2],[p1,p2],[apex,p3]],
      dashed: [[p1,p3],[p2,p3]],
    };
  }
  if (type === 'cylinder') {
    const steps = 32, solid = [], dashed = [];
    const topFront = [], topBack = [], botFront = [], botBack = [];
    for (let i = 0; i <= steps; i++) {
      const t = -Math.PI / 2 + (i / steps) * Math.PI;
      topFront.push({ x: center.x + Math.cos(t) * rx, y: top + ry * 0.22 + Math.sin(t) * ry * 0.22 });
      botFront.push({ x: center.x + Math.cos(t) * rx, y: bottom - ry * 0.22 + Math.sin(t) * ry * 0.22 });
    }
    for (let i = 0; i <= steps; i++) {
      const t = Math.PI / 2 + (i / steps) * Math.PI;
      topBack.push({ x: center.x + Math.cos(t) * rx, y: top + ry * 0.22 + Math.sin(t) * ry * 0.22 });
      botBack.push({ x: center.x + Math.cos(t) * rx, y: bottom - ry * 0.22 + Math.sin(t) * ry * 0.22 });
    }
    for (let i = 0; i < topFront.length - 1; i++) solid.push([topFront[i], topFront[i + 1]]);
    for (let i = 0; i < botFront.length - 1; i++) solid.push([botFront[i], botFront[i + 1]]);
    solid.push([topFront[0], botFront[0]], [topFront.at(-1), botFront.at(-1)]);
    for (let i = 0; i < topBack.length - 1; i++) dashed.push([topBack[i], topBack[i + 1]]);
    for (let i = 0; i < botBack.length - 1; i++) dashed.push([botBack[i], botBack[i + 1]]);
    return { solid, dashed };
  }
  if (type === 'sphere') {
    const steps = clamp(Math.ceil(Math.PI * (rx + ry) / 5), 24, 100);
    const solid = [], dashed = [], outer = [], eqFront = [], eqBack = [];
    for (let i = 0; i <= steps; i++) {
      const theta = i / steps * 2 * Math.PI;
      outer.push({ x: center.x + Math.cos(theta) * rx, y: center.y + Math.sin(theta) * ry });
    }
    for (let i = 0; i <= steps; i++) {
      const t = -Math.PI / 2 + (i / steps) * Math.PI;
      eqFront.push({ x: center.x + Math.cos(t) * rx, y: center.y + Math.sin(t) * ry * 0.35 });
    }
    for (let i = 0; i <= steps; i++) {
      const t = Math.PI / 2 + (i / steps) * Math.PI;
      eqBack.push({ x: center.x + Math.cos(t) * rx, y: center.y + Math.sin(t) * ry * 0.35 });
    }
    for (let i = 0; i < outer.length - 1; i++) solid.push([outer[i], outer[i + 1]]);
    for (let i = 0; i < eqFront.length - 1; i++) solid.push([eqFront[i], eqFront[i + 1]]);
    for (let i = 0; i < eqBack.length - 1; i++) dashed.push([eqBack[i], eqBack[i + 1]]);
    return { solid, dashed };
  }
  return { solid: [], dashed: [] };
}

function traceSmooth(points, curve, line, interpolate = lerp) {
  let last = points[0];
  for (let index = 1; index < points.length - 1; index++) {
    const control = points[index];
    const end = interpolate(control, points[index + 1], 0.5);
    curve(last, control, end);
    last = end;
  }
  line(last, points.at(-1));
}

function smoothPoints(points, interpolate = lerp) {
  if (points.length < 3) return points.slice();
  const result = [points[0]];
  traceSmooth(
    points,
    (start, control, end) => {
      const deviation = distanceToSegment(control, start, end);
      const steps = clamp(Math.ceil(Math.sqrt(deviation / 0.35)), 1, 20);
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        result.push(interpolate(
          interpolate(start, control, t),
          interpolate(control, end, t),
          t,
        ));
      }
    },
    (_, end) => result.push(end),
    interpolate,
  );
  return result;
}

// A slanted nib makes a wider mark across its edge than along it. Stylus
// pressure adds variation, and recording the width keeps erased pieces stable.
function fountainPoints(samples) {
  const weighted = samples.map((sample, index) => {
    const before = samples[Math.max(0, index - 1)];
    const after = samples[Math.min(samples.length - 1, index + 1)];
    const direction = subtract(after, before);
    const span = length(direction);
    const across = span > pointEpsilon
      ? Math.min(1, Math.abs(0.5 * direction.x + 0.866 * direction.y) / span)
      : 0.7;
    const pressure = sample.pressure ?? 0.72;
    return {
      x: sample.x,
      y: sample.y,
      weight: (0.25 + 0.75 * across) * (0.45 + 0.55 * pressure),
    };
  });
  return smoothPoints(weighted, inkLerp);
}

function addInkDisk(path, point, radius) {
  path.moveTo(point.x + radius, point.y);
  path.arc(point.x, point.y, radius, 0, 2 * Math.PI);
  path.closePath();
}

function fountainPath(points, mark) {
  const path = new Path2D();
  const radius = (point) => mark.w * (point.weight ?? 0.7) / 2;
  if (points.length === 1) {
    addInkDisk(path, points[0], radius(points[0]));
    return path;
  }
  const [dash, gap] = dashPattern(mark);
  const cycle = dash + gap;
  const position = mark.phase || 0;
  let phase = ((position % cycle) + cycle) % cycle;

  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    const delta = subtract(b, a);
    const span = length(delta);
    if (span < pointEpsilon) continue;
    const normal = { x: -delta.y / span, y: delta.x / span };
    let start = 0;
    while (start < span - pointEpsilon) {
      const painted = !mark.dashed || phase < dash - pointEpsilon;
      const remaining = painted ? dash - phase : cycle - phase;
      const end = mark.dashed ? Math.min(span, start + remaining) : span;
      if (painted) {
        const first = inkLerp(a, b, start / span);
        const last = inkLerp(a, b, end / span);
        const firstRadius = radius(first);
        const lastRadius = radius(last);
        path.moveTo(first.x + normal.x * firstRadius, first.y + normal.y * firstRadius);
        path.lineTo(first.x - normal.x * firstRadius, first.y - normal.y * firstRadius);
        path.lineTo(last.x - normal.x * lastRadius, last.y - normal.y * lastRadius);
        path.lineTo(last.x + normal.x * lastRadius, last.y + normal.y * lastRadius);
        path.closePath();
        addInkDisk(path, first, firstRadius);
        addInkDisk(path, last, lastRadius);
      }
      phase += end - start;
      if (phase >= cycle - pointEpsilon) phase = 0;
      start = end;
    }
  }
  return path;
}

function fountainPressure(event, fallback = 0.72) {
  return event.pointerType === 'pen' && event.pressure > 0
    ? clamp(event.pressure, 0, 1)
    : fallback;
}

function brushAlpha(type) {
  if (type === 'marker') return 0.28;
  if (type === 'pencil') return 0.82;
  return 1;
}

export function paintBrushPreview(canvas, mark) {
  const context = canvas.getContext('2d');
  context.setTransform(2, 0, 0, 2, 0, 0);
  const width = canvas.width / 2;
  const height = canvas.height / 2;
  context.clearRect(0, 0, width, height);
  const lineWidth = ruleWidth(mark);
  const inset = Math.max(22, lineWidth / 2 + 5);
  const amplitude = clamp((height - lineWidth) / 2 - 2, 0, 10);
  const points = Array.from({ length: 49 }, (_, index) => {
    const t = index / 48;
    return {
      x: inset + t * (width - 2 * inset),
      y: height / 2 - amplitude * Math.sin(t * 3 * Math.PI),
    };
  });
  context.globalAlpha = brushAlpha(mark.type);
  if (mark.type === 'fountain') {
    context.fillStyle = mark.color;
    context.fill(fountainPath(fountainPoints(points), mark));
  } else {
    context.beginPath();
    context.lineWidth = lineWidth;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = mark.color;
    context.setLineDash(mark.dashed ? dashPattern(mark) : []);
    context.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) context.lineTo(point.x, point.y);
    context.stroke();
  }
  context.globalAlpha = 1;
}

function loadNote() {
  try {
    const record = JSON.parse(localStorage.getItem(storageKey));
    if (!record?.doc) return null;
    const document = record.doc;
    const hasPages = Array.isArray(document.pages);
    const hasMarks = Array.isArray(document.marks);
    if (!hasPages && !hasMarks) return null;
    const marks = (hasMarks ? document.marks : []).flatMap(mark => {
      if (!brushKinds.has(mark?.type) && !shapeKinds.has(mark?.type)) return [];
      if (!Array.isArray(mark.pts)) return [];
      const points = mark.pts.filter(p => Number.isFinite(p?.x) && Number.isFinite(p?.y));
      if (points.length === 0) return [];
      const fountain = mark.type === 'fountain' ||
        (mark.type === 'pen' && (mark.nib === 'fountain' || points.some(point => Number.isFinite(point.weight))));
      const storedPoints = fountain
        ? points.map(({ x, y, weight }) => ({
          x, y, weight: Number.isFinite(weight) ? clamp(weight, 0.1, 1) : 0.7,
        }))
        : shapeKinds.has(mark.type) || mark.smooth ? points : smoothPoints(points);
      return [{
        type: fountain ? 'fountain' : mark.type,
        color: typeof mark.color === 'string' ? mark.color : '#26364c',
        w: Number.isFinite(mark.w) ? clamp(mark.w, 0.2, 60) : 3,
        pts: storedPoints,
        smooth: true,
        dashed: Boolean(mark.dashed),
        phase: Number.isFinite(mark.phase) ? mark.phase : 0,
      }];
    });
    const camera = record.cam;
    const base = normalizeNote(document);
    // Apply migrated/validated marks onto the active page when loading old format
    if (Array.isArray(document.marks) && !Array.isArray(document.pages)) {
      base.pages[0].marks = marks;
    } else if (Array.isArray(document.pages)) {
      base.pages = document.pages.map((p, i) => {
        const pageMarks = Array.isArray(p?.marks) ? p.marks.flatMap(mark => {
          if (mark?.type === 'image' && typeof mark.src === 'string') {
            return [{
              type: 'image',
              src: mark.src,
              x: Number.isFinite(mark.x) ? mark.x : 40,
              y: Number.isFinite(mark.y) ? mark.y : 40,
              w: Number.isFinite(mark.w) ? mark.w : 200,
              h: Number.isFinite(mark.h) ? mark.h : 150,
            }];
          }
          if (!brushKinds.has(mark?.type) && !shapeKinds.has(mark?.type)) return [];
          if (!Array.isArray(mark.pts)) return [];
          const points = mark.pts.filter(pt => Number.isFinite(pt?.x) && Number.isFinite(pt?.y));
          if (points.length === 0) return [];
          const fountain = mark.type === 'fountain' ||
            (mark.type === 'pen' && (mark.nib === 'fountain' || points.some(pt => Number.isFinite(pt.weight))));
          const storedPoints = fountain
            ? points.map(({ x, y, weight }) => ({
              x, y, weight: Number.isFinite(weight) ? clamp(weight, 0.1, 1) : 0.7,
            }))
            : shapeKinds.has(mark.type) || mark.smooth ? points : smoothPoints(points);
          return [{
            type: fountain ? 'fountain' : mark.type,
            color: typeof mark.color === 'string' ? mark.color : '#26364c',
            w: Number.isFinite(mark.w) ? clamp(mark.w, 0.2, 60) : 3,
            pts: storedPoints,
            smooth: true,
            dashed: Boolean(mark.dashed),
            phase: Number.isFinite(mark.phase) ? mark.phase : 0,
          }];
        }) : [];
        return {
          paper: paperKinds.has(p?.paper) ? p.paper : 'lines',
          height: Number.isFinite(p?.height) ? Math.max(600, p.height) : 3200,
          marks: pageMarks,
        };
      });
      if (!base.pages.length) base.pages = [blankPage()];
      base.pageIndex = clamp(base.pageIndex, 0, base.pages.length - 1);
    } else {
      base.pages[0].marks = marks;
    }
    return {
      note: base,
      camera: Number.isFinite(camera?.x) && Number.isFinite(camera?.y) && Number.isFinite(camera?.z)
        ? { x: camera.x, y: camera.y, z: clamp(camera.z, 0.22, 4) }
        : null,
    };
  } catch {
    return null;
  }
}

function segmentRangeInRect(start, delta, rect) {
  let from = 0;
  let to = 1;
  for (const [position, speed, minimum, maximum] of [
    [start.x, delta.x, rect.left, rect.right],
    [start.y, delta.y, rect.top, rect.bottom],
  ]) {
    if (Math.abs(speed) < pointEpsilon) {
      if (position < minimum || position > maximum) return null;
      continue;
    }
    const first = (minimum - position) / speed;
    const last = (maximum - position) / speed;
    from = Math.max(from, Math.min(first, last));
    to = Math.min(to, Math.max(first, last));
    if (to < from) return null;
  }
  return [from, to];
}

function segmentRangeInDisk(start, delta, center, radius) {
  const offset = subtract(start, center);
  const quadratic = dot(delta, delta);
  if (quadratic < pointEpsilon) {
    return dot(offset, offset) <= radius * radius ? [0, 1] : null;
  }
  const linear = 2 * dot(offset, delta);
  const constant = dot(offset, offset) - radius * radius;
  const discriminant = linear * linear - 4 * quadratic * constant;
  if (discriminant <= 0) return null;
  const signedRoot = Math.sqrt(discriminant) * (linear < 0 ? -1 : 1);
  const stable = -0.5 * (linear + signedRoot);
  const first = stable / quadratic;
  const second = constant / stable;
  const from = Math.max(0, Math.min(first, second));
  const to = Math.min(1, Math.max(first, second));
  return to > from ? [from, to] : null;
}

// The sweep is the union of a rectangle and the two round end caps. It is
// convex, so any surviving intersection times can be joined into one range.
function segmentRangeInSweep(start, delta, sweep, radius) {
  const ranges = [segmentRangeInDisk(start, delta, sweep.start, radius)];
  if (sweep.span > pointEpsilon) {
    ranges.push(segmentRangeInDisk(start, delta, sweep.end, radius));
    const relative = subtract(start, sweep.start);
    const origin = { x: dot(relative, sweep.axis), y: dot(relative, sweep.normal) };
    const travel = { x: dot(delta, sweep.axis), y: dot(delta, sweep.normal) };
    ranges.push(segmentRangeInRect(origin, travel, {
      left: 0, right: sweep.span, top: -radius, bottom: radius,
    }));
  }
  const hits = ranges.filter(Boolean);
  if (!hits.length) return null;
  const from = Math.min(...hits.map(range => range[0]));
  const to = Math.max(...hits.map(range => range[1]));
  return to - from > pointEpsilon ? [from, to] : null;
}

function makeSweep(start, end) {
  const travel = subtract(end, start);
  const span = length(travel);
  const axis = span ? scale(travel, 1 / span) : { x: 0, y: 0 };
  return { start, end, span, axis, normal: { x: -axis.y, y: axis.x } };
}

export function createEditor(canvas, { onChange = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  let library = loadLibrary();
  function activeEntry() {
    return library.notes.find(n => n.id === library.activeNoteId) || library.notes[0];
  }
  function noteFromEntry(entry) {
    return {
      title: entry.title,
      pages: entry.pages,
      pageIndex: entry.pageIndex,
    };
  }
  const entry0 = activeEntry();
  let noteId = entry0.id;
  let note = noteFromEntry(entry0);
  let camera = library.cameras?.[noteId] ?? { x: 0, y: 24, z: 1 };
  let placeInitialCamera = !library.cameras?.[noteId];
  let tool = 'pen';
  let brush = { color: '#26364c', width: 3, dashed: false, strokeStyle: 'solid', shapeFill: null };
  let eraserSize = eraserSizes.initial;
  let selection = new Set();
  let undoStack = [];
  let redoStack = [];
  let gesture = null;
  let pointerGroup = new Map();
  let pinch = null;
  let laser = null;
  let width = 1;
  let height = 1;
  let pixelRatio = 1;
  let frame = 0;
  let saveTimer = 0;
  let pendingSave = false;
  let saved = true;
  let saveError = false;
  const geometry = new WeakMap();

  function page() {
    return note.pages[note.pageIndex];
  }

  function withPage(mutator) {
    const pages = note.pages.map((p, i) => i === note.pageIndex ? mutator(p) : p);
    return { ...note, pages };
  }

  function getState() {
    const p = page();
    const entry = library.notes.find(n => n.id === noteId);
    return {
      title: note.title, paper: p.paper, zoom: camera.z,
      pageIndex: note.pageIndex, pageCount: note.pages.length,
      canUndo: Boolean(undoStack.length), canRedo: Boolean(redoStack.length),
      selectedCount: selection.size, saved, saveError,
      hasBackground: Boolean(page().bg),
      bgScaleY: page().bg?.scaleY || 1,
      noteId,
      notebookId: entry?.notebookId || library.notebooks[0]?.id,
      library: {
        notebooks: library.notebooks.map(nb => ({ id: nb.id, name: nb.name })),
        notes: library.notes
          .map(n => ({
            id: n.id,
            notebookId: n.notebookId,
            title: n.title,
            updatedAt: n.updatedAt,
            pageCount: Array.isArray(n.pages) ? n.pages.length : 1,
            active: n.id === noteId,
          }))
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
      },
    };
  }

  function notify() {
    onChange(getState());
  }

  function persist() {
    clearTimeout(saveTimer);
    if (!pendingSave) return;
    pendingSave = false;
    try {
      const pages = serializePages(note.pages);
      library = {
        ...library,
        cameras: { ...library.cameras, [noteId]: { ...camera } },
        activeNoteId: noteId,
        notes: library.notes.map(n => n.id === noteId ? {
          ...n,
          title: note.title,
          pages,
          pageIndex: note.pageIndex,
          updatedAt: Date.now(),
        } : n),
      };
      saveLibrary(library);
      localStorage.setItem(storageKey, JSON.stringify({
        doc: { title: note.title, pages, pageIndex: note.pageIndex },
        cam: camera,
      }));
      saved = true;
      saveError = false;
    } catch {
      saved = false;
      saveError = true;
    }
    notify();
  }

  function changed({ save = false } = {}) {
    if (save) {
      clearTimeout(saveTimer);
      saved = false;
      saveError = false;
      pendingSave = true;
      saveTimer = setTimeout(persist, 120);
    }
    notify();
    requestDraw();
  }

  function pushHistory() {
    undoStack.push(note);
    if (undoStack.length > 45) undoStack.shift();
    redoStack = [];
  }

  function commit(next) {
    if (next === note) return;
    pushHistory();
    note = next;
    extendPaper();
    changed({ save: true });
  }

  function restore(history, opposite) {
    if (!history.length) return;
    cancelInteraction();
    opposite.push(note);
    note = history.pop();
    selection = new Set();
    extendPaper();
    changed({ save: true });
  }

  function extendPaper(bottom = 0) {
    const p = page();
    const needed = Math.max(bottom, (height - camera.y) / camera.z + 280);
    if (needed > p.height) {
      note = withPage(pg => ({ ...pg, height: Math.ceil(needed / 1000) * 1000 }));
    }
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return;
    width = box.width;
    height = box.height;
    pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    if (placeInitialCamera) {
      camera = fittedCamera();
      placeInitialCamera = false;
    }
    extendPaper();
    requestDraw();
    queueMicrotask(notify);
  }

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(now => {
      frame = 0;
      draw(ctx, now);
      if (laser?.stopped) requestDraw();
    });
  }

  function local(event) {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function model(point) {
    return { x: (point.x - camera.x) / camera.z, y: (point.y - camera.y) / camera.z };
  }

  function paperPoint(point) {
    return { x: clamp(point.x, 0, paperWidth), y: Math.max(0, point.y) };
  }

  function setCamera(next) {
    camera = {
      x: clamp(next.x, -paperWidth * next.z + 36, Math.max(36, width - 36)),
      y: Math.min(44, next.y),
      z: next.z,
    };
    extendPaper();
    changed({ save: true });
  }

  function fittedCamera() {
    const margin = width < 600 ? 16 : 56;
    const zoom = clamp((width - margin) / paperWidth, 0.22, 1);
    return { x: (width - paperWidth * zoom) / 2, y: 24, z: zoom };
  }

  function zoomAt(factor, point) {
    const world = model(point);
    const zoom = clamp(camera.z * factor, 0.22, 4);
    setCamera({ x: point.x - world.x * zoom, y: point.y - world.y * zoom, z: zoom });
  }

  function markGeometry(mark) {
    let result = geometry.get(mark);
    if (result) return result;
    if (mark.type === 'image') {
      const bounds = {
        left: mark.x, right: mark.x + mark.w,
        top: mark.y, bottom: mark.y + mark.h,
      };
      result = { points: [
        { x: mark.x, y: mark.y },
        { x: mark.x + mark.w, y: mark.y },
        { x: mark.x + mark.w, y: mark.y + mark.h },
        { x: mark.x, y: mark.y + mark.h },
      ], bounds, path: null, image: true };
      geometry.set(mark, result);
      return result;
    }
    const points = shapeKinds.has(mark.type) ? pointsForShape(mark) : mark.pts;
    const bounds = rectangle(points[0], points[0]);
    const fountain = mark.type === 'fountain';
    const path = fountain ? fountainPath(points, mark) : new Path2D();
    if (!fountain) path.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) {
      bounds.left = Math.min(bounds.left, point.x);
      bounds.right = Math.max(bounds.right, point.x);
      bounds.top = Math.min(bounds.top, point.y);
      bounds.bottom = Math.max(bounds.bottom, point.y);
      if (!fountain) path.lineTo(point.x, point.y);
    }
    if (!fountain && points.length === 1) path.lineTo(points[0].x + 0.01, points[0].y);
    result = { points, bounds: inflate(bounds, ruleWidth(mark) / 2), path };
    geometry.set(mark, result);
    return result;
  }

  function contentHeight(bg) {
    const scaleY = bg.scaleY || 1;
    if (Array.isArray(bg.layers) && bg.layers.length) {
      return bg.layers.reduce((s, l) => s + (l.h || 0) * scaleY, 0);
    }
    return (bg.h || 1) * scaleY;
  }

  function paintBackground(context, bg) {
    const scaleX = bg.scaleX || 1;
    const scaleY = bg.scaleY || 1;
    const gaps = [...(bg.gaps || [])].filter(g => g.amount > 0).sort((a, b) => a.at - b.at);
    const x = bg.x || 0;

    // Continuous multi-page PDF as stacked layers + gaps
    if (Array.isArray(bg.layers) && bg.layers.length) {
      let dest = bg.y || 0;
      let contentY = 0;
      let gapIdx = 0;
      context.save();
      for (const layer of bg.layers) {
        const img = getImage(layer.src);
        const layerH = (layer.h || 0) * scaleY;
        const layerStart = contentY;
        const layerEnd = contentY + layerH;
        if (!(img.complete && img.naturalWidth)) {
          img.onload = () => requestDraw();
          contentY = layerEnd;
          continue;
        }
        const fullW = (layer.w || img.naturalWidth) * scaleX;
        let srcInLayer = 0;
        while (gapIdx < gaps.length && gaps[gapIdx].at <= layerEnd + 0.5) {
          const gap = gaps[gapIdx];
          if (gap.at < layerStart - 0.5) { gapIdx++; continue; }
          const cutInLayer = clamp(gap.at - layerStart, 0, layerH);
          if (cutInLayer > srcInLayer + 0.5) {
            const slice = cutInLayer - srcInLayer;
            context.drawImage(
              img,
              0, (srcInLayer / Math.max(layerH, 1)) * img.naturalHeight,
              img.naturalWidth, (slice / Math.max(layerH, 1)) * img.naturalHeight,
              x, dest, fullW, slice,
            );
            dest += slice;
          }
          dest += gap.amount;
          srcInLayer = cutInLayer;
          gapIdx++;
        }
        if (layerH > srcInLayer + 0.5) {
          const slice = layerH - srcInLayer;
          context.drawImage(
            img,
            0, (srcInLayer / Math.max(layerH, 1)) * img.naturalHeight,
            img.naturalWidth, (slice / Math.max(layerH, 1)) * img.naturalHeight,
            x, dest, fullW, slice,
          );
          dest += slice;
        }
        contentY = layerEnd;
      }
      context.restore();
      return dest;
    }

    const img = getImage(bg.src);
    if (!(img.complete && img.naturalWidth)) {
      img.onload = () => requestDraw();
      return 0;
    }
    const fullW = (bg.w || img.naturalWidth) * scaleX;
    const fullH = (bg.h || img.naturalHeight) * scaleY;
    let src = 0;
    let dest = bg.y || 0;
    context.save();
    for (const gap of gaps) {
      const cut = clamp(gap.at, 0, fullH);
      if (cut > src + 0.5) {
        const slice = cut - src;
        context.drawImage(
          img,
          0, (src / fullH) * img.naturalHeight,
          img.naturalWidth, (slice / fullH) * img.naturalHeight,
          x, dest, fullW, slice,
        );
        dest += slice;
      }
      dest += gap.amount;
      src = cut;
    }
    if (fullH > src + 0.5) {
      const slice = fullH - src;
      context.drawImage(
        img,
        0, (src / fullH) * img.naturalHeight,
        img.naturalWidth, (slice / fullH) * img.naturalHeight,
        x, dest, fullW, slice,
      );
      dest += slice;
    }
    context.restore();
    return dest;
  }

  function sourceYFromVisual(bg, visualY) {
    const fullH = contentHeight(bg);
    const gaps = [...(bg.gaps || [])].filter(g => g.amount > 0).sort((a, b) => a.at - b.at);
    let src = 0;
    let dest = bg.y || 0;
    for (const gap of gaps) {
      const cut = clamp(gap.at, 0, fullH);
      if (cut > src) {
        const slice = cut - src;
        if (visualY <= dest + slice) return clamp(src + (visualY - dest), 0, fullH);
        dest += slice;
      }
      if (visualY <= dest + gap.amount) return cut;
      dest += gap.amount;
      src = cut;
    }
    return clamp(src + (visualY - dest), 0, fullH);
  }

  function visualYFromSource(bg, sourceY) {
    const fullH = contentHeight(bg);
    const gaps = [...(bg.gaps || [])].filter(g => g.amount > 0).sort((a, b) => a.at - b.at);
    let src = 0;
    let dest = bg.y || 0;
    const target = clamp(sourceY, 0, fullH);
    for (const gap of gaps) {
      const cut = clamp(gap.at, 0, fullH);
      if (target <= cut) return dest + (target - src);
      dest += (cut - src) + gap.amount;
      src = cut;
    }
    return dest + (target - src);
  }

  function paintPaper(context, view) {
    context.fillStyle = '#fdfdff';
    context.fillRect(0, 0, paperWidth, page().height);
    const bg = page().bg;
    if (bg?.src) {
      paintBackground(context, bg);
    }
    const step = 28;
    const start = Math.max(0, Math.floor(view.top / step) * step);
    const end = Math.min(page().height, view.bottom + step);
    context.fillStyle = '#d7e1ec';
    context.strokeStyle = '#e1e8f0';
    context.lineWidth = 0.85;
    context.beginPath();
    if (page().paper === 'grid') {
      for (let x = 0; x <= paperWidth; x += step) {
        context.moveTo(x, start);
        context.lineTo(x, end);
      }
    }
    if (page().paper === 'lines' || page().paper === 'grid') {
      for (let y = start; y <= end; y += step) {
        context.moveTo(0, y);
        context.lineTo(paperWidth, y);
      }
      context.stroke();
    }
    if (page().paper === 'lines') {
      context.strokeStyle = '#edd5de';
      context.beginPath();
      context.moveTo(88, start);
      context.lineTo(88, end);
      context.stroke();
    }
    if (page().paper === 'dots') {
      for (let y = start; y <= end; y += step) {
        for (let x = 0; x <= paperWidth; x += step) {
          context.moveTo(x + 1.15, y);
          context.arc(x, y, 1.15, 0, 2 * Math.PI);
        }
      }
      context.fill();
    }
  }

  const imageCache = new Map();
  function getImage(src) {
    let img = imageCache.get(src);
    if (img) return img;
    img = new Image();
    img.src = src;
    imageCache.set(src, img);
    return img;
  }

  function paintMark(context, mark, { live = false, opacity = 1 } = {}) {
    context.save();
    if (mark.type === 'image') {
      const img = getImage(mark.src);
      context.globalAlpha = opacity;
      if (img.complete && img.naturalWidth) {
        context.drawImage(img, mark.x, mark.y, mark.w, mark.h);
      } else {
        context.fillStyle = '#e8eef3';
        context.fillRect(mark.x, mark.y, mark.w, mark.h);
        img.onload = () => requestDraw();
      }
      context.restore();
      return;
    }
    const points = mark.pts;
    if (mark.type === 'fountain') {
      context.fillStyle = mark.color;
      context.fill(live ? fountainPath(fountainPoints(points), mark) : markGeometry(mark).path);
      context.restore();
      return;
    }
    context.strokeStyle = mark.color;
    context.lineWidth = ruleWidth(mark);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.globalAlpha = opacity * brushAlpha(mark.type);
    const strokeStyle = mark.strokeStyle || (mark.dashed ? 'dashed' : 'solid');
    if (strokeStyle === 'dashed' || (mark.dashed && strokeStyle === 'solid')) {
      context.setLineDash(dashPattern(mark));
      context.lineDashOffset = mark.phase || 0;
    } else if (strokeStyle === 'dotted') {
      const w = Math.max(1, ruleWidth(mark));
      context.setLineDash([w * 0.35, w * 1.4]);
      context.lineCap = 'round';
      context.lineDashOffset = mark.phase || 0;
    }
    const isShape = shapeKinds.has(mark.type);
    if (live && !isShape) {
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      if (points.length === 1) context.lineTo(points[0].x + 0.01, points[0].y);
      else {
        traceSmooth(points,
          (_, control, end) => context.quadraticCurveTo(control.x, control.y, end.x, end.y),
          (_, end) => context.lineTo(end.x, end.y),
        );
      }
      context.stroke();
    } else if (isShape) {
      const spatialTypes = new Set(['cube', 'cylinder', 'sphere', 'tetrahedron', 'pyramid']);
      if (spatialTypes.has(mark.type)) {
        const { solid, dashed } = edgesForSpatialShape(mark);
        if (mark.fill) {
          const outline = pointsForShape(mark);
          if (outline.length >= 3) {
            context.beginPath();
            context.moveTo(outline[0].x, outline[0].y);
            for (const point of outline.slice(1)) context.lineTo(point.x, point.y);
            context.closePath();
            context.fillStyle = mark.fill;
            context.globalAlpha = opacity * 0.35;
            context.fill();
            context.globalAlpha = opacity * brushAlpha(mark.type);
          }
        }
        // Hidden edges (not visible) = dashed
        context.setLineDash(dashPattern({ ...mark, dashed: true }));
        context.beginPath();
        for (const seg of dashed) {
          context.moveTo(seg[0].x, seg[0].y);
          context.lineTo(seg[1].x, seg[1].y);
        }
        context.stroke();
        // Visible edges = solid
        context.setLineDash([]);
        context.beginPath();
        for (const seg of solid) {
          context.moveTo(seg[0].x, seg[0].y);
          context.lineTo(seg[1].x, seg[1].y);
        }
        context.stroke();
      } else {
        const outline = pointsForShape(mark);
        if (outline.length) {
          context.beginPath();
          context.moveTo(outline[0].x, outline[0].y);
          for (const point of outline.slice(1)) context.lineTo(point.x, point.y);
          const closed = mark.type !== 'line' && mark.type !== 'arrow' && mark.type !== 'double_arrow';
          if (closed && mark.fill) {
            context.fillStyle = mark.fill;
            context.fill();
          }
          context.stroke();
          if (mark.type === 'arrow' || mark.type === 'double_arrow') {
            const startPt = mark.pts[0];
            const endPt = mark.pts.at(-1);
            const head = arrowHead(startPt, endPt, Math.max(12, ruleWidth(mark) * 3));
            context.beginPath();
            context.moveTo(head[0].x, head[0].y);
            context.lineTo(head[1].x, head[1].y);
            context.lineTo(head[2].x, head[2].y);
            context.stroke();
            if (mark.type === 'double_arrow') {
              const head2 = arrowHead(endPt, startPt, Math.max(12, ruleWidth(mark) * 3));
              context.beginPath();
              context.moveTo(head2[0].x, head2[0].y);
              context.lineTo(head2[1].x, head2[1].y);
              context.lineTo(head2[2].x, head2[2].y);
              context.stroke();
            }
          }
        }
      }
    } else {
      context.stroke(markGeometry(mark).path);
    }
    context.restore();
  }

  function selectionBounds() {
    let bounds = null;
    for (const mark of selection) {
      const other = markGeometry(mark).bounds;
      if (bounds === null) bounds = { ...other };
      else {
        bounds.left = Math.min(bounds.left, other.left);
        bounds.right = Math.max(bounds.right, other.right);
        bounds.top = Math.min(bounds.top, other.top);
        bounds.bottom = Math.max(bounds.bottom, other.bottom);
      }
    }
    return bounds;
  }

  function selectionOutline(context, bounds, offset, marquee) {
    const x = bounds.left + offset.x;
    const y = bounds.top + offset.y;
    const w = bounds.right - bounds.left;
    const h = bounds.bottom - bounds.top;
    context.save();
    context.strokeStyle = '#305fc0';
    context.fillStyle = '#326cdd18';
    context.lineWidth = 1.1 / camera.z;
    context.setLineDash([5 / camera.z, 3 / camera.z]);
    if (marquee) context.fillRect(x, y, w, h);
    context.strokeRect(x, y, w, h);
    context.restore();
  }

  function draw(context, now, overlays = true) {
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.fillStyle = '#e6edf1';
    context.fillRect(0, 0, width, height);
    context.save();
    context.translate(camera.x, camera.y);
    context.scale(camera.z, camera.z);
    const view = rectangle(model({ x: 0, y: 0 }), model({ x: width, y: height }));
    context.strokeStyle = '#d6dee8';
    context.lineWidth = 1 / camera.z;
    context.strokeRect(0, 0, paperWidth, page().height);
    context.beginPath();
    context.rect(0, 0, paperWidth, page().height);
    context.clip();
    paintPaper(context, view);

    const moveOffset = overlays && gesture?.kind === 'move' ? gesture.delta : { x: 0, y: 0 };
    const marks = overlays && gesture?.kind === 'erase' ? gesture.marks : page().marks;
    for (const mark of marks) {
      const bounds = markGeometry(mark).bounds;
      if (overlays && gesture?.kind === 'move' && selection.has(mark)) {
        context.save();
        context.translate(moveOffset.x, moveOffset.y);
        paintMark(context, mark);
        context.restore();
      } else if (overlaps(bounds, view)) paintMark(context, mark);
    }
    if (overlays && gesture?.kind === 'draw') paintMark(context, gesture.mark, { live: true });
    if (overlays && laser) {
      const opacity = laser.stopped ? Math.max(0, 1 - (now - laser.stopped) / 1500) : 1;
      if (opacity > 0) paintMark(context, laser.mark, { live: true, opacity });
      else laser = null;
    }
    if (overlays) {
      const bounds = selectionBounds();
      if (bounds) selectionOutline(context, inflate(bounds, 5 / camera.z), moveOffset, false);
      if (gesture?.kind === 'marquee') {
        selectionOutline(context, rectangle(gesture.start, gesture.end), { x: 0, y: 0 }, true);
      }
      // Horizontal split bar for PDF gap insert
      if (tool === 'bg-stretch' && page().bg) {
        const bg = page().bg;
        context.save();
        context.setTransform(1, 0, 0, 1, 0, 0);
        // Existing gaps: thin teal bars
        for (const gap of (bg.gaps || []).filter(g => g.amount > 0)) {
          const y0 = visualYFromSource(bg, gap.at);
          const y1 = y0 + gap.amount;
          const screenY0 = (y0 * camera.z) + camera.y;
          const screenY1 = (y1 * camera.z) + camera.y;
          context.fillStyle = '#0d948833';
          context.fillRect(0, screenY0, width, Math.max(2, screenY1 - screenY0));
          context.strokeStyle = '#0f766e';
          context.lineWidth = 2;
          context.beginPath();
          context.moveTo(0, screenY0);
          context.lineTo(width, screenY0);
          context.stroke();
        }
        // Active drag bar (or hover marker)
        if (gesture?.kind === 'bg-stretch') {
          const originScreen = gesture.start;
          const nowY = originScreen.y + ((model({ x: 0, y: originScreen.y }).y) ? 0 : 0);
          // Use gesture pointer delta in screen space
          const amount = Math.max(0, (page().bg.gaps || []).find(g => Math.abs(g.at - gesture.cut) <= 6)?.amount || 0);
          const barY = visualYFromSource(gesture.bg || bg, gesture.cut);
          const screenBar = barY * camera.z + camera.y;
          const screenEnd = screenBar + amount * camera.z;
          context.fillStyle = '#f59e0b44';
          context.fillRect(0, screenBar, width, Math.max(4, screenEnd - screenBar));
          context.strokeStyle = '#d97706';
          context.lineWidth = 3;
          context.setLineDash([]);
          context.beginPath();
          context.moveTo(12, screenBar);
          context.lineTo(width - 12, screenBar);
          context.stroke();
          // handle grips
          context.fillStyle = '#d97706';
          const hx = width / 2;
          context.fillRect(hx - 32, screenBar - 7, 64, 14);
          context.fillStyle = '#fff';
          context.font = '600 11px system-ui,sans-serif';
          context.textAlign = 'center';
          context.textBaseline = 'middle';
          context.fillText('↕ kéo tách', hx, screenBar);
        }
        context.restore();
      }
    }
    context.restore();
  }

  function eraseAcross(marks, start, end) {
    const sweep = makeSweep(start, end);
    const eraserRadius = eraserSize / (2 * camera.z);
    const region = inflate(rectangle(start, end), eraserRadius);
    let erased = false;
    const result = marks.flatMap(mark => {
      const { bounds, points } = markGeometry(mark);
      if (!overlaps(bounds, region)) return [mark];
      if (mark.type === 'image') {
        erased = true;
        return [];
      }
      const inkRadius = ruleWidth(mark) / 2;
      if (points.length === 1) {
        if (distanceToSegment(points[0], start, end) >
            eraserRadius + inkRadius * (points[0].weight ?? 1)) return [mark];
        erased = true;
        return [];
      }
      const fragments = [];
      let ink = [];
      let phase = mark.phase || 0;
      let travelled = phase;
      let changedMark = false;
      function keep(a, b, from, to, segmentLength) {
        if (to - from <= pointEpsilon) return;
        if (!ink.length) {
          phase = travelled + from * segmentLength;
          ink.push(inkLerp(a, b, from));
        }
        ink.push(inkLerp(a, b, to));
      }
      function finish() {
        if (ink.length) fragments.push({ ...mark, pts: ink, smooth: true, phase });
        ink = [];
      }
      for (let index = 1; index < points.length; index++) {
        const a = points[index - 1];
        const b = points[index];
        const delta = subtract(b, a);
        const segmentLength = length(delta);
        const radius = inkRadius * Math.max(a.weight ?? 1, b.weight ?? 1);
        const cut = overlaps(inflate(rectangle(a, b), radius), region)
          ? segmentRangeInSweep(a, delta, sweep, eraserRadius + radius)
          : null;
        if (cut) {
          erased = true;
          changedMark = true;
          if (shapeKinds.has(mark.type)) return [];
          keep(a, b, 0, cut[0], segmentLength);
          finish();
          keep(a, b, cut[1], 1, segmentLength);
        } else keep(a, b, 0, 1, segmentLength);
        travelled += segmentLength;
      }
      if (!changedMark) return [mark];
      finish();
      return fragments;
    });
    return erased ? result : marks;
  }

  function hitsRectangle(mark, box) {
    const { bounds, points } = markGeometry(mark);
    if (!overlaps(bounds, box)) return false;
    const target = inflate(box, ruleWidth(mark) / 2);
    if (points.some(point => contains(target, point))) return true;
    return points.slice(1).some((point, index) =>
      segmentRangeInRect(points[index], subtract(point, points[index]), target));
  }

  function pointerSamples(event) {
    const list = event.getCoalescedEvents?.() ?? [];
    if (!list.length) return [event];
    const last = list.at(-1);
    return last.clientX === event.clientX && last.clientY === event.clientY ? list : [...list, event];
  }

  function updatePointer(event) {
    const point = local(event);
    pointerGroup.set(event.pointerId, { point, type: event.pointerType });
    if (pinch) {
      if (pointerGroup.size < 2) return;
      const [first, second] = [...pointerGroup.values()].map(pointer => pointer.point);
      const center = lerp(first, second, 0.5);
      const zoom = clamp(pinch.camera.z * length(subtract(first, second)) / pinch.span, 0.22, 4);
      setCamera({ x: center.x - pinch.anchor.x * zoom, y: center.y - pinch.anchor.y * zoom, z: zoom });
      return;
    }
    if (!gesture || gesture.pointer !== event.pointerId) return;
    if (gesture.kind === 'pan') {
      const delta = subtract(point, gesture.start);
      setCamera({ ...gesture.camera, x: gesture.camera.x + delta.x, y: gesture.camera.y + delta.y });
      return;
    }
    if (gesture.kind === 'bg-pan' || gesture.kind === 'bg-stretch') {
      const now = model(point);
      const delta = subtract(now, gesture.origin);
      const src = gesture.bg;
      let bg;
      let height = page().height;
      if (gesture.kind === 'bg-pan') {
        bg = { ...src, x: src.x + delta.x, y: src.y + delta.y };
      } else {
        const cut = Number.isFinite(gesture.cut) ? gesture.cut : sourceYFromVisual(src, gesture.origin.y);
        // Touch-friendly: any downward pull opens space
        const amount = Math.max(0, delta.y);
        const gaps = (src.gaps || []).filter(g => Math.abs(g.at - cut) > 6);
        if (amount >= 1) gaps.push({ at: cut, amount });
        bg = { ...src, gaps };
        const gapSum = gaps.reduce((sum, g) => sum + g.amount, 0);
        height = Math.max(height, (src.y || 0) + contentHeight(src) + gapSum + 320);
      }
      note = withPage(p => ({ ...p, bg, height }));
      requestDraw();
      return;
    }
    if (gesture.kind === 'marquee') {
      gesture.end = paperPoint(model(point));
      requestDraw();
      return;
    }
    if (gesture.kind === 'move') {
      const delta = subtract(model(point), gesture.start);
      const bounds = gesture.bounds;
      gesture.delta = {
        x: clamp(delta.x, Math.min(0, -bounds.left), Math.max(0, paperWidth - bounds.right)),
        y: Math.max(Math.min(0, -bounds.top), delta.y),
      };
      requestDraw();
      return;
    }
    for (const sample of pointerSamples(event)) {
      const world = paperPoint(model(local(sample)));
      if (gesture.kind === 'erase') {
        if (length(subtract(world, gesture.last)) > pointEpsilon) {
          gesture.marks = eraseAcross(gesture.marks, gesture.last, world);
          gesture.last = world;
        }
      } else {
        const mark = gesture.kind === 'laser' ? laser.mark : gesture.mark;
        if (shapeKinds.has(mark.type)) {
          mark.pts[1] = world;
        } else if (length(subtract(world, mark.pts.at(-1))) >= 0.35 / camera.z) {
          if (mark.type === 'fountain') {
            world.pressure = fountainPressure(sample, mark.pts.at(-1).pressure);
          }
          mark.pts.push(world);
        }
      }
    }
    requestDraw();
  }

  function startPinch() {
    gesture = null;
    laser = null;
    const [first, second] = [...pointerGroup.values()].map(pointer => pointer.point);
    pinch = {
      camera: { ...camera },
      anchor: model(lerp(first, second, 0.5)),
      span: Math.max(1, length(subtract(first, second))),
    };
    requestDraw();
  }

  function pointerDown(event) {
    const invertedPen = event.pointerType === 'pen' &&
      (event.button === 5 || (event.buttons & 32) !== 0);
    if (event.button !== 0 && event.button !== 1 && !invertedPen) return;
    if (pointerGroup.size && !(event.pointerType === 'touch' &&
      [...pointerGroup.values()].every(pointer => pointer.type === 'touch'))) return;
    event.preventDefault();
    const point = local(event);
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events may not have an active browser pointer.
    }
    pointerGroup.set(event.pointerId, { point, type: event.pointerType });
    if (pointerGroup.size >= 2) {
      if (pointerGroup.size === 2) startPinch();
      return;
    }
    const base = { pointer: event.pointerId };
    if (tool === 'pan' || event.button === 1 || spaceHeld) {
      gesture = { ...base, kind: 'pan', start: point, camera: { ...camera } };
      return;
    }
    if ((tool === 'bg' || tool === 'bg-stretch') && page().bg) {
      const bg = page().bg;
      const origin = model(point);
      const cut = sourceYFromVisual(bg, origin.y);
      gesture = {
        ...base,
        kind: tool === 'bg-stretch' ? 'bg-stretch' : 'bg-pan',
        start: point,
        origin,
        cut,
        bg: { ...bg, gaps: [...(bg.gaps || [])] },
      };
      return;
    }
    const start = model(point);
    if (start.x < 0 || start.x > paperWidth || start.y < 0) return;
    if (tool === 'select' || event.shiftKey) {
      const bounds = selectionBounds();
      if (bounds && contains(inflate(bounds, 5 / camera.z), start)) {
        gesture = { ...base, kind: 'move', start, bounds, delta: { x: 0, y: 0 } };
      } else {
        gesture = { ...base, kind: 'marquee', start, end: start };
      }
    } else if (tool === 'eraser' || invertedPen) {
      selection = new Set();
      gesture = { ...base, kind: 'erase', last: start, marks: eraseAcross(page().marks, start, start) };
    } else {
      selection = new Set();
      const mark = {
        type: tool, color: tool === 'laser' ? '#ee3858' : brush.color, w: brush.width,
        dashed: tool !== 'laser' && brush.dashed, phase: 0, pts: [start],
      };
      if (shapeKinds.has(tool)) {
        mark.strokeStyle = brush.strokeStyle || (brush.dashed ? 'dashed' : 'solid');
        mark.dashed = mark.strokeStyle === 'dashed';
        if (brush.shapeFill) mark.fill = brush.shapeFill;
      }
      if (tool === 'fountain') start.pressure = fountainPressure(event);
      if (tool === 'laser') {
        laser = { mark, stopped: 0 };
        gesture = { ...base, kind: 'laser' };
      } else {
        if (shapeKinds.has(tool)) mark.pts.push(start);
        gesture = { ...base, kind: 'draw', mark };
      }
    }
    changed();
  }

  function pointerEnd(event, canceled) {
    if (!pointerGroup.has(event.pointerId)) return;
    if (!canceled && !pinch) updatePointer(event);
    pointerGroup.delete(event.pointerId);
    if (pinch) {
      if (pointerGroup.size >= 2) startPinch();
      else if (!pointerGroup.size) pinch = null;
      changed();
      return;
    }
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const finished = gesture;
    gesture = null;
    if (finished.kind === 'laser' && laser) laser.stopped = performance.now();
    if (canceled) {
      changed();
      return;
    }
    if (finished.kind === 'bg-pan' || finished.kind === 'bg-stretch') {
      changed({ save: true });
      return;
    }
    if (finished.kind === 'draw') {
      const mark = finished.mark;
      const shape = shapeKinds.has(mark.type);
      if (!shape || length(subtract(mark.pts[0], mark.pts.at(-1))) > 1 / camera.z) {
        const pts = shape ? mark.pts
          : mark.type === 'fountain' ? fountainPoints(mark.pts) : smoothPoints(mark.pts);
        const complete = { ...mark, pts, smooth: true };
        commit(withPage(p => ({
          ...p,
          marks: [...p.marks, complete],
          height: Math.max(p.height, markGeometry(complete).bounds.bottom + 280),
        })));
        return;
      }
    }
    if (finished.kind === 'erase' && finished.marks !== page().marks) {
      commit(withPage(p => ({ ...p, marks: finished.marks })));
      return;
    }
    if (finished.kind === 'marquee') {
      const box = rectangle(finished.start, finished.end);
      if (length(subtract(finished.start, finished.end)) < 3 / camera.z) {
        const point = inflate(box, 5 / camera.z);
        const mark = page().marks.findLast(mark => hitsRectangle(mark, point));
        selection = new Set(mark ? [mark] : []);
      } else {
        selection = new Set(page().marks.filter(mark => hitsRectangle(mark, box)));
      }
    }
    if (finished.kind === 'move' && length(finished.delta) > 0.5 / camera.z) {
      const moved = new Set();
      const marks = page().marks.map(mark => {
        if (!selection.has(mark)) return mark;
        const result = mark.type === 'image'
          ? { ...mark, x: mark.x + finished.delta.x, y: mark.y + finished.delta.y }
          : {
              ...mark,
              pts: mark.pts.map(point => ({ ...point, ...add(point, finished.delta) })),
            };
        moved.add(result);
        return result;
      });
      selection = moved;
      commit(withPage(p => ({
        ...p,
        marks,
        height: Math.max(p.height, (selectionBounds()?.bottom ?? 0) + 280),
      })));
      return;
    }
    changed();
  }

  function cancelInteraction() {
    if (gesture?.kind === 'laser' && laser) laser.stopped = performance.now();
    gesture = null;
    pointerGroup.clear();
    pinch = null;
  }

  function clearSelection() {
    cancelInteraction();
    selection = new Set();
    changed();
  }

  function deleteSelection() {
    if (!selection.size) return false;
    cancelInteraction();
    const marks = page().marks.filter(mark => !selection.has(mark));
    selection = new Set();
    commit(withPage(p => ({ ...p, marks })));
    return true;
  }

  function duplicateSelection() {
    if (!selection.size) return false;
    cancelInteraction();
    const offset = { x: 24, y: 24 };
    const clones = [];
    const marks = page().marks.map(mark => {
      if (!selection.has(mark)) return mark;
      const clone = mark.type === 'image'
        ? { ...mark, x: mark.x + offset.x, y: mark.y + offset.y }
        : {
            ...mark,
            pts: mark.pts.map(point => ({ ...point, ...add(point, offset) })),
          };
      clones.push(clone);
      return mark;
    });
    const nextMarks = [...marks, ...clones];
    selection = new Set(clones);
    commit(withPage(p => ({
      ...p,
      marks: nextMarks,
      height: Math.max(p.height, (selectionBounds()?.bottom ?? 0) + 280),
    })));
    return true;
  }

  function addPage(after = true) {
    cancelInteraction();
    selection = new Set();
    const insertAt = after ? note.pageIndex + 1 : note.pageIndex;
    const pages = [...note.pages];
    pages.splice(insertAt, 0, blankPage(page().paper));
    note = { ...note, pages, pageIndex: insertAt };
    undoStack = [];
    redoStack = [];
    camera = fittedCamera();
    changed({ save: true });
  }

  function deletePage() {
    if (note.pages.length <= 1) return false;
    cancelInteraction();
    selection = new Set();
    const pages = note.pages.filter((_, i) => i !== note.pageIndex);
    const pageIndex = Math.min(note.pageIndex, pages.length - 1);
    pushHistory();
    note = { ...note, pages, pageIndex };
    camera = fittedCamera();
    changed({ save: true });
    return true;
  }

  function goToPage(index) {
    if (!Number.isInteger(index) || index < 0 || index >= note.pages.length) return;
    if (index === note.pageIndex) return;
    cancelInteraction();
    selection = new Set();
    note = { ...note, pageIndex: index };
    camera = fittedCamera();
    changed({ save: true });
  }

  function insertImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return Promise.reject(new Error('Không phải ảnh'));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được ảnh'));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = paperWidth - 80;
          const scale = Math.min(1, maxW / img.width, 600 / img.height);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const mark = {
            type: 'image',
            src: reader.result,
            x: 40,
            y: Math.max(40, -camera.y / camera.z + 40),
            w, h,
          };
          selection = new Set([mark]);
          commit(withPage(p => ({
            ...p,
            marks: [...p.marks, mark],
            height: Math.max(p.height, mark.y + mark.h + 280),
          })));
          resolve(mark);
        };
        img.onerror = () => reject(new Error('Ảnh không hợp lệ'));
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function safeFilename() {
    return note.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'InkStudy';
  }

  function renderPageToCanvas(pageIndex, scale = 2) {
    const savedIndex = note.pageIndex;
    const savedSelection = selection;
    note = { ...note, pageIndex };
    selection = new Set();
    const p = page();
    const out = document.createElement('canvas');
    out.width = Math.round(paperWidth * scale);
    out.height = Math.round(p.height * scale);
    const c = out.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = '#fdfdff';
    c.fillRect(0, 0, paperWidth, p.height);
    const step = 28;
    c.strokeStyle = '#e1e8f0';
    c.fillStyle = '#d7e1ec';
    c.lineWidth = 0.85;
    c.beginPath();
    if (p.paper === 'grid') {
      for (let x = 0; x <= paperWidth; x += step) { c.moveTo(x, 0); c.lineTo(x, p.height); }
    }
    if (p.paper === 'lines' || p.paper === 'grid') {
      for (let y = 0; y <= p.height; y += step) { c.moveTo(0, y); c.lineTo(paperWidth, y); }
      c.stroke();
    }
    if (p.paper === 'lines') {
      c.strokeStyle = '#edd5de';
      c.beginPath();
      c.moveTo(88, 0); c.lineTo(88, p.height); c.stroke();
    }
    if (p.paper === 'dots') {
      c.beginPath();
      for (let y = 0; y <= p.height; y += step) {
        for (let x = 0; x <= paperWidth; x += step) {
          c.moveTo(x + 1.15, y); c.arc(x, y, 1.15, 0, 2 * Math.PI);
        }
      }
      c.fill();
    }
    for (const mark of p.marks) paintMark(c, mark);
    note = { ...note, pageIndex: savedIndex };
    selection = savedSelection;
    return out;
  }

  async function exportPng() {
    const out = renderPageToCanvas(note.pageIndex, Math.min(2, (pixelRatio || 1) * 1.5));
    const blob = await new Promise(resolve => out.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Không thể tạo ảnh PNG.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `${safeFilename()}-trang${note.pageIndex + 1}.png`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return blob;
  }

  async function exportPdf() {
    const pagesData = [];
    for (let i = 0; i < note.pages.length; i++) {
      const canvas = renderPageToCanvas(i, 1.5);
      pagesData.push(canvas.toDataURL('image/jpeg', 0.92));
    }
    const printWin = window.open('', '_blank');
    if (!printWin) throw new Error('Trình duyệt chặn cửa sổ in. Hãy cho phép popup để xuất PDF.');
    const body = pagesData.map(src =>
      `<div style="page-break-after:always;margin:0;padding:0"><img src="${src}" style="width:100%;display:block"/></div>`
    ).join('');
    printWin.document.write(`<!doctype html><html><head><title>${safeFilename()}</title>
      <style>@page{margin:12mm} body{margin:0} img{width:100%;display:block}</style></head>
      <body>${body}<script>onload=()=>{print();setTimeout(()=>close(),800)}<\/script></body></html>`);
    printWin.document.close();
    return true;
  }

  let spaceHeld = false;
  function spaceDown(event) {
    if (event.code !== 'Space' || event.defaultPrevented) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, button, [contenteditable=true]')) return;
    if (event.target instanceof Element &&
      (event.target === document.body || stage.contains(event.target))) {
      event.preventDefault();
      spaceHeld = true;
    }
  }

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', event => {
    if (pointerGroup.has(event.pointerId)) updatePointer(event);
  });
  canvas.addEventListener('pointerup', event => pointerEnd(event, false));
  canvas.addEventListener('pointercancel', event => pointerEnd(event, true));
  canvas.addEventListener('lostpointercapture', event => pointerEnd(event, true));
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if (gesture && gesture.kind !== 'pan') return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    if (event.ctrlKey || event.metaKey) {
      zoomAt(Math.exp(-event.deltaY * unit * 0.002), local(event));
    } else {
      setCamera({ ...camera, x: camera.x - event.deltaX * unit, y: camera.y - event.deltaY * unit });
    }
  }, { passive: false });
  window.addEventListener('keydown', spaceDown);
  window.addEventListener('keyup', event => {
    if (event.code === 'Space') spaceHeld = false;
  });
  window.addEventListener('blur', () => {
    spaceHeld = false;
    cancelInteraction();
    requestDraw();
  });
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persist();
  });
  new ResizeObserver(resize).observe(stage);
  resize();



  async function loadPdfjs() {
    if (window.__inkPdfjs) return window.__inkPdfjs;
    const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';
    window.__inkPdfjs = pdfjs;
    return pdfjs;
  }

  async function renderPdfPage(pdf, pageNumber, maxWidth = paperWidth - 40) {
    const pdfPage = await pdf.getPage(pageNumber);
    const unscaled = pdfPage.getViewport({ scale: 1 });
    const scale = maxWidth / unscaled.width;
    const viewport = pdfPage.getViewport({ scale: scale * 2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });
    await pdfPage.render({ canvasContext: ctx, viewport }).promise;
    return {
      src: canvas.toDataURL('image/jpeg', 0.85),
      w: maxWidth,
      h: unscaled.height * scale,
    };
  }

  async function importPdfFile(file) {
    if (!file || (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name || ''))) {
      throw new Error('Chọn file PDF');
    }
    const pdfjs = await loadPdfjs();
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buffer }).promise;
    // All PDF pages in ONE continuous window (seamless scroll, no page split)
    const maxPages = Math.min(pdf.numPages, 30);
    const layers = [];
    let totalH = 0;
    let pageW = paperWidth - 40;
    for (let i = 1; i <= maxPages; i++) {
      const rendered = await renderPdfPage(pdf, i);
      layers.push({ src: rendered.src, w: rendered.w, h: rendered.h });
      pageW = rendered.w;
      totalH += rendered.h;
    }
    if (!layers.length) throw new Error('PDF không có trang');
    const margin = 20;
    const continuousHeight = Math.max(3200, margin + totalH + 280);
    pushHistory();
    note = {
      title: (file.name || 'PDF').replace(/\.pdf$/i, '') || 'PDF',
      pages: [{
        paper: 'blank',
        height: continuousHeight,
        marks: [],
        bg: {
          src: layers[0].src,
          layers,
          x: margin,
          y: margin,
          scaleX: 1,
          scaleY: 1,
          w: pageW,
          h: totalH,
        },
      }],
      pageIndex: 0,
    };
    camera = fittedCamera();
    placeInitialCamera = true;
    selection = new Set();
    undoStack = [];
    redoStack = [];
    changed({ save: true });
    requestDraw();
    return { pageCount: layers.length };
  }

  function setBackgroundTransform({ scaleX, scaleY, x, y } = {}) {
    if (!page().bg) return false;
    commit(withPage(p => ({ ...p, bg: { ...p.bg, scaleX: 1, scaleY: 1, x: 20, y: 20, gaps: [] }, height: Math.max(p.height, (p.bg.h || 0) + 220) })));
    return true;
  }

  function clearBackground() {
    if (!page().bg) return false;
    commit(withPage(p => ({ ...p, bg: null })));
    return true;
  }

  function switchToNote(id) {
    if (id === noteId) return false;
    const target = library.notes.find(n => n.id === id);
    if (!target) return false;
    pendingSave = true;
    persist();
    noteId = target.id;
    note = noteFromEntry(target);
    camera = library.cameras?.[noteId] ?? fittedCamera();
    placeInitialCamera = !library.cameras?.[noteId];
    selection = new Set();
    undoStack = [];
    redoStack = [];
    library = { ...library, activeNoteId: noteId };
    saveLibrary(library);
    saved = true;
    saveError = false;
    notify();
    requestDraw();
    return true;
  }

  function createNotebook(name = 'Sổ mới') {
    const nb = { id: uid('nb'), name: String(name || 'Sổ mới').trim() || 'Sổ mới', createdAt: Date.now() };
    library = { ...library, notebooks: [...library.notebooks, nb] };
    saveLibrary(library);
    notify();
    return nb;
  }

  function renameNotebook(id, name) {
    const next = String(name || '').trim();
    if (!next) return false;
    library = {
      ...library,
      notebooks: library.notebooks.map(nb => nb.id === id ? { ...nb, name: next } : nb),
    };
    saveLibrary(library);
    notify();
    return true;
  }

  function deleteNotebook(id) {
    if (library.notebooks.length <= 1) return false;
    const remainingNotes = library.notes.filter(n => n.notebookId !== id);
    if (!remainingNotes.length) return false;
    const notebooks = library.notebooks.filter(nb => nb.id !== id);
    let activeNoteId = library.activeNoteId;
    if (!remainingNotes.some(n => n.id === activeNoteId)) activeNoteId = remainingNotes[0].id;
    library = { ...library, notebooks, notes: remainingNotes, activeNoteId };
    saveLibrary(library);
    if (activeNoteId !== noteId) switchToNote(activeNoteId);
    else notify();
    return true;
  }

  function createNote(notebookId) {
    const nbId = library.notebooks.some(nb => nb.id === notebookId)
      ? notebookId
      : (library.notes.find(n => n.id === noteId)?.notebookId || library.notebooks[0].id);
    pendingSave = true;
    persist();
    const id = uid('note');
    const blank = blankNote();
    const entry = {
      id,
      notebookId: nbId,
      title: blank.title,
      pages: blank.pages,
      pageIndex: 0,
      updatedAt: Date.now(),
    };
    library = {
      ...library,
      notes: [...library.notes, entry],
      activeNoteId: id,
    };
    saveLibrary(library);
    noteId = id;
    note = noteFromEntry(entry);
    camera = fittedCamera();
    placeInitialCamera = true;
    selection = new Set();
    undoStack = [];
    redoStack = [];
    saved = true;
    notify();
    requestDraw();
    return entry;
  }

  function deleteNote(id) {
    if (library.notes.length <= 1) return false;
    const nextNotes = library.notes.filter(n => n.id !== id);
    const cameras = { ...library.cameras };
    delete cameras[id];
    let activeNoteId = library.activeNoteId === id ? nextNotes[0].id : library.activeNoteId;
    library = { ...library, notes: nextNotes, cameras, activeNoteId };
    saveLibrary(library);
    if (id === noteId) switchToNote(activeNoteId);
    else notify();
    return true;
  }

  function renameNote(id, title) {
    const next = String(title || '').trim();
    if (!next) return false;
    library = {
      ...library,
      notes: library.notes.map(n => n.id === id ? { ...n, title: next, updatedAt: Date.now() } : n),
    };
    if (id === noteId) note = { ...note, title: next };
    saveLibrary(library);
    notify();
    return true;
  }

  return {
    getState,
    setTool(next) {
      if (!tools.has(next) || next === tool) return;
      cancelInteraction();
      tool = next;
      if (next !== 'select') selection = new Set();
      changed();
    },
    setBrush({ color, width: size, dashed, strokeStyle, shapeFill }) {
      if (typeof color === 'string') brush.color = color;
      if (Number.isFinite(size)) brush.width = clamp(size, 0.2, 60);
      if (typeof dashed === 'boolean') brush.dashed = dashed;
      if (typeof strokeStyle === 'string') brush.strokeStyle = strokeStyle;
      if (shapeFill === null || typeof shapeFill === 'string') brush.shapeFill = shapeFill;
    },
    setEraserSize(size) {
      if (Number.isFinite(size)) eraserSize = clamp(size, eraserSizes.min, eraserSizes.max);
    },
    setPaper(paper) {
      if (!paperKinds.has(paper) || page().paper === paper) return;
      commit(withPage(p => ({ ...p, paper })));
    },
    setTitle(title) {
      if (typeof title !== 'string' || title === note.title) return;
      note = { ...note, title };
      changed({ save: true });
    },
    undo: () => restore(undoStack, redoStack),
    redo: () => restore(redoStack, undoStack),
    clearSelection,
    deleteSelection,
    duplicateSelection,
    addPage,
    deletePage,
    goToPage,
    insertImageFile,
    importPdfFile,
    setBackgroundTransform,
    clearBackground,
    newNote(notebookId) {
      return createNote(notebookId);
    },
    openNote(id) {
      return switchToNote(id);
    },
    createNotebook,
    renameNotebook,
    deleteNotebook,
    deleteNote,
    renameNote,
    getLibrary() {
      return getState().library;
    },
    zoomBy(factor) {
      if (factor > 0 && Number.isFinite(factor)) zoomAt(factor, { x: width / 2, y: height / 2 });
    },
    fit: () => setCamera(fittedCamera()),
    exportPng,
    exportPdf,
  };
}
