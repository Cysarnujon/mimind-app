/* Traço Livre — utilidades (código original, sem dependências) */
'use strict';

function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function uid() {
  return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}
function clone(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof structuredClone === 'function') {
    try { return structuredClone(obj); } catch (e) { /* fall through */ }
  }
  return JSON.parse(JSON.stringify(obj));
}
function debounce(fn, ms) {
  var t = null;
  return function () {
    var args = arguments;
    clearTimeout(t);
    t = setTimeout(function () { fn.apply(null, args); }, ms);
  };
}
function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function distToSegment(p, a, b) {
  var vx = b.x - a.x, vy = b.y - a.y;
  var wx = p.x - a.x, wy = p.y - a.y;
  var len2 = vx * vx + vy * vy;
  var t = len2 ? clamp((wx * vx + wy * vy) / len2, 0, 1) : 0;
  var dx = wx - vx * t, dy = wy - vy * t;
  return Math.hypot(dx, dy);
}
function pointInPolygon(p, pts) {
  var inside = false;
  for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    var intersect = ((yi > p.y) !== (yj > p.y)) &&
      (p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}
function rotatePt(x, y, ang) {
  var c = Math.cos(ang), s = Math.sin(ang);
  return { x: x * c - y * s, y: x * s + y * c };
}
function escapeXml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function escapeHtml(s) { return escapeXml(s); }
function downloadBlob(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 400);
}
function luminance(hex) {
  if (!hex || hex === 'transparent') return 1;
  var h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
  var r = parseInt(h.slice(0, 2), 16) / 255;
  var g = parseInt(h.slice(2, 4), 16) / 255;
  var b = parseInt(h.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function fmtDate(ts) {
  try {
    return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) +
      ' · ' + new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return ''; }
}
function sanitizeFilename(name) {
  return (name || 'desenho').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'desenho';
}
