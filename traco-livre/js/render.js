/* Traço Livre — renderização no canvas (original) */
'use strict';

var canvas = null;
var ctx = null;
var measureCtx = document.createElement('canvas').getContext('2d');
var viewW = 0, viewH = 0, dpr = 1;
var drawQueued = false;
var minimapDirty = true;
var marqueeRect = null;       // {minX,minY,maxX,maxY} em coordenadas do mundo
var laserTrail = [];          // pontos da caneta laser (espaço de tela, com tempo)
var gesturePreviewEl = null;  // elemento sendo criado

function initCanvas() {
  canvas = $('#board');
  ctx = canvas.getContext('2d');
  resizeCanvas();
  window.addEventListener('resize', function () { resizeCanvas(); requestDraw(); });
}
function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth; viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = viewW + 'px';
  canvas.style.height = viewH + 'px';
}
function requestDraw(forceMinimap) {
  if (forceMinimap) minimapDirty = true;
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(function () {
    drawQueued = false;
    draw();
    if (typeof syncEditorPosition === 'function' && editing) syncEditorPosition();
  });
}
function screenToWorld(sx, sy) {
  return { x: sx / camera.zoom - camera.x, y: sy / camera.zoom - camera.y };
}
function worldToScreen(wx, wy) {
  return { x: (wx + camera.x) * camera.zoom, y: (wy + camera.y) * camera.zoom };
}
function setZoomAt(newZoom, sx, sy) {
  newZoom = clamp(newZoom, 0.05, 8);
  var w = screenToWorld(sx, sy);
  camera.zoom = newZoom;
  camera.x = sx / newZoom - w.x;
  camera.y = sy / newZoom - w.y;
  board.camera = { x: camera.x, y: camera.y, zoom: camera.zoom };
  updateZoomLabel();
  minimapDirty = true;
  requestDraw();
  saveStore();
}
function updateZoomLabel() {
  var z = $('#zoomLabel');
  if (z) z.textContent = Math.round(camera.zoom * 100) + '%';
}
function fitView(list, padding) {
  var target = list && list.length ? boundsOf(list) : boundsOf(elements().filter(function (e) { return !e.hidden; }));
  if (!target) return;
  padding = padding == null ? 70 : padding;
  var bw = Math.max(10, target.maxX - target.minX);
  var bh = Math.max(10, target.maxY - target.minY);
  // reserva espaço no topo para as barras flutuantes não cobrirem o desenho
  var topReserve = viewW > 760 ? 150 : 230;
  var bottomReserve = 56;
  var effW = Math.max(10, viewW - padding * 2);
  var effH = Math.max(10, viewH - topReserve - bottomReserve);
  var z = clamp(Math.min(effW / bw, effH / bh), 0.05, 2.5);
  camera.zoom = z;
  var cx = (target.minX + target.maxX) / 2, cy = (target.minY + target.maxY) / 2;
  var centerSX = viewW / 2;
  var centerSY = topReserve + effH / 2;
  camera.x = centerSX / z - cx;
  camera.y = centerSY / z - cy;
  board.camera = { x: camera.x, y: camera.y, zoom: z };
  updateZoomLabel();
  minimapDirty = true;
  requestDraw();
  saveStore();
}
function zoomToSelection() {
  var sel = getSelectedEls();
  if (!sel.length) { toast('Nada selecionado'); return; }
  fitView(sel, 120);
}

/* ---------- desenho principal ---------- */
function draw() {
  if (!ctx || !board) return;
  var w = viewW, h = viewH;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = board.bg || '#fbfbff';
  ctx.fillRect(0, 0, w, h);

  ctx.setTransform(dpr * camera.zoom, 0, 0, dpr * camera.zoom, dpr * camera.x * camera.zoom, dpr * camera.y * camera.zoom);
  // Observação: setTransform(a,b,c,d,e,f) com e/f já em pixels do canvas (dpr inclusos).
  if (showGrid) drawGrid();
  elements().forEach(function (el) {
    if (!el.hidden) drawElement(ctx, el);
  });
  drawMarqueeAndHandles();
  drawSmartGuides();
  if (drawLaser()) requestDraw(true);
  if (minimapDirty) { drawMinimap(); minimapDirty = false; }
}
function visibleWorldRect() {
  var a = screenToWorld(0, 0), b = screenToWorld(viewW, viewH);
  return { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) };
}
function drawGrid() {
  var r = visibleWorldRect();
  var step = GRID_STEP;
  var dark = luminance(board.bg || '#fff') < 0.35;
  var startX = Math.floor(r.minX / step) * step;
  var startY = Math.floor(r.minY / step) * step;
  ctx.save();
  ctx.lineWidth = 1 / camera.zoom;
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.07)' : 'rgba(35,35,70,0.07)';
  ctx.beginPath();
  for (var x = startX; x <= r.maxX; x += step) { ctx.moveTo(x, r.minY - step); ctx.lineTo(x, r.maxY + step); }
  for (var y = startY; y <= r.maxY; y += step) { ctx.moveTo(r.minX - step, y); ctx.lineTo(r.maxX + step, y); }
  ctx.stroke();
  ctx.restore();
}

/* ---------- elemento ---------- */
function drawElement(c, el) {
  c.save();
  c.globalAlpha = clamp(el.opacity == null ? 1 : el.opacity, 0, 1);
  var ctr = elCenter(el);
  c.translate(ctr.x, ctr.y);
  c.rotate(el.angle || 0);
  c.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
  c.translate(-el.w / 2, -el.h / 2);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = el.stroke;
  c.fillStyle = el.fill;
  c.lineWidth = el.strokeWidth;
  applyDash(c, el);

  var t = el.type;
  if (t === 'frame') {
    drawFrame(c, el);
  } else if (t === 'sticky') {
    drawSticky(c, el);
  } else if (t === 'rect' || t === 'ellipse' || t === 'diamond' || t === 'triangle' || t === 'star') {
    drawShape(c, el);
    if (el.label) drawLabel(c, el);
  } else if (t === 'line' || t === 'arrow') {
    drawLineLike(c, el, t === 'arrow');
  } else if (t === 'freedraw') {
    drawFreedraw(c, el);
  } else if (t === 'text') {
    drawTextEl(c, el);
  } else if (t === 'image') {
    drawImageEl(c, el);
  }
  c.restore();
}
function applyDash(c, el) {
  if (el.strokeStyle === 'dashed') c.setLineDash([12, 8]);
  else if (el.strokeStyle === 'dotted') { c.setLineDash([0.1, 9]); c.lineCap = 'round'; }
  else c.setLineDash([]);
}
function roundedRectPath(c, x, y, w, h, r) {
  r = clamp(r || 0, 0, Math.min(w, h) / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}
function cleanShapePath(c, el) {
  c.beginPath();
  if (el.type === 'rect') { roundedRectPath(c, 0, 0, el.w, el.h, el.cornerRadius); return; }
  if (el.type === 'ellipse') { c.ellipse(el.w / 2, el.h / 2, el.w / 2, el.h / 2, 0, 0, Math.PI * 2); return; }
  var poly = shapePolygon(el);
  if (poly) {
    c.moveTo(poly[0][0], poly[0][1]);
    for (var i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]);
    c.closePath();
  }
}
function sketchSegment(c, x1, y1, x2, y2, rng, rough) {
  var d = Math.hypot(x2 - x1, y2 - y1);
  var n = clamp(Math.round(d / 26), 2, 9);
  var dx = x2 - x1, dy = y2 - y1;
  var len = Math.max(0.001, Math.hypot(dx, dy));
  var px = -dy / len, py = dx / len;
  var amp = rough * 2.4;
  c.beginPath();
  c.moveTo(x1, y1);
  for (var i = 1; i < n; i++) {
    var t = i / n;
    var off = (rng() - 0.5) * 2 * amp * Math.sin(Math.PI * t);
    c.lineTo(x1 + dx * t + px * off, y1 + dy * t + py * off);
  }
  c.lineTo(x2, y2);
  c.stroke();
  // segundo traço leve para o efeito "à mão"
  if (rough > 0.9) {
    c.save(); c.globalAlpha *= 0.35;
    c.beginPath();
    c.moveTo(x1 + (rng() - 0.5) * 2, y1 + (rng() - 0.5) * 2);
    for (var j = 1; j < n; j++) {
      var tt = j / n;
      var off2 = (rng() - 0.5) * 2 * amp * Math.sin(Math.PI * tt);
      c.lineTo(x1 + dx * tt + px * off2, y1 + dy * tt + py * off2);
    }
    c.lineTo(x2, y2);
    c.stroke();
    c.restore();
  }
}
function smoothClosedPath(c, pts) {
  if (!pts || pts.length < 3) return;
  c.beginPath();
  var first = pts[0], last = pts[pts.length - 1];
  c.moveTo((first[0] + last[0]) / 2, (first[1] + last[1]) / 2);
  for (var k = 0; k < pts.length; k++) {
    var p = pts[k], q = pts[(k + 1) % pts.length];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}
function roundedRectOutlinePoints(el, rng, rough) {
  var w = el.w, h = el.h;
  var r = clamp(el.cornerRadius || 0, 0, Math.min(w, h) / 2);
  var pts = [];
  function push(x, y) {
    var j = rough * 1.5;
    pts.push([x + (rng() - 0.5) * 2 * j, y + (rng() - 0.5) * 2 * j]);
  }
  function edge(x1, y1, x2, y2) {
    var len = Math.hypot(x2 - x1, y2 - y1);
    var steps = Math.max(1, Math.round(len / 34));
    for (var i = 0; i < steps; i++) {
      var t = i / steps;
      push(lerp(x1, x2, t), lerp(y1, y2, t));
    }
  }
  function arc(cx, cy, a0, a1) {
    var steps = 4;
    for (var i = 1; i <= steps; i++) {
      var a = lerp(a0, a1, i / steps);
      push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  }
  edge(r, 0, w - r, 0);            // topo →
  arc(w - r, r, -Math.PI / 2, 0); // canto sup. direito
  edge(w, r, w, h - r);           // direita ↓
  arc(w - r, h - r, 0, Math.PI / 2);
  edge(w - r, h, r, h);           // base ←
  arc(r, h - r, Math.PI / 2, Math.PI);
  edge(0, h - r, 0, r);           // esquerda ↑
  arc(r, r, Math.PI, Math.PI * 1.5);
  return pts;
}
function drawFrame(c, el) {
  c.save();
  c.fillStyle = (el.fill && el.fill !== 'transparent') ? el.fill : 'rgba(148,163,184,0.10)';
  roundedRectPath(c, 0, 0, el.w, el.h, el.cornerRadius || 8);
  c.fill();
  c.strokeStyle = el.stroke;
  c.setLineDash([10, 7]);
  roundedRectPath(c, 0, 0, el.w, el.h, el.cornerRadius || 8);
  c.stroke();
  c.setLineDash([]);
  if (el.label) {
    c.fillStyle = el.stroke;
    c.font = '700 ' + labelFontSize(el) + 'px ' + FONT_STACK;
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.fillText(el.label, 12, 10);
  }
  c.restore();
}
function drawSticky(c, el) {
  var rough = el.roughness == null ? 0.6 : el.roughness;
  c.fillStyle = (el.fill && el.fill !== 'transparent') ? el.fill : '#fff3bf';
  c.strokeStyle = el.stroke;
  roundedRectPath(c, 0, 0, el.w, el.h, Math.min(10, el.cornerRadius || 8));
  c.fill();
  if (rough > 0.12) {
    var rng = mulberry32(el.seed || 5);
    var cs = [[0, 0], [el.w, 0], [el.w, el.h], [0, el.h]];
    for (var i = 0; i < cs.length; i++) {
      var a = cs[i], b = cs[(i + 1) % cs.length];
      sketchSegment(c, a[0], a[1], b[0], b[1], rng, rough);
    }
  } else {
    roundedRectPath(c, 0, 0, el.w, el.h, Math.min(10, el.cornerRadius || 8));
    c.stroke();
  }
  // dobra no canto inferior direito
  c.beginPath();
  c.moveTo(el.w - 20, el.h);
  c.lineTo(el.w, el.h - 20);
  c.lineTo(el.w, el.h);
  c.closePath();
  c.fillStyle = 'rgba(0,0,0,0.12)';
  c.fill();
  if (el.label) {
    var info = wrapLabel(el);
    c.fillStyle = luminance(el.fill || '#fff3bf') > 0.55 ? '#292524' : '#ffffff';
    c.font = styleFont(el, info.fontSize);
    c.textAlign = 'left';
    c.textBaseline = 'top';
    var lh = info.fontSize * 1.3;
    info.lines.forEach(function (ln, idx) { c.fillText(ln, 12, 12 + idx * lh); });
  }
}
function drawShape(c, el) {
  var rough = el.roughness == null ? 0.6 : el.roughness;
  // preenchimento (sempre com o caminho limpo)
  if (el.fill && el.fill !== 'transparent') {
    cleanShapePath(c, el);
    c.fillStyle = el.fill;
    c.fill();
  }
  c.strokeStyle = el.stroke;
  if (rough <= 0.12) {
    cleanShapePath(c, el);
    c.stroke();
    return;
  }
  var rng = mulberry32(el.seed || 7);
  if (el.type === 'rect' && (el.cornerRadius || 0) > 2) {
    var rpts = roundedRectOutlinePoints(el, rng, rough);
    smoothClosedPath(c, rpts);
    c.stroke();
    return;
  }
  if (el.type === 'ellipse') {
    var pts = [];
    var steps = 26;
    for (var i = 0; i < steps; i++) {
      var a = (i / steps) * Math.PI * 2;
      var jr = 1 + (rng() - 0.5) * 0.05 * rough;
      pts.push([el.w / 2 + Math.cos(a) * (el.w / 2) * jr, el.h / 2 + Math.sin(a) * (el.h / 2) * jr]);
    }
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (var k = 1; k <= steps; k++) {
      var p = pts[k % steps], q = pts[(k + 1) % steps];
      var mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      c.quadraticCurveTo(p[0], p[1], mx, my);
    }
    c.closePath();
    c.stroke();
    return;
  }
  // polígonos e retângulo: arestas tremidas
  var corners;
  if (el.type === 'rect') corners = [[0, 0], [el.w, 0], [el.w, el.h], [0, el.h]];
  else corners = shapePolygon(el);
  if (!corners) return;
  for (var e = 0; e < corners.length; e++) {
    var a2 = corners[e], b2 = corners[(e + 1) % corners.length];
    sketchSegment(c, a2[0], a2[1], b2[0], b2[1], rng, rough);
    // junções arredondadas quando há raio de canto (só retângulo)
    if (el.type === 'rect' && el.cornerRadius > 2) {
      c.save(); c.strokeStyle = el.stroke;
      c.beginPath(); c.arc(b2[0], b2[1], 1.5, 0, Math.PI * 2); c.stroke();
      c.restore();
    }
  }
}
function drawLabel(c, el) {
  var info = wrapLabel(el);
  if (!info.lines.some(function (l) { return l; })) return;
  c.save();
  c.fillStyle = el.stroke;
  c.font = '600 ' + info.fontSize + 'px ' + FONT_STACK;
  c.textAlign = 'center';
  c.textBaseline = 'top';
  var lh = info.fontSize * 1.3;
  var totalH = info.lines.length * lh;
  var y = (el.h - totalH) / 2;
  info.lines.forEach(function (ln, i) { c.fillText(ln, el.w / 2, y + i * lh); });
  c.restore();
}
function smoothFreePath(c, points) {
  if (!points || points.length < 2) return;
  c.beginPath();
  c.moveTo(points[0][0], points[0][1]);
  if (points.length === 2) { c.lineTo(points[1][0], points[1][1]); return; }
  for (var i = 1; i < points.length - 1; i++) {
    var mx = (points[i][0] + points[i + 1][0]) / 2;
    var my = (points[i][1] + points[i + 1][1]) / 2;
    c.quadraticCurveTo(points[i][0], points[i][1], mx, my);
  }
  c.lineTo(points[points.length - 1][0], points[points.length - 1][1]);
}
function drawFreedraw(c, el) {
  if (!el.points || el.points.length < 2) return;
  c.strokeStyle = el.stroke;
  var rough = el.roughness == null ? 0.6 : el.roughness;
  if (rough > 0.9) {
    var rng = mulberry32(el.seed || 3);
    c.save(); c.globalAlpha *= 0.3;
    c.beginPath();
    var shifted = el.points.map(function (p) { return [p[0] + (rng() - 0.5) * 3, p[1] + (rng() - 0.5) * 3]; });
    smoothFreePath(c, shifted);
    c.stroke(); c.restore();
  }
  smoothFreePath(c, el.points);
  c.stroke();
}
function drawLineLike(c, el, isArrow) {
  var pts = isArrow ? arrowDisplayPoints(el) : el.points;
  if (!pts || pts.length < 2) return;
  c.strokeStyle = el.stroke;
  var style = el.arrowStyle || 'straight';
  c.beginPath();
  if (style === 'curve') {
    c.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 2) {
      c.lineTo(pts[1][0], pts[1][1]);
    } else {
      for (var i = 1; i < pts.length - 1; i++) {
        var mx = (pts[i][0] + pts[i + 1][0]) / 2;
        var my = (pts[i][1] + pts[i + 1][1]) / 2;
        c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    }
  } else if (style === 'elbow') {
    c.moveTo(pts[0][0], pts[0][1]);
    for (var j = 1; j < pts.length; j++) {
      c.lineTo(pts[j][0], pts[j - 1][1]);
      c.lineTo(pts[j][0], pts[j][1]);
    }
  } else {
    c.moveTo(pts[0][0], pts[0][1]);
    for (var k = 1; k < pts.length; k++) c.lineTo(pts[k][0], pts[k][1]);
  }
  c.stroke();
  if (!isArrow) return;
  c.setLineDash([]);
  function drawHead(at, from) {
    var ang = Math.atan2(at[1] - from[1], at[0] - from[0]);
    var segLen = Math.hypot(at[0] - from[0], at[1] - from[1]);
    var head = clamp(Math.max(14, el.strokeWidth * 4.2), 12, Math.max(12, segLen * 0.6));
    var spread = 0.42;
    c.beginPath();
    c.moveTo(at[0], at[1]);
    c.lineTo(at[0] - Math.cos(ang - spread) * head, at[1] - Math.sin(ang - spread) * head);
    c.moveTo(at[0], at[1]);
    c.lineTo(at[0] - Math.cos(ang + spread) * head, at[1] - Math.sin(ang + spread) * head);
    c.stroke();
  }
  var last = pts[pts.length - 1];
  var prev = pts[pts.length - 2];
  var effFrom = prev;
  if (style === 'elbow') effFrom = [last[0], prev[1]];
  var heads = el.arrowHead || 'end';
  if (heads === 'end' || heads === 'both') drawHead(last, effFrom);
  if (heads === 'both') {
    var second = pts[1];
    var effTo = second;
    if (style === 'elbow') effTo = [second[0], pts[0][1]];
    drawHead(pts[0], effTo);
  }
}
function drawTextEl(c, el) {
  c.save();
  c.fillStyle = el.stroke;
  c.font = textFont(el);
  c.textAlign = 'left';
  c.textBaseline = 'top';
  var lh = el.fontSize * 1.3;
  (el.text || '').split('\n').forEach(function (ln, i) {
    c.fillText(ln, 0, i * lh);
  });
  c.restore();
}
function drawImageEl(c, el) {
  var img = el._img;
  if (img && img.complete && img.naturalWidth) {
    var cr = el.crop || { x: 0, y: 0, w: 1, h: 1 };
    var sx = clamp(cr.x, 0, 1) * img.naturalWidth;
    var sy = clamp(cr.y, 0, 1) * img.naturalHeight;
    var sw = clamp(cr.w, 0.02, 1) * img.naturalWidth;
    var sh = clamp(cr.h, 0.02, 1) * img.naturalHeight;
    if (sx + sw > img.naturalWidth) sw = img.naturalWidth - sx;
    if (sy + sh > img.naturalHeight) sh = img.naturalHeight - sy;
    c.drawImage(img, sx, sy, Math.max(1, sw), Math.max(1, sh), 0, 0, el.w, el.h);
  } else {
    c.save();
    c.fillStyle = '#e9ecef'; c.fillRect(0, 0, el.w, el.h);
    c.strokeStyle = '#868e96'; c.strokeRect(0.5, 0.5, el.w - 1, el.h - 1);
    c.fillStyle = '#868e96'; c.font = '600 13px ' + FONT_STACK;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Carregando imagem…', el.w / 2, el.h / 2);
    c.restore();
  }
  c.strokeStyle = 'rgba(35,35,56,0.25)';
  c.lineWidth = Math.max(1, 1.2);
  c.strokeRect(0, 0, el.w, el.h);
}

/* ---------- seleção / alças ---------- */
var ACCENT = '#7048e8';
function handleSquare(c, p, size) {
  c.save();
  c.fillStyle = '#ffffff';
  c.strokeStyle = ACCENT;
  c.lineWidth = 1.6 / camera.zoom;
  var s = size / camera.zoom;
  c.beginPath();
  c.rect(p.x - s / 2, p.y - s / 2, s, s);
  c.fill(); c.stroke();
  c.restore();
}
function handlePositions(el) {
  // retorna mapa nome -> ponto no mundo (para elemento único)
  return {
    nw: worldFromLocal(el, 0, 0), n: worldFromLocal(el, el.w / 2, 0),
    ne: worldFromLocal(el, el.w, 0), e: worldFromLocal(el, el.w, el.h / 2),
    se: worldFromLocal(el, el.w, el.h), s: worldFromLocal(el, el.w / 2, el.h),
    sw: worldFromLocal(el, 0, el.h), w: worldFromLocal(el, 0, el.h / 2),
    rotate: worldFromLocal(el, el.w / 2, -30 / camera.zoom)
  };
}
function drawSmartGuides() {
  if (typeof gesture === 'undefined' || !gesture) return;
  if (gesture.guideX == null && gesture.guideY == null) return;
  var r = visibleWorldRect();
  var c = ctx;
  c.save();
  c.strokeStyle = 'rgba(112,72,232,0.85)';
  c.lineWidth = 1.4 / camera.zoom;
  c.setLineDash([6 / camera.zoom, 5 / camera.zoom]);
  c.beginPath();
  if (gesture.guideX != null) {
    c.moveTo(gesture.guideX, r.minY - 30);
    c.lineTo(gesture.guideX, r.maxY + 30);
  }
  if (gesture.guideY != null) {
    c.moveTo(r.minX - 30, gesture.guideY);
    c.lineTo(r.maxX + 30, gesture.guideY);
  }
  c.stroke();
  c.restore();
}
function drawLaser() {
  if (!laserTrail.length) return false;
  var now = performance.now();
  laserTrail = laserTrail.filter(function (p) { return now - p.t < 900; });
  if (!laserTrail.length) return false;
  var c = ctx;
  c.save();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (var i = 1; i < laserTrail.length; i++) {
    var age = (now - laserTrail[i].t) / 900;
    var alpha = Math.max(0, 1 - age);
    c.strokeStyle = 'rgba(219,39,119,' + (alpha * 0.9).toFixed(3) + ')';
    c.lineWidth = 1 + alpha * 4;
    c.beginPath();
    c.moveTo(laserTrail[i - 1].x, laserTrail[i - 1].y);
    c.lineTo(laserTrail[i].x, laserTrail[i].y);
    c.stroke();
  }
  c.restore();
  return true;
}
function drawMarqueeAndHandles() {
  var c = ctx;
  // destaque hover
  if (hoverElId && currentTool === 'select' && !selectedIds.has(hoverElId)) {
    var hov = byId(hoverElId);
    if (hov) {
      c.save();
      c.strokeStyle = 'rgba(112,72,232,0.45)';
      c.lineWidth = 1.5 / camera.zoom;
      var cs = cornersWorld(hov);
      c.beginPath();
      c.moveTo(cs[0].x, cs[0].y);
      cs.slice(1).forEach(function (p) { c.lineTo(p.x, p.y); });
      c.closePath(); c.stroke();
      c.restore();
    }
  }
  var sel = getSelectedEls();
  if (sel.length === 1) {
    var el = sel[0];
    var editingThis = editing && editing.elId === el.id;
    if (!editingThis) {
      var cs2 = cornersWorld(el);
      c.save();
      c.strokeStyle = ACCENT;
      c.lineWidth = 1.6 / camera.zoom;
      c.beginPath();
      c.moveTo(cs2[0].x, cs2[0].y);
      cs2.slice(1).forEach(function (p) { c.lineTo(p.x, p.y); });
      c.closePath(); c.stroke();
      // linha até a alça de rotação
      var topMid = worldFromLocal(el, el.w / 2, 0);
      var rot = handlePositions(el).rotate;
      c.beginPath(); c.moveTo(topMid.x, topMid.y); c.lineTo(rot.x, rot.y); c.stroke();
      var hp = handlePositions(el);
      ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(function (k) { handleSquare(c, hp[k], 10); });
      // rotação
      c.fillStyle = '#ffffff'; c.strokeStyle = ACCENT; c.lineWidth = 1.6 / camera.zoom;
      c.beginPath(); c.arc(rot.x, rot.y, 7 / camera.zoom, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath();
      c.arc(rot.x, rot.y, 3.4 / camera.zoom, -0.4, Math.PI * 1.55);
      c.stroke();
      // extremos de linha/seta
      if ((el.type === 'line' || el.type === 'arrow') && el.points && el.points.length >= 2) {
        (el.type === 'arrow' ? arrowDisplayPoints(el) : el.points).forEach(function (pt, i) {
          var wp = worldFromLocal(el, pt[0], pt[1]);
          c.fillStyle = ACCENT;
          c.beginPath(); c.arc(wp.x, wp.y, 6 / camera.zoom, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#fff'; c.lineWidth = 2 / camera.zoom;
          c.beginPath(); c.arc(wp.x, wp.y, 6 / camera.zoom, 0, Math.PI * 2); c.stroke();
        });
      }
      c.restore();
    }
  } else if (sel.length > 1) {
    var R = boundsOf(sel);
    if (R) {
      c.save();
      c.strokeStyle = ACCENT;
      c.lineWidth = 1.6 / camera.zoom;
      c.strokeRect(R.minX, R.minY, R.maxX - R.minX, R.maxY - R.minY);
      [['nw', R.minX, R.minY], ['ne', R.maxX, R.minY], ['se', R.maxX, R.maxY], ['sw', R.minX, R.maxY],
       ['n', (R.minX + R.maxX) / 2, R.minY], ['s', (R.minX + R.maxX) / 2, R.maxY],
       ['w', R.minX, (R.minY + R.maxY) / 2], ['e', R.maxX, (R.minY + R.maxY) / 2]
      ].forEach(function (it) { handleSquare(c, { x: it[1], y: it[2] }, 10); });
      c.restore();
    }
  }
  if (marqueeRect) {
    c.save();
    c.fillStyle = 'rgba(112,72,232,0.10)';
    c.strokeStyle = 'rgba(112,72,232,0.65)';
    c.lineWidth = 1.2 / camera.zoom;
    var mw = marqueeRect.maxX - marqueeRect.minX, mh = marqueeRect.maxY - marqueeRect.minY;
    c.fillRect(marqueeRect.minX, marqueeRect.minY, mw, mh);
    c.strokeRect(marqueeRect.minX, marqueeRect.minY, mw, mh);
    c.restore();
  }
}

/* ---------- minimapa ---------- */
function drawMinimap() {
  var mm = $('#minimapCanvas');
  if (!mm) return;
  var c = mm.getContext('2d');
  var W = mm.width, H = mm.height;
  var visible = elements().filter(function (e) { return !e.hidden; });
  var content = boundsOf(visiblesafe(visible));
  var view = visibleWorldRect();
  var all = content ? {
    minX: Math.min(content.minX, view.minX), minY: Math.min(content.minY, view.minY),
    maxX: Math.max(content.maxX, view.maxX), maxY: Math.max(content.maxY, view.maxY)
  } : view;
  var pad = 40;
  all.minX -= pad; all.minY -= pad; all.maxX += pad; all.maxY += pad;
  var bw = Math.max(1, all.maxX - all.minX), bh = Math.max(1, all.maxY - all.minY);
  var scale = Math.min(W / bw, H / bh);
  mm._map = { scale: scale, ox: all.minX, oy: all.minY, cw: W, ch: H };
  var dark = luminance(board.bg || '#fff') < 0.35;
  c.fillStyle = dark ? '#242634' : '#eef0f7';
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(-all.minX * scale, -all.minY * scale);
  c.scale(scale, scale);
  visible.forEach(function (el) {
    var b = aabbOf(el);
    c.fillStyle = el.stroke || '#999';
    c.globalAlpha = 0.75 * (el.opacity == null ? 1 : el.opacity);
    if (el.type === 'freedraw' && el.points) {
      c.strokeStyle = el.stroke; c.lineWidth = Math.max(2, el.strokeWidth / scale * 0.4);
      c.beginPath();
      smoothFreePath(c, el.points.map(function (p) {
        var wpt = worldFromLocal(el, p[0], p[1]); return [wpt.x, wpt.y];
      }));
      c.stroke();
    } else {
      var r = 4;
      c.beginPath();
      if (c.roundRect) c.roundRect(b.minX, b.minY, Math.max(2, b.maxX - b.minX), Math.max(2, b.maxY - b.minY), r);
      else c.rect(b.minX, b.minY, Math.max(2, b.maxX - b.minX), Math.max(2, b.maxY - b.minY));
      c.fill();
    }
    c.globalAlpha = 1;
  });
  c.restore();
  // retângulo da visão atual
  c.strokeStyle = ACCENT;
  c.lineWidth = 2;
  c.strokeRect((view.minX - all.minX) * scale, (view.minY - all.minY) * scale,
    (view.maxX - view.minX) * scale, (view.maxY - view.minY) * scale);
}
function visiblesafe(list) { return list; }
function minimapToWorld(mx, my) {
  var mm = $('#minimapCanvas');
  if (!mm || !mm._map) return null;
  var m = mm._map;
  return { x: m.ox + mx / m.scale, y: m.oy + my / m.scale };
}
