/* Traço Livre — modelo, geometria, histórico e persistência (original) */
'use strict';

var STORAGE_KEY = 'traco-livre:v2';
var LEGACY_STORAGE_KEY = 'traco-livre:v1';
var THEME_KEY = 'traco-livre:theme';

var STROKE_COLORS = ['#232338', '#e03131', '#f08c00', '#2f9e44', '#1971c2', '#7048e8', '#0ca678', '#e64980', '#ffffff', '#868e96'];
var FILL_COLORS = ['transparent', '#ffe8cc', '#d3f9d8', '#d0ebff', '#e5dbff', '#ffd8d8', '#fff3bf', '#c3fae8', '#ffd6e8', '#e7f5ff'];
var PAPER_PRESETS = [
  { name: 'Branco', value: '#fbfbff' },
  { name: 'Creme', value: '#fff6dd' },
  { name: 'Menta', value: '#e9fbf3' },
  { name: 'Céu', value: '#eaf4ff' },
  { name: 'Rosa', value: '#fff0f6' },
  { name: 'Grafite', value: '#2a2c38' },
  { name: 'Noite', value: '#171822' }
];
var FONT_STACK = "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
var FONT_STACKS = {
  sans: FONT_STACK,
  serif: "Georgia, 'Times New Roman', serif",
  mono: "Consolas, 'Courier New', monospace",
  hand: "'Segoe Print', 'Bradley Hand', cursive"
};
var GRID_STEP = 20;

var WIDTHS = { thin: 1.8, medium: 3.2, bold: 5.2 };

var defaults = {
  stroke: '#232338',
  fill: 'transparent',
  strokeWidth: WIDTHS.medium,
  strokeStyle: 'solid',
  opacity: 1,
  roughness: 0.6,
  cornerRadius: 14,
  fontSize: 20,
  arrowStyle: 'straight',
  arrowHead: 'end',
  fontFamily: 'sans',
  bold: false,
  italic: false
};

/* ---------- estado global ---------- */
var boards = [];
var activeBoardId = null;
var board = null;               // quadro ativo
var camera = { x: 0, y: 0, zoom: 1 };
var currentTool = 'select';
var selectedIds = new Set();
var clipboardEls = [];
var pastStack = [];
var futureStack = [];
var showGrid = true;
var snapToGrid = false;
var spaceDown = false;
var hoverElId = null;
var editing = null;             // editor de texto aberto
var textDefaultsDirty = false;

function elements() { return board ? board.elements : []; }

function makeElement(type, x, y, w, h, extra) {
  var el = {
    id: uid(),
    type: type,
    x: x, y: y, w: Math.max(1, w), h: Math.max(1, h),
    angle: 0,
    stroke: defaults.stroke,
    fill: defaults.fill,
    strokeWidth: defaults.strokeWidth,
    strokeStyle: defaults.strokeStyle,
    opacity: defaults.opacity,
    roughness: defaults.roughness,
    cornerRadius: defaults.cornerRadius,
    seed: Math.floor(Math.random() * 1e9) + 1,
    locked: false,
    hidden: false,
    groupId: null,
    name: '',
    label: '',
    labelFontSize: 0,
    points: null,
    text: '',
    fontSize: defaults.fontSize,
    fontFamily: defaults.fontFamily,
    bold: defaults.bold,
    italic: defaults.italic,
    arrowStyle: defaults.arrowStyle,
    arrowHead: defaults.arrowHead,
    flipX: false,
    flipY: false,
    crop: null,
    startBind: null,
    endBind: null,
    src: ''
  };
  if (extra) Object.assign(el, extra);
  return el;
}

function friendlyName(el) {
  if (el.name) return el.name;
  if (el.type === 'text' && el.text) return el.text.split('\n')[0].slice(0, 32);
  if (el.label) return el.label.split('\n')[0].slice(0, 32);
  var names = {
    rect: 'Retângulo', ellipse: 'Elipse', diamond: 'Losango', triangle: 'Triângulo',
    star: 'Estrela', line: 'Linha', arrow: 'Seta', freedraw: 'Desenho livre',
    text: 'Texto', image: 'Imagem', frame: 'Moldura', sticky: 'Nota adesiva'
  };
  return names[el.type] || el.type;
}

/* ---------- persistência ---------- */
function stripInternal(els) {
  return els.map(function (el) {
    var c = {};
    Object.keys(el).forEach(function (k) { if (k.charAt(0) !== '_') c[k] = el[k]; });
    return c;
  });
}
function rehydrateImages(els) {
  els.forEach(function (el) {
    if (el.type === 'image' && el.src && !el._img) {
      var img = new Image();
      img.onload = function () { requestDraw(); syncLayers(); };
      img.src = el.src;
      el._img = img;
    }
  });
}
function loadStore() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    var migrated = false;
    if (!raw) {
      // Migração da v1: preserva os quadros reais, mas descarta o quadro
      // de demonstração ("Meu primeiro desenho") para abrir sempre em branco.
      var legacy = null;
      try { legacy = localStorage.getItem(LEGACY_STORAGE_KEY); } catch (e) {}
      if (!legacy) return false;
      raw = legacy;
      migrated = true;
    }
    var data = JSON.parse(raw);
    if (!data || !Array.isArray(data.boards) || !data.boards.length) return false;
    boards = data.boards;
    if (migrated) {
      boards = boards.filter(function (b) { return b.name !== 'Meu primeiro desenho'; });
      if (!boards.length) return false;
    }
    activeBoardId = data.activeId && boards.some(function (b) { return b.id === data.activeId; })
      ? data.activeId : boards[0].id;
    return true;
  } catch (e) { return false; }
}
function flushStore() {
  if (!board) return;
  board.camera = { x: camera.x, y: camera.y, zoom: camera.zoom };
  board.updatedAt = Date.now();
  try {
    var data = {
      boards: boards.map(function (b) {
        return {
          id: b.id, name: b.name, bg: b.bg, createdAt: b.createdAt,
          updatedAt: b.updatedAt, camera: b.camera,
          elements: stripInternal(b.elements || [])
        };
      }),
      activeId: activeBoardId
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) { /* armazenamento cheio/privado: segue sem salvar */ }
}
var saveStore = debounce(flushStore, 250);

function newBoard(name, withWelcome) {
  var b = {
    id: uid(),
    name: name || 'Quadro sem título',
    bg: '#fbfbff',
    elements: [],
    camera: null,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  boards.push(b);
  return b;
}
function activateBoard(b, restoreCamera) {
  board = b;
  activeBoardId = b.id;
  selectedIds = new Set();
  pastStack = []; futureStack = [];
  rehydrateImages(board.elements);
  if (restoreCamera && board.camera) {
    camera = { x: board.camera.x, y: board.camera.y, zoom: board.camera.zoom || 1 };
  }
  pushInitialHistory();
  saveStore();
}
function snapshot() {
  return JSON.stringify({ elements: stripInternal(elements()), bg: board.bg });
}
function snapshotPlain() { return snapshot(); }
function pushInitialHistory() {
  pastStack = [snapshot()];
  futureStack = [];
}
function restoreSnapshot(snap) {
  var data = JSON.parse(snap);
  board.elements = data.elements || [];
  if (data.bg) board.bg = data.bg;
  rehydrateImages(board.elements);
  pruneSelection();
}
/* Modelo de histórico: pastStack[topo] é sempre o estado ATUAL.
   commitChange() é chamado após uma mutação e empilha o novo estado. */
function afterHistoryChange() {
  pruneSelection();
  updateUndoButtons();
  syncStylePanel();
  syncLayers();
  syncPaperSwatches();
  renderBoardsList();
  saveStore();
  requestDraw(true);
}
function updateUndoButtons() {
  var u = $('#btnUndo'), r = $('#btnRedo');
  if (u) u.disabled = pastStack.length <= 1;
  if (r) r.disabled = futureStack.length === 0;
}

function commitChange() {
  pastStack.push(snapshot());
  if (pastStack.length > 120) pastStack.shift();
  futureStack = [];
  updateUndoButtons();
  saveStore();
  renderBoardsList();
}
function undo() {
  if (pastStack.length <= 1) { toast('Nada para desfazer'); return; }
  futureStack.push(pastStack.pop());
  restoreSnapshot(pastStack[pastStack.length - 1]);
  afterHistoryChange();
}
function redo() {
  if (!futureStack.length) { toast('Nada para refazer'); return; }
  var next = futureStack.pop();
  pastStack.push(next);
  restoreSnapshot(next);
  afterHistoryChange();
}

/* ---------- seleção ---------- */
function byId(id) {
  return elements().find(function (e) { return e.id === id; }) || null;
}
function getSelectedEls() {
  return elements().filter(function (e) { return selectedIds.has(e.id); });
}
function pruneSelection() {
  var ids = {};
  elements().forEach(function (e) { ids[e.id] = true; });
  selectedIds.forEach(function (id) { if (!ids[id]) selectedIds.delete(id); });
}
function expandToGroup(el) {
  if (!el || !el.groupId) return [el];
  return elements().filter(function (e) { return e.groupId === el.groupId; });
}
function selectElement(el, toggle) {
  if (toggle) {
    var grp = expandToGroup(el);
    var allSel = grp.every(function (e) { return selectedIds.has(e.id); });
    grp.forEach(function (e) { if (allSel) selectedIds.delete(e.id); else selectedIds.add(e.id); });
  } else {
    selectedIds = new Set(expandToGroup(el).map(function (e) { return e.id; }));
  }
  pruneSelection();
  onSelectionChanged();
}
function clearSelection() {
  if (selectedIds.size) { selectedIds = new Set(); onSelectionChanged(); }
}
function onSelectionChanged() {
  syncStylePanel();
  syncLayers();
  updateAlignBar();
  requestDraw();
}

/* ---------- geometria ---------- */
function elCenter(el) { return { x: el.x + el.w / 2, y: el.y + el.h / 2 }; }
function worldFromLocal(el, lx, ly) {
  var c = elCenter(el);
  var r = rotatePt(lx - el.w / 2, ly - el.h / 2, el.angle);
  return { x: c.x + r.x, y: c.y + r.y };
}
function localFromWorld(el, p) {
  var c = elCenter(el);
  var r = rotatePt(p.x - c.x, p.y - c.y, -el.angle);
  return { x: r.x + el.w / 2, y: r.y + el.h / 2 };
}
function cornersWorld(el) {
  var cs = [
    worldFromLocal(el, 0, 0), worldFromLocal(el, el.w, 0),
    worldFromLocal(el, el.w, el.h), worldFromLocal(el, 0, el.h)
  ];
  if ((el.type === 'arrow' || el.type === 'line') && el.points) {
    arrowDisplayPoints(el).forEach(function (pt) { cs.push(worldFromLocal(el, pt[0], pt[1])); });
  }
  return cs;
}
/* Pontos de exibição de setas ligadas (binding): extremidade segue a forma */
function arrowDisplayPoints(el) {
  if (!el || !el.points) return el ? el.points : [];
  var pts = el.points.map(function (p) { return [p[0], p[1]]; });
  function applyBind(bind, idx) {
    if (!bind) return;
    var target = byId(bind.elId);
    if (!target) return;
    var wp = worldFromLocal(target, clamp(bind.ax, 0, 1) * target.w, clamp(bind.ay, 0, 1) * target.h);
    var lp = localFromWorld(el, wp);
    pts[idx] = [lp.x, lp.y];
  }
  if (el.type === 'arrow') {
    applyBind(el.startBind, 0);
    applyBind(el.endBind, pts.length - 1);
  }
  return pts;
}
function aabbOf(el) {
  var cs = cornersWorld(el);
  var xs = cs.map(function (c) { return c.x; }), ys = cs.map(function (c) { return c.y; });
  return {
    minX: Math.min.apply(null, xs), maxX: Math.max.apply(null, xs),
    minY: Math.min.apply(null, ys), maxY: Math.max.apply(null, ys)
  };
}
function boundsOf(list) {
  if (!list.length) return null;
  var r = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  list.forEach(function (el) {
    var b = aabbOf(el);
    r.minX = Math.min(r.minX, b.minX); r.maxX = Math.max(r.maxX, b.maxX);
    r.minY = Math.min(r.minY, b.minY); r.maxY = Math.max(r.maxY, b.maxY);
  });
  return r;
}
function starPoints(w, h, spikes) {
  spikes = spikes || 5;
  var cx = w / 2, cy = h / 2, rx = w / 2, ry = h / 2, pts = [];
  for (var i = 0; i < spikes * 2; i++) {
    var r = (i % 2 === 0) ? 1 : 0.48;
    var a = (Math.PI * i) / spikes - Math.PI / 2;
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  return pts;
}
function shapePolygon(el) {
  if (el.type === 'diamond') return [[el.w / 2, 0], [el.w, el.h / 2], [el.w / 2, el.h], [0, el.h / 2]];
  if (el.type === 'triangle') return [[el.w / 2, 0], [el.w, el.h], [0, el.h]];
  if (el.type === 'star') return starPoints(el.w, el.h, 5);
  return null;
}
function hitElement(el, p) {
  if (el.hidden || el.locked) return false;
  var lp = localFromWorld(el, p);
  var pad = Math.max(8 / camera.zoom, el.strokeWidth * 0.9);
  var x = lp.x, y = lp.y;
  if (el.type === 'ellipse') {
    var dx = (x - el.w / 2) / (el.w / 2 + pad), dy = (y - el.h / 2) / (el.h / 2 + pad);
    if (el.w < 2 || el.h < 2) return Math.abs(dx) <= 1.4 && Math.abs(dy) <= 1.4;
    return dx * dx + dy * dy <= 1;
  }
  if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') {
    if (!el.points || el.points.length < 2) return false;
    var thr = Math.max(10 / camera.zoom, el.strokeWidth * 1.4);
    var pts = el.type === 'arrow' ? arrowDisplayPoints(el) : el.points;
    for (var i = 1; i < pts.length; i++) {
      var a = { x: pts[i - 1][0], y: pts[i - 1][1] };
      var b = { x: pts[i][0], y: pts[i][1] };
      if (distToSegment({ x: x, y: y }, a, b) <= thr) return true;
    }
    return false;
  }
  var poly = shapePolygon(el);
  if (poly) {
    var exp = poly.map(function (pt) {
      return [pt[0] + (pt[0] < el.w / 2 ? -pad : pad), pt[1] + (pt[1] < el.h / 2 ? -pad : pad)];
    });
    return pointInPolygon({ x: x, y: y }, exp);
  }
  return x >= -pad && x <= el.w + pad && y >= -pad && y <= el.h + pad;
}
function topAt(p) {
  var els = elements();
  for (var i = els.length - 1; i >= 0; i--) {
    if (hitElement(els[i], p)) return els[i];
  }
  return null;
}

/* Normaliza pontos de linha/seta/desenho livre (ângulo qualquer, via centro) */
function normalizePoints(el) {
  if (!el.points || !el.points.length) return;
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  el.points.forEach(function (pt) {
    minX = Math.min(minX, pt[0]); maxX = Math.max(maxX, pt[0]);
    minY = Math.min(minY, pt[1]); maxY = Math.max(maxY, pt[1]);
  });
  var rw = maxX - minX, rh = maxY - minY;
  if (rw < 2) { var add = (2 - rw) / 2; minX -= add; maxX += add; rw = 2; }
  if (rh < 2) { var add2 = (2 - rh) / 2; minY -= add2; maxY += add2; rh = 2; }
  var oldC = elCenter(el);
  var oldCenterLocal = { x: el.w / 2, y: el.h / 2 };
  var newCenterLocalOld = { x: minX + rw / 2, y: minY + rh / 2 };
  var deltaLocal = { x: newCenterLocalOld.x - oldCenterLocal.x, y: newCenterLocalOld.y - oldCenterLocal.y };
  var deltaWorld = rotatePt(deltaLocal.x, deltaLocal.y, el.angle);
  var newC = { x: oldC.x + deltaWorld.x, y: oldC.y + deltaWorld.y };
  el.points = el.points.map(function (pt) { return [pt[0] - minX, pt[1] - minY]; });
  el.w = rw; el.h = rh;
  el.x = newC.x - rw / 2; el.y = newC.y - rh / 2;
}
function setLinePoint(el, idx, worldPt) {
  var lp = localFromWorld(el, worldPt);
  if (!el.points[idx]) el.points[idx] = [lp.x, lp.y];
  else { el.points[idx][0] = lp.x; el.points[idx][1] = lp.y; }
  normalizePoints(el);
}

/* ---------- texto: medição e quebra ---------- */
function measureTextEl(el) {
  // usa um canvas temporário de medição
  var m = measureCtx;
  m.font = textFont(el);
  var lines = (el.text || '').split('\n');
  var w = 0;
  lines.forEach(function (ln) { w = Math.max(w, m.measureText(ln || ' ').width); });
  el.w = Math.max(10, Math.ceil(w));
  el.h = Math.max(10, Math.ceil(lines.length * el.fontSize * 1.3));
}
function styleFont(el, size) {
  return (el && el.italic ? 'italic ' : '') + (el && el.bold ? '700 ' : '600 ') + size + 'px ' +
    ((el && FONT_STACKS[el.fontFamily]) || FONT_STACK);
}
function textFont(el) { return styleFont(el, el.fontSize); }
function labelFontSize(el) {
  if (el.labelFontSize > 0) return el.labelFontSize;
  return clamp(Math.min(el.w, el.h) * 0.14, 11, 22);
}
function wrapLabel(el) {
  var fs = labelFontSize(el);
  var m = measureCtx;
  m.font = styleFont(el, fs);
  var maxW = Math.max(20, el.w - 20);
  var out = [];
  (el.label || '').split('\n').forEach(function (para) {
    var words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); return; }
    var line = '';
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (m.measureText(test).width > maxW && line) { out.push(line); line = word; }
      else line = test;
    });
    if (line) out.push(line);
  });
  return { lines: out, fontSize: fs };
}

/* ---------- operações ---------- */
function removeElements(ids) {
  var before = snapshot();
  board.elements = elements().filter(function (e) { return ids.indexOf(e.id) === -1; });
  ids.forEach(function (id) { selectedIds.delete(id); });
  commitChange(before);
  onSelectionChanged();
  syncLayers();
  requestDraw(true);
  toast(ids.length === 1 ? 'Elemento excluído.' : 'Elementos excluídos.', 'Desfazer', function () { undo(); });
}
function duplicateSelected() {
  var sel = getSelectedEls().filter(function (e) { return !e.hidden; });
  if (!sel.length) { toast('Selecione algum elemento primeiro'); return; }
  var before = snapshot();
  var groupMap = {};
  var copies = sel.map(function (el) {
    var c = clone(stripInternal([el])[0]);
    c.id = uid(); c.x += 22; c.y += 22;
    if (el.groupId) {
      if (!groupMap[el.groupId]) groupMap[el.groupId] = uid();
      c.groupId = groupMap[el.groupId];
    }
    board.elements.push(c);
    return c;
  });
  rehydrateImages(copies);
  selectedIds = new Set(copies.map(function (c) { return c.id; }));
  commitChange(before);
  onSelectionChanged(); syncLayers(); requestDraw(true);
  toast(copies.length === 1 ? 'Elemento duplicado' : copies.length + ' elementos duplicados');
}
function copySelected() {
  var sel = getSelectedEls();
  if (!sel.length) { toast('Nada selecionado para copiar'); return; }
  clipboardEls = clone(stripInternal(sel));
  try { localStorage.setItem('traco-livre:clip', JSON.stringify(clipboardEls)); } catch (e) {}
  toast(sel.length === 1 ? 'Copiado' : sel.length + ' elementos copiados');
}
function pasteClipboard() {
  var src = clipboardEls;
  if (!src || !src.length) {
    try { src = JSON.parse(localStorage.getItem('traco-livre:clip') || '[]'); } catch (e) { src = []; }
  }
  if (!src.length) { toast('Nada para colar'); return; }
  var before = snapshot();
  var groupMap = {};
  var copies = src.map(function (el) {
    var c = clone(el);
    c.id = uid(); c.x += 26; c.y += 26; c.locked = false;
    if (el.groupId) {
      if (!groupMap[el.groupId]) groupMap[el.groupId] = uid();
      c.groupId = groupMap[el.groupId];
    }
    board.elements.push(c);
    return c;
  });
  rehydrateImages(copies);
  selectedIds = new Set(copies.map(function (c) { return c.id; }));
  commitChange(before);
  onSelectionChanged(); syncLayers(); requestDraw(true);
}
function moveZ(ids, dir) {
  var before = snapshot();
  var els = elements();
  var idxs = els.map(function (e, i) { return ids.indexOf(e.id) !== -1 ? i : -1; })
    .filter(function (i) { return i >= 0; });
  if (dir > 0) { // para frente: do maior índice para o menor
    idxs.sort(function (a, b) { return b - a; }).forEach(function (i) {
      if (i < els.length - 1) { var t = els[i]; els[i] = els[i + 1]; els[i + 1] = t; }
    });
  } else {
    idxs.sort(function (a, b) { return a - b; }).forEach(function (i) {
      if (i > 0) { var t = els[i]; els[i] = els[i - 1]; els[i - 1] = t; }
    });
  }
  commitChange(before);
  syncLayers(); requestDraw(true);
}
function groupSelected() {
  var sel = getSelectedEls();
  if (sel.length < 2) { toast('Selecione pelo menos 2 elementos para agrupar'); return; }
  var before = snapshot();
  var g = uid();
  sel.forEach(function (el) { el.groupId = g; });
  commitChange(before);
  toast('Elementos agrupados');
}
function ungroupSelected() {
  var sel = getSelectedEls();
  if (!sel.some(function (e) { return e.groupId; })) { toast('Seleção não está agrupada'); return; }
  var before = snapshot();
  sel.forEach(function (el) { el.groupId = null; });
  commitChange(before);
  toast('Grupo desfeito');
}
function alignSelected(mode) {
  var sel = getSelectedEls().filter(function (e) { return !e.locked; });
  if (sel.length < 2) return;
  var before = snapshot();
  var R = boundsOf(sel);
  if (mode === 'distribute-h' || mode === 'distribute-v') {
    if (sel.length < 3) { toast('Precisa de pelo menos 3 elementos'); return; }
    var horiz = mode === 'distribute-h';
    var sorted = sel.slice().sort(function (a, b) {
      var ba = aabbOf(a), bb = aabbOf(b);
      return horiz ? (ba.minX - bb.minX) : (ba.minY - bb.minY);
    });
    var first = aabbOf(sorted[0]), last = aabbOf(sorted[sorted.length - 1]);
    var span = horiz ? (last.maxX - first.minX) : (last.maxY - first.minY);
    var total = 0;
    sorted.forEach(function (el) { var b = aabbOf(el); total += horiz ? (b.maxX - b.minX) : (b.maxY - b.minY); });
    var gap = (span - total) / (sorted.length - 1);
    var cursor = horiz ? first.minX : first.minY;
    sorted.forEach(function (el, i) {
      var b = aabbOf(el);
      if (horiz) { el.x += cursor - b.minX; cursor += (b.maxX - b.minX) + gap; }
      else { el.y += cursor - b.minY; cursor += (b.maxY - b.minY) + gap; }
    });
  } else {
    sel.forEach(function (el) {
      var b = aabbOf(el), w = b.maxX - b.minX, h = b.maxY - b.minY;
      if (mode === 'left') el.x += R.minX - b.minX;
      else if (mode === 'right') el.x += R.maxX - b.maxX;
      else if (mode === 'center-h') el.x += (R.minX + R.maxX) / 2 - (b.minX + b.maxX) / 2;
      else if (mode === 'top') el.y += R.minY - b.minY;
      else if (mode === 'bottom') el.y += R.maxY - b.maxY;
      else if (mode === 'center-v') el.y += (R.minY + R.maxY) / 2 - (b.minY + b.maxY) / 2;
      void w; void h;
    });
  }
  commitChange(before);
  requestDraw(true);
}
