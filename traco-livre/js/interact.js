/* Traço Livre — interação: ponteiro, gestos, teclado e editor de texto */
'use strict';

var pointers = new Map();
var gesture = null;
var pinch = null;
var nudgeBefore = null;
var nudgeTimer = null;
var insertCascade = 0;

function snapValue(v) { return snapToGrid ? Math.round(v / GRID_STEP) * GRID_STEP : v; }
function snapPoint(p) { return { x: snapValue(p.x), y: snapValue(p.y) }; }
function canvasPos(e) {
  var r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, clientX: e.clientX, clientY: e.clientY };
}
function setToolCursor() {
  if (!canvas) return;
  if (spaceDown || currentTool === 'hand') canvas.style.cursor = spaceDown ? 'grabbing' : 'grab';
  else if (currentTool === 'text') canvas.style.cursor = 'text';
  else if (currentTool === 'select') canvas.style.cursor = 'default';
  else if (currentTool === 'eraser') canvas.style.cursor = 'crosshair';
  else canvas.style.cursor = 'crosshair';
}
function showHintForTool() {
  var hints = {
    select: 'Clique para selecionar · arraste para mover · Shift + clique = vários · duplo clique em forma = texto dentro',
    hand: 'Arraste para mover o quadro · Ctrl + roda do mouse = zoom',
    freedraw: 'Arraste para desenhar à mão livre',
    eraser: 'Clique ou arraste sobre elementos para apagar',
    rect: 'Arraste para criar · Shift = quadrado perfeito',
    ellipse: 'Arraste para criar · Shift = círculo perfeito',
    diamond: 'Arraste para criar · Shift = losango proporcional',
    triangle: 'Arraste para criar',
    star: 'Arraste para criar sua estrela',
    line: 'Arraste para traçar · Shift = ângulo de 45°',
    arrow: 'Arraste para traçar · Shift = ângulo de 45°',
    text: 'Clique no quadro e escreva · Ctrl + Enter confirma',
    frame: 'Arraste para criar uma moldura com título (duplo clique no título para renomear)',
    sticky: 'Arraste para criar uma nota adesiva · duplo clique para escrever nela',
    laser: 'Arraste para desenhar o feixe a laser (some sozinho)',
    stamp: 'Clique no quadro para colar o carimbo da biblioteca'
  };
  setHint(hints[currentTool] || '');
}

/* ---------- alças ---------- */
function hitHandle(world) {
  var sel = getSelectedEls();
  var thr = 12 / camera.zoom;
  if (sel.length === 1) {
    var el = sel[0];
    if (editing && editing.elId === el.id) return null;
    var hp = handlePositions(el);
    if (dist(world, hp.rotate) <= thr) return { kind: 'rotate' };
    var names = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    for (var i = 0; i < names.length; i++) {
      if (dist(world, hp[names[i]]) <= thr) return { kind: 'resize', handle: names[i] };
    }
    if ((el.type === 'line' || el.type === 'arrow') && el.points && el.points.length >= 2) {
      var dispPts = el.type === 'arrow' ? arrowDisplayPoints(el) : el.points;
      for (var j = 0; j < dispPts.length; j++) {
        var wp = worldFromLocal(el, dispPts[j][0], dispPts[j][1]);
        if (dist(world, wp) <= thr) return { kind: 'endpoint', index: j };
      }
    }
  } else if (sel.length > 1) {
    var R = boundsOf(sel);
    if (!R) return null;
    var pts = {
      nw: { x: R.minX, y: R.minY }, n: { x: (R.minX + R.maxX) / 2, y: R.minY },
      ne: { x: R.maxX, y: R.minY }, e: { x: R.maxX, y: (R.minY + R.maxY) / 2 },
      se: { x: R.maxX, y: R.maxY }, s: { x: (R.minX + R.maxX) / 2, y: R.maxY },
      sw: { x: R.minX, y: R.maxY }, w: { x: R.minX, y: (R.minY + R.maxY) / 2 }
    };
    var names2 = Object.keys(pts);
    for (var i2 = 0; i2 < names2.length; i2++) {
      if (dist(world, pts[names2[i2]]) <= thr) return { kind: 'resize-multi', handle: names2[i2] };
    }
  }
  return null;
}
function cursorForHandle(h) {
  if (!h) return '';
  var map = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' };
  return map[h.handle] || 'default';
}

/* redimensionamento de um elemento (com rotação) */
function applyResizeSingle(el, el0, handle, curWorld, shiftKey) {
  var curLp = localFromWorld(el0, curWorld);
  var oldW = el0.w, oldH = el0.h;
  var left = 0, right = oldW, top = 0, bottom = oldH;
  if (handle.indexOf('w') !== -1) left = curLp.x;
  if (handle.indexOf('e') !== -1) right = curLp.x;
  if (handle.indexOf('n') !== -1) top = curLp.y;
  if (handle.indexOf('s') !== -1) bottom = curLp.y;
  if (right - left < 6) { if (handle.indexOf('w') !== -1) left = right - 6; else right = left + 6; }
  if (bottom - top < 6) { if (handle.indexOf('n') !== -1) top = bottom - 6; else bottom = top + 6; }
  var isCorner = handle.length === 2;
  if (shiftKey && isCorner) {
    var s = Math.max((right - left) / oldW, (bottom - top) / oldH);
    if (handle.indexOf('e') !== -1) right = left + oldW * s; else left = right - oldW * s;
    if (handle.indexOf('s') !== -1) bottom = top + oldH * s; else top = bottom - oldH * s;
  }
  var newW = right - left, newH = bottom - top;
  var sx = newW / Math.max(2, oldW), sy = newH / Math.max(2, oldH);
  var oldC = elCenter(el0);

  if (el.type === 'text') {
    var f = isCorner ? Math.sqrt(sx * sy) : (handle.indexOf('e') !== -1 || handle.indexOf('w') !== -1 ? sx : sy);
    el.fontSize = clamp(el0.fontSize * f, 8, 260);
    measureTextEl(el);
    var cLocalX = handle.indexOf('w') !== -1 ? oldW - el.w / 2 : (handle.indexOf('e') !== -1 ? el.w / 2 : oldW / 2);
    var cLocalY = handle.indexOf('n') !== -1 ? oldH - el.h / 2 : (handle.indexOf('s') !== -1 ? el.h / 2 : oldH / 2);
    var d = rotatePt(cLocalX - oldW / 2, cLocalY - oldH / 2, el0.angle);
    el.x = oldC.x + d.x - el.w / 2;
    el.y = oldC.y + d.y - el.h / 2;
    return;
  }

  el.w = newW; el.h = newH;
  if (el.points && el0.points) {
    el.points = el0.points.map(function (p) { return [p[0] * sx, p[1] * sy]; });
  }
  if (el.label) {
    var baseFs = el0.labelFontSize > 0 ? el0.labelFontSize : labelFontSize(el0);
    var lf = isCorner ? Math.sqrt(sx * sy) : (handle.indexOf('e') !== -1 || handle.indexOf('w') !== -1 ? sx : sy);
    el.labelFontSize = clamp(baseFs * lf, 8, 200);
  }
  var ncLocal = { x: (left + right) / 2, y: (top + bottom) / 2 };
  var dd = rotatePt(ncLocal.x - oldW / 2, ncLocal.y - oldH / 2, el0.angle);
  el.x = oldC.x + dd.x - newW / 2;
  el.y = oldC.y + dd.y - newH / 2;
}
function applyResizeMulti(list, snaps, R0, handle, curWorld, shiftKey) {
  var left = R0.minX, right = R0.maxX, top = R0.minY, bottom = R0.maxY;
  if (handle.indexOf('w') !== -1) left = curWorld.x;
  if (handle.indexOf('e') !== -1) right = curWorld.x;
  if (handle.indexOf('n') !== -1) top = curWorld.y;
  if (handle.indexOf('s') !== -1) bottom = curWorld.y;
  var ow = Math.max(2, R0.maxX - R0.minX), oh = Math.max(2, R0.maxY - R0.minY);
  if (right - left < 6) { if (handle.indexOf('w') !== -1) left = right - 6; else right = left + 6; }
  if (bottom - top < 6) { if (handle.indexOf('n') !== -1) top = bottom - 6; else bottom = top + 6; }
  var sx = (right - left) / ow, sy = (bottom - top) / oh;
  var isCorner = handle.length === 2;
  if (shiftKey && isCorner) { var s = Math.max(sx, sy); sx = s; sy = s; }
  var anchorX = handle.indexOf('e') !== -1 ? R0.minX : (handle.indexOf('w') !== -1 ? R0.maxX : R0.minX);
  var anchorY = handle.indexOf('s') !== -1 ? R0.minY : (handle.indexOf('n') !== -1 ? R0.maxY : R0.minY);
  snaps.forEach(function (snap) {
    var el = byId(snap.id);
    if (!el) return;
    var c0 = { x: snap.x + snap.w / 2, y: snap.y + snap.h / 2 };
    var ncx = anchorX + (c0.x - anchorX) * sx;
    var ncy = anchorY + (c0.y - anchorY) * sy;
    if (el.type === 'text') {
      var f = isCorner ? Math.sqrt(sx * sy) : (handle.indexOf('e') !== -1 || handle.indexOf('w') !== -1 ? sx : sy);
      el.fontSize = clamp(snap.fontSize * f, 8, 260);
      measureTextEl(el);
      el.x = ncx - el.w / 2; el.y = ncy - el.h / 2;
      return;
    }
    var nw = Math.max(4, snap.w * sx), nh = Math.max(4, snap.h * sy);
    if (snap.points) el.points = snap.points.map(function (p) { return [p[0] * sx, p[1] * sy]; });
    if (el.label) {
      var baseFs = snap.labelFontSize > 0 ? snap.labelFontSize : labelFontSize(snap);
      var lf = isCorner ? Math.sqrt(sx * sy) : (handle.indexOf('e') !== -1 || handle.indexOf('w') !== -1 ? sx : sy);
      el.labelFontSize = clamp(baseFs * lf, 8, 200);
    }
    el.w = nw; el.h = nh;
    el.x = ncx - nw / 2; el.y = ncy - nh / 2;
  });
}

/* ---------- editor de texto ---------- */
function openTextEditor(mode, el, worldPoint) {
  closeTextEditor(false);
  var ta = $('#textEditor');
  if (!ta) return;
  var before = snapshot();
  editing = {
    mode: mode,
    elId: el ? el.id : null,
    el: el || null,
    point: worldPoint || null,
    before: before,
    cancelled: false
  };
  ta.value = mode === 'text' && el ? (el.text || '') : (mode === 'label' && el ? (el.label || '') : '');
  ta.style.display = 'block';
  ta.placeholder = mode === 'new' ? 'Escreva aqui…' : 'Digite o texto…';
  syncEditorPosition();
  ta.focus();
  if (ta.value) ta.select();
  autoSizeEditor();
}
function editorFontSize() {
  if (!editing) return defaults.fontSize * camera.zoom;
  if (editing.mode === 'text' && editing.el) return editing.el.fontSize * camera.zoom;
  if (editing.mode === 'label' && editing.el) return labelFontSize(editing.el) * camera.zoom;
  return defaults.fontSize * camera.zoom;
}
function syncEditorPosition() {
  if (!editing) return;
  var ta = $('#textEditor');
  if (!ta) return;
  var wp;
  if (editing.mode === 'new') wp = editing.point;
  else if (editing.mode === 'label') {
    var b = aabbOf(editing.el);
    wp = { x: b.minX, y: Math.max(b.minY, (b.minY + b.maxY) / 2 - 30 / camera.zoom) };
  } else {
    wp = worldFromLocal(editing.el, 0, 0);
  }
  var sp = worldToScreen(wp.x, wp.y);
  ta.style.left = sp.x + 'px';
  ta.style.top = sp.y + 'px';
  var fs = editorFontSize();
  ta.style.fontSize = fs + 'px';
  ta.style.lineHeight = '1.3';
  if (editing.mode === 'label' && editing.el) {
    ta.style.width = Math.max(90, aabbOf(editing.el).maxX - aabbOf(editing.el).minX - 16 / camera.zoom) * camera.zoom + 'px';
    ta.style.textAlign = 'center';
  } else {
    ta.style.width = (editing.mode === 'text' && editing.el ? Math.max(140, editing.el.w * camera.zoom) : 280) + 'px';
    ta.style.textAlign = 'left';
  }
  // nunca deixar o editor para fora da tela (celular)
  var edW = parseFloat(ta.style.width) || 200;
  if (edW > viewW - 16) { edW = viewW - 16; ta.style.width = edW + 'px'; }
  var maxLeft = Math.max(8, viewW - edW - 8);
  var curLeft = parseFloat(ta.style.left) || 0;
  if (curLeft > maxLeft) ta.style.left = maxLeft + 'px';
  if (curLeft < 8) ta.style.left = '8px';
  var edH = ta.offsetHeight || 40;
  var curTop = parseFloat(ta.style.top) || 0;
  if (curTop + edH > viewH - 8) ta.style.top = Math.max(8, viewH - edH - 8) + 'px';
  ta.style.transform = 'none';
}
function autoSizeEditor() {
  var ta = $('#textEditor');
  if (!ta || !editing) return;
  ta.rows = 1;
  ta.style.height = 'auto';
  ta.style.height = Math.max(ta.scrollHeight, editorFontSize() * 1.6) + 'px';
}
function closeTextEditor(cancelled) {
  var ta = $('#textEditor');
  if (!editing) { if (ta) ta.style.display = 'none'; return; }
  var ed = editing;
  editing = null;
  if (ta) ta.style.display = 'none';
  if (cancelled || ed.cancelled) { requestDraw(true); return; }
  var val = ta ? ta.value : '';
  if (ed.mode === 'new') {
    if (val.trim()) {
      var el = makeElement('text', ed.point.x, ed.point.y, 10, 10);
      el.text = val.replace(/\s+$/, '');
      measureTextEl(el);
      board.elements.push(el);
      selectedIds = new Set([el.id]);
      commitChange();
      onSelectionChanged(); syncLayers();
    }
  } else if (ed.el && byId(ed.el.id)) {
    var el2 = byId(ed.el.id);
    var changed = false;
    if (ed.mode === 'text') {
      var t = val.replace(/\s+$/, '');
      if (t !== el2.text) {
        if (!t.trim()) {
          board.elements = elements().filter(function (e) { return e.id !== el2.id; });
          selectedIds.delete(el2.id);
        } else { el2.text = t; measureTextEl(el2); }
        changed = true;
      }
    } else if (ed.mode === 'label') {
      var t2 = val.trim();
      if (t2 !== el2.label) { el2.label = t2; changed = true; }
    }
    if (changed) { commitChange(); syncLayers(); onSelectionChanged(); }
  }
  requestDraw(true);
}
function bindTextEditor() {
  var ta = $('#textEditor');
  if (!ta) return;
  ta.addEventListener('keydown', function (e) {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (editing) editing.cancelled = true; closeTextEditor(true); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); closeTextEditor(false); }
  });
  ta.addEventListener('keyup', function (e) { e.stopPropagation(); });
  ta.addEventListener('input', autoSizeEditor);
  ta.addEventListener('blur', function () { closeTextEditor(false); });
  ta.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
}

/* ---------- gestos ---------- */
function cancelGesture() {
  if (!gesture) return;
  if (gesture.before && gesture.type !== 'marquee' && gesture.type !== 'pan') {
    restoreSnapshot(gesture.before);
  }
  if (gesture.createdId) {
    board.elements = elements().filter(function (e) { return e.id !== gesture.createdId; });
  }
  gesture = null;
  marqueeRect = null;
  gesturePreviewEl = null;
  requestDraw(true);
  syncLayers();
}
function finishGesture() {
  if (!gesture) return;
  var g = gesture;
  gesture = null;
  marqueeRect = null;
  gesturePreviewEl = null;
  var changed = false;
  if (g.type === 'create-shape' || g.type === 'create-line') {
    var el = byId(g.createdId);
    if (el && el.w < 4 && el.h < 4) {
      board.elements = elements().filter(function (e) { return e.id !== el.id; });
    } else if (el) {
      if (el.type === 'arrow') bindArrowEndpoints(el);
      changed = true;
      selectedIds = new Set([el.id]);
      onSelectionChanged();
    }
  } else if (g.type === 'create-freedraw') {
    var fd = byId(g.createdId);
    if (fd && fd.points && fd.points.length >= 2) {
      var len = 0;
      for (var i = 1; i < fd.points.length; i++) {
        len += Math.hypot(fd.points[i][0] - fd.points[i - 1][0], fd.points[i][1] - fd.points[i - 1][1]);
      }
      if (len < 6) board.elements = elements().filter(function (e) { return e.id !== fd.id; });
      else { changed = true; selectedIds = new Set([fd.id]); onSelectionChanged(); }
    } else if (fd) board.elements = elements().filter(function (e) { return e.id !== fd.id; });
  } else if (g.type === 'erase') {
    changed = g.erasedAny;
    if (changed) { pruneSelection(); onSelectionChanged(); }
  } else if (g.type === 'move' || g.type === 'resize' || g.type === 'resize-multi' || g.type === 'rotate' || g.type === 'endpoint') {
    changed = g.before ? (snapshot() !== g.before) : false;
    if (g.type === 'endpoint') {
      var elEp = byId(g.elId);
      if (elEp && elEp.type === 'arrow') bindArrowEndpoints(elEp);
    }
  }
  if (changed && g.before) commitChange();
  if (g.type === 'create-shape' || g.type === 'create-line' || g.type === 'create-freedraw' || g.type === 'erase') {
    if (byId(g.createdId) || g.type === 'erase') syncLayers();
  }
  saveStore();
  requestDraw(true);
}
/* Liga as pontas de uma seta às formas sob elas (binding) */
function bindArrowEndpoints(el) {
  if (!el || el.type !== 'arrow' || !el.points || el.points.length < 2) return;
  var display = arrowDisplayPoints(el);
  [0, display.length - 1].forEach(function (idx) {
    var wp = worldFromLocal(el, display[idx][0], display[idx][1]);
    var best = null;
    var bestD = Infinity;
    elements().forEach(function (other) {
      if (other.id === el.id || other.hidden) return;
      if (['rect', 'ellipse', 'diamond', 'triangle', 'star', 'text', 'image', 'frame', 'sticky'].indexOf(other.type) === -1) return;
      var l = localFromWorld(other, wp);
      if (l.x >= -14 && l.x <= other.w + 14 && l.y >= -14 && l.y <= other.h + 14) {
        var c = elCenter(other);
        var d = Math.hypot(wp.x - c.x, wp.y - c.y);
        if (d < bestD) { bestD = d; best = other; }
      }
    });
    var bind = null;
    if (best) {
      var bl = localFromWorld(best, wp);
      bind = { elId: best.id, ax: clamp(bl.x / best.w, 0, 1), ay: clamp(bl.y / best.h, 0, 1) };
    }
    if (idx === 0) el.startBind = bind;
    else el.endBind = bind;
  });
}
var styleClipboard = null;
function copyStyleSelected() {
  var s = getSelectedEls()[0];
  if (!s) { toast('Selecione um elemento para copiar o estilo.'); return; }
  styleClipboard = {
    stroke: s.stroke, fill: s.fill, strokeWidth: s.strokeWidth, strokeStyle: s.strokeStyle,
    opacity: s.opacity, roughness: s.roughness, cornerRadius: s.cornerRadius,
    arrowStyle: s.arrowStyle, arrowHead: s.arrowHead,
    fontFamily: s.fontFamily, bold: s.bold, italic: s.italic, fontSize: s.fontSize
  };
  toast('Estilo copiado.');
}
function pasteStyleSelected() {
  if (!styleClipboard) { toast('Nenhum estilo copiado (Ctrl+Alt+C).'); return; }
  var sel = getSelectedEls().filter(function (e) { return !e.locked; });
  if (!sel.length) { toast('Selecione um elemento para aplicar o estilo.'); return; }
  sel.forEach(function (el) {
    Object.assign(el, clone(styleClipboard));
    if (el.type === 'text') measureTextEl(el);
  });
  commitChange();
  syncStylePanel();
  requestDraw(true);
  toast('Estilo aplicado.');
}
function flipSelected(axis) {
  var sel = getSelectedEls().filter(function (e) { return !e.locked; });
  if (!sel.length) { toast('Selecione um elemento para virar.'); return; }
  sel.forEach(function (el) {
    if (axis === 'x') el.flipX = !el.flipX;
    else el.flipY = !el.flipY;
  });
  commitChange();
  requestDraw(true);
  toast(axis === 'x' ? 'Virado horizontalmente' : 'Virado verticalmente');
}
function snapAngle(p, from, stepDeg) {
  var ang = Math.atan2(p.y - from.y, p.x - from.x);
  var step = stepDeg * Math.PI / 180;
  var snapped = Math.round(ang / step) * step;
  var len = Math.hypot(p.x - from.x, p.y - from.y);
  return { x: from.x + Math.cos(snapped) * len, y: from.y + Math.sin(snapped) * len };
}
function eraseAt(world) {
  var el = topAt(world);
  if (!el) return false;
  board.elements = elements().filter(function (e) { return e.id !== el.id; });
  selectedIds.delete(el.id);
  requestDraw(true);
  return true;
}
function appendFreePoint(el, world) {
  if (!el.points || !el.points.length) return;
  if (el.angle) return; // desenho livre sempre sem rotação na criação
  var lp = { x: world.x - el.x, y: world.y - el.y };
  var last = el.points[el.points.length - 1];
  if (Math.hypot(lp.x - last[0], lp.y - last[1]) < Math.max(1.2, 1.6 / camera.zoom)) return;
  el.points.push([lp.x, lp.y]);
  normalizePoints(el);
}

/* ---------- eventos de ponteiro ---------- */
function bindCanvasEvents() {
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  canvas.addEventListener('pointerdown', function (e) {
    if (editing) closeTextEditor(false);
    canvas.focus && canvas.focus();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    var pos = canvasPos(e);
    pointers.set(e.pointerId, { x: pos.x, y: pos.y });
    var world = screenToWorld(pos.x, pos.y);

    if (pointers.size === 2) {
      cancelGesture();
      var pts = Array.from(pointers.values());
      var center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      pinch = {
        startDist: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        startZoom: camera.zoom,
        startCenterWorld: screenToWorld(center.x, center.y),
        center: center
      };
      return;
    }
    if (pinch) return;

    var isPan = currentTool === 'hand' || spaceDown || e.button === 1 || e.button === 2;
    if (isPan) {
      gesture = {
        type: 'pan', startScreen: { x: pos.x, y: pos.y },
        startCam: { x: camera.x, y: camera.y }, moved: false, button: e.button
      };
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (e.button !== 0) return;

    var before = snapshot();

    if (currentTool === 'select') {
      var handle = hitHandle(world);
      var sel = getSelectedEls();
      if (handle && handle.kind === 'rotate' && sel.length === 1) {
        var elr = sel[0];
        gesture = {
          type: 'rotate', before: before, elId: elr.id,
          center: elCenter(elr), startAngle: elr.angle,
          pointerAngle: Math.atan2(world.y - elCenter(elr).y, world.x - elCenter(elr).x)
        };
        return;
      }
      if (handle && handle.kind === 'endpoint') {
        var ele = sel[0];
        if (e.altKey && ele.points && ele.points.length > 2) {
          ele.points.splice(handle.index, 1);
          normalizePoints(ele);
          commitChange();
          requestDraw(true);
          return;
        }
        gesture = { type: 'endpoint', before: before, elId: ele.id, index: handle.index };
        return;
      }
      if (handle && handle.kind === 'resize' && sel.length === 1) {
        var els0 = byId(sel[0].id);
        gesture = {
          type: 'resize', before: before, elId: els0.id, handle: handle.handle,
          snap0: clone(stripInternal([els0])[0])
        };
        return;
      }
      if (handle && handle.kind === 'resize-multi') {
        gesture = {
          type: 'resize-multi', before: before, handle: handle.handle,
          R0: boundsOf(sel),
          snaps: sel.map(function (x) { return clone(stripInternal([x])[0]); })
        };
        return;
      }
      if (e.altKey && e.shiftKey) {
        var picked = topAt(world);
        if (picked) {
          defaults.stroke = picked.stroke;
          syncStylePanel();
          toast('Cor capturada: ' + picked.stroke);
          return;
        }
      }
      var hit = topAt(world);
      if (hit) {
        if (e.shiftKey) {
          selectElement(hit, true);
          if (!selectedIds.has(hit.id)) { gesture = null; return; }
        } else if (!selectedIds.has(hit.id)) {
          selectElement(hit, false);
        }
        if (e.altKey && !e.shiftKey) {
          var copies = getSelectedEls().map(function (x) {
            var c = clone(stripInternal([x])[0]);
            c.id = uid();
            board.elements.push(c);
            return c;
          });
          rehydrateImages(copies);
          selectedIds = new Set(copies.map(function (c) { return c.id; }));
        }
        var orig = {};
        getSelectedEls().forEach(function (x) { orig[x.id] = { x: x.x, y: y0(x) }; });
        gesture = { type: 'move', before: before, startWorld: world, orig: orig };
        canvas.style.cursor = 'move';
        return;
      }
      if (!e.shiftKey) clearSelection();
      gesture = { type: 'marquee', startWorld: world, baseSelection: new Set(selectedIds) };
      marqueeRect = { minX: world.x, minY: world.y, maxX: world.x, maxY: world.y };
      return;
    }

    if (currentTool === 'stamp' && window.__stampDef) {
      var def = window.__stampDef;
      var elStamp;
      if (def.kind === 'custom') {
        elStamp = clone(def.el);
        elStamp.id = uid();
        elStamp.x = world.x - elStamp.w / 2;
        elStamp.y = world.y - elStamp.h / 2;
      } else {
        elStamp = makeElement(def.type, world.x - def.w / 2, world.y - def.h / 2, def.w, def.h, {
          fill: def.fill, stroke: def.stroke, roughness: def.roughness, cornerRadius: def.cornerRadius || 10
        });
        if (def.type === 'arrow') elStamp.points = [[2, def.h / 2], [def.w - 2, def.h / 2]];
        if (def.label) elStamp.label = def.label;
        if (def.angle) elStamp.angle = def.angle;
      }
      board.elements.push(elStamp);
      rehydrateImages([elStamp]);
      selectedIds = new Set([elStamp.id]);
      commitChange();
      onSelectionChanged();
      syncLayers();
      requestDraw(true);
      setActiveTool('select');
      return;
    }

    if (currentTool === 'text') {
      var hitT = topAt(world);
      if (hitT && hitT.type === 'text') openTextEditor('text', hitT, world);
      else openTextEditor('new', null, world);
      return;
    }

    if (currentTool === 'eraser') {
      gesture = { type: 'erase', before: before, erasedAny: false };
      if (eraseAt(world)) gesture.erasedAny = true;
      return;
    }

    if (currentTool === 'laser') {
      laserTrail.length = 0;
      laserTrail.push({ x: pos.x, y: pos.y, t: performance.now() });
      gesture = { type: 'laser' };
      requestDraw();
      return;
    }

    if (currentTool === 'freedraw') {
      var fd = makeElement('freedraw', world.x, world.y, 4, 4);
      fd.points = [[1, 1], [2, 2]];
      fd.angle = 0;
      board.elements.push(fd);
      gesturePreviewEl = fd;
      gesture = { type: 'create-freedraw', before: before, createdId: fd.id };
      appendFreePoint(fd, world);
      requestDraw();
      return;
    }

    if (currentTool === 'line' || currentTool === 'arrow') {
      var ln = makeElement(currentTool, world.x, world.y, 10, 10);
      ln.points = [[0, 0], [0, 0]];
      board.elements.push(ln);
      gesturePreviewEl = ln;
      gesture = { type: 'create-line', before: before, createdId: ln.id, startWorld: world };
      return;
    }

    // formas
    var sp = snapToGrid ? snapPoint(world) : world;
    var sh = makeElement(currentTool, sp.x, sp.y, 2, 2);
    sh.labelFontSize = 0;
    if (currentTool === 'sticky') {
      sh.fill = '#fff3bf';
      sh.stroke = '#e67700';
      sh.cornerRadius = 8;
      sh.roughness = 0.35;
    }
    if (currentTool === 'frame') {
      sh.fill = 'transparent';
      sh.cornerRadius = 12;
    }
    board.elements.push(sh);
    gesturePreviewEl = sh;
    gesture = { type: 'create-shape', before: before, createdId: sh.id, startWorld: sp };
  });

  canvas.addEventListener('pointermove', function (e) {
    var pos = canvasPos(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: pos.x, y: pos.y });
    var world = screenToWorld(pos.x, pos.y);

    if (pinch && pointers.size >= 2) {
      var pts = Array.from(pointers.values());
      var center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      var d = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      camera.zoom = clamp(pinch.startZoom * d / pinch.startDist, 0.05, 8);
      camera.x = center.x / camera.zoom - pinch.startCenterWorld.x;
      camera.y = center.y / camera.zoom - pinch.startCenterWorld.y;
      updateZoomLabel();
      minimapDirty = true;
      requestDraw();
      return;
    }

    if (!gesture) {
      // hover / cursor
      hoverElId = null;
      if (currentTool === 'select' && !spaceDown) {
        var h = hitHandle(world);
        if (h) {
          canvas.style.cursor = h.kind === 'rotate' ? 'grab' : (h.kind === 'endpoint' ? 'move' : cursorForHandle(h));
        } else {
          var hov = topAt(world);
          hoverElId = hov ? hov.id : null;
          canvas.style.cursor = hov ? 'move' : 'default';
        }
      } else setToolCursor();
      requestDraw();
      return;
    }

    var g = gesture;
    if (g.type === 'pan') {
      var dx = (pos.x - g.startScreen.x) / camera.zoom;
      var dy = (pos.y - g.startScreen.y) / camera.zoom;
      if (Math.abs(pos.x - g.startScreen.x) + Math.abs(pos.y - g.startScreen.y) > 4) g.moved = true;
      camera.x = g.startCam.x + dx;
      camera.y = g.startCam.y + dy;
      minimapDirty = true;
      requestDraw();
    } else if (g.type === 'laser') {
      laserTrail.push({ x: pos.x, y: pos.y, t: performance.now() });
      requestDraw();
    } else if (g.type === 'move') {
      var mdx = world.x - g.startWorld.x, mdy = world.y - g.startWorld.y;
      if (snapToGrid) { mdx = Math.round(mdx / GRID_STEP) * GRID_STEP; mdy = Math.round(mdy / GRID_STEP) * GRID_STEP; }
      if (e.shiftKey) { if (Math.abs(mdx) > Math.abs(mdy)) mdy = 0; else mdx = 0; }
      g.guideX = null;
      g.guideY = null;
      Object.keys(g.orig).forEach(function (id) {
        var el = byId(id);
        if (el && !el.locked) { el.x = g.orig[id].x + mdx; el.y = g.orig[id].y + mdy; }
      });
      if (!snapToGrid) {
        var selEls = getSelectedEls();
        var bb = boundsOf(selEls);
        if (bb) {
          var thrG = 8 / camera.zoom;
          var bestAdjX = 0, bestGX = null, bestDX = Infinity;
          var bestAdjY = 0, bestGY = null, bestDY = Infinity;
          elements().forEach(function (other) {
            if (selectedIds.has(other.id) || other.hidden || other.locked) return;
            var ob = aabbOf(other);
            [ob.minX, (ob.minX + ob.maxX) / 2, ob.maxX].forEach(function (lineX) {
              [bb.minX, (bb.minX + bb.maxX) / 2, bb.maxX].forEach(function (mineX) {
                var adjX = lineX - mineX;
                if (Math.abs(adjX) <= thrG && Math.abs(adjX) < bestDX) { bestDX = Math.abs(adjX); bestAdjX = adjX; bestGX = lineX; }
              });
            });
            [ob.minY, (ob.minY + ob.maxY) / 2, ob.maxY].forEach(function (lineY) {
              [bb.minY, (bb.minY + bb.maxY) / 2, bb.maxY].forEach(function (mineY) {
                var adjY = lineY - mineY;
                if (Math.abs(adjY) <= thrG && Math.abs(adjY) < bestDY) { bestDY = Math.abs(adjY); bestAdjY = adjY; bestGY = lineY; }
              });
            });
          });
          if (bestGX !== null) { selEls.forEach(function (el) { el.x += bestAdjX; }); g.guideX = bestGX; }
          if (bestGY !== null) { selEls.forEach(function (el) { el.y += bestAdjY; }); g.guideY = bestGY; }
        }
      }
      minimapDirty = true;
      requestDraw();
    } else if (g.type === 'marquee') {
      marqueeRect = {
        minX: Math.min(g.startWorld.x, world.x), minY: Math.min(g.startWorld.y, world.y),
        maxX: Math.max(g.startWorld.x, world.x), maxY: Math.max(g.startWorld.y, world.y)
      };
      selectedIds = new Set(g.baseSelection);
      elements().forEach(function (el) {
        if (el.hidden || el.locked) return;
        var b = aabbOf(el);
        if (b.maxX >= marqueeRect.minX && b.minX <= marqueeRect.maxX && b.maxY >= marqueeRect.minY && b.minY <= marqueeRect.maxY) {
          expandToGroup(el).forEach(function (x) { if (!x.locked) selectedIds.add(x.id); });
        }
      });
      syncLayersLight();
      requestDraw();
    } else if (g.type === 'create-shape') {
      var el2 = byId(g.createdId);
      if (el2) {
        var cur = snapToGrid ? snapPoint(world) : world;
        var sw = g.startWorld;
        if (e.shiftKey) {
          var sx = Math.max(Math.abs(cur.x - sw.x), Math.abs(cur.y - sw.y));
          cur = { x: sw.x + (cur.x < sw.x ? -sx : sx), y: sw.y + (cur.y < sw.y ? -sx : sx) };
        }
        if (el2.type === 'sticky') {
          var ss = Math.max(Math.abs(cur.x - sw.x), Math.abs(cur.y - sw.y));
          cur = { x: sw.x + (cur.x < sw.x ? -ss : ss), y: sw.y + (cur.y < sw.y ? -ss : ss) };
        }
        el2.x = Math.min(sw.x, cur.x);
        el2.y = Math.min(sw.y, cur.y);
        el2.w = Math.max(1, Math.abs(cur.x - sw.x));
        el2.h = Math.max(1, Math.abs(cur.y - sw.y));
        requestDraw();
      }
    } else if (g.type === 'create-line') {
      var el3 = byId(g.createdId);
      if (el3) {
        var cur2 = snapToGrid ? snapPoint(world) : world;
        if (e.shiftKey) cur2 = snapAngle(cur2, g.startWorld, 45);
        setLinePoint(el3, 1, cur2);
        requestDraw();
      }
    } else if (g.type === 'create-freedraw') {
      var el4 = byId(g.createdId);
      if (el4) { appendFreePoint(el4, world); requestDraw(); }
    } else if (g.type === 'erase') {
      if (eraseAt(world)) g.erasedAny = true;
    } else if (g.type === 'resize') {
      var el5 = byId(g.elId);
      if (el5) { applyResizeSingle(el5, g.snap0, g.handle, world, e.shiftKey); minimapDirty = true; requestDraw(); }
    } else if (g.type === 'resize-multi') {
      applyResizeMulti(getSelectedEls(), g.snaps, g.R0, g.handle, world, e.shiftKey);
      minimapDirty = true; requestDraw();
    } else if (g.type === 'rotate') {
      var el6 = byId(g.elId);
      if (el6) {
        var pa = Math.atan2(world.y - g.center.y, world.x - g.center.x);
        var ang = g.startAngle + (pa - g.pointerAngle);
        if (e.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
        while (ang > Math.PI) ang -= Math.PI * 2;
        while (ang < -Math.PI) ang += Math.PI * 2;
        el6.angle = ang;
        minimapDirty = true; requestDraw();
      }
    } else if (g.type === 'endpoint') {
      var el7 = byId(g.elId);
      if (el7) {
        var wp = e.shiftKey && (el7.type === 'line' || el7.type === 'arrow')
          ? snapAngle(world, gOtherEnd(el7, g.index), 45) : world;
        setLinePoint(el7, g.index, wp);
        minimapDirty = true; requestDraw();
      }
    }
  });

  function endPointer(e) {
    var pos = canvasPos(e);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!gesture) { setToolCursor(); return; }
    var g = gesture;
    if (g.type === 'pan') {
      var wasButton2 = g.button === 2;
      var moved = g.moved;
      gesture = null;
      setToolCursor();
      minimapDirty = true;
      requestDraw();
      saveStore();
      if (wasButton2 && !moved) {
        var world = screenToWorld(pos.x, pos.y);
        var hit = topAt(world);
        if (hit && !selectedIds.has(hit.id)) selectElement(hit, false);
        showContextMenu(pos.clientX, pos.clientY, hit);
      }
      return;
    }
    finishGesture();
    setToolCursor();
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', function (e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    cancelGesture();
    setToolCursor();
  });
  canvas.addEventListener('pointerleave', function () { hoverElId = null; requestDraw(); });

  canvas.addEventListener('dblclick', function (e) {
    var pos = canvasPos(e);
    var world = screenToWorld(pos.x, pos.y);
    var hit = topAt(world);
    if (!hit) return;
    if ((hit.type === 'line' || hit.type === 'arrow') && hit.points && hit.points.length >= 2) {
      var lp = localFromWorld(hit, world);
      var disp = hit.type === 'arrow' ? arrowDisplayPoints(hit) : hit.points;
      var bestSeg = -1;
      var bestDist = Infinity;
      var bestPt = null;
      for (var si = 1; si < disp.length; si++) {
        var sa = { x: disp[si - 1][0], y: disp[si - 1][1] };
        var sb = { x: disp[si][0], y: disp[si][1] };
        var vx = sb.x - sa.x, vy = sb.y - sa.y;
        var len2 = vx * vx + vy * vy;
        var tt = len2 ? clamp(((lp.x - sa.x) * vx + (lp.y - sa.y) * vy) / len2, 0, 1) : 0;
        var proj = { x: sa.x + vx * tt, y: sa.y + vy * tt };
        var dd2 = Math.hypot(lp.x - proj.x, lp.y - proj.y);
        if (dd2 < bestDist) { bestDist = dd2; bestSeg = si; bestPt = proj; }
      }
      if (bestSeg > 0 && bestPt) {
        selectElement(hit, false);
        hit.points.splice(bestSeg, 0, [bestPt.x, bestPt.y]);
        normalizePoints(hit);
        commitChange();
        requestDraw(true);
        toast('Ponto adicionado. Arraste-o para ajustar; Alt+clique remove um ponto.');
      }
      return;
    }
    if (hit.type === 'text') { selectElement(hit, false); openTextEditor('text', hit, world); }
    else if (['rect', 'ellipse', 'diamond', 'triangle', 'star', 'frame', 'sticky'].indexOf(hit.type) !== -1) {
      selectElement(hit, false);
      openTextEditor('label', hit, world);
    }
  });

  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    var pos = canvasPos(e);
    if (e.ctrlKey || e.metaKey) {
      if (editing) closeTextEditor(false);
      var factor = Math.exp(-e.deltaY * 0.0016);
      setZoomAt(camera.zoom * factor, pos.x, pos.y);
    } else {
      var mult = e.deltaMode === 1 ? 16 : 1;
      camera.x -= (e.deltaX * mult) / camera.zoom;
      camera.y -= (e.deltaY * mult) / camera.zoom;
      minimapDirty = true;
      requestDraw();
      saveStore();
    }
  }, { passive: false });

  // arrastar e soltar imagens
  canvas.addEventListener('dragover', function (e) { e.preventDefault(); });
  canvas.addEventListener('drop', function (e) {
    e.preventDefault();
    var pos = canvasPos(e);
    var world = screenToWorld(pos.x, pos.y);
    insertImageFiles(e.dataTransfer && e.dataTransfer.files, world);
  });
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); });
}
function y0(el) { return el.y; }
function gOtherEnd(el, idx) {
  var other = idx === 0 ? el.points[el.points.length - 1] : el.points[0];
  return worldFromLocal(el, other[0], other[1]);
}
function syncLayersLight() {
  if (typeof syncLayers === 'function') syncLayers(false);
}

/* ---------- imagens ---------- */
function insertImageFiles(fileList, atWorld) {
  if (!fileList || !fileList.length) return;
  Array.from(fileList).forEach(function (file, i) {
    if (!file.type || file.type.indexOf('image/') !== 0) return;
    var reader = new FileReader();
    reader.onload = function () {
      var dataUrl = reader.result;
      var img = new Image();
      img.onload = function () {
        var maxDim = 460;
        var scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.max(20, img.naturalWidth * scale);
        var h = Math.max(20, img.naturalHeight * scale);
        var center = atWorld || centerWorld();
        var off = (insertCascade++ % 6) * 24;
        var before = snapshot();
        var el = makeElement('image', center.x - w / 2 + off, center.y - h / 2 + off, w, h);
        el.src = dataUrl;
        el._img = img;
        el.stroke = '#232338';
        el.fill = 'transparent';
        el.roughness = 0;
        board.elements.push(el);
        selectedIds = new Set([el.id]);
        commitChange();
        onSelectionChanged(); syncLayers(); requestDraw(true);
        toast('Imagem inserida');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
function centerWorld() { return screenToWorld(viewW / 2, viewH / 2); }

/* ---------- teclado ---------- */
function isTypingTarget(e) {
  var t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}
function bindKeyboard() {
  document.addEventListener('keydown', function (e) {
    if (isTypingTarget(e)) return;
    var key = e.key;
    var mod = e.ctrlKey || e.metaKey;

    if (key === ' ' && !mod) {
      spaceDown = true;
      setToolCursor();
      e.preventDefault();
      return;
    }
    if (key === 'Escape') {
      if (editing) { closeTextEditor(true); return; }
      if (typeof closeAllPopups === 'function' && closeAllPopups()) return;
      cancelGesture();
      clearSelection();
      return;
    }
    if (mod) {
      var lk = key.toLowerCase();
      if (lk === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((lk === 'z' && e.shiftKey) || lk === 'y') { e.preventDefault(); redo(); }
      else if (lk === 'a') { e.preventDefault(); selectedIds = new Set(elements().filter(function (x) { return !x.hidden && !x.locked; }).map(function (x) { return x.id; })); onSelectionChanged(); }
      else if (lk === 'c') { if (e.altKey) copyStyleSelected(); else copySelected(); }
      else if (lk === 'x') { copySelected(); var s = getSelectedEls(); if (s.length) removeElements(s.map(function (x) { return x.id; })); }
      else if (lk === 'v') { e.preventDefault(); if (e.altKey) pasteStyleSelected(); else pasteClipboard(); }
      else if (lk === 'd') { e.preventDefault(); duplicateSelected(); }
      else if (lk === 'g') { e.preventDefault(); if (e.shiftKey) ungroupSelected(); else groupSelected(); }
      else if (lk === 's') { e.preventDefault(); exportJSON(); toast('Arquivo salvo (JSON)'); }
      else if (lk === 'f') { e.preventDefault(); openCanvasSearch(); }
      return;
    }

    if (key === 'Delete' || key === 'Backspace') {
      e.preventDefault();
      var sel = getSelectedEls().filter(function (x) { return !x.locked; });
      if (sel.length) removeElements(sel.map(function (x) { return x.id; }));
      return;
    }
    if (key.indexOf('Arrow') === 0) {
      var s2 = getSelectedEls().filter(function (x) { return !x.locked; });
      if (!s2.length) return;
      e.preventDefault();
      if (!nudgeBefore) nudgeBefore = snapshot();
      var stepN = e.shiftKey ? 10 : 1;
      var dx = key === 'ArrowLeft' ? -stepN : key === 'ArrowRight' ? stepN : 0;
      var dy = key === 'ArrowUp' ? -stepN : key === 'ArrowDown' ? stepN : 0;
      s2.forEach(function (el) { el.x += dx; el.y += dy; });
      clearTimeout(nudgeTimer);
      nudgeTimer = setTimeout(function () { if (nudgeBefore) { commitChange(); nudgeBefore = null; } }, 450);
      minimapDirty = true;
      requestDraw();
      return;
    }
    if (key === '+' || key === '=') { setZoomAt(camera.zoom * 1.2, viewW / 2, viewH / 2); return; }
    if (key === '-') { setZoomAt(camera.zoom / 1.2, viewW / 2, viewH / 2); return; }
    if (key === '1') { setZoomAt(1, viewW / 2, viewH / 2); return; }
    if (key === '0') { fitView(null); return; }

    var toolKeys = {
      v: 'select', h: 'hand', p: 'freedraw', x: 'freedraw', e: 'eraser',
      r: 'rect', o: 'ellipse', d: 'diamond', l: 'line', a: 'arrow', t: 'text',
      f: 'frame', n: 'sticky', k: 'laser'
    };
    var lk2 = key.toLowerCase();
    if (e.shiftKey && (lk2 === 'h' || lk2 === 'v')) {
      e.preventDefault();
      flipSelected(lk2 === 'h' ? 'x' : 'y');
      return;
    }
    if (toolKeys[lk2] && !e.altKey) { setActiveTool(toolKeys[lk2]); return; }
    if (lk2 === 'g') { toggleGrid(); }
  });
  document.addEventListener('keyup', function (e) {
    if (e.key === ' ') { spaceDown = false; setToolCursor(); }
  });
}
