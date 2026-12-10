/* Traço Livre — exportação PNG / SVG / JSON e importação (original) */
'use strict';

function exportBounds(pad) {
  var vis = elements().filter(function (e) { return !e.hidden; });
  if (!vis.length) return null;
  var b = boundsOf(vis);
  pad = pad == null ? 40 : pad;
  return { minX: b.minX - pad, minY: b.minY - pad, maxX: b.maxX + pad, maxY: b.maxY + pad, pad: pad };
}
function renderToCanvas(scale, withBg) {
  var b = exportBounds(40);
  if (!b) return null;
  var w = b.maxX - b.minX, h = b.maxY - b.minY;
  scale = scale || 1;
  var maxAllowed = 9000;
  if (w * scale > maxAllowed || h * scale > maxAllowed) {
    scale = Math.min(scale, maxAllowed / Math.max(w, h));
  }
  var off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(w * scale));
  off.height = Math.max(1, Math.round(h * scale));
  var c = off.getContext('2d');
  if (withBg) {
    c.fillStyle = board.bg || '#ffffff';
    c.fillRect(0, 0, off.width, off.height);
  }
  c.setTransform(scale, 0, 0, scale, -b.minX * scale, -b.minY * scale);
  elements().forEach(function (el) { if (!el.hidden) drawElement(c, el); });
  return off;
}
function exportPNG() {
  var sel = $('#exportScale');
  var scale = sel ? parseInt(sel.value, 10) || 1 : 1;
  var bgBox = $('#exportBg');
  var withBg = bgBox ? bgBox.checked : true;
  var off = renderToCanvas(scale, withBg);
  if (!off) { toast('Desenhe algo primeiro'); return; }
  off.toBlob(function (blob) {
    if (!blob) { toast('Não consegui gerar a imagem'); return; }
    downloadBlob(blob, sanitizeFilename(board.name) + '.png');
    closeAllPopups();
    toast('PNG exportado (' + off.width + '×' + off.height + ')');
  }, 'image/png');
}
function copyDrawingPNG() {
  var off = renderToCanvas(2, true);
  if (!off) { toast('Desenhe algo primeiro'); return; }
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    toast('Copiar imagem não é suportado neste navegador — exporte o PNG');
    return;
  }
  off.toBlob(function (blob) {
    if (!blob) return;
    navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      .then(function () { toast('Desenho copiado como imagem'); closeAllPopups(); })
      .catch(function () { toast('Não consegui copiar — exporte o PNG pelo menu'); });
  }, 'image/png');
}
function dashAttr(el) {
  if (el.strokeStyle === 'dashed') return ' stroke-dasharray="12 8"';
  if (el.strokeStyle === 'dotted') return ' stroke-dasharray="0.1 9" stroke-linecap="round"';
  return '';
}
function svgTextLines(el, lines, x, y, fs, anchor) {
  var lh = fs * 1.3;
  var tspans = lines.map(function (ln, i) {
    return '<tspan x="' + x + '" dy="' + (i === 0 ? '0' : lh) + '">' + escapeXml(ln || ' ') + '</tspan>';
  }).join('');
  return '<text x="' + x + '" y="' + y + '" font-family="' + escapeHtml(FONT_STACK) + '" font-size="' + fs +
    '" font-weight="600" fill="' + escapeXml(el.stroke) + '" text-anchor="' + anchor + '">' + tspans + '</text>';
}
function elementToSVG(el) {
  var cx = el.x + el.w / 2, cy = el.y + el.h / 2;
  var open = '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + (el.angle * 180 / Math.PI) +
    ') translate(' + (-el.w / 2) + ' ' + (-el.h / 2) + ')" opacity="' + clamp(el.opacity == null ? 1 : el.opacity, 0, 1) + '">';
  var common = 'stroke="' + escapeXml(el.stroke) + '" stroke-width="' + el.strokeWidth + '"' + dashAttr(el) +
    ' fill="' + (el.fill && el.fill !== 'transparent' ? escapeXml(el.fill) : 'none') + '" stroke-linejoin="round" stroke-linecap="round"';
  var body = '';
  if (el.type === 'rect') {
    body = '<rect x="0" y="0" width="' + el.w + '" height="' + el.h + '" rx="' + clamp(el.cornerRadius || 0, 0, Math.min(el.w, el.h) / 2) + '" ' + common + '/>';
  } else if (el.type === 'ellipse') {
    body = '<ellipse cx="' + (el.w / 2) + '" cy="' + (el.h / 2) + '" rx="' + (el.w / 2) + '" ry="' + (el.h / 2) + '" ' + common + '/>';
  } else if (el.type === 'diamond' || el.type === 'triangle' || el.type === 'star') {
    var poly = shapePolygon(el);
    body = '<polygon points="' + poly.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '" ' + common + '/>';
  } else if (el.type === 'line' || el.type === 'arrow') {
    body = '<polyline points="' + el.points.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '" ' + common + '/>';
    if (el.type === 'arrow' && el.points.length >= 2) {
      var a = el.points[el.points.length - 2], b2 = el.points[el.points.length - 1];
      var ang = Math.atan2(b2[1] - a[1], b2[0] - a[0]);
      var segLen = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
      var head = clamp(Math.max(14, el.strokeWidth * 4.2), 12, Math.max(12, segLen * 0.6));
      var spread = 0.42;
      var p1 = [b2[0] - Math.cos(ang - spread) * head, b2[1] - Math.sin(ang - spread) * head];
      var p2 = [b2[0] - Math.cos(ang + spread) * head, b2[1] - Math.sin(ang + spread) * head];
      body += '<path d="M' + p1[0] + ' ' + p1[1] + ' L' + b2[0] + ' ' + b2[1] + ' L' + p2[0] + ' ' + p2[1] + '" fill="none" stroke="' +
        escapeXml(el.stroke) + '" stroke-width="' + el.strokeWidth + '" stroke-linecap="round" stroke-linejoin="round"/>';
    }
  } else if (el.type === 'freedraw') {
    // caminho suavizado por pontos médios
    var pts = el.points;
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ' Q' + pts[i][0] + ' ' + pts[i][1] + ' ' + mx + ' ' + my;
    }
    d += ' L' + pts[pts.length - 1][0] + ' ' + pts[pts.length - 1][1];
    body = '<path d="' + d + '" fill="none" stroke="' + escapeXml(el.stroke) + '" stroke-width="' + el.strokeWidth + '" stroke-linecap="round" stroke-linejoin="round"/>';
  } else if (el.type === 'text') {
    var tl = (el.text || '').split('\n');
    body = svgTextLines(el, tl, 0, el.fontSize, el.fontSize, 'start');
  } else if (el.type === 'image') {
    body = '<image href="' + el.src + '" x="0" y="0" width="' + el.w + '" height="' + el.h + '" preserveAspectRatio="none"/>';
  }
  if (el.label && ['rect', 'ellipse', 'diamond', 'triangle', 'star'].indexOf(el.type) !== -1) {
    var info = wrapLabel(el);
    var lh = info.fontSize * 1.3;
    var startY = (el.h - info.lines.length * lh) / 2 + info.fontSize;
    body += svgTextLines(el, info.lines, el.w / 2, startY, info.fontSize, 'middle');
  }
  return open + body + '</g>';
}
function exportSVG() {
  var b = exportBounds(40);
  if (!b) { toast('Desenhe algo primeiro'); return; }
  var bgBox = $('#exportBg');
  var withBg = bgBox ? bgBox.checked : true;
  var w = Math.round(b.maxX - b.minX), h = Math.round(b.maxY - b.minY);
  var parts = [];
  parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h +
    '" viewBox="' + b.minX + ' ' + b.minY + ' ' + w + ' ' + h + '">');
  if (withBg) parts.push('<rect x="' + b.minX + '" y="' + b.minY + '" width="' + w + '" height="' + h + '" fill="' + escapeXml(board.bg || '#ffffff') + '"/>');
  parts.push('<title>' + escapeXml(board.name || 'Desenho') + ' — feito no Traço Livre</title>');
  elements().forEach(function (el) { if (!el.hidden) parts.push(elementToSVG(el)); });
  parts.push('</svg>');
  var blob = new Blob([parts.join('\n')], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, sanitizeFilename(board.name) + '.svg');
  closeAllPopups();
  toast('SVG exportado');
}
function exportJSON() {
  if (!board) return;
  var data = {
    app: 'traco-livre',
    version: 1,
    exportedAt: new Date().toISOString(),
    board: { name: board.name, bg: board.bg },
    elements: stripInternal(elements())
  };
  var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, sanitizeFilename(board.name) + '.traco.json');
}
var KNOWN_TYPES = ['rect', 'ellipse', 'diamond', 'triangle', 'star', 'line', 'arrow', 'freedraw', 'text', 'image'];
function sanitizeElements(list) {
  if (!Array.isArray(list)) return null;
  var out = [];
  list.forEach(function (raw) {
    if (!raw || KNOWN_TYPES.indexOf(raw.type) === -1) return;
    var el = makeElement(raw.type, 0, 0, 10, 10);
    Object.assign(el, raw);
    el.id = uid();
    el.x = parseFloat(el.x) || 0; el.y = parseFloat(el.y) || 0;
    el.w = Math.max(1, parseFloat(el.w) || 10); el.h = Math.max(1, parseFloat(el.h) || 10);
    el.angle = parseFloat(el.angle) || 0;
    el.strokeWidth = parseFloat(el.strokeWidth) || 3;
    el.opacity = el.opacity == null ? 1 : clamp(parseFloat(el.opacity), 0, 1);
    el.roughness = el.roughness == null ? 0.6 : clamp(parseFloat(el.roughness), 0, 2);
    el.cornerRadius = parseFloat(el.cornerRadius) || 0;
    el.seed = parseInt(el.seed, 10) || Math.floor(Math.random() * 1e9) + 1;
    el.locked = !!el.locked; el.hidden = !!el.hidden;
    el.groupId = el.groupId || null;
    if (el.type === 'text') { el.text = String(el.text || ''); el.fontSize = clamp(parseFloat(el.fontSize) || 20, 6, 300); }
    if ((el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') &&
        (!Array.isArray(el.points) || el.points.length < 2)) return;
    out.push(el);
  });
  return out;
}
function importJSONFile(file) {
  var reader = new FileReader();
  reader.onload = function () {
    try {
      var data = JSON.parse(reader.result);
      var list = Array.isArray(data) ? data : data.elements;
      var els = sanitizeElements(list);
      if (!els) throw new Error('formato inválido');
      if (board) board.camera = { x: camera.x, y: camera.y, zoom: camera.zoom };
      var nb = newBoard((data.board && data.board.name) || 'Desenho importado');
      if (data.board && typeof data.board.bg === 'string' && data.board.bg.charAt(0) === '#') nb.bg = data.board.bg;
      nb.elements = els;
      activateBoard(nb, false);
      rehydrateImages(nb.elements);
      syncBoardUI();
      if (els.length) fitView(els);
      else { camera = { x: viewW / 2, y: viewH / 2, zoom: 1 }; }
      minimapDirty = true;
      requestDraw(true);
      saveStore();
      toast('Desenho importado: ' + els.length + ' elementos');
    } catch (e) {
      toast('Não consegui abrir esse arquivo. Use um .json exportado pelo Traço Livre.');
    }
  };
  reader.readAsText(file);
}
