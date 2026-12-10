/* Traço Livre — inicialização */
'use strict';

function welcomeElement(type, x, y, w, h, extra) {
  var el = makeElement(type, x, y, w, h, extra || {});
  return el;
}
function makeWelcomeBoard() {
  var b = newBoard('Meu primeiro desenho');
  var els = [];

  var card = welcomeElement('rect', -360, -210, 720, 130, {
    stroke: '#7048e8', fill: '#e5dbff', strokeWidth: 3.2, roughness: 0.45, cornerRadius: 30,
    label: 'Bem-vindo ao Traço Livre!', labelFontSize: 36
  });
  els.push(card);

  var sub = welcomeElement('text', -350, -52, 10, 10, { stroke: '#495057', fontSize: 21 });
  sub.text = 'Um quadro infinito, seu, sem nenhuma biblioteca por trás.';
  measureTextEl(sub);
  els.push(sub);

  var oval = welcomeElement('ellipse', -360, 30, 210, 130, {
    stroke: '#e8590c', fill: '#ffe8cc', strokeWidth: 3, roughness: 0.55, label: 'Desenhe', labelFontSize: 24
  });
  els.push(oval);

  var diamond = welcomeElement('diamond', -80, 165, 170, 120, {
    stroke: '#1971c2', fill: '#d0ebff', strokeWidth: 3, roughness: 0.5, label: 'Organize', labelFontSize: 22
  });
  els.push(diamond);

  var arrow1 = welcomeElement('arrow', -130, 55, 230, 95, { stroke: '#e64980', strokeWidth: 3.4, roughness: 0.3 });
  arrow1.points = [[4, 92], [228, 6]];
  els.push(arrow1);

  var star = welcomeElement('star', 250, 120, 130, 130, {
    stroke: '#f08c00', fill: '#fff3bf', strokeWidth: 3, roughness: 0.45
  });
  els.push(star);

  var tri = welcomeElement('triangle', 215, -45, 150, 130, {
    stroke: '#2f9e44', fill: '#d3f9d8', strokeWidth: 3, roughness: 0.5, label: 'e crie', labelFontSize: 22
  });
  els.push(tri);

  var squig = welcomeElement('freedraw', 130, 320, 240, 46, { stroke: '#7048e8', strokeWidth: 3.4, roughness: 0.35 });
  squig.points = [];
  for (var i = 0; i <= 24; i++) {
    var t = i / 24;
    squig.points.push([t * 240, 23 + Math.sin(t * Math.PI * 4) * 17]);
  }
  els.push(squig);

  var hint = welcomeElement('text', -350, 330, 10, 10, { stroke: '#868e96', fontSize: 17 });
  hint.text = 'Dica: duplo clique numa forma para escrever dentro dela · Ctrl + Z desfaz tudo';
  measureTextEl(hint);
  els.push(hint);

  b.elements = els;
  return b;
}

function initTheme() {
  var saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
  if (saved === 'light') document.body.classList.remove('dark');
  else document.body.classList.add('dark');
}

function init() {
  initTheme();
  initCanvas();
  bindTextEditor();
  bindCanvasEvents();
  bindKeyboard();
  bindUI();

  var restored = loadStore();
  if (restored) {
    var target = boards.find(function (b) { return b.id === activeBoardId; }) || boards[0];
    activateBoard(target, true);
    if (!target.camera || !isFinite(target.camera.x)) {
      camera = { x: viewW / 2, y: viewH / 2, zoom: 1 };
    }
    syncBoardUI();
    minimapDirty = true;
    requestDraw(true);
  } else {
    var wb = makeWelcomeBoard();
    activateBoard(wb, false);
    syncBoardUI();
    fitView(wb.elements, 80);
    minimapDirty = true;
    requestDraw(true);
    saveStore();
    setTimeout(function () { toast('Bem-vindo! Apague este exemplo quando quiser e desenhe à vontade.'); }, 450);
  }

  setActiveTool('select');
  updateUndoButtons();
  updateZoomLabel();
  syncLayers();
  syncStylePanel();
  updateAlignBar();

  window.addEventListener('beforeunload', function () {
    if (typeof flushStore === 'function') flushStore();
  });
}

document.addEventListener('DOMContentLoaded', init);
