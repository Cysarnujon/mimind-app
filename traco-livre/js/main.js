/* Traço Livre — inicialização (quadros em branco) */
'use strict';

function initTheme() {
  var saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
  if (saved === 'light') document.body.classList.remove('dark');
  else document.body.classList.add('dark');
}

/* O quadro de boas-vindas das primeiras versões foi descontinuado:
   se ele ainda estiver salvo no navegador (intocado, com 9 elementos de exemplo),
   esvazia só ele. Qualquer desenho real do usuário é preservado. */
function isDemoBoard(b) {
  if (!b || b.name !== 'Meu primeiro desenho') return false;
  if (!Array.isArray(b.elements) || b.elements.length !== 9) return false;
  var texts = b.elements.map(function (e) { return (e.label || e.text || '').trim(); });
  return texts.indexOf('Bem-vindo ao Traço Livre!') !== -1 &&
    texts.indexOf('Um quadro infinito, seu, sem nenhuma biblioteca por trás.') !== -1;
}
function clearDemoBoards() {
  var changed = false;
  boards.forEach(function (b) {
    if (isDemoBoard(b)) {
      b.elements = [];
      b.camera = null;
      changed = true;
    }
  });
  return changed;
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
    var hadDemo = clearDemoBoards();
    var target = boards.find(function (b) { return b.id === activeBoardId; }) || boards[0];
    activateBoard(target, true);
    if (!target.camera || !isFinite(target.camera.x)) {
      camera = { x: viewW / 2, y: viewH / 2, zoom: 1 };
    }
    syncBoardUI();
    minimapDirty = true;
    requestDraw(true);
    if (hadDemo) saveStore();
  } else {
    var nb = newBoard('Quadro sem título');
    nb.elements = [];
    activateBoard(nb, false);
    camera = { x: viewW / 2, y: viewH / 2, zoom: 1 };
    nb.camera = { x: camera.x, y: camera.y, zoom: 1 };
    syncBoardUI();
    minimapDirty = true;
    requestDraw(true);
    saveStore();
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
