/* Traço Livre — interface: painéis, camadas, quadros, menus */
'use strict';

var toastTimer = null;
var ICONS = {
  rect: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/></svg>',
  ellipse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="8.5" ry="6.5"/></svg>',
  diamond: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3.5 20.5 12 12 20.5 3.5 12Z"/></svg>',
  triangle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4 20 19.5H4Z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"/></svg>',
  line: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4.5 19.5 19.5 4.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 19 5"/><path d="M9.5 4.5H19V14"/></svg>',
  freedraw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 17c3-8 6-9 8-4s4 6 8-1"/></svg>',
  text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 5h14M12 5v14"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.4" fill="currentColor" stroke="none"/><path d="m4 18 5.5-5 3.5 3 2.5-2.5L20 18"/></svg>'
};
var SMALL_ICONS = {
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4l16 16"/><path d="M9.9 5.2A9.6 9.6 0 0 1 12 5c6 0 9.5 7 9.5 7a17.4 17.4 0 0 1-2.7 3.4M6.1 6.9C3.8 8.8 2.5 12 2.5 12S6 19 12 19c1.2 0 2.3-.3 3.3-.7"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 7.8-1.2"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m5 14.5 7-7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m5 9.5 7 7 7-7"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m14.5 4.5 5 5L8 21H3v-5Z"/><path d="m12.5 6.5 5 5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};

function toast(msg, actionLabel, fn) {
  var t = $('#toast');
  if (!t) return;
  t.innerHTML = '';
  var span = document.createElement('span');
  span.textContent = msg;
  t.appendChild(span);
  if (actionLabel && fn) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = actionLabel;
    btn.addEventListener('click', function () {
      t.classList.remove('show');
      fn();
    });
    t.appendChild(btn);
  }
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, actionLabel ? 5000 : 2400);
}
function setHint(msg) {
  var h = $('#hintBar');
  if (h) h.textContent = msg || '';
  if (h) h.style.display = msg ? '' : 'none';
}
function setActiveTool(tool) {
  currentTool = tool;
  $$('.tool-btn[data-tool]').forEach(function (b) {
    b.classList.toggle('active', b.getAttribute('data-tool') === tool);
  });
  if (tool === 'hand') canvas.style.cursor = 'grab';
  else setToolCursor();
  showHintForTool();
  closeContextMenu();
}
function toggleGrid() {
  showGrid = !showGrid;
  var b = $('#btnGridToggle');
  if (b) b.classList.toggle('active', showGrid);
  requestDraw();
  toast(showGrid ? 'Grade visível' : 'Grade oculta');
}
function toggleSnap() {
  snapToGrid = !snapToGrid;
  var b = $('#btnSnapToggle');
  if (b) b.classList.toggle('active', snapToGrid);
  toast(snapToGrid ? 'Ímã ligado: desenhos grudam na grade' : 'Ímã desligado');
}

/* ---------- popups / painéis ---------- */
function closeContextMenu() {
  var m = $('#contextMenu');
  if (m) m.classList.remove('open');
}
function closeMainMenu() {
  var m = $('#menuPanel');
  if (m) m.classList.remove('open');
  var b = $('#btnMenu');
  if (b) b.classList.remove('active');
}
function closeAllPopups() {
  var any = false;
  ['#contextMenu', '#menuPanel', '#exportModal', '#helpModal'].forEach(function (sel) {
    var el = $(sel);
    if (el && el.classList.contains('open')) { el.classList.remove('open'); any = true; }
  });
  var bd = $('#btnMenu');
  if (bd) bd.classList.remove('active');
  return any;
}
function toggleProps(open, tab) {
  var p = $('#propsPanel');
  if (!p) return;
  if (open === undefined) p.classList.toggle('open');
  else p.classList.toggle('open', open);
  if (tab) switchPropsTab(tab);
  document.body.classList.toggle('props-open', p.classList.contains('open'));
}
function switchPropsTab(tab) {
  $$('.props-tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
  var s = $('#paneStyle'), l = $('#paneLayers');
  if (s) s.classList.toggle('active', tab === 'style');
  if (l) l.classList.toggle('active', tab === 'layers');
  if (tab === 'layers') syncLayers();
}
function toggleBoardsDrawer(force) {
  var d = $('#boardsDrawer');
  if (!d) return;
  if (force === undefined) d.classList.toggle('open');
  else d.classList.toggle('open', force);
  if (d.classList.contains('open')) renderBoardsList();
}

/* ---------- estilo ---------- */
function buildSwatches(containerId, colors, kind) {
  var box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = '';
  colors.forEach(function (col) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch' + (col === 'transparent' ? ' swatch-transparent' : '');
    b.setAttribute('data-kind', kind);
    b.setAttribute('data-color', col);
    b.title = col === 'transparent' ? 'Sem preenchimento' : col;
    if (col !== 'transparent') b.style.background = col;
    box.appendChild(b);
  });
  var lbl = document.createElement('label');
  lbl.className = 'swatch swatch-custom';
  lbl.title = 'Cor personalizada';
  lbl.innerHTML = '<span>+</span><input type="color" id="' + (kind === 'stroke' ? 'strokeCustomInput' : 'fillCustomInput') + '" value="#7048e8">';
  box.appendChild(lbl);
}
function styleSource() {
  var sel = getSelectedEls().filter(function (e) { return !e.locked; });
  return sel.length ? sel[0] : defaults;
}
function syncStylePanel() {
  if (!board) return;
  var src = styleSource();
  function norm(c) { return (c || '').toLowerCase(); }
  $$('#strokeSwatches .swatch[data-color]').forEach(function (b) {
    b.classList.toggle('active', norm(b.getAttribute('data-color')) === norm(src.stroke));
  });
  $$('#fillSwatches .swatch[data-color]').forEach(function (b) {
    b.classList.toggle('active', norm(b.getAttribute('data-color')) === norm(src.fill || 'transparent'));
  });
  var sci = $('#strokeCustomInput'), fci = $('#fillCustomInput');
  if (sci && /^#[0-9a-f]{6}$/i.test(src.stroke || '')) sci.value = src.stroke;
  if (fci && /^#[0-9a-f]{6}$/i.test(src.fill || '')) fci.value = src.fill;
  var w = src.strokeWidth;
  $$('#widthSeg .seg-btn').forEach(function (b) {
    b.classList.toggle('active', Math.abs(parseFloat(b.getAttribute('data-value')) - w) < 0.01);
  });
  $$('#styleSeg .seg-btn').forEach(function (b) {
    b.classList.toggle('active', b.getAttribute('data-value') === (src.strokeStyle || 'solid'));
  });
  setRange('#roughRange', '#roughVal', Math.round((src.roughness == null ? 0.6 : src.roughness) * 10), function (v) { return (v / 10).toFixed(1) + ''; });
  setRange('#opacityRange', '#opacityVal', Math.round((src.opacity == null ? 1 : src.opacity) * 100), function (v) { return v + '%'; });
  setRange('#radiusRange', '#radiusVal', Math.round(src.cornerRadius || 0), function (v) { return v + 'px'; });
  var fs = src.fontSize || defaults.fontSize;
  var selText = getSelectedEls().filter(function (e) { return e.type === 'text'; });
  if (selText.length) fs = selText[0].fontSize;
  setRange('#fontRange', '#fontVal', Math.round(fs), function (v) { return v + 'px'; });
  var asSel = $('#arrowStyleSel');
  if (asSel) asSel.value = src.arrowStyle || 'straight';
  var ahSel = $('#arrowHeadSel');
  if (ahSel) ahSel.value = src.arrowHead || 'end';
  var ffSel = $('#ffSel');
  if (ffSel) ffSel.value = src.fontFamily || 'sans';
  var bBtn = $('#btnBoldStyle');
  if (bBtn) bBtn.classList.toggle('active', !!src.bold);
  var iBtn = $('#btnItalicStyle');
  if (iBtn) iBtn.classList.toggle('active', !!src.italic);
  syncCropSection();
}
function setRange(inputSel, labelSel, val, fmt) {
  var i = $(inputSel), l = $(labelSel);
  if (i) i.value = val;
  if (l) l.textContent = fmt(val);
}
function applyStylePatch(patch, commit) {
  var sel = getSelectedEls().filter(function (e) { return !e.locked; });
  if (sel.length) {
    sel.forEach(function (el) { patch(el); });
    if (commit) commitChange();
  } else {
    patch(defaults);
    saveStore();
  }
  syncStylePanel();
  requestDraw(true);
}
function bindSlider(inputSel, applyFn) {
  var input = $(inputSel);
  if (!input) return;
  var before = null;
  input.addEventListener('focus', function () { before = snapshot(); });
  input.addEventListener('pointerdown', function () { if (!before) before = snapshot(); });
  input.addEventListener('input', function () {
    if (!before) before = snapshot();
    applyFn(parseFloat(input.value));
    syncStylePanelLabels(inputSel);
    requestDraw();
  });
  input.addEventListener('change', function () {
    var hadSel = getSelectedEls().filter(function (e) { return !e.locked; }).length > 0;
    if (hadSel && before && snapshot() !== before) commitChange();
    before = null;
    syncStylePanel();
  });
}
function syncStylePanelLabels(changed) {
  // atualiza só o rótulo do controle alterado, sem reconstruir o painel inteiro
  var map = { '#roughRange': '#roughVal', '#opacityRange': '#opacityVal', '#radiusRange': '#radiusVal', '#fontRange': '#fontVal' };
  var input = $(changed), label = $(map[changed]);
  if (!input || !label) return;
  var v = parseFloat(input.value);
  if (changed === '#roughRange') label.textContent = (v / 10).toFixed(1);
  else if (changed === '#opacityRange') label.textContent = v + '%';
  else label.textContent = v + 'px';
}
function bindStyleControls() {
  buildSwatches('strokeSwatches', STROKE_COLORS, 'stroke');
  buildSwatches('fillSwatches', FILL_COLORS, 'fill');

  ['strokeSwatches', 'fillSwatches'].forEach(function (id) {
    var box = document.getElementById(id);
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-color]');
      if (!b) return;
      var kind = b.getAttribute('data-kind');
      var color = b.getAttribute('data-color');
      applyStylePatch(function (el) { el[kind] = color; }, true);
    });
  });

  [['#strokeCustomInput', 'stroke'], ['#fillCustomInput', 'fill']].forEach(function (pair) {
    var input = $(pair[0]);
    if (!input) return;
    var kind = pair[1];
    var before = null;
    input.addEventListener('focus', function () { before = snapshot(); });
    input.addEventListener('input', function () {
      if (!before) before = snapshot();
      var val = input.value;
      applyStylePatch(function (el) { el[kind] = val; }, false);
    });
    input.addEventListener('change', function () {
      if (before && getSelectedEls().length && snapshot() !== before) commitChange();
      before = null;
      syncStylePanel();
    });
  });

  function segBind(containerId, fn) {
    var box = document.getElementById(containerId);
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.seg-btn');
      if (!b) return;
      applyStylePatch(function (el) { fn(el, b.getAttribute('data-value')); }, true);
    });
  }
  segBind('widthSeg', function (el, v) { el.strokeWidth = parseFloat(v); });
  segBind('styleSeg', function (el, v) { el.strokeStyle = v; });

  bindSlider('#roughRange', function (v) {
    applyStylePatch(function (el) { el.roughness = v / 10; }, false);
  });
  bindSlider('#opacityRange', function (v) {
    applyStylePatch(function (el) { el.opacity = v / 100; }, false);
  });
  bindSlider('#radiusRange', function (v) {
    applyStylePatch(function (el) { el.cornerRadius = v; }, false);
  });
  bindSlider('#fontRange', function (v) {
    var sel = getSelectedEls();
    var hasText = sel.some(function (e) { return e.type === 'text'; });
    var hasLabel = sel.some(function (e) { return e.label; });
    applyStylePatch(function (el) {
      el.fontSize = v;
      if (el.type === 'text') measureTextEl(el);
      if (el.label) el.labelFontSize = v;
    }, false);
    void hasText; void hasLabel;
  });

  [['#arrowStyleSel', 'arrowStyle'], ['#arrowHeadSel', 'arrowHead'], ['#ffSel', 'fontFamily']].forEach(function (pair) {
    var sel = $(pair[0]);
    if (!sel) return;
    var prop = pair[1];
    sel.addEventListener('change', function () {
      applyStylePatch(function (el) { el[prop] = sel.value; }, true);
    });
  });
  var boldBtn = $('#btnBoldStyle');
  if (boldBtn) boldBtn.addEventListener('click', function () {
    var v = !styleSource().bold;
    applyStylePatch(function (el) { el.bold = v; }, true);
  });
  var italicBtn = $('#btnItalicStyle');
  if (italicBtn) italicBtn.addEventListener('click', function () {
    var v = !styleSource().italic;
    applyStylePatch(function (el) { el.italic = v; }, true);
  });

  var dup = $('#btnDupQuick'), del = $('#btnDeleteQuick');
  if (dup) dup.addEventListener('click', duplicateSelected);
  if (del) del.addEventListener('click', function () {
    var s = getSelectedEls().filter(function (e) { return !e.locked; });
    if (s.length) removeElements(s.map(function (e) { return e.id; }));
  });
}

/* ---------- barra de alinhamento ---------- */
function updateAlignBar() {
  var bar = $('#alignBar');
  if (!bar) return;
  bar.classList.toggle('show', getSelectedEls().length >= 2);
}

/* ---------- camadas ---------- */
function syncLayers() {
  var list = $('#layersList');
  if (!list) return;
  var countEl = $('#layersCount');
  var els = elements();
  if (countEl) countEl.textContent = els.length ? els.length + (els.length === 1 ? ' elemento' : ' elementos') : '';
  if (!els.length) {
    list.innerHTML = '<div class="layers-empty">Nenhum elemento ainda.<br>Escolha uma ferramenta e comece a desenhar.</div>';
    return;
  }
  list.innerHTML = '';
  var reversed = els.slice().reverse();
  reversed.forEach(function (el) {
    var row = document.createElement('div');
    row.className = 'layer-row' + (selectedIds.has(el.id) ? ' selected' : '') + (el.hidden ? ' is-hidden' : '') + (el.locked ? ' is-locked' : '');
    row.setAttribute('data-id', el.id);
    var icon = ICONS[el.type] || ICONS.rect;
    row.innerHTML =
      '<span class="layer-icon">' + icon + '</span>' +
      '<span class="layer-name" title="' + escapeHtml(friendlyName(el)) + '">' + escapeHtml(friendlyName(el)) + '</span>' +
      '<span class="layer-actions">' +
      '<button type="button" class="mini-btn" data-act="visibility" title="' + (el.hidden ? 'Mostrar' : 'Ocultar') + '">' + (el.hidden ? SMALL_ICONS.eyeOff : SMALL_ICONS.eye) + '</button>' +
      '<button type="button" class="mini-btn" data-act="lock" title="' + (el.locked ? 'Desbloquear' : 'Bloquear') + '">' + (el.locked ? SMALL_ICONS.lock : SMALL_ICONS.unlock) + '</button>' +
      '<button type="button" class="mini-btn" data-act="front" title="Trazer para frente">' + SMALL_ICONS.up + '</button>' +
      '<button type="button" class="mini-btn" data-act="back" title="Enviar para trás">' + SMALL_ICONS.down + '</button>' +
      '<button type="button" class="mini-btn danger" data-act="delete" title="Excluir">' + SMALL_ICONS.trash + '</button>' +
      '</span>';
    list.appendChild(row);
  });
}
function bindLayersEvents() {
  var list = $('#layersList');
  if (!list) return;
  list.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    var row = e.target.closest('.layer-row');
    if (!row) return;
    var id = row.getAttribute('data-id');
    var el = byId(id);
    if (!el) return;
    if (btn) {
      e.stopPropagation();
      var act = btn.getAttribute('data-act');
      if (act === 'visibility') {
        var before = snapshot();
        el.hidden = !el.hidden;
        if (el.hidden) selectedIds.delete(id);
        commitChange(); syncLayers(); onSelectionChanged(); requestDraw(true);
      } else if (act === 'lock') {
        var before2 = snapshot();
        el.locked = !el.locked;
        if (el.locked) selectedIds.delete(id);
        commitChange(); syncLayers(); onSelectionChanged(); requestDraw(true);
      } else if (act === 'front') {
        moveZ([id], 1);
      } else if (act === 'back') {
        moveZ([id], -1);
      } else if (act === 'delete') {
        removeElements([id]);
      }
      return;
    }
    selectElement(el, e.shiftKey);
  });
  list.addEventListener('dblclick', function (e) {
    var row = e.target.closest('.layer-row');
    if (!row) return;
    var el = byId(row.getAttribute('data-id'));
    if (!el) return;
    var novo = window.prompt('Nome da camada:', friendlyName(el));
    if (novo !== null) {
      var before = snapshot();
      el.name = novo.trim();
      if (snapshot() !== before) commitChange();
      syncLayers();
    }
  });
}

/* ---------- quadros ---------- */
function syncPaperSwatches() {
  var box = $('#paperSwatches');
  if (!box || !board) return;
  box.innerHTML = '';
  PAPER_PRESETS.forEach(function (p) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'paper-swatch' + (board.bg === p.value ? ' active' : '');
    b.style.background = p.value;
    b.title = p.name;
    b.setAttribute('data-bg', p.value);
    box.appendChild(b);
  });
}
function renderBoardsList() {
  var list = $('#boardsList');
  if (!list) return;
  list.innerHTML = '';
  boards.slice().reverse().forEach(function (b) {
    var row = document.createElement('div');
    row.className = 'board-row' + (b.id === activeBoardId ? ' active' : '');
    row.setAttribute('data-id', b.id);
    var n = (b.elements || []).length;
    row.innerHTML =
      '<span class="board-thumb" style="background:' + escapeHtml(b.bg || '#fff') + '"></span>' +
      '<span class="board-meta"><span class="board-name">' + escapeHtml(b.name) + '</span>' +
      '<span class="board-sub">' + n + (n === 1 ? ' elemento' : ' elementos') + ' · editado ' + fmtDate(b.updatedAt || b.createdAt) + '</span></span>' +
      '<span class="board-actions">' +
      '<button type="button" class="mini-btn" data-bact="rename" title="Renomear">' + SMALL_ICONS.pencil + '</button>' +
      (boards.length > 1 ? '<button type="button" class="mini-btn danger" data-bact="delete" title="Excluir quadro">' + SMALL_ICONS.trash + '</button>' : '') +
      '</span>';
    list.appendChild(row);
  });
  var info = $('#boardsInfo');
  if (info) info.textContent = boards.length + (boards.length === 1 ? ' quadro salvo neste navegador' : ' quadros salvos neste navegador');
}
function syncBoardUI() {
  var nameInput = $('#boardName');
  if (nameInput && board) nameInput.value = board.name;
  syncPaperSwatches();
  renderBoardsList();
  syncLayers();
  syncStylePanel();
  updateUndoButtons();
  updateZoomLabel();
}
function switchToBoard(id) {
  if (!board || id === activeBoardId) return;
  if (editing) closeTextEditor(false);
  board.camera = { x: camera.x, y: camera.y, zoom: camera.zoom };
  var target = boards.find(function (b) { return b.id === id; });
  if (!target) return;
  activateBoard(target, true);
  if (!target.camera) {
    camera = { x: viewW / 2, y: viewH / 2, zoom: 1 };
  }
  syncBoardUI();
  minimapDirty = true;
  requestDraw(true);
  toast('Quadro "' + target.name + '" aberto');
}
function createNewBoard() {
  if (!board) return;
  if (editing) closeTextEditor(false);
  board.camera = { x: camera.x, y: camera.y, zoom: camera.zoom };
  var n = boards.length + 1;
  var b = newBoard('Quadro ' + n);
  activateBoard(b, false);
  camera = { x: viewW / 2, y: viewH / 2, zoom: 1 };
  board.camera = { x: camera.x, y: camera.y, zoom: 1 };
  syncBoardUI();
  minimapDirty = true;
  requestDraw(true);
  saveStore();
  toast('Novo quadro criado');
}
function bindBoardsEvents() {
  var list = $('#boardsList');
  if (list) list.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-bact]');
    var row = e.target.closest('.board-row');
    if (!row) return;
    var id = row.getAttribute('data-id');
    var b = boards.find(function (x) { return x.id === id; });
    if (!b) return;
    if (btn) {
      e.stopPropagation();
      if (btn.getAttribute('data-bact') === 'rename') {
        var novo = window.prompt('Nome do quadro:', b.name);
        if (novo !== null && novo.trim()) {
          b.name = novo.trim();
          if (b.id === activeBoardId) { var ni = $('#boardName'); if (ni) ni.value = b.name; }
          saveStore(); renderBoardsList();
        }
      } else if (btn.getAttribute('data-bact') === 'delete') {
        if (boards.length <= 1) return;
        if (!window.confirm('Excluir o quadro "' + b.name + '"? Isso não pode ser desfeito.')) return;
        var wasActive = b.id === activeBoardId;
        boards = boards.filter(function (x) { return x.id !== id; });
        if (wasActive) {
          var nxt = boards[boards.length - 1];
          activateBoard(nxt, true);
          if (!nxt.camera) camera = { x: viewW / 2, y: viewH / 2, zoom: 1 };
          syncBoardUI(); requestDraw(true);
        } else renderBoardsList();
        saveStore();
        toast('Quadro excluído');
      }
      return;
    }
    switchToBoard(id);
  });
  var nb = $('#btnNewBoard');
  if (nb) nb.addEventListener('click', createNewBoard);
  var papers = $('#paperSwatches');
  if (papers) papers.addEventListener('click', function (e) {
    var b = e.target.closest('[data-bg]');
    if (!b || !board) return;
    var bg = b.getAttribute('data-bg');
    if (bg === board.bg) return;
    var before = snapshot();
    board.bg = bg;
    if (luminance(bg) < 0.35 && luminance(defaults.stroke) > 0.6) { /* mantém */ }
    else if (luminance(bg) < 0.35 && luminance(defaults.stroke) < 0.25) {
      defaults.stroke = '#f1f3f5';
    }
    commitChange();
    syncPaperSwatches(); syncStylePanel();
    minimapDirty = true;
    requestDraw(true);
    void before;
  });
  var nameInput = $('#boardName');
  if (nameInput) {
    nameInput.addEventListener('input', function () {
      if (!board) return;
      board.name = nameInput.value;
      saveStore();
      renderBoardsList();
    });
    nameInput.addEventListener('change', function () {
      if (board && !board.name.trim()) { board.name = 'Quadro sem título'; nameInput.value = board.name; }
      saveStore(); renderBoardsList();
    });
  }
}

/* ---------- menu principal ---------- */
function bindMenu() {
  var btn = $('#btnMenu'), panel = $('#menuPanel');
  if (btn && panel) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = panel.classList.toggle('open');
      btn.classList.toggle('active', open);
    });
    document.addEventListener('pointerdown', function (e) {
      if (panel.classList.contains('open') && !panel.contains(e.target) && e.target !== btn && !btn.contains(e.target)) {
        closeMainMenu();
      }
    });
  }
  $$('#menuPanel [data-action]').forEach(function (item) {
    item.addEventListener('click', function () {
      var act = item.getAttribute('data-action');
      closeMainMenu();
      handleMenuAction(act);
    });
  });
}
function handleMenuAction(act) {
  if (act === 'new-board') createNewBoard();
  else if (act === 'open-boards') toggleBoardsDrawer(true);
  else if (act === 'open-json') { var f = $('#jsonFile'); if (f) f.click(); }
  else if (act === 'save-json') { exportJSON(); toast('Arquivo de desenho salvo (.json)'); }
  else if (act === 'insert-image') { var f2 = $('#imageFile'); if (f2) f2.click(); }
  else if (act === 'export-open') openExportModal();
  else if (act === 'copy-png') copyDrawingPNG();
  else if (act === 'clear-all') {
    if (!elements().length) { toast('O quadro já está vazio'); return; }
    if (!window.confirm('Limpar todo o desenho deste quadro?')) return;
    var before = snapshot();
    board.elements = [];
    selectedIds = new Set();
    commitChange();
    onSelectionChanged(); syncLayers(); requestDraw(true);
    toast('Quadro limpo');
  }
  else if (act === 'fit') fitView(null);
  else if (act === 'zoom-100') setZoomAt(1, viewW / 2, viewH / 2);
  else if (act === 'undo') undo();
  else if (act === 'redo') redo();
}

/* ---------- menu de contexto ---------- */
function showContextMenu(clientX, clientY, hitEl) {
  var m = $('#contextMenu');
  if (!m) return;
  var sel = getSelectedEls();
  function vis(selStr, show) {
    var el = m.querySelector('[data-ctx="' + selStr + '"]');
    if (el) el.style.display = show ? '' : 'none';
  }
  vis('bring-front', sel.length > 0);
  vis('send-back', sel.length > 0);
  vis('duplicate', sel.length > 0);
  vis('copy', sel.length > 0);
  vis('delete', sel.length > 0);
  vis('group', sel.length >= 2);
  vis('ungroup', sel.some(function (e) { return e.groupId; }));
  vis('lock', sel.length > 0);
  var lockBtn = m.querySelector('[data-ctx="lock"] span');
  if (lockBtn && sel.length) lockBtn.textContent = sel.every(function (e) { return e.locked; }) ? 'Desbloquear' : 'Bloquear';
  m.classList.add('open');
  var mw = 238, mh = 340;
  var x = Math.min(clientX, window.innerWidth - mw - 10);
  var y = Math.min(clientY, window.innerHeight - mh - 10);
  m.style.left = Math.max(8, x) + 'px';
  m.style.top = Math.max(8, y) + 'px';
  m._hitId = hitEl ? hitEl.id : null;
}
function bindContextMenu() {
  var m = $('#contextMenu');
  if (!m) return;
  m.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-ctx]');
    if (!btn) return;
    var act = btn.getAttribute('data-ctx');
    closeContextMenu();
    var sel = getSelectedEls();
    if (act === 'bring-front') moveZ(sel.map(function (e2) { return e2.id; }), 1);
    else if (act === 'send-back') moveZ(sel.map(function (e2) { return e2.id; }), -1);
    else if (act === 'duplicate') duplicateSelected();
    else if (act === 'copy') copySelected();
    else if (act === 'paste') pasteClipboard();
    else if (act === 'group') groupSelected();
    else if (act === 'ungroup') ungroupSelected();
    else if (act === 'lock') {
      var allLocked = sel.length && sel.every(function (e2) { return e2.locked; });
      var before = snapshot();
      sel.forEach(function (e2) { e2.locked = !allLocked; });
      if (allLocked === false) selectedIds = new Set();
      commitChange(); syncLayers(); onSelectionChanged(); requestDraw(true);
    }
    else if (act === 'delete') {
      var s = sel.filter(function (e2) { return !e2.locked; });
      if (s.length) removeElements(s.map(function (e2) { return e2.id; }));
    }
    else if (act === 'flip-h') flipSelected('x');
    else if (act === 'flip-v') flipSelected('y');
    else if (act === 'fit') fitView(null);
    else if (act === 'export-open') openExportModal();
  });
  document.addEventListener('pointerdown', function (e) {
    if (m.classList.contains('open') && !m.contains(e.target)) closeContextMenu();
  }, true);
}

/* ---------- minimapa ---------- */
function bindMinimap() {
  var mm = $('#minimapCanvas');
  if (!mm) return;
  var dragging = false;
  function go(e) {
    var r = mm.getBoundingClientRect();
    var mx = (e.clientX - r.left) * (mm.width / r.width);
    var my = (e.clientY - r.top) * (mm.height / r.height);
    var w = minimapToWorld(mx, my);
    if (!w) return;
    camera.x = viewW / 2 / camera.zoom - w.x;
    camera.y = viewH / 2 / camera.zoom - w.y;
    minimapDirty = true;
    requestDraw();
    saveStore();
  }
  mm.addEventListener('pointerdown', function (e) {
    dragging = true;
    try { mm.setPointerCapture(e.pointerId); } catch (err) {}
    go(e);
  });
  mm.addEventListener('pointermove', function (e) { if (dragging) go(e); });
  mm.addEventListener('pointerup', function () { dragging = false; });
  mm.addEventListener('pointercancel', function () { dragging = false; });
}

/* ---------- ligações gerais ---------- */
/* ===== Buscar no quadro (Ctrl+F) ===== */
var canvasSearchIndex = -1;
function openCanvasSearch() {
  var box = $('#canvasSearch');
  if (!box) return;
  box.classList.remove('hidden');
  var inp = $('#canvasSearchInput');
  if (inp) { inp.focus(); inp.select(); }
}
function closeCanvasSearch() {
  var box = $('#canvasSearch');
  if (box) box.classList.add('hidden');
  canvasSearchIndex = -1;
}
function findInCanvas(dir) {
  var inp = $('#canvasSearchInput');
  var info = $('#canvasSearchInfo');
  var q = (inp ? inp.value : '').trim().toLowerCase();
  if (!q) { if (info) info.textContent = 'Digite para buscar'; return; }
  var matches = elements().filter(function (e) {
    return !e.hidden && ((e.text || '') + ' ' + (e.label || '') + ' ' + friendlyName(e)).toLowerCase().indexOf(q) !== -1;
  });
  if (!matches.length) {
    canvasSearchIndex = -1;
    if (info) info.textContent = 'Nada encontrado';
    return;
  }
  canvasSearchIndex = ((canvasSearchIndex + dir) % matches.length + matches.length) % matches.length;
  var el = matches[canvasSearchIndex];
  selectElement(el, false);
  fitView([el], 180);
  if (info) info.textContent = (canvasSearchIndex + 1) + ' de ' + matches.length;
}

/* ===== Biblioteca de carimbos ===== */
var STAMP_DEFS = [
  { name: 'Seta', type: 'arrow', w: 180, h: 60, fill: 'transparent', stroke: '#e03131', roughness: 0.3 },
  { name: 'Estrela', type: 'star', w: 140, h: 140, fill: '#fff3bf', stroke: '#f08c00', roughness: 0.4 },
  { name: 'Nuvem', type: 'ellipse', w: 190, h: 110, fill: '#ffffff', stroke: '#868e96', roughness: 0.5 },
  { name: 'Raio', type: 'triangle', w: 90, h: 150, fill: '#ffe066', stroke: '#f08c00', roughness: 0.3, angle: -0.35 },
  { name: 'Balão', type: 'ellipse', w: 170, h: 100, fill: '#d0ebff', stroke: '#1971c2', roughness: 0.4, label: 'Texto' },
  { name: 'Destaque', type: 'rect', w: 190, h: 110, fill: '#ffd8d8', stroke: '#e03131', roughness: 0.6, cornerRadius: 18 }
];
function loadCustomStamps() {
  try { return JSON.parse(localStorage.getItem('traco-livre:stamps') || '[]'); } catch (e) { return []; }
}
function renderLibraryStamps() {
  var row = $('#libraryRow');
  if (!row) return;
  row.innerHTML = '';
  STAMP_DEFS.forEach(function (def) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'library-btn';
    b.textContent = def.name;
    b.addEventListener('click', function () {
      window.__stampDef = def;
      setActiveTool('stamp');
      toast('Clique no quadro para colar: ' + def.name);
    });
    row.appendChild(b);
  });
  loadCustomStamps().forEach(function (stamp) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'library-btn';
    b.textContent = stamp.name || 'Carimbo';
    b.addEventListener('click', function () {
      window.__stampDef = { kind: 'custom', el: stamp.el };
      setActiveTool('stamp');
      toast('Clique no quadro para colar o carimbo.');
    });
    row.appendChild(b);
  });
}
function saveSelectionAsStamp() {
  var el = getSelectedEls()[0];
  if (!el) { toast('Selecione um elemento para salvar como carimbo.'); return; }
  var list = loadCustomStamps();
  list.unshift({ name: friendlyName(el), el: clone(stripInternal([el])[0]) });
  try { localStorage.setItem('traco-livre:stamps', JSON.stringify(list.slice(0, 12))); } catch (e) {}
  renderLibraryStamps();
  toast('Carimbo "' + friendlyName(el) + '" salvo na biblioteca.');
}

/* ===== Recorte de imagem (sliders) ===== */
function syncCropSection() {
  var section = $('#imageCropSection');
  if (!section) return;
  var sel = getSelectedEls().filter(function (e) { return e.type === 'image'; });
  var img = sel.length ? sel[0] : null;
  section.style.display = img ? '' : 'none';
  if (!img) return;
  var cr = img.crop || { x: 0, y: 0, w: 1, h: 1 };
  var setR = function (id, val) {
    var el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = val;
  };
  setR('cropX', Math.round(cr.x * 100));
  setR('cropY', Math.round(cr.y * 100));
  setR('cropW', Math.round(cr.w * 100));
  setR('cropH', Math.round(cr.h * 100));
  var outs = [['#cropXVal', cr.x], ['#cropYVal', cr.y], ['#cropWVal', cr.w], ['#cropHVal', cr.h]];
  outs.forEach(function (pair) {
    var o = $(pair[0]);
    if (o) o.textContent = Math.round(pair[1] * 100) + '%';
  });
}
function bindCropControls() {
  var ids = ['cropX', 'cropY', 'cropW', 'cropH'];
  ids.forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', function () {
      var img = getSelectedEls().filter(function (e) { return e.type === 'image'; })[0];
      if (!img) return;
      var cr = img.crop || { x: 0, y: 0, w: 1, h: 1 };
      var gx = document.getElementById('cropX');
      var gy = document.getElementById('cropY');
      var gw = document.getElementById('cropW');
      var gh = document.getElementById('cropH');
      cr.x = parseInt(gx.value, 10) / 100;
      cr.y = parseInt(gy.value, 10) / 100;
      cr.w = Math.min(1 - cr.x, parseInt(gw.value, 10) / 100);
      cr.h = Math.min(1 - cr.y, parseInt(gh.value, 10) / 100);
      if (cr.w < 0.05) cr.w = 0.05;
      if (cr.h < 0.05) cr.h = 0.05;
      img.crop = cr;
      syncCropSection();
      requestDraw();
    });
    el.addEventListener('change', function () { commitChange(); syncCropSection(); });
  });
}

function bindUI() {
  $$('.tool-btn[data-tool]').forEach(function (b) {
    b.addEventListener('click', function () { setActiveTool(b.getAttribute('data-tool')); });
  });
  var imgBtn = $('#btnImageTool');
  if (imgBtn) imgBtn.addEventListener('click', function () { var f = $('#imageFile'); if (f) f.click(); });

  var undoB = $('#btnUndo'), redoB = $('#btnRedo');
  if (undoB) undoB.addEventListener('click', undo);
  if (redoB) redoB.addEventListener('click', redo);
  var gridB = $('#btnGridToggle');
  if (gridB) gridB.addEventListener('click', toggleGrid);
  var snapB = $('#btnSnapToggle');
  if (snapB) snapB.addEventListener('click', toggleSnap);
  var layersB = $('#btnLayersToggle');
  if (layersB) layersB.addEventListener('click', function () {
    var p = $('#propsPanel');
    if (p && p.classList.contains('open') && $('#paneLayers').classList.contains('active')) toggleProps(false);
    else toggleProps(true, 'layers');
  });
  var propsClose = $('#btnCloseProps');
  if (propsClose) propsClose.addEventListener('click', function () { toggleProps(false); });
  $$('.props-tab').forEach(function (b) {
    b.addEventListener('click', function () { switchPropsTab(b.getAttribute('data-tab')); });
  });

  var boardsBtn = $('#btnBoards');
  if (boardsBtn) boardsBtn.addEventListener('click', function () { toggleBoardsDrawer(); });
  var drawerClose = $('#btnCloseBoards');
  if (drawerClose) drawerClose.addEventListener('click', function () { toggleBoardsDrawer(false); });

  var themeB = $('#btnTheme');
  if (themeB) themeB.addEventListener('click', function () {
    var dark = document.body.classList.toggle('dark');
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) {}
  });

  var helpB = $('#btnHelp');
  if (helpB) helpB.addEventListener('click', function () { var m = $('#helpModal'); if (m) m.classList.add('open'); });
  var expB = $('#btnExportOpen');
  if (expB) expB.addEventListener('click', openExportModal);

  $$('#alignBar [data-align]').forEach(function (b) {
    b.addEventListener('click', function () { alignSelected(b.getAttribute('data-align')); });
  });
  var alignDup = $('#btnAlignDup'), alignDel = $('#btnAlignDel');
  if (alignDup) alignDup.addEventListener('click', duplicateSelected);
  if (alignDel) alignDel.addEventListener('click', function () {
    var s = getSelectedEls().filter(function (e) { return !e.locked; });
    if (s.length) removeElements(s.map(function (e) { return e.id; }));
  });

  var zOut = $('#btnZoomOut'), zIn = $('#btnZoomIn'), zFit = $('#btnFit'), zLabel = $('#zoomLabel'), zSel = $('#btnZoomSel');
  if (zOut) zOut.addEventListener('click', function () { setZoomAt(camera.zoom / 1.25, viewW / 2, viewH / 2); });
  if (zIn) zIn.addEventListener('click', function () { setZoomAt(camera.zoom * 1.25, viewW / 2, viewH / 2); });
  if (zFit) zFit.addEventListener('click', function () { fitView(null); });
  if (zSel) zSel.addEventListener('click', zoomToSelection);
  if (zLabel) zLabel.addEventListener('click', function () { setZoomAt(1, viewW / 2, viewH / 2); });

  var jf = $('#jsonFile'), imf = $('#imageFile');
  if (jf) jf.addEventListener('change', function () {
    if (jf.files && jf.files[0]) importJSONFile(jf.files[0]);
    jf.value = '';
  });
  if (imf) imf.addEventListener('change', function () {
    if (imf.files && imf.files.length) insertImageFiles(imf.files, null);
    imf.value = '';
  });

  bindStyleControls();
  bindCropControls();
  renderLibraryStamps();
  var saveStampBtn = $('#btnSaveStamp');
  if (saveStampBtn) saveStampBtn.addEventListener('click', saveSelectionAsStamp);
  var csInput = $('#canvasSearchInput');
  if (csInput) csInput.addEventListener('keydown', function (e) {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); findInCanvas(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); closeCanvasSearch(); }
  });
  var csPrev = $('#btnSearchPrev');
  if (csPrev) csPrev.addEventListener('click', function () { findInCanvas(-1); });
  var csNext = $('#btnSearchNext');
  if (csNext) csNext.addEventListener('click', function () { findInCanvas(1); });
  var csClose = $('#btnSearchClose');
  if (csClose) csClose.addEventListener('click', closeCanvasSearch);

  // Botão voltar do Android/navegador: fecha o que está aberto antes de sair
  try { history.pushState({ traco: true }, ''); } catch (e) {}
  window.addEventListener('popstate', function () {
    var repush = function () { try { history.pushState({ traco: true }, ''); } catch (e2) {} };
    if (typeof editing !== 'undefined' && editing) { closeTextEditor(true); repush(); return; }
    if (closeAllPopups()) { repush(); return; }
    var drawer = $('#boardsDrawer');
    if (drawer && drawer.classList.contains('open')) { toggleBoardsDrawer(false); repush(); return; }
    var pp = $('#propsPanel');
    if (pp && pp.classList.contains('open')) { toggleProps(false); repush(); return; }
    if (/traco-livre/.test(location.pathname)) { location.href = '../index.html'; return; }
    repush();
  });
  bindLayersEvents();
  bindBoardsEvents();
  bindMenu();
  bindContextMenu();
  bindMinimap();
  bindModals();

  if (window.innerWidth > 900) toggleProps(true, 'style');
  var gb = $('#btnGridToggle');
  if (gb) gb.classList.toggle('active', showGrid);
}
function bindModals() {
  ['#exportModal', '#helpModal'].forEach(function (sel) {
    var m = $(sel);
    if (!m) return;
    m.addEventListener('pointerdown', function (e) { if (e.target === m) m.classList.remove('open'); });
    var closeBtn = m.querySelector('[data-close-modal]');
    if (closeBtn) closeBtn.addEventListener('click', function () { m.classList.remove('open'); });
  });
  var p1 = $('#btnExportPNG'), p2 = $('#btnExportSVG'), p3 = $('#btnCopyPNG');
  if (p1) p1.addEventListener('click', function () { exportPNG(); });
  if (p2) p2.addEventListener('click', function () { exportSVG(); });
  if (p3) p3.addEventListener('click', function () { copyDrawingPNG(); });
  var p4 = $('#btnSharePNG');
  if (p4) p4.addEventListener('click', function () { shareDrawingPNG(); });
}
function openExportModal() {
  var m = $('#exportModal');
  if (!m) return;
  if (!elements().some(function (e) { return !e.hidden; })) { toast('Desenhe algo primeiro para exportar'); return; }
  closeAllPopups();
  m.classList.add('open');
}
