/**
 * miMind Web Core Engine
 * Inspirado na arquitetura e UX do aplicativo miMind (Android/Play Store)
 */

const MAPS_STORAGE_KEY = 'synapse-maps:v1';
const FONT_FAMILIES = {
  sans: "'Segoe UI', system-ui, -apple-system, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "Consolas, 'Courier New', monospace",
  hand: "'Segoe Print', 'Bradley Hand', cursive"
};
/* Paletas nomeadas estilo "Smart Color Theme" (fundo + cores por ramo) */
const MAP_PALETTES = [
  { id: 'aurora', name: 'Aurora', bg: '#f8fafc', root: '#6366f1', colors: ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'] },
  { id: 'oceano', name: 'Oceano', bg: '#eff6ff', root: '#0369a1', colors: ['#0284c7', '#0891b2', '#0d9488', '#2563eb', '#059669', '#0284c7'] },
  { id: 'floresta', name: 'Floresta', bg: '#f0fdf4', root: '#15803d', colors: ['#16a34a', '#65a30d', '#059669', '#84cc16', '#047857', '#15803d'] },
  { id: 'por-do-sol', name: 'Pôr do sol', bg: '#fff7ed', root: '#c2410c', colors: ['#ea580c', '#f59e0b', '#e11d48', '#d97706', '#db2777', '#f97316'] },
  { id: 'pastel', name: 'Pastel', bg: '#fdf4ff', root: '#a21caf', colors: ['#d946ef', '#818cf8', '#38bdf8', '#4ade80', '#fbbf24', '#f472b6'] },
  { id: 'terracota', name: 'Terracota', bg: '#faf5f0', root: '#9a3412', colors: ['#c2410c', '#b45309', '#a16207', '#92400e', '#9a3412', '#78716c'] },
  { id: 'noite', name: 'Noite', bg: '#0f172a', root: '#818cf8', colors: ['#818cf8', '#38bdf8', '#34d399', '#fbbf24', '#f472b6', '#a78bfa'] },
  { id: 'grafite', name: 'Grafite', bg: '#1e293b', root: '#e2e8f0', colors: ['#94a3b8', '#cbd5e1', '#64748b', '#e2e8f0', '#7dd3fc', '#a5b4fc'] }
];

class MiMindApp {
  constructor() {
    // Paleta de cores moderna padrão do miMind
    this.levelColors = [
      '#4361EE', // Raiz: Azul Vibrante
      '#3A0CA3', // Nível 1: Índigo
      '#7209B7', // Nível 2: Roxo
      '#F72585', // Nível 3: Rosa Magenta
      '#4CC9F0', // Nível 4: Ciano
      '#10B981', // Nível 5: Esmeralda
      '#F59E0B'  // Nível 6: Âmbar
    ];

    // Estado da Árvore — mapa em branco: só o nó central vazio, sem ramos de exemplo.
    // (Duplo clique no nó central para escrever; Tab adiciona o primeiro ramo.)
    this.data = this.createBlankData();

    // Histórico para Undo/Redo
    this.history = [];
    this.historyIndex = -1;

    // Viewport / Navegação (Pan & Zoom)
    this.panX = 0;
    this.panY = 0;
    this.zoom = 1;
    this.isPanning = false;
    this.panStartX = 0;
    this.panStartY = 0;

    // Seleção e Arrastar Nó
    this.selectedNodeId = null;
    this.selectedIds = new Set();
    this.selectedRelationId = null;
    this.selectedBoundaryId = null;
    this.focusNodeId = null;
    this.filter = { tag: '', openOnly: false };
    this.outlineOpen = false;
    this.editingNodeId = null;
    this.clipboardNode = null;
    this.connectMode = false;
    this.connectFrom = null;
    this.searchMatches = [];
    this.searchIndex = -1;
    this.presentSteps = [];
    this.presentIndex = -1;
    this.maps = [];
    this.activeMapId = null;
    this.folderFilter = 'Todas';
    this.draggingNode = null;
    this.dragStartPos = { x: 0, y: 0 };
    this.dragOffset = { x: 0, y: 0 };

    // Elementos do DOM
    this.container = document.getElementById('canvasContainer');
    this.nodesLayer = document.getElementById('nodesLayer');
    this.svgLayer = document.getElementById('svgLayer');
    this.connectionsGroup = document.getElementById('connectionsGroup');
    this.zoomPercent = document.getElementById('zoomPercent');
    this.shapeMenu = document.getElementById('shapeMenu');
    this.exportModal = document.getElementById('exportModal');
    this.nodeColorInput = document.getElementById('nodeColorInput');

    this.loadLibraryData();
    this.init();
  }

  init() {
    this.bindEvents();
    this.saveState();
    this.recalculatePositions(true);
    this.centerView();
    const titleInput = document.getElementById('mapTitleInput');
    if (titleInput) titleInput.value = this.data.title || '';
    this.render();
    this.renderCustomTemplates();
    this.checkDrawHandoff();
  }

  // Salva no histórico para desfazer/refazer
  saveState() {
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }
    this.history.push(JSON.stringify(this.data));
    this.historyIndex++;
    this.persistMaps();
  }

  undo() {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.data = this.normalizeData(JSON.parse(this.history[this.historyIndex]));
      this.persistMaps();
      this.render();
    }
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.data = this.normalizeData(JSON.parse(this.history[this.historyIndex]));
      this.persistMaps();
      this.render();
    }
  }

  // Localiza nó na árvore recursivamente (inclui nós flutuantes)
  findNode(id, current = this.data.root) {
    if (!current) return null;
    if (current.id === id) return current;
    if (current.children) {
      for (const child of current.children) {
        const found = this.findNode(id, child);
        if (found) return found;
      }
    }
    if (current === this.data.root && Array.isArray(this.data.floating)) {
      for (const f of this.data.floating) {
        const found = this.findNode(id, f);
        if (found) return found;
      }
    }
    return null;
  }

  // Localiza pai do nó (inclui subárvores flutuantes)
  findParent(id, current = this.data.root) {
    if (!current || !current.children) return null;
    for (const child of current.children) {
      if (child.id === id) return current;
      const found = this.findParent(id, child);
      if (found) return found;
    }
    if (current === this.data.root && Array.isArray(this.data.floating)) {
      for (const f of this.data.floating) {
        const found = this.findParent(id, f);
        if (found) return found;
      }
    }
    return null;
  }

  // Gera ID único
  generateId() {
    return 'node-' + Math.random().toString(36).substr(2, 9);
  }

  // Adiciona nó filho
  addChildNode(parentId = this.selectedNodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    const parent = this.findNode(parentId) || this.data.root;
    if (!parent) return;

    parent.collapsed = false;
    const level = this.getNodeLevel(parent) + 1;
    const defaultColor = this.levelColors[level % this.levelColors.length];

    const newNode = {
      id: this.generateId(),
      text: "Novo Tópico",
      color: defaultColor,
      textColor: "#ffffff",
      shape: "rounded",
      x: parent.x + (parent.x >= 0 ? 200 : -200),
      y: parent.y + (parent.children.length * 50),
      collapsed: false,
      children: []
    };

    parent.children.push(newNode);
    this.selectedNodeId = newNode.id;
    this.saveState();
    this.recalculatePositions();
    this.render();

    // Entra direto em modo de edição
    setTimeout(() => {
      this.startEditing(newNode.id);
    }, 50);
  }

  // Adiciona nó irmão
  addSiblingNode(siblingId = this.selectedNodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    if (!siblingId || siblingId === this.data.root.id) {
      return this.addChildNode(this.data.root.id);
    }

    const parent = this.findParent(siblingId);
    if (!parent) return;

    const level = this.getNodeLevel(parent) + 1;
    const defaultColor = this.levelColors[level % this.levelColors.length];

    const newNode = {
      id: this.generateId(),
      text: "Novo Tópico",
      color: defaultColor,
      textColor: "#ffffff",
      shape: "rounded",
      x: parent.x + (parent.x >= 0 ? 200 : -200),
      y: parent.y,
      collapsed: false,
      children: []
    };

    const index = parent.children.findIndex(c => c.id === siblingId);
    parent.children.splice(index + 1, 0, newNode);
    this.selectedNodeId = newNode.id;
    this.saveState();
    this.recalculatePositions();
    this.render();

    setTimeout(() => {
      this.startEditing(newNode.id);
    }, 50);
  }

  // Exclui nó (inclui flutuantes; limpa relações ligadas a ele)
  deleteNode(id = this.selectedNodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    if (!id || id === this.data.root.id) return; // Não exclui raiz

    const parent = this.findParent(id);
    if (parent) {
      parent.children = parent.children.filter(c => c.id !== id);
      this.selectedNodeId = parent.id;
      this.selectedIds = new Set([parent.id]);
      this.data.relations = (this.data.relations || []).filter(r => r.from !== id && r.to !== id);
      this.data.boundaries = (this.data.boundaries || []).map(b => ({ id: b.id, label: b.label, nodeIds: (b.nodeIds || []).filter(nid => nid !== id) })).filter(b => b.nodeIds.length >= 2);
      this.selectedRelationId = null;
      this.saveState();
      this.recalculatePositions();
      this.render();
      this.showAppToast('Nó excluído.', 'Desfazer', () => this.undo());
      return;
    }
    const fi = (this.data.floating || []).findIndex(f => f.id === id);
    if (fi >= 0) {
      this.data.floating.splice(fi, 1);
      this.data.relations = (this.data.relations || []).filter(r => r.from !== id && r.to !== id);
      this.data.boundaries = (this.data.boundaries || []).map(b => ({ id: b.id, label: b.label, nodeIds: (b.nodeIds || []).filter(nid => nid !== id) })).filter(b => b.nodeIds.length >= 2);
      this.selectedNodeId = this.data.root.id;
      this.selectedIds = new Set([this.data.root.id]);
      this.selectedRelationId = null;
      this.saveState();
      this.render();
      this.showAppToast('Nó excluído.', 'Desfazer', () => this.undo());
    }
  }

  // Nível de profundidade do nó (flutuantes são nível 0)
  getNodeLevel(target, current = this.data.root, level = 0) {
    if (!current) return -1;
    if (current.id === target.id) return level;
    if (current.children) {
      for (const child of current.children) {
        const res = this.getNodeLevel(target, child, level + 1);
        if (res !== -1) return res;
      }
    }
    if (level === 0 && current === this.data.root && Array.isArray(this.data.floating)) {
      for (const f of this.data.floating) {
        const res = this.getNodeLevel(target, f, 0);
        if (res !== -1) return res;
      }
    }
    return -1;
  }

  // Algoritmo de Auto-Layout Orgânico miMind (Radial / Árvore Bidirecional)
  recalculatePositions(centerRoot = false) {
    if (centerRoot) {
      this.data.root.x = 0;
      this.data.root.y = 0;
    }

    const layoutMode = this.data.layout || 'balanced';
    if (layoutMode === 'right') { this.layoutRightOnly(); return; }
    if (layoutMode === 'down') { this.layoutDown(); return; }
    if (layoutMode === 'timeline') { this.layoutTimeline(); return; }
    if (layoutMode === 'fishbone') { this.layoutFishbone(); return; }
    if (layoutMode === 'matrix') { this.layoutMatrix(); return; }

    const rightChildren = [];
    const leftChildren = [];

    // Separa os nós filhos da raiz entre Direita e Esquerda
    this.data.root.children.forEach((child, index) => {
      if (child.x < 0) {
        leftChildren.push(child);
      } else if (child.x > 0) {
        rightChildren.push(child);
      } else {
        // Distribuição balanceada
        if (index % 2 === 0) rightChildren.push(child);
        else leftChildren.push(child);
      }
    });

    const layoutSubtree = (node) => {
      node._height = this.subtreeHeight(node);
      return node._height;
    };

    const positionSubtree = (node, startY, direction, depth) => {
      let currentY = startY;
      const xOffset = direction * (depth === 1 ? 240 : 200);

      node.children.forEach(child => {
        const h = child._height || 50;
        child.x = node.x + xOffset;
        child.y = currentY + h / 2;
        if (!child.collapsed && child.children) {
          positionSubtree(child, currentY, direction, depth + 1);
        }
        currentY += h + 20; // Espaçamento vertical entre nós
      });
    };

    // Layout Lado Direito
    let totalHeightRight = 0;
    rightChildren.forEach(c => totalHeightRight += layoutSubtree(c, 1, 1) + 20);
    let startYRight = -(totalHeightRight / 2);
    rightChildren.forEach(child => {
      child.x = 240;
      const h = child._height || 50;
      child.y = startYRight + h / 2;
      positionSubtree(child, startYRight, 1, 1);
      startYRight += h + 20;
    });

    // Layout Lado Esquerdo
    let totalHeightLeft = 0;
    leftChildren.forEach(c => totalHeightLeft += layoutSubtree(c, -1, 1) + 20);
    let startYLeft = -(totalHeightLeft / 2);
    leftChildren.forEach(child => {
      child.x = -240;
      const h = child._height || 50;
      child.y = startYLeft + h / 2;
      positionSubtree(child, startYLeft, -1, 1);
      startYLeft += h + 20;
    });
  }

  // Centraliza e reseta enquadramento
  centerView() {
    const rect = this.container.getBoundingClientRect();
    this.panX = rect.width / 2;
    this.panY = rect.height / 2;
    this.zoom = 1;
    this.updateTransform();
  }

  // Atualiza matriz de visualização pan/zoom
  updateTransform() {
    this.nodesLayer.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    this.connectionsGroup.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.zoom})`);
    this.zoomPercent.textContent = Math.round(this.zoom * 100) + '%';
    this.positionNodeToolbar();
  }

  // Renderiza tudo (nós + conexões miMind Bézier)
  render() {
    this.nodesLayer.innerHTML = '';
    this.connectionsGroup.innerHTML = '';
    this.applyTheme();
    this._focusSet = this.computeFocusSet();
    this._filterSet = this.computeFilterSet();

    const renderNodeAndLinks = (node, isRoot = false) => {
      // Elemento DOM do Nó
      const nodeEl = document.createElement('div');
      const lvl = Math.max(0, this.getNodeLevel(node));
      const dimmedNode = (this._focusSet && !this._focusSet.has(node.id)) || (this._filterSet && !this._filterSet.has(node.id));
      nodeEl.className = `mind-node shape-${node.shape || 'rounded'} level-${Math.min(3, lvl)} ${isRoot ? 'root-node' : ''} ${((this.selectedIds && this.selectedIds.has(node.id)) || this.selectedNodeId === node.id) ? 'selected' : ''} ${node.done ? 'is-done' : ''} ${dimmedNode ? 'dimmed-node' : ''}`;
      nodeEl.style.backgroundColor = node.color || '#4A90E2';
      nodeEl.style.color = node.textColor || '#ffffff';
      nodeEl.dataset.id = node.id;

      // Posicionamento centralizado no nó
      nodeEl.style.transform = `translate(${node.x}px, ${node.y}px) translate(-50%, -50%)`;

      nodeEl.appendChild(this.buildNodeContent(node));

      // Botão de expandir/contrair se tiver filhos
      if (node.children && node.children.length > 0) {
        const expander = document.createElement('div');
        expander.className = 'node-expander';
        expander.innerHTML = node.collapsed ? '+' : '−';
        expander.onclick = (e) => {
          e.stopPropagation();
          node.collapsed = !node.collapsed;
          this.render();
        };
        nodeEl.appendChild(expander);
      }

      this.nodesLayer.appendChild(nodeEl);

      // Renderiza galhos e filhos recursivamente
      if (!node.collapsed && node.children) {
        node.children.forEach(child => {
          this.drawConnection(node, child);
          renderNodeAndLinks(child);
        });
      }
    };

    renderNodeAndLinks(this.data.root, true);
    (this.data.floating || []).forEach(f => renderNodeAndLinks(f, false));
    this.drawBoundaries();
    this.drawRelations();
    this.updatePropsPanel();
    this.syncNodeToolbar();
  }

  // Desenha curva Bézier cúbica suave estilo miMind
  drawConnection(parent, child) {
    const pX = parent.x;
    const pY = parent.y;
    const cX = child.x;
    const cY = child.y;

    const dx = cX - pX;
    const lineStyle = (this.data.theme && this.data.theme.line) || 'curve';
    let d;
    if (lineStyle === 'straight') {
      d = `M ${pX} ${pY} L ${cX} ${cY}`;
    } else if (lineStyle === 'elbow') {
      const midX = pX + dx * 0.5;
      d = `M ${pX} ${pY} L ${midX} ${pY} L ${midX} ${cY} L ${cX} ${cY}`;
    } else {
      // Ponto de controle orgânico (curva Bézier cúbica)
      const cp1x = pX + dx * 0.5;
      const cp1y = pY;
      const cp2x = pX + dx * 0.5;
      const cp2y = cY;
      d = `M ${pX} ${pY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${cX} ${cY}`;
    }

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', 'branch-path');
    path.setAttribute('stroke', child.color || '#4A90E2');
    path.setAttribute('stroke-width', Math.max(1.4, 5.2 - this.getNodeLevel(child) * 0.8));
    path.setAttribute('stroke-opacity', (this._focusSet && !this._focusSet.has(child.id)) ? '0.12' : '0.9');
    if (this.data.theme && this.data.theme.dashed) path.setAttribute('stroke-dasharray', '8 6');

    this.connectionsGroup.appendChild(path);
  }

  // Edição de texto do nó com textarea sobre o nó (confiável no celular;
  // contentEditable não recebia foco/teclado de forma confiável na WebView)
  startEditing(nodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura. Desligue em Propriedades → Mapa.'); return; }
    if (this.outlineOpen) return;
    const node = this.findNode(nodeId);
    const nodeEl = this.nodesLayer.querySelector(`[data-id="${nodeId}"]`);
    const editor = document.getElementById('nodeEditor');
    if (!node || !nodeEl || !editor) return;

    this.selectSingle(nodeId);
    this.editingNodeId = nodeId;
    const rect = nodeEl.getBoundingClientRect();
    editor.value = node.text || '';
    editor.style.display = 'block';
    editor.style.left = rect.left + 'px';
    editor.style.top = rect.top + 'px';
    editor.style.width = Math.max(120, rect.width) + 'px';
    editor.style.minHeight = Math.max(38, rect.height) + 'px';
    editor.style.backgroundColor = node.shape === 'underline' ? '#ffffff' : (node.color || '#4361EE');
    editor.style.color = node.textColor || '#ffffff';
    const fs = node.fontSize || (nodeId === this.data.root.id ? 17 : 14);
    editor.style.fontSize = (fs * this.zoom) + 'px';
    editor.style.fontWeight = node.bold ? '700' : '600';
    editor.style.fontStyle = node.italic ? 'italic' : '';
    editor.style.textAlign = node.align || 'center';
    const deco = [];
    if (node.underline) deco.push('underline');
    editor.style.textDecoration = deco.join(' ') || 'none';
    this.autoSizeNodeEditor();
    this.syncNodeToolbar();
    editor.focus();
    editor.select();
  }
  autoSizeNodeEditor() {
    const editor = document.getElementById('nodeEditor');
    if (!editor || editor.style.display === 'none') return;
    editor.style.height = 'auto';
    editor.style.height = Math.max(editor.scrollHeight, 34) + 'px';
  }
  finishNodeEditing(cancelled = false) {
    const editor = document.getElementById('nodeEditor');
    if (!this.editingNodeId) {
      if (editor) editor.style.display = 'none';
      return;
    }
    const node = this.findNode(this.editingNodeId);
    const value = editor ? editor.value : '';
    this.editingNodeId = null;
    if (editor) editor.style.display = 'none';
    if (node && !cancelled) {
      const text = value.trim();
      if (text && text !== node.text) {
        node.text = text;
        this.saveState();
        this.recalculatePositions();
      }
    }
    this.render();
  }

  /* ===== Barra de ferramentas do nó (horizontal rolável) ===== */
  toggleConnectMode() {
    const node = this.primaryNode();
    if (!node) return;
    this.connectMode = !this.connectMode;
    this.connectFrom = this.connectMode ? node.id : null;
    this.setPropsHint(this.connectMode ? 'Clique no nó de destino para criar a relação...' : '');
    this.syncNodeToolbar();
    this.updatePropsPanel();
  }
  syncNodeToolbar() {
    const bar = document.getElementById('nodeToolbar');
    if (!bar) return;
    const node = this.primaryNode();
    const show = !!node && !this.editingNodeId && !document.body.classList.contains('presenting');
    bar.classList.toggle('hidden', !show);
    if (!show) return;
    const relateBtn = bar.querySelector('[data-action="relate"]');
    if (relateBtn) relateBtn.classList.toggle('active', !!this.connectMode);
    const doneBtn = bar.querySelector('[data-action="done"]');
    if (doneBtn) doneBtn.classList.toggle('active', !!node.done);
    const prioBtn = bar.querySelector('[data-action="priority"]');
    if (prioBtn) prioBtn.classList.toggle('active', !!(node.priority && node.priority !== 'none'));
    this.positionNodeToolbar();
  }
  positionNodeToolbar() {
    const bar = document.getElementById('nodeToolbar');
    if (!bar || bar.classList.contains('hidden')) return;
    const node = this.primaryNode();
    if (!node) return;
    const el = this.nodesLayer.querySelector(`[data-id="${node.id}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bw = Math.min(bar.scrollWidth || vw, vw - 16);
    const bh = bar.offsetHeight || 56;
    let left = r.left + r.width / 2 - bw / 2;
    left = Math.max(8, Math.min(left, vw - bw - 8));
    let top = r.bottom + 10;
    if (top + bh > vh - 8) top = r.top - bh - 10;
    top = Math.max(64, Math.min(top, vh - bh - 8));
    bar.style.left = left + 'px';
    bar.style.top = top + 'px';
    bar.style.width = bw + 'px';
  }

  /* ===== Dados, biblioteca de mapas e modelos ===== */
  createBlankData() {
    return {
      title: "",
      layout: "balanced",
      theme: { bg: "#f8fafc", line: "curve", dashed: false, pattern: "dots", paletteId: "" },
      floating: [],
      relations: [],
      boundaries: [],
      root: {
        id: "root-1",
        text: "",
        color: "#4361EE",
        textColor: "#ffffff",
        shape: "pill",
        x: 0,
        y: 0,
        collapsed: false,
        children: []
      }
    };
  }

  collectIdsFrom(node, set) {
    if (!node) return;
    set.add(node.id);
    (node.children || []).forEach(c => this.collectIdsFrom(c, set));
  }

  normalizeData(data) {
    const blank = this.createBlankData();
    if (!data || typeof data !== 'object') return blank;
    const out = Object.assign({}, blank, data);
    out.theme = Object.assign({ bg: "#f8fafc", line: "curve", dashed: false, pattern: "dots", paletteId: "" }, data.theme || {});
    if (['balanced', 'right', 'down', 'timeline', 'fishbone', 'matrix'].indexOf(out.layout) === -1) out.layout = 'balanced';
    if (!Array.isArray(out.floating)) out.floating = [];
    if (!Array.isArray(out.relations)) out.relations = [];
    if (!Array.isArray(out.boundaries)) out.boundaries = [];
    out.readOnly = !!data.readOnly;
    if (!out.root || typeof out.root !== 'object') out.root = blank.root;
    const seen = new Set();
    const norm = (node) => {
      if (!node || typeof node !== 'object') return null;
      node.id = node.id || this.generateId();
      if (seen.has(node.id)) node.id = this.generateId();
      seen.add(node.id);
      node.text = node.text == null ? '' : String(node.text);
      node.color = node.color || '#4361EE';
      node.textColor = node.textColor || '#ffffff';
      node.shape = node.shape || 'rounded';
      node.x = parseFloat(node.x) || 0;
      node.y = parseFloat(node.y) || 0;
      node.collapsed = !!node.collapsed;
      if (!Array.isArray(node.children)) node.children = [];
      node.children = node.children.map(norm).filter(Boolean);
      return node;
    };
    out.root = norm(out.root) || blank.root;
    out.floating = out.floating.map(norm).filter(Boolean);
    const ids = new Set();
    this.collectIdsFrom(out.root, ids);
    out.floating.forEach(f => this.collectIdsFrom(f, ids));
    out.relations = out.relations
      .filter(r => r && ids.has(r.from) && ids.has(r.to) && r.from !== r.to)
      .map(r => ({ id: r.id || this.generateId(), from: r.from, to: r.to, label: r.label || '' }));
    out.boundaries = out.boundaries
      .filter(b => b && Array.isArray(b.nodeIds))
      .map(b => ({ id: b.id || this.generateId(), label: b.label || '', nodeIds: b.nodeIds.filter(id => ids.has(id)) }))
      .filter(b => b.nodeIds.length >= 2);
    out.title = out.title == null ? '' : String(out.title);
    return out;
  }

  loadLibraryData() {
    try {
      const raw = localStorage.getItem(MAPS_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && Array.isArray(saved.maps) && saved.maps.length) {
          this.maps = saved.maps
            .filter(m => m && m.data)
            .map(m => ({
              id: m.id || this.generateId(),
              folder: m.folder || 'Geral',
              updatedAt: m.updatedAt || Date.now(),
              data: this.normalizeData(m.data)
            }));
          if (this.maps.length) {
            const active = this.maps.find(m => m.id === saved.activeId) || this.maps[0];
            this.activeMapId = active.id;
            this.data = this.normalizeData(JSON.parse(JSON.stringify(active.data)));
            return true;
          }
        }
      }
    } catch (e) { /* segue com mapa em branco */ }
    this.maps = [{
      id: 'map-' + Date.now().toString(36),
      folder: 'Geral',
      updatedAt: Date.now(),
      data: JSON.parse(JSON.stringify(this.data))
    }];
    this.activeMapId = this.maps[0].id;
    return false;
  }

  persistMaps() {
    if (!this.activeMapId || !Array.isArray(this.maps)) return;
    const entry = this.maps.find(m => m.id === this.activeMapId);
    if (!entry) return;
    try {
      entry.data = JSON.parse(JSON.stringify(this.data));
      entry.updatedAt = Date.now();
      localStorage.setItem(MAPS_STORAGE_KEY, JSON.stringify({ activeId: this.activeMapId, maps: this.maps }));
    } catch (e) { /* armazenamento cheio (imagens grandes): mantém só em memória */ }
  }

  collectAllNodes(includeCollapsedChildren = true) {
    const out = [];
    const walk = (node) => {
      if (!node) return;
      out.push(node);
      if (node.collapsed && !includeCollapsedChildren) return;
      (node.children || []).forEach(walk);
    };
    walk(this.data.root);
    (this.data.floating || []).forEach(walk);
    return out;
  }

  countNodesIn(data) {
    let count = 0;
    const walk = (n) => { if (!n) return; count++; (n.children || []).forEach(walk); };
    if (data) { walk(data.root); (data.floating || []).forEach(walk); }
    return count;
  }

  makeTemplateNode(text, color, shape, children, extra) {
    return Object.assign({
      id: this.generateId(),
      text: text || '',
      color: color || '#3b82f6',
      textColor: '#ffffff',
      shape: shape || 'rounded',
      x: 0,
      y: 0,
      collapsed: false,
      children: children || []
    }, extra || {});
  }

  makeTemplateData(key) {
    const d = this.createBlankData();
    const N = (t, c, ch, x) => this.makeTemplateNode(t, c, 'rounded', ch || [], x || {});
    if (key === 'study') {
      d.title = 'Plano de Estudos';
      d.root.text = 'Plano de Estudos';
      d.root.children = [
        N('Disciplina 1', '#3A0CA3', [N('Tópicos', '#7209B7'), N('Exercícios', '#7209B7'), N('Revisão', '#7209B7')]),
        N('Disciplina 2', '#3A0CA3', [N('Tópicos', '#7209B7'), N('Exercícios', '#7209B7')]),
        N('Provas e prazos', '#F72585', [N('Anotar a data da prova')])
      ];
    } else if (key === 'project') {
      d.title = 'Projeto';
      d.root.text = 'Meu Projeto';
      d.root.children = [
        N('Objetivo', '#3A0CA3', [N('Resultado esperado')]),
        N('Etapas', '#4361EE', [
          N('Pesquisa', '#7209B7'),
          N('Produção', '#7209B7', [], { checklist: [{ text: 'Rascunho', done: false }, { text: 'Versão final', done: false }] }),
          N('Entrega', '#7209B7')
        ]),
        N('Recursos', '#10B981'),
        N('Prazos', '#F59E0B')
      ];
    } else if (key === 'swot') {
      d.title = 'Análise SWOT';
      d.root.text = 'Análise SWOT';
      d.root.children = [
        N('Forças', '#10B981'),
        N('Oportunidades', '#3b82f6'),
        N('Fraquezas', '#F59E0B'),
        N('Ameaças', '#F72585')
      ];
    } else if (key === 'task') {
      d.title = 'Minhas Tarefas';
      d.root.text = 'Minhas Tarefas';
      d.root.children = [
        N('Hoje', '#F72585', [], { checklist: [{ text: 'Primeira tarefa', done: false }, { text: 'Segunda tarefa', done: false }] }),
        N('Esta semana', '#4361EE', [], { checklist: [{ text: 'Planejar a semana', done: false }] }),
        N('Depois', '#718096')
      ];
    }
    else if (key === 'brainstorm') {
      d.title = 'Brainstorm';
      d.root.text = 'Brainstorm';
      d.root.children = [
        N('Ideias', '#8b5cf6', [N('Ideia 1'), N('Ideia 2'), N('Ideia 3')]),
        N('Categorias', '#0ea5e9'),
        N('Avaliação', '#f59e0b', [N('Prós'), N('Contras')])
      ];
    } else if (key === 'week') {
      d.title = 'Minha Semana';
      d.root.text = 'Minha Semana';
      d.root.children = [
        N('Segunda', '#4361EE', [], { checklist: [{ text: 'Planejar', done: false }] }),
        N('Terça', '#3A0CA3'),
        N('Quarta', '#7209B7'),
        N('Quinta', '#F72585'),
        N('Sexta', '#ec4899', [], { checklist: [{ text: 'Revisar a semana', done: false }] })
      ];
    }
    return this.normalizeData(d);
  }

  resetSessionForData(data) {
    this.data = this.normalizeData(JSON.parse(JSON.stringify(data)));
    this.history = [];
    this.historyIndex = -1;
    this.selectedRelationId = null;
    this.connectMode = false;
    this.connectFrom = null;
    this.selectedNodeId = this.data.root.id;
    this.selectedIds = new Set([this.data.root.id]);
    this.saveState();
    this.recalculatePositions(true);
    this.centerView();
    const titleInput = document.getElementById('mapTitleInput');
    if (titleInput) titleInput.value = this.data.title || '';
    this.renderMapsList();
    this.render();
  }

  createMapFromTemplate(key, folder) {
    this.persistMaps();
    const data = this.makeTemplateData(key || 'blank');
    const entry = {
      id: 'map-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      folder: (folder || '').trim() || 'Geral',
      updatedAt: Date.now(),
      data: JSON.parse(JSON.stringify(data))
    };
    this.maps.unshift(entry);
    this.activeMapId = entry.id;
    this.resetSessionForData(entry.data);
    const modal = document.getElementById('mapsModal');
    if (modal) modal.classList.add('hidden');
    this.setPropsHint('Novo mapa criado e salvo automaticamente.');
  }

  switchMap(id) {
    if (id === this.activeMapId) {
      const modal = document.getElementById('mapsModal');
      if (modal) modal.classList.add('hidden');
      return;
    }
    const entry = this.maps.find(m => m.id === id);
    if (!entry) return;
    this.persistMaps();
    this.activeMapId = id;
    this.resetSessionForData(entry.data);
    const modal = document.getElementById('mapsModal');
    if (modal) modal.classList.add('hidden');
  }

  deleteMap(id) {
    if (this.maps.length <= 1) { this.setPropsHint('Você precisa de pelo menos um mapa.'); return; }
    const entry = this.maps.find(m => m.id === id);
    if (!entry) return;
    const name = (entry.data.title || entry.data.root.text || 'Sem título').trim() || 'Sem título';
    if (!window.confirm('Excluir o mapa "' + name + '"? Isso não pode ser desfeito.')) return;
    const wasActive = id === this.activeMapId;
    this.maps = this.maps.filter(m => m.id !== id);
    if (wasActive) {
      this.activeMapId = this.maps[0].id;
      this.resetSessionForData(this.maps[0].data);
    } else {
      this.persistMaps();
      this.renderMapsList();
    }
  }

  duplicateMap(id) {
    const entry = this.maps.find(m => m.id === id);
    if (!entry) return;
    if (id === this.activeMapId) this.persistMaps();
    const copy = JSON.parse(JSON.stringify(entry));
    copy.id = 'map-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    copy.updatedAt = Date.now();
    copy.data = this.normalizeData(copy.data);
    copy.data.title = ((copy.data.title || copy.data.root.text || 'Mapa').trim() || 'Mapa') + ' (cópia)';
    this.maps.unshift(copy);
    this.persistMaps();
    this.renderMapsList();
  }

  renameMap(id) {
    const entry = this.maps.find(m => m.id === id);
    if (!entry) return;
    const current = (entry.data.title || entry.data.root.text || '').trim();
    const novo = window.prompt('Nome do mapa:', current);
    if (novo === null) return;
    entry.data.title = novo.trim();
    if (id === this.activeMapId) {
      this.data.title = novo.trim();
      const t = document.getElementById('mapTitleInput');
      if (t) t.value = this.data.title;
    }
    this.persistMaps();
    this.renderMapsList();
  }

  renderMapsList() {
    const list = document.getElementById('mapsList');
    const chips = document.getElementById('folderChips');
    if (!list) return;
    const folders = ['Todas', ...new Set(this.maps.map(m => m.folder || 'Geral'))];
    if (folders.indexOf(this.folderFilter) === -1) this.folderFilter = 'Todas';
    if (chips) {
      chips.innerHTML = '';
      folders.forEach(f => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'folder-chip' + (f === this.folderFilter ? ' active' : '');
        b.textContent = f;
        b.setAttribute('data-folder', f);
        chips.appendChild(b);
      });
    }
    const visible = this.maps.filter(m => this.folderFilter === 'Todas' || (m.folder || 'Geral') === this.folderFilter);
    list.innerHTML = '';
    if (!visible.length) {
      list.innerHTML = '<div class="maps-empty">Nenhum mapa nesta pasta.</div>';
      return;
    }
    visible.forEach(entry => {
      const data = entry.data || {};
      const rawName = (data.title || (data.root && data.root.text) || '').trim();
      const name = rawName || 'Sem título';
      const count = this.countNodesIn(data);
      let when = '';
      try { when = new Date(entry.updatedAt || Date.now()).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) {}
      const row = document.createElement('div');
      row.className = 'map-row' + (entry.id === this.activeMapId ? ' active' : '');
      row.setAttribute('data-id', entry.id);
      row.innerHTML =
        '<span class="map-row-icon"><i class="fa-solid fa-diagram-project"></i></span>' +
        '<span class="map-meta"><span class="map-name">' + this.esc(name) + '</span><br>' +
        '<span class="map-sub">' + this.esc(entry.folder || 'Geral') + ' · ' + count + (count === 1 ? ' nó' : ' nós') + ' · ' + when + '</span></span>' +
        '<span class="map-actions">' +
        '<button type="button" class="mini-btn" data-act="rename" title="Renomear"><i class="fa-solid fa-pen"></i></button>' +
        '<button type="button" class="mini-btn" data-act="duplicate" title="Duplicar"><i class="fa-solid fa-copy"></i></button>' +
        '<button type="button" class="mini-btn danger" data-act="delete" title="Excluir"><i class="fa-solid fa-trash-can"></i></button>' +
        '</span>';
      list.appendChild(row);
    });
  }

  findFloatingRoot(id) {
    return (this.data.floating || []).find(f => f.id === id) || null;
  }
  isFloatingRoot(id) {
    return !!this.findFloatingRoot(id);
  }

  /* ===== Alturas/larguras para os layouts ===== */
  baseNodeHeight(node) {
    let h = 50;
    if (node.image) h += 105;
    if (node.checklist && node.checklist.length) h += node.checklist.length * 20 + 6;
    h += Math.max(0, Math.ceil(((node.text || '').length) / 16) - 1) * 16;
    return h;
  }
  subtreeHeight(node) {
    if (!node.children || !node.children.length || node.collapsed) return this.baseNodeHeight(node);
    let total = 0;
    node.children.forEach(c => { total += this.subtreeHeight(c); });
    return Math.max(this.baseNodeHeight(node), total);
  }
  subtreeWidth(node) {
    const base = node.image ? 220 : 185;
    if (!node.children || !node.children.length || node.collapsed) return base;
    const sum = node.children.reduce((s, c) => s + this.subtreeWidth(c), 0) + 20 * (node.children.length - 1);
    return Math.max(base, sum);
  }
  layoutRightOnly() {
    const root = this.data.root;
    root.x = 0; root.y = 0;
    const place = (node, startY, depth) => {
      let cur = startY;
      (node.children || []).forEach(child => {
        const h = this.subtreeHeight(child);
        child._height = h;
        child.x = node.x + (depth === 0 ? 240 : 210);
        child.y = cur + h / 2;
        if (!child.collapsed) place(child, cur, depth + 1);
        cur += h + 20;
      });
    };
    const totalH = (root.children || []).reduce((s, c) => s + this.subtreeHeight(c) + 20, 0);
    place(root, -totalH / 2, 0);
  }
  layoutDown() {
    const root = this.data.root;
    root.x = 0; root.y = 0;
    const place = (node) => {
      const children = node.children || [];
      if (!children.length || node.collapsed) return;
      const widths = children.map(c => this.subtreeWidth(c));
      const total = widths.reduce((s, w) => s + w, 0) + 20 * (children.length - 1);
      let cur = node.x - total / 2;
      children.forEach((child, i) => {
        child.x = cur + widths[i] / 2;
        child.y = node.y + 170;
        cur += widths[i] + 20;
        place(child);
      });
    };
    place(root);
  }

  /* ===== Conteúdo rico do nó ===== */
  formatDue(iso) {
    try { return new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }); }
    catch (e) { return iso; }
  }
  esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  buildNodeContent(node) {
    const wrap = document.createElement('div');
    wrap.className = 'node-inner';
    if (node.image) {
      const img = document.createElement('img');
      img.className = 'node-image';
      img.src = node.image;
      img.alt = '';
      wrap.appendChild(img);
    }
    const row = document.createElement('div');
    row.className = 'node-text-row';
    if (node.icon) {
      const ic = document.createElement('span');
      ic.className = 'node-icon';
      ic.textContent = node.icon;
      row.appendChild(ic);
    }
    const contentEl = document.createElement('div');
    contentEl.className = 'node-content';
    contentEl.textContent = node.text || '';
    if (node.fontSize) contentEl.style.fontSize = node.fontSize + 'px';
    contentEl.style.fontWeight = node.bold ? '700' : '';
    contentEl.style.fontStyle = node.italic ? 'italic' : '';
    const deco = [];
    if (node.underline) deco.push('underline');
    if (node.done) deco.push('line-through');
    contentEl.style.textDecoration = deco.join(' ') || 'none';
    contentEl.style.textAlign = node.align || 'center';
    if (node.fontFamily && FONT_FAMILIES[node.fontFamily]) contentEl.style.fontFamily = FONT_FAMILIES[node.fontFamily];
    row.appendChild(contentEl);
    wrap.appendChild(row);

    const badges = [];
    if (node.priority && node.priority !== 'none') {
      const labels = { low: 'Baixa', medium: 'Média', high: 'Alta' };
      badges.push({ cls: 'priority-' + node.priority, label: '⚑ ' + (labels[node.priority] || node.priority) });
    }
    if (node.due) badges.push({ cls: 'due', label: '📅 ' + this.formatDue(node.due) });
    if (node.notes) badges.push({ cls: 'notes', label: '✎ notas' });
    if (node.link) {
      let domain = 'link';
      try { domain = new URL(/^https?:\/\//i.test(node.link) ? node.link : 'https://' + node.link).hostname.replace(/^www\./, '') || domain; } catch (e) {}
      badges.push({ cls: 'link', label: '🔗 ' + domain });
    }
    (node.tags || []).slice(0, 3).forEach(t => badges.push({ cls: 'tag', label: '#' + t }));
    if (node.tags && node.tags.length > 3) badges.push({ cls: 'tag', label: '+' + (node.tags.length - 3) });
    if (node.progress) badges.push({ cls: 'progress', label: node.progress + '%' });
    if (node.audio) badges.push({ cls: 'audio', label: '🎙 áudio' });
    if (node.attachment) badges.push({ cls: 'attach', label: '📎 ' + (node.attachment.name || 'anexo') });
    if (node.checklist && node.checklist.length) {
      const done = node.checklist.filter(c => c.done).length;
      badges.push({ cls: 'check', label: '☑ ' + done + '/' + node.checklist.length });
    }
    if (badges.length) {
      const bd = document.createElement('div');
      bd.className = 'node-badges';
      badges.forEach(b => {
        const s = document.createElement('span');
        s.className = 'badge ' + b.cls;
        s.textContent = b.label;
        bd.appendChild(s);
      });
      wrap.appendChild(bd);
    }

    if (node.checklist && node.checklist.length) {
      const ul = document.createElement('ul');
      ul.className = 'node-checklist';
      node.checklist.forEach(item => {
        const li = document.createElement('li');
        if (item.done) li.className = 'done';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'check-box';
        cb.checked = !!item.done;
        cb.addEventListener('pointerdown', e => e.stopPropagation());
        cb.addEventListener('mousedown', e => e.stopPropagation());
        cb.addEventListener('click', e => {
          e.stopPropagation();
          item.done = cb.checked;
          this.saveState();
          this.render();
        });
        const sp = document.createElement('span');
        sp.textContent = item.text || '';
        li.appendChild(cb);
        li.appendChild(sp);
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
    }
    return wrap;
  }

  /* ===== Paletas, layouts extras, foco, filtros e limites ===== */
  getLevelColors() {
    const pid = this.data.theme && this.data.theme.paletteId;
    const pal = MAP_PALETTES.find(p => p.id === pid);
    return pal ? pal.colors : this.levelColors;
  }
  shadeColor(hex, percent) {
    // percent: -100 (preto) .. 100 (branco)
    let h = String(hex || '#4361EE').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const num = parseInt(h, 16);
    if (isNaN(num)) return hex;
    let r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    const t = percent < 0 ? 0 : 255;
    const p = Math.abs(percent) / 100;
    r = Math.round((t - r) * p + r);
    g = Math.round((t - g) * p + g);
    b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  applyPalette(paletteId) {
    const pal = MAP_PALETTES.find(p => p.id === paletteId);
    if (!pal) return;
    this.data.theme = this.data.theme || {};
    this.data.theme.paletteId = pal.id;
    this.data.theme.bg = pal.bg;
    this.data.root.color = pal.root;
    (this.data.root.children || []).forEach((child, branchIdx) => {
      const base = pal.colors[branchIdx % pal.colors.length];
      const paint = (node, depth) => {
        node.color = this.shadeColor(base, Math.min(42, depth * 13));
        (node.children || []).forEach(c => paint(c, depth + 1));
      };
      paint(child, 0);
    });
    (this.data.floating || []).forEach((f, i) => {
      f.color = pal.colors[i % pal.colors.length];
    });
    this.saveState();
    this.render();
  }
  placeSide(node, startY, direction, depth) {
    let cur = startY;
    (node.children || []).forEach(child => {
      const h = this.subtreeHeight(child);
      child._height = h;
      child.x = node.x + direction * (depth === 0 ? 240 : 210);
      child.y = cur + h / 2;
      if (!child.collapsed) this.placeSide(child, cur, direction, depth + 1);
      cur += h + 20;
    });
  }
  layoutTimeline() {
    const root = this.data.root;
    const kids = root.children || [];
    const widths = kids.map(c => Math.max(220, this.subtreeWidth(c)));
    const total = widths.reduce((s, w) => s + w, 0) + 24 * Math.max(0, kids.length - 1);
    let cur = -total / 2;
    kids.forEach((child, i) => {
      const w = widths[i];
      child.x = cur + w / 2;
      child.y = 190;
      if (!child.collapsed) this.placeSide(child, 190 - this.subtreeHeight(child) / 2, 1, 0);
      cur += w + 24;
    });
    root.x = kids.length ? kids[0].x - 300 : -300;
    root.y = 0;
  }
  layoutFishbone() {
    const root = this.data.root;
    const kids = root.children || [];
    const widths = kids.map(c => Math.max(220, this.subtreeWidth(c)));
    const total = widths.reduce((s, w) => s + w, 0) + 24 * Math.max(0, kids.length - 1);
    let cur = -total / 2;
    kids.forEach((child, i) => {
      const w = widths[i];
      child.x = cur + w / 2;
      child.y = (i % 2 === 0 ? -175 : 175);
      if (!child.collapsed) this.placeSide(child, child.y - this.subtreeHeight(child) / 2, 1, 0);
      cur += w + 24;
    });
    root.x = kids.length ? kids[kids.length - 1].x + 300 : 300;
    root.y = 0;
  }
  layoutMatrix() {
    const root = this.data.root;
    root.x = 0; root.y = 0;
    const slots = [[300, -190], [-300, -190], [-300, 200], [300, 200], [520, 0], [-520, 0], [0, -340], [0, 350]];
    (root.children || []).forEach((child, i) => {
      const s = slots[i % slots.length];
      const ring = Math.floor(i / slots.length);
      child.x = s[0] * (1 + ring * 0.4);
      child.y = s[1] * (1 + ring * 0.4);
      if (!child.collapsed) {
        this.placeSide(child, child.y - this.subtreeHeight(child) / 2, child.x >= 0 ? 1 : -1, 0);
      }
    });
  }
  subtreeBounds(node) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const walk = (n) => {
      minX = Math.min(minX, n.x - 100); maxX = Math.max(maxX, n.x + 100);
      minY = Math.min(minY, n.y - 40); maxY = Math.max(maxY, n.y + 40);
      if (!n.collapsed) (n.children || []).forEach(walk);
    };
    if (node) walk(node);
    if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 200, maxY: 80, width: 200, height: 80 };
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, width: maxX - minX, height: maxY - minY };
  }
  computeFocusSet() {
    if (!this.focusNodeId) return null;
    const target = this.findNode(this.focusNodeId);
    if (!target) return null;
    const set = new Set();
    const addSubtree = (n) => { set.add(n.id); (n.children || []).forEach(addSubtree); };
    addSubtree(target);
    const findPath = (node, path) => {
      if (node.id === this.focusNodeId) {
        path.forEach(id => set.add(id));
        return true;
      }
      return (node.children || []).some(c => findPath(c, [...path, node.id]));
    };
    findPath(this.data.root, []);
    (this.data.floating || []).forEach(f => findPath(f, []));
    return set;
  }
  computeFilterSet() {
    const f = this.filter || {};
    const tag = (f.tag || '').trim().toLowerCase();
    const openOnly = !!f.openOnly;
    if (!tag && !openOnly) return null;
    const set = new Set();
    this.collectAllNodes(true).forEach(n => {
      const tagOk = !tag || (n.tags || []).some(t => String(t).toLowerCase().indexOf(tag) !== -1);
      const openOk = !openOnly || !n.done;
      if (tagOk && openOk) set.add(n.id);
    });
    return set;
  }
  isReadOnly() {
    return !!(this.data && this.data.readOnly);
  }
  drawBoundaries() {
    (this.data.boundaries || []).forEach(b => {
      const nodes = (b.nodeIds || []).map(id => this.findNode(id)).filter(Boolean);
      if (nodes.length < 2) return;
      const minX = Math.min(...nodes.map(n => n.x)) - 110;
      const maxX = Math.max(...nodes.map(n => n.x)) + 110;
      const minY = Math.min(...nodes.map(n => n.y)) - 55;
      const maxY = Math.max(...nodes.map(n => n.y)) + 55;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', minX);
      rect.setAttribute('y', minY);
      rect.setAttribute('width', maxX - minX);
      rect.setAttribute('height', maxY - minY);
      rect.setAttribute('rx', 18);
      rect.setAttribute('class', 'boundary-rect' + (this.selectedBoundaryId === b.id ? ' selected' : ''));
      rect.dataset.id = b.id;
      rect.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedBoundaryId = b.id;
        this.selectedNodeId = null;
        this.selectedIds = new Set();
        this.selectedRelationId = null;
        this.render();
      });
      this.connectionsGroup.appendChild(rect);
      if (b.label) {
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', (minX + maxX) / 2);
        text.setAttribute('y', minY - 8);
        text.setAttribute('class', 'boundary-label');
        text.textContent = b.label;
        this.connectionsGroup.appendChild(text);
      }
    });
  }
  createBoundary() {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    let ids = (this.selectedIds && this.selectedIds.size >= 2) ? [...this.selectedIds] : null;
    if (!ids) {
      const node = this.primaryNode();
      const parent = node ? this.findParent(node.id) : null;
      if (parent) ids = parent.children.map(c => c.id);
    }
    if (!ids || ids.length < 2) {
      this.setPropsHint('Selecione pelo menos 2 nós para delimitar o grupo.');
      return;
    }
    const label = window.prompt('Título do grupo (opcional):', 'Grupo');
    if (label === null) return;
    const b = { id: this.generateId(), label: label.trim(), nodeIds: ids };
    this.data.boundaries = this.data.boundaries || [];
    this.data.boundaries.push(b);
    this.selectedBoundaryId = b.id;
    this.selectSingle(null);
    this.saveState();
    this.render();
  }
  createSummary() {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    const node = this.primaryNode();
    if (!node) return;
    const parent = this.findParent(node.id);
    const groupIds = (this.selectedIds && this.selectedIds.size >= 2)
      ? [...this.selectedIds]
      : (parent ? parent.children.map(c => c.id) : [node.id]);
    const label = window.prompt('Texto do resumo:', 'Resumo');
    if (label === null || !label.trim()) return;
    const nodes = groupIds.map(id => this.findNode(id)).filter(Boolean);
    if (!nodes.length) return;
    const minX = Math.min(...nodes.map(n => n.x));
    const maxX = Math.max(...nodes.map(n => n.x));
    const maxY = Math.max(...nodes.map(n => n.y));
    const summary = this.makeTemplateNode(label.trim(), '#f59e0b', 'pill', []);
    summary.x = (minX + maxX) / 2;
    summary.y = maxY + 150;
    this.data.floating = this.data.floating || [];
    this.data.floating.push(summary);
    this.data.relations = this.data.relations || [];
    groupIds.forEach(id => {
      if (id !== summary.id) {
        this.data.relations.push({ id: this.generateId(), from: summary.id, to: id, label: '' });
      }
    });
    this.selectSingle(summary.id);
    this.saveState();
    this.render();
    this.setPropsHint('Resumo criado e ligado ao grupo.');
  }

  applyTheme() {
    if (!this.container) return;
    const t = this.data.theme || {};
    const bg = t.bg || '#f8fafc';
    const dark = ['#0f172a', '#1e293b', '#111827'].indexOf(bg) !== -1 || (bg === '#101827');
    document.body.classList.toggle('map-dark', dark);
    this.container.style.backgroundColor = bg;
    const dot = dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)';
    const pattern = t.pattern || 'dots';
    if (pattern === 'grid') {
      this.container.style.backgroundImage = 'linear-gradient(' + dot + ' 1px, transparent 1px), linear-gradient(90deg, ' + dot + ' 1px, transparent 1px)';
      this.container.style.backgroundSize = '28px 28px';
    } else if (pattern === 'lines') {
      this.container.style.backgroundImage = 'repeating-linear-gradient(0deg, ' + dot + ' 0 1px, transparent 1px 28px)';
      this.container.style.backgroundSize = 'auto';
    } else if (pattern === 'none') {
      this.container.style.backgroundImage = 'none';
    } else {
      this.container.style.backgroundImage = 'radial-gradient(circle, ' + dot + ' 1px, transparent 1px)';
      this.container.style.backgroundSize = '24px 24px';
    }
  }
  setPropsHint(msg) {
    const h = document.getElementById('propsHint');
    if (h) h.textContent = msg || '';
  }

  /* ===== Operações em nós ===== */
  selectedNodes() {
    const ids = (this.selectedIds && this.selectedIds.size) ? [...this.selectedIds] : [this.selectedNodeId];
    const seen = new Set();
    const out = [];
    ids.forEach(id => {
      if (!id || seen.has(id)) return;
      const n = this.findNode(id);
      if (n) { seen.add(id); out.push(n); }
    });
    return out;
  }
  primaryNode() {
    return this.findNode(this.selectedNodeId) || this.selectedNodes()[0] || null;
  }
  selectSingle(id) {
    this.selectedIds = new Set(id ? [id] : []);
    this.selectedNodeId = id || null;
    this.selectedRelationId = null;
  }
  toggleSelection(id) {
    if (!this.selectedIds) this.selectedIds = new Set();
    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
      if (this.selectedNodeId === id) {
        this.selectedNodeId = this.selectedIds.size ? [...this.selectedIds][0] : null;
      }
    } else {
      this.selectedIds.add(id);
      this.selectedNodeId = id;
    }
    this.selectedRelationId = null;
  }
  cloneSubtree(node) {
    const copy = JSON.parse(JSON.stringify(node));
    const remap = (n) => {
      n.id = this.generateId();
      (n.children || []).forEach(remap);
    };
    remap(copy);
    return copy;
  }
  duplicateNode(id = this.selectedNodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    const node = this.findNode(id);
    if (!node || id === this.data.root.id) return;
    const copy = this.cloneSubtree(node);
    const parent = this.findParent(id);
    if (parent) {
      const idx = parent.children.findIndex(c => c.id === id);
      parent.children.splice(idx + 1, 0, copy);
    } else {
      const fi = (this.data.floating || []).findIndex(f => f.id === id);
      if (fi < 0) return;
      this.data.floating.splice(fi + 1, 0, copy);
    }
    this.selectSingle(copy.id);
    this.saveState();
    this.recalculatePositions();
    this.render();
  }
  copyNode(id = this.selectedNodeId) {
    const node = this.findNode(id);
    if (!node) return;
    this.clipboardNode = JSON.parse(JSON.stringify(node));
    this.setPropsHint('Nó copiado. Use Colar para colar como filho do nó selecionado.');
  }
  pasteNode(parentId = this.selectedNodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    if (!this.clipboardNode) { this.setPropsHint('Nada copiado ainda.'); return; }
    const parent = this.findNode(parentId) || this.data.root;
    const copy = this.cloneSubtree(this.clipboardNode);
    parent.collapsed = false;
    parent.children.push(copy);
    this.selectSingle(copy.id);
    this.saveState();
    this.recalculatePositions();
    this.render();
  }
  moveNodeOrder(id, dir) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    let arr = null;
    const parent = this.findParent(id);
    if (parent) arr = parent.children;
    else {
      const fi = (this.data.floating || []).findIndex(f => f.id === id);
      if (fi < 0) return;
      arr = this.data.floating;
    }
    const idx = arr.findIndex(c => c.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= arr.length) return;
    const tmp = arr[idx];
    arr[idx] = arr[target];
    arr[target] = tmp;
    this.saveState();
    this.recalculatePositions();
    this.render();
  }
  toggleCollapse(id = this.selectedNodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    const node = this.findNode(id);
    if (!node || !node.children || !node.children.length) return;
    node.collapsed = !node.collapsed;
    this.saveState();
    this.recalculatePositions();
    this.render();
  }
  setFloating(id = this.selectedNodeId) {
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    const node = this.findNode(id);
    if (!node || id === this.data.root.id) return;
    const fi = (this.data.floating || []).findIndex(f => f.id === id);
    if (fi >= 0) {
      this.data.floating.splice(fi, 1);
      node.x = 240;
      this.data.root.children.push(node);
      this.setPropsHint('Nó fixado de volta no mapa.');
    } else {
      const parent = this.findParent(id);
      if (!parent) return;
      parent.children = parent.children.filter(c => c.id !== id);
      this.data.floating.push(node);
      this.setPropsHint('Nó flutuante: arraste para onde quiser e solte em cima de outro nó para anexar.');
    }
    this.selectSingle(id);
    this.saveState();
    this.recalculatePositions();
    this.render();
  }
  deleteNodes(ids) {
    let changed = false;
    let lastParent = null;
    [...ids].forEach(id => {
      if (!id || id === this.data.root.id) return;
      if (!this.findNode(id)) return;
      const parent = this.findParent(id);
      if (parent) {
        parent.children = parent.children.filter(c => c.id !== id);
        lastParent = parent;
      } else {
        const fi = (this.data.floating || []).findIndex(f => f.id === id);
        if (fi >= 0) { this.data.floating.splice(fi, 1); lastParent = this.data.root; }
      }
      this.data.relations = (this.data.relations || []).filter(r => r.from !== id && r.to !== id);
      this.data.boundaries = (this.data.boundaries || []).map(b => ({ id: b.id, label: b.label, nodeIds: (b.nodeIds || []).filter(nid => nid !== id) })).filter(b => b.nodeIds.length >= 2);
      changed = true;
    });
    if (!changed) return;
    this.selectSingle(lastParent ? lastParent.id : this.data.root.id);
    this.saveState();
    this.recalculatePositions();
    this.render();
    this.showAppToast('Nó excluído.', 'Desfazer', () => this.undo());
  }
  isDescendant(ancestorId, nodeId) {
    const anc = this.findNode(ancestorId);
    if (!anc) return false;
    let found = false;
    const walk = (n) => {
      (n.children || []).forEach(c => {
        if (c.id === nodeId) found = true;
        walk(c);
      });
    };
    walk(anc);
    return found;
  }
  tryReattach(dragged) {
    if (!dragged || dragged.id === this.data.root.id) return false;
    let best = null;
    let bestD = 110;
    this.collectAllNodes(true).forEach(n => {
      if (n.id === dragged.id || this.isDescendant(dragged.id, n.id)) return;
      const d = Math.hypot(n.x - dragged.x, n.y - dragged.y);
      if (d < bestD) { bestD = d; best = n; }
    });
    if (!best) return false;
    const parent = this.findParent(dragged.id);
    if (parent && parent.id === best.id) return false;
    if (parent) {
      parent.children = parent.children.filter(c => c.id !== dragged.id);
    } else {
      const fi = (this.data.floating || []).findIndex(f => f.id === dragged.id);
      if (fi >= 0) this.data.floating.splice(fi, 1);
    }
    best.children = best.children || [];
    best.children.push(dragged);
    best.collapsed = false;
    this.recalculatePositions();
    this.setPropsHint('Nó movido para dentro de "' + (best.text || 'nó sem título') + '".');
    return true;
  }

  /* ===== Relações entre nós ===== */
  drawRelations() {
    (this.data.relations || []).forEach(rel => {
      const a = this.findNode(rel.from);
      const b = this.findNode(rel.to);
      if (!a || !b) return;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 45;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M ' + a.x + ' ' + a.y + ' Q ' + mx + ' ' + my + ' ' + b.x + ' ' + b.y);
      path.setAttribute('class', 'relation-path' + (this.selectedRelationId === rel.id ? ' selected' : ''));
      path.dataset.id = rel.id;
      path.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedRelationId = rel.id;
        this.selectedNodeId = null;
        this.selectedIds = new Set();
        this.render();
      });
      this.connectionsGroup.appendChild(path);
      if (rel.label) {
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', mx);
        text.setAttribute('y', my - 8);
        text.setAttribute('class', 'relation-label');
        text.textContent = rel.label;
        this.connectionsGroup.appendChild(text);
      }
    });
  }
  completeRelation(targetId) {
    const from = this.connectFrom;
    this.connectMode = false;
    this.connectFrom = null;
    const btn = document.getElementById('ppRelate');
    if (btn) btn.classList.remove('active');
    if (!from || from === targetId) {
      this.setPropsHint('Conexão cancelada.');
      return;
    }
    const rel = { id: this.generateId(), from: from, to: targetId, label: '' };
    this.data.relations = this.data.relations || [];
    this.data.relations.push(rel);
    this.selectedRelationId = rel.id;
    this.setPropsHint('Conexão criada. Dê um rótulo a ela no painel.');
    this.saveState();
    this.render();
  }

  /* ===== Navegação: centralizar, enquadrar, buscar, apresentar ===== */
  centerOnNode(node, zoomTo) {
    if (!node || !this.container) return;
    const rect = this.container.getBoundingClientRect();
    if (zoomTo) this.zoom = Math.min(3, Math.max(0.3, zoomTo));
    this.panX = rect.width / 2 - node.x * this.zoom;
    this.panY = rect.height / 2 - node.y * this.zoom;
    this.updateTransform();
  }
  fitView() {
    const bbox = this.calculateBoundingBox();
    if (!bbox || !isFinite(bbox.minX) || !isFinite(bbox.width)) return;
    const rect = this.container.getBoundingClientRect();
    const bw = Math.max(10, bbox.width);
    const bh = Math.max(10, bbox.height);
    const z = Math.min(2, Math.max(0.15, Math.min((rect.width - 60) / bw, (rect.height - 60) / bh)));
    this.zoom = z;
    this.panX = rect.width / 2 - (bbox.minX + bbox.width / 2) * z;
    this.panY = rect.height / 2 - (bbox.minY + bbox.height / 2) * z;
    this.updateTransform();
  }
  expandPathTo(id) {
    const walk = (node) => {
      if (!node) return false;
      if (node.id === id) return true;
      const hit = (node.children || []).some(walk);
      if (hit) node.collapsed = false;
      return hit;
    };
    walk(this.data.root);
    (this.data.floating || []).forEach(walk);
  }
  searchNext() {
    const input = document.getElementById('ppSearch');
    const info = document.getElementById('ppSearchInfo');
    const q = (input ? input.value : '').trim().toLowerCase();
    if (!q) { if (info) info.textContent = 'Digite um texto e toque em Achar.'; return; }
    const matches = this.collectAllNodes(true).filter(n => (n.text || '').toLowerCase().indexOf(q) !== -1);
    if (!matches.length) {
      this.searchMatches = [];
      this.searchIndex = -1;
      if (info) info.textContent = 'Nada encontrado para "' + q + '".';
      return;
    }
    this.searchMatches = matches;
    this.searchIndex = (this.searchIndex + 1) % matches.length;
    const node = matches[this.searchIndex];
    this.expandPathTo(node.id);
    this.selectSingle(node.id);
    this.recalculatePositions();
    this.render();
    this.centerOnNode(node, Math.max(this.zoom, 0.9));
    if (info) info.textContent = (this.searchIndex + 1) + ' de ' + matches.length + ' — "' + (node.text || '') + '"';
  }
  startPresentation() {
    const slides = [];
    slides.push({ node: this.data.root, bounds: this.subtreeBounds(this.data.root) });
    const visitBranch = (node) => {
      slides.push({ node: node, bounds: this.subtreeBounds(node) });
      if (!node.collapsed) (node.children || []).forEach(visitBranch);
    };
    (this.data.root.children || []).forEach(visitBranch);
    (this.data.floating || []).forEach(f => slides.push({ node: f, bounds: this.subtreeBounds(f) }));
    if (!slides.length) return;
    this.presentSteps = slides;
    this.presentIndex = 0;
    document.body.classList.add('presenting');
    const bar = document.getElementById('presentBar');
    if (bar) bar.classList.remove('hidden');
    if (navigator.wakeLock) {
      navigator.wakeLock.request('screen').then(lock => { this._wakeLock = lock; }).catch(() => {});
    }
    this.showPresentStep();
  }
  showPresentStep() {
    const slide = this.presentSteps[this.presentIndex];
    if (!slide) return;
    const node = slide.node;
    this.selectSingle(node.id);
    this.render();
    const rect = this.container.getBoundingClientRect();
    const b = slide.bounds || this.subtreeBounds(node);
    const z = Math.min(1.6, Math.max(0.3, Math.min((rect.width - 60) / Math.max(10, b.width), (rect.height - 110) / Math.max(10, b.height))));
    this.zoom = z;
    this.panX = rect.width / 2 - (b.minX + b.width / 2) * z;
    this.panY = rect.height / 2 - (b.minY + b.height / 2) * z;
    this.updateTransform();
    const info = document.getElementById('presentInfo');
    if (info) info.textContent = (this.presentIndex + 1) + '/' + this.presentSteps.length + ' — ' + (node.text || '(sem título)');
  }
  presentStep(dir) {
    const next = this.presentIndex + dir;
    if (next < 0 || next >= this.presentSteps.length) return;
    this.presentIndex = next;
    this.showPresentStep();
  }
  exitPresentation() {
    if (this._wakeLock) {
      try { this._wakeLock.release(); } catch (e) {}
      this._wakeLock = null;
    }
    document.body.classList.remove('presenting');
    const bar = document.getElementById('presentBar');
    if (bar) bar.classList.add('hidden');
    this.presentSteps = [];
    this.presentIndex = -1;
  }

  /* ===== Painel de propriedades ===== */
  openPropsTab(tab) {
    const panel = document.getElementById('propsPanel');
    if (panel) panel.classList.add('open');
    const btn = document.getElementById('btnProps');
    if (btn) btn.classList.add('active');
    document.querySelectorAll('.props-tab').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-ptab') === tab);
    });
    const pn = document.getElementById('paneNode');
    const pm = document.getElementById('paneMap');
    if (pn) pn.classList.toggle('active', tab === 'node');
    if (pm) pm.classList.toggle('active', tab === 'map');
    this.updatePropsPanel();
  }
  /* ===== Toast com ação, vibração, foco, esboço, versões e modelos ===== */
  vibrate(ms) {
    try {
      if (localStorage.getItem('synapse:haptics') === '0') return;
      if (navigator.vibrate) navigator.vibrate(ms || 8);
    } catch (e) {}
  }
  showAppToast(msg, actionLabel, fn) {
    const toast = document.getElementById('appToast');
    const msgEl = document.getElementById('appToastMsg');
    const btn = document.getElementById('appToastAction');
    if (!toast || !msgEl) return;
    msgEl.textContent = msg;
    if (btn) {
      btn.style.display = fn ? '' : 'none';
      btn.textContent = actionLabel || 'Desfazer';
      btn.onclick = () => {
        toast.classList.add('hidden');
        if (fn) fn();
      };
    }
    toast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.add('hidden'), 5000);
  }
  toggleFocusNode() {
    const node = this.primaryNode();
    if (!node) return;
    this.focusNodeId = (this.focusNodeId === node.id) ? null : node.id;
    this.render();
  }
  toggleOutline(force) {
    const panel = document.getElementById('outlinePanel');
    const btn = document.getElementById('btnOutline');
    const open = force !== undefined ? force : !this.outlineOpen;
    this.outlineOpen = open;
    if (panel) panel.classList.toggle('hidden', !open);
    if (btn) btn.classList.toggle('active', open);
    if (open) this.renderOutline();
    else this.render();
  }
  renderOutline() {
    const list = document.getElementById('outlineList');
    if (!list) return;
    list.innerHTML = '';
    const buildRows = (node, depth, container) => {
      const row = document.createElement('div');
      row.className = 'outline-row';
      row.style.paddingLeft = (depth * 22) + 'px';
      if (node.children && node.children.length) {
        const tg = document.createElement('button');
        tg.type = 'button';
        tg.className = 'outline-toggle';
        tg.textContent = node.collapsed ? '+' : '−';
        tg.title = node.collapsed ? 'Expandir' : 'Recolher';
        tg.addEventListener('click', () => {
          node.collapsed = !node.collapsed;
          this.saveState();
          this.recalculatePositions();
          this.render();
        });
        row.appendChild(tg);
      } else {
        const sp = document.createElement('span');
        sp.style.width = '24px';
        sp.style.flex = 'none';
        row.appendChild(sp);
      }
      const dot = document.createElement('span');
      dot.className = 'outline-dot';
      dot.style.background = node.color || '#4361EE';
      row.appendChild(dot);
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'outline-input';
      input.value = node.text || '';
      input.placeholder = depth === 0 ? 'Ideia principal' : 'Nó';
      input.setAttribute('data-node-id', node.id);
      row.appendChild(input);
      const mkBtn = (act, icon, title) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mini-btn' + (act === 'delete' ? ' danger' : '');
        b.setAttribute('data-oact', act);
        b.setAttribute('data-node-id', node.id);
        b.title = title;
        b.innerHTML = '<i class="fa-solid ' + icon + '"></i>';
        row.appendChild(b);
        return b;
      };
      mkBtn('child', 'fa-code-branch', 'Adicionar filho');
      mkBtn('sibling', 'fa-plus', 'Adicionar irmão');
      mkBtn('delete', 'fa-trash-can', 'Excluir nó');
      container.appendChild(row);
      if (!node.collapsed) (node.children || []).forEach(c => buildRows(c, depth + 1, container));
    };
    buildRows(this.data.root, 0, list);
    if ((this.data.floating || []).length) {
      const h = document.createElement('div');
      h.className = 'outline-section';
      h.textContent = 'Flutuantes';
      list.appendChild(h);
      this.data.floating.forEach(f => buildRows(f, 0, list));
    }
  }
  saveVersionSnapshot() {
    const entry = this.maps.find(m => m.id === this.activeMapId);
    if (!entry) return;
    entry.versions = entry.versions || [];
    entry.versions.unshift({
      ts: Date.now(),
      label: new Date().toLocaleString('pt-BR'),
      data: JSON.parse(JSON.stringify(this.data))
    });
    entry.versions = entry.versions.slice(0, 10);
    this.persistMaps();
    this.syncVersionList();
    this.setPropsHint('Versão salva. Restaure quando precisar, na aba Mapa.');
  }
  syncVersionList() {
    const sel = document.getElementById('ppVersionSelect');
    if (!sel || document.activeElement === sel) return;
    const entry = this.maps.find(m => m.id === this.activeMapId);
    const versions = (entry && entry.versions) || [];
    sel.innerHTML = '';
    if (!versions.length) {
      const o = document.createElement('option');
      o.value = '';
      o.textContent = 'Nenhuma versão salva';
      sel.appendChild(o);
      return;
    }
    versions.forEach((v, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = v.label || new Date(v.ts).toLocaleString('pt-BR');
      sel.appendChild(o);
    });
  }
  restoreVersion() {
    const sel = document.getElementById('ppVersionSelect');
    const entry = this.maps.find(m => m.id === this.activeMapId);
    if (!sel || !entry || !entry.versions) return;
    const idx = parseInt(sel.value, 10);
    const v = entry.versions[idx];
    if (!v) { this.setPropsHint('Salve uma versão antes de restaurar.'); return; }
    if (!window.confirm('Restaurar esta versão? Salve a atual antes se quiser voltar depois.')) return;
    this.saveVersionSnapshot();
    this.resetSessionForData(v.data);
    this.setPropsHint('Versão restaurada.');
  }
  loadCustomTemplates() {
    try { return JSON.parse(localStorage.getItem('synapse:custom-templates') || '[]'); }
    catch (e) { return []; }
  }
  saveCurrentAsTemplate() {
    const name = window.prompt('Nome do seu modelo:', 'Meu modelo');
    if (name === null || !name.trim()) return;
    const list = this.loadCustomTemplates();
    list.unshift({
      id: 'tpl-' + Date.now().toString(36),
      name: name.trim(),
      data: JSON.parse(JSON.stringify(this.data))
    });
    try { localStorage.setItem('synapse:custom-templates', JSON.stringify(list.slice(0, 20))); } catch (e) {}
    this.renderCustomTemplates();
    this.setPropsHint('Modelo "' + name.trim() + '" salvo.');
  }
  renderCustomTemplates() {
    const box = document.getElementById('customTemplates');
    if (!box) return;
    box.innerHTML = '';
    this.loadCustomTemplates().forEach(tpl => {
      const wrap = document.createElement('div');
      wrap.className = 'pp-check-add';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pp-btn';
      b.style.flex = '1';
      b.textContent = tpl.name;
      b.setAttribute('data-custom-id', tpl.id);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'mini-btn danger';
      del.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
      del.title = 'Excluir modelo';
      del.setAttribute('data-custom-del', tpl.id);
      wrap.appendChild(b);
      wrap.appendChild(del);
      box.appendChild(wrap);
    });
  }
  replaceAllInMap() {
    const searchEl = document.getElementById('ppSearch');
    const replEl = document.getElementById('ppReplace');
    const info = document.getElementById('ppSearchInfo');
    const q = (searchEl ? searchEl.value : '').trim();
    const repl = replEl ? replEl.value : '';
    if (!q) { if (info) info.textContent = 'Digite o texto na busca para substituir.'; return; }
    if (this.isReadOnly()) { this.setPropsHint('Mapa somente leitura.'); return; }
    const escReg = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let count = 0;
    this.collectAllNodes(true).forEach(n => {
      if (!n.text) return;
      const re = new RegExp(escReg, 'gi');
      const matches = n.text.match(re);
      if (matches) {
        count += matches.length;
        re.lastIndex = 0;
        n.text = n.text.replace(re, repl);
      }
    });
    if (count) {
      this.saveState();
      this.recalculatePositions();
      this.render();
    }
    if (info) info.textContent = count ? ('Substituições feitas: ' + count) : ('Nenhuma ocorrência de "' + q + '".');
  }
  sharePNG() {
    const canvas = this.buildPNGCanvas();
    if (!canvas) return;
    const finish = () => { if (this.exportModal) this.exportModal.classList.add('hidden'); };
    const downloadFallback = (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = this.mapFileBase() + '.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 800);
    };
    if (canvas.toBlob) {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], this.mapFileBase() + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: this.mapFileBase() }); }
          catch (e) { /* usuário cancelou */ }
        } else {
          downloadFallback(blob);
        }
        finish();
      }, 'image/png');
    } else {
      downloadFallback(canvas);
      finish();
    }
  }
  checkDrawHandoff() {
    let h = null;
    try { h = JSON.parse(localStorage.getItem('synapse:handoff:image') || 'null'); } catch (e) {}
    if (!h || !h.dataUrl || !h.nodeId) return;
    try { localStorage.removeItem('synapse:handoff:image'); } catch (e) {}
    if (h.mapId && h.mapId !== this.activeMapId) {
      const entry = this.maps.find(m => m.id === h.mapId);
      if (entry) {
        this.activeMapId = entry.id;
        this.data = this.normalizeData(JSON.parse(JSON.stringify(entry.data)));
        this.history = [];
        this.historyIndex = -1;
      }
    }
    const node = this.findNode(h.nodeId);
    if (!node) return;
    node.image = h.dataUrl;
    this.selectSingle(node.id);
    this.saveState();
    this.recalculatePositions();
    this.render();
    this.setPropsHint('Desenho inserido no nó.');
  }

  /* ===== IA (Google AI Studio / Gemini) — chave fica só neste aparelho ===== */
  loadAISettings() {
    try { return JSON.parse(localStorage.getItem('synapse:ai-settings') || '{}'); }
    catch (e) { return {}; }
  }
  saveAISettings(s) {
    try { localStorage.setItem('synapse:ai-settings', JSON.stringify(s || {})); } catch (e) {}
  }
  syncAISettingsFromInputs() {
    const keyEl = document.getElementById('aiApiKeyInput');
    const modelEl = document.getElementById('aiModelSel');
    const s = {
      apiKey: keyEl ? keyEl.value.trim() : '',
      model: modelEl ? modelEl.value : 'gemini-2.5-flash'
    };
    this.saveAISettings(s);
    return s;
  }
  openAIModal(presetAction) {
    const s = this.loadAISettings();
    const keyEl = document.getElementById('aiApiKeyInput');
    const modelEl = document.getElementById('aiModelSel');
    const actionEl = document.getElementById('aiActionSel');
    if (keyEl) keyEl.value = s.apiKey || '';
    if (modelEl) modelEl.value = s.model || 'gemini-2.5-flash';
    if (presetAction && actionEl) actionEl.value = presetAction;
    this.loadCachedAIModels();
    if (modelEl && s.model) modelEl.value = s.model;
    const modal = document.getElementById('aiModal');
    if (modal) modal.classList.remove('hidden');
  }
  closeAIModal() {
    const modal = document.getElementById('aiModal');
    if (modal) modal.classList.add('hidden');
  }
  async callGemini(userPrompt, systemInstruction) {
    const s = this.loadAISettings();
    const key = (s.apiKey || '').trim();
    if (!key) throw new Error('Adicione sua chave da API do Google AI Studio acima (botão Salvar chave).');
    const model = s.model || 'gemini-2.5-flash';
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json' }
      })
    });
    let data = null;
    try { data = await resp.json(); } catch (e) {}
    if (!resp.ok) {
      const msg = (data && data.error && data.error.message) || ('HTTP ' + resp.status);
      throw new Error('O Google recusou: ' + msg);
    }
    const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const text = parts.map(p => p.text || '').join('');
    if (!text) throw new Error('A IA respondeu vazia. Tente de novo.');
    return text;
  }
  parseAIJSON(text) {
    let t = String(text || '').trim().replace(/```(json)?/gi, '').trim();
    const start = t.search(/[\[{]/);
    const end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (start >= 0 && end > start) t = t.slice(start, end + 1);
    return JSON.parse(t);
  }
  aiTreeToNode(obj, depth) {
    const text = String((obj && (obj.text || obj.title || obj.label)) || 'Nó').slice(0, 200);
    const colors = this.getLevelColors();
    const node = this.makeTemplateNode(text, colors[Math.min(depth, colors.length - 1) % colors.length], 'rounded', []);
    const kids = Array.isArray(obj && obj.children) ? obj.children : [];
    if (depth < 5) kids.slice(0, 12).forEach(c => node.children.push(this.aiTreeToNode(c, depth + 1)));
    return node;
  }
  branchOutlineText(node) {
    const lines = [];
    const walk = (n, d) => {
      lines.push('  '.repeat(d) + '- ' + (n.text || ''));
      (n.children || []).forEach(c => walk(c, d + 1));
    };
    walk(node, 0);
    return lines.join('\n');
  }
  async testAIConnection() {
    const status = document.getElementById('aiStatus');
    const setStatus = (m) => { if (status) status.textContent = m; };
    this.syncAISettingsFromInputs();
    setStatus('Testando conexão com o Google AI Studio...');
    try {
      const raw = await this.callGemini('Responda apenas {"ok":true}', 'Responda somente com JSON válido.');
      this.parseAIJSON(raw);
      setStatus('Conexão funcionando. Sua chave está ativa.');
    } catch (err) {
      setStatus('Não funcionou: ' + (err.message || err));
    }
  }
  async generateWithAI() {
    const status = document.getElementById('aiStatus');
    const btn = document.getElementById('btnAIGenerate');
    const actionEl = document.getElementById('aiActionSel');
    const promptEl = document.getElementById('aiPromptInput');
    const setStatus = (m) => { if (status) status.textContent = m; };
    const action = actionEl ? actionEl.value : 'create';
    const prompt = promptEl ? promptEl.value.trim() : '';
    this.syncAISettingsFromInputs();
    let system = '';
    let user = '';
    const node = this.primaryNode();
    if (action === 'create') {
      if (!prompt) { setStatus('Descreva o tema ou cole um texto para criar o mapa.'); return; }
      system = 'Você organiza ideias em mapas mentais. Responda SOMENTE JSON válido, sem markdown e sem explicações, no formato {"title":"...","root":{"text":"...","children":[{"text":"...","children":[...]}]}}. No máximo 4 níveis, títulos curtos e em português.';
      user = 'Tema/texto:\n' + prompt;
    } else if (action === 'expand') {
      if (!node) { setStatus('Selecione um nó primeiro (ele receberá os novos filhos).'); return; }
      system = 'Você ajuda a expandir mapas mentais. Responda SOMENTE JSON válido, sem markdown, no formato {"children":[{"text":"...","children":[...]}]}. Gere de 4 a 8 filhos diretos úteis para o nó, cada um com até 4 sub-itens, textos curtos em português.';
      user = 'Nó atual: ' + (node.text || '') + '\n\nMapa atual (esboço):\n' + this.buildMarkdown().slice(0, 4000) + (prompt ? '\n\nInstrução do usuário: ' + prompt : '');
    } else {
      if (!node) { setStatus('Selecione o nó cujo ramo você quer resumir.'); return; }
      system = 'Você resume ramos de mapas mentais. Responda SOMENTE JSON válido, sem markdown, no formato {"summary":"..."} com um resumo de 2 a 4 frases em português.';
      user = 'Resuma este ramo:\n' + this.branchOutlineText(node).slice(0, 6000) + (prompt ? '\n\nFoco do resumo: ' + prompt : '');
    }
    if (btn) { btn.disabled = true; btn.textContent = 'Gerando...'; }
    setStatus('Enviando ao Google AI Studio...');
    try {
      const raw = await this.callGemini(user, system);
      const json = this.parseAIJSON(raw);
      if (action === 'create') {
        const data = this.createBlankData();
        const rootObj = json.root || { text: json.title || prompt.slice(0, 60), children: json.children || [] };
        data.root = this.aiTreeToNode(rootObj, 0);
        data.root.shape = 'pill';
        data.root.color = '#6366f1';
        data.title = String(json.title || data.root.text || 'Mapa de IA').slice(0, 80);
        const normalized = this.normalizeData(data);
        this.persistMaps();
        const entry = {
          id: 'map-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          folder: 'Geral',
          updatedAt: Date.now(),
          data: JSON.parse(JSON.stringify(normalized))
        };
        this.maps.unshift(entry);
        this.activeMapId = entry.id;
        this.resetSessionForData(entry.data);
        setStatus('Mapa criado com IA.');
      } else if (action === 'expand') {
        const kids = Array.isArray(json.children) ? json.children : (Array.isArray(json) ? json : []);
        if (!kids.length) throw new Error('A IA não devolveu ideias desta vez.');
        const level = Math.max(0, this.getNodeLevel(node)) + 1;
        const before = node.children.length;
        kids.slice(0, 10).forEach(c => node.children.push(this.aiTreeToNode(c, level)));
        node.collapsed = false;
        this.saveState();
        this.recalculatePositions();
        this.render();
        setStatus('IA adicionou ' + (node.children.length - before) + ' nós ao ramo.');
      } else {
        const summary = String(json.summary || '').trim();
        if (!summary) throw new Error('A IA não devolveu um resumo desta vez.');
        node.notes = summary;
        this.saveState();
        this.render();
        setStatus('Resumo salvo nas notas do nó.');
      }
      setTimeout(() => this.closeAIModal(), 900);
    } catch (err) {
      setStatus('Não consegui gerar: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Gerar com IA'; }
    }
  }

  populateAIModels(list, selected) {
    const sel = document.getElementById('aiModelSel');
    if (!sel) return;
    sel.innerHTML = '';
    list.forEach(m => {
      const o = document.createElement('option');
      o.value = m.id;
      o.textContent = (m.label && m.label !== m.id) ? (m.label + ' (' + m.id + ')') : m.id;
      sel.appendChild(o);
    });
    if (selected && !list.some(m => m.id === selected)) {
      const o2 = document.createElement('option');
      o2.value = selected;
      o2.textContent = selected + ' (salvo)';
      sel.appendChild(o2);
    }
    sel.value = selected || 'gemini-2.5-flash';
  }
  loadCachedAIModels() {
    try {
      const list = JSON.parse(localStorage.getItem('synapse:models') || '[]');
      if (list.length) this.populateAIModels(list, this.loadAISettings().model);
    } catch (e) {}
  }
  async fetchAIModels() {
    const status = document.getElementById('aiStatus');
    const setStatus = (m) => { if (status) status.textContent = m; };
    const keyEl = document.getElementById('aiApiKeyInput');
    const key = ((keyEl ? keyEl.value : '') || this.loadAISettings().apiKey || '').trim();
    if (!key) { setStatus('Cole sua chave primeiro e toque em Buscar modelos.'); return; }
    setStatus('Buscando todos os modelos que a sua chave pode usar...');
    try {
      const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
        headers: { 'x-goog-api-key': key }
      });
      let data = null;
      try { data = await resp.json(); } catch (e) {}
      if (!resp.ok) throw new Error(((data && data.error && data.error.message) || ('HTTP ' + resp.status)));
      const prefs = ['gemini-3-flash', 'gemini-3-pro', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'];
      const rank = (id) => {
        for (let i = 0; i < prefs.length; i++) {
          if (id === prefs[i] || id.indexOf(prefs[i]) === 0) return i;
        }
        return 50;
      };
      const list = ((data && data.models) || [])
        .filter(m => m && (m.supportedGenerationMethods || []).indexOf('generateContent') !== -1)
        .map(m => ({
          id: String(m.name || '').replace(/^models\//, ''),
          label: String(m.displayName || m.name || '').replace(/^models\//, '')
        }))
        .filter(m => !!m.id);
      list.sort((a, b) => {
        const d = rank(a.id) - rank(b.id);
        return d !== 0 ? d : a.id.localeCompare(b.id);
      });
      if (!list.length) throw new Error('Nenhum modelo de chat retornou para esta chave.');
      try { localStorage.setItem('synapse:models', JSON.stringify(list)); } catch (e) {}
      const currentSel = document.getElementById('aiModelSel');
      this.populateAIModels(list, (currentSel ? currentSel.value : '') || this.loadAISettings().model);
      setStatus(list.length + ' modelos encontrados para a sua chave. Escolha na lista de modelos.');
      this.vibrate(10);
    } catch (err) {
      setStatus('Não consegui listar: ' + (err.message || err));
    }
  }

  updatePropsPanel() {
    const panel = document.getElementById('propsPanel');
    if (!panel) return;
    const node = this.primaryNode();
    const empty = document.getElementById('propsEmpty');
    const body = document.getElementById('propsBody');
    if (empty) empty.style.display = node ? 'none' : '';
    if (body) body.style.display = node ? '' : 'none';
    if (body) body.classList.toggle('is-readonly', !!this.data.readOnly);

    const relBox = document.getElementById('relationBox');
    const rel = (this.data.relations || []).find(r => r.id === this.selectedRelationId) || null;
    if (relBox) {
      relBox.classList.toggle('hidden', !rel);
      if (rel) {
        const li = document.getElementById('ppRelationLabel');
        if (li && document.activeElement !== li) li.value = rel.label || '';
      }
    }

    // Aba Mapa (sempre sincronizada)
    document.querySelectorAll('#layoutSeg .seg-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-layout') === (this.data.layout || 'balanced'));
    });
    document.querySelectorAll('#ppBgSwatches button[data-bg]').forEach(b => {
      b.classList.toggle('active', this.data.theme && b.getAttribute('data-bg') === this.data.theme.bg);
    });
    const lineSel = document.getElementById('ppLineStyle');
    if (lineSel && document.activeElement !== lineSel) lineSel.value = (this.data.theme && this.data.theme.line) || 'curve';
    const dashed = document.getElementById('ppDashed');
    if (dashed) dashed.checked = !!(this.data.theme && this.data.theme.dashed);
    const boundaryBox = document.getElementById('boundaryBox');
    const boundary = (this.data.boundaries || []).find(b => b.id === this.selectedBoundaryId) || null;
    if (boundaryBox) {
      boundaryBox.classList.toggle('hidden', !boundary);
      if (boundary) {
        const bi = document.getElementById('ppBoundaryLabel');
        if (bi && document.activeElement !== bi) bi.value = boundary.label || '';
      }
    }
    const palSel = document.getElementById('ppPalette');
    if (palSel && document.activeElement !== palSel) palSel.value = (this.data.theme && this.data.theme.paletteId) || '';
    const patSel = document.getElementById('ppPattern');
    if (patSel && document.activeElement !== patSel) patSel.value = (this.data.theme && this.data.theme.pattern) || 'dots';
    const fTag = document.getElementById('ppFilterTag');
    if (fTag && document.activeElement !== fTag) fTag.value = (this.filter && this.filter.tag) || '';
    const fOpen = document.getElementById('ppFilterOpen');
    if (fOpen) fOpen.checked = !!(this.filter && this.filter.openOnly);
    const roEl = document.getElementById('ppReadOnly');
    if (roEl) roEl.checked = !!this.data.readOnly;
    const vibEl = document.getElementById('ppVibrate');
    if (vibEl) {
      let vibOn = true;
      try { vibOn = localStorage.getItem('synapse:haptics') !== '0'; } catch (e) {}
      vibEl.checked = vibOn;
    }
    this.syncVersionList();

    if (!node) return;
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = v;
    };
    setVal('ppBgColor', /^#[0-9a-f]{6}$/i.test(node.color || '') ? node.color : '#4361EE');
    setVal('ppTextColor', /^#[0-9a-f]{6}$/i.test(node.textColor || '') ? node.textColor : '#ffffff');
    setVal('ppShape', node.shape || 'rounded');
    const fs = node.fontSize || (node.id === this.data.root.id ? 17 : 14);
    const fr = document.getElementById('ppFontSize');
    if (fr && document.activeElement !== fr) fr.value = fs;
    const fro = document.getElementById('ppFontSizeOut');
    if (fro) fro.textContent = fs + 'px';
    const tog = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('active', !!on); };
    tog('ppBold', node.bold);
    tog('ppItalic', node.italic);
    tog('ppUnderline', node.underline);
    setVal('ppIconInput', node.icon || '');
    setVal('ppLinkInput', node.link || '');
    const linkOpen = document.getElementById('ppLinkOpen');
    if (linkOpen) {
      if (node.link) {
        linkOpen.classList.remove('hidden');
        linkOpen.href = /^https?:\/\//i.test(node.link) ? node.link : 'https://' + node.link;
      } else {
        linkOpen.classList.add('hidden');
      }
    }
    setVal('ppNotes', node.notes || '');
    const prev = document.getElementById('ppImagePreview');
    const remBtn = document.getElementById('ppImageRemove');
    if (prev) {
      if (node.image) { prev.src = node.image; prev.classList.remove('hidden'); }
      else prev.classList.add('hidden');
    }
    if (remBtn) remBtn.classList.toggle('hidden', !node.image);
    const doneEl = document.getElementById('ppDone');
    if (doneEl) doneEl.checked = !!node.done;
    setVal('ppPriority', node.priority || 'none');
    setVal('ppDue', node.due || '');

    const relatePanelBtn = document.getElementById('ppRelate');
    if (relatePanelBtn) relatePanelBtn.classList.toggle('active', !!this.connectMode);
    const floatBtn = document.getElementById('ppFloat');
    if (floatBtn) {
      floatBtn.innerHTML = '<i class="fa-solid fa-feather"></i> ' + (this.isFloatingRoot(node.id) ? 'Fixar no mapa' : 'Nó flutuante');
    }
    const colBtn = document.getElementById('ppCollapse');
    if (colBtn) {
      const hasKids = node.children && node.children.length;
      colBtn.disabled = !hasKids;
      colBtn.innerHTML = '<i class="fa-solid fa-folder-tree"></i> ' + (node.collapsed ? 'Expandir ramos' : 'Recolher ramos');
    }

    setVal('ppAlign', node.align || 'center');
    setVal('ppFontFamily', node.fontFamily || 'sans');
    setVal('ppIconInput', node.icon || '');
    setVal('ppTags', (node.tags || []).join(', '));
    const prog = document.getElementById('ppProgress');
    if (prog && document.activeElement !== prog) prog.value = node.progress || 0;
    const progOut = document.getElementById('ppProgressOut');
    if (progOut) progOut.textContent = (node.progress || 0) + '%';
    const audioBtn = document.getElementById('ppAudioBtn');
    if (audioBtn && !this._recording) audioBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Gravar';
    const audioPlayer = document.getElementById('ppAudioPlayer');
    if (audioPlayer) {
      if (node.audio) {
        if (audioPlayer.getAttribute('src') !== node.audio) audioPlayer.src = node.audio;
        audioPlayer.classList.remove('hidden');
      } else {
        audioPlayer.classList.add('hidden');
        audioPlayer.removeAttribute('src');
      }
    }
    const audioRem = document.getElementById('ppAudioRemove');
    if (audioRem) audioRem.classList.toggle('hidden', !node.audio);
    const attachName = document.getElementById('ppAttachName');
    if (attachName) attachName.textContent = node.attachment ? ('📎 ' + (node.attachment.name || 'anexo')) : '';
    const attachOpen = document.getElementById('ppAttachOpen');
    if (attachOpen) {
      if (node.attachment) {
        attachOpen.href = node.attachment.data;
        attachOpen.download = node.attachment.name || 'anexo';
        attachOpen.classList.remove('hidden');
      } else {
        attachOpen.classList.add('hidden');
      }
    }
    const attachRem = document.getElementById('ppAttachRemove');
    if (attachRem) attachRem.classList.toggle('hidden', !node.attachment);

    const cl = document.getElementById('ppCheckList');
    if (cl && !cl.contains(document.activeElement)) {
      cl.innerHTML = '';
      (node.checklist || []).forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'pp-check-row';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !!item.done;
        cb.addEventListener('change', () => {
          item.done = cb.checked;
          this.saveState();
          this.render();
        });
        const txt = document.createElement('input');
        txt.type = 'text';
        txt.value = item.text || '';
        txt.placeholder = 'Item...';
        txt.addEventListener('change', () => {
          item.text = txt.value;
          this.saveState();
          this.render();
        });
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-btn danger';
        del.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
        del.title = 'Remover item';
        del.addEventListener('click', () => {
          node.checklist.splice(idx, 1);
          this.saveState();
          this.render();
        });
        row.appendChild(cb);
        row.appendChild(txt);
        row.appendChild(del);
        cl.appendChild(row);
      });
    }
  }

  // Eventos de Mouse, Teclado e Toque
  bindEvents() {
    // Zoom com Roda do Mouse
    this.container.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      const newZoom = Math.min(Math.max(0.3, this.zoom * zoomFactor), 3);

      const mouseX = e.clientX - this.container.offsetLeft;
      const mouseY = e.clientY - this.container.offsetTop;

      this.panX = mouseX - (mouseX - this.panX) * (newZoom / this.zoom);
      this.panY = mouseY - (mouseY - this.panY) * (newZoom / this.zoom);
      this.zoom = newZoom;

      this.updateTransform();
    }, { passive: false });

    // Gestos unificados (Pointer Events): 1 dedo arrasta o fundo (pan) e os nós;
    // 2 dedos fazem pinça de zoom. Funciona igual para mouse, toque e caneta.
    const activePointers = new Map();
    let pinchStart = null;
    const startPinchIfNeeded = () => {
      if (activePointers.size !== 2) return;
      const pts = [...activePointers.values()];
      const rect = this.container.getBoundingClientRect();
      const center = { x: (pts[0].x + pts[1].x) / 2 - rect.left, y: (pts[0].y + pts[1].y) / 2 - rect.top };
      pinchStart = {
        dist: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        zoom: this.zoom,
        centerWorld: { x: (center.x - this.panX) / this.zoom, y: (center.y - this.panY) / this.zoom }
      };
      this.draggingNode = null;
      this.isPanning = false;
    };
    const updatePinchFromPointers = () => {
      if (!pinchStart || activePointers.size < 2) return;
      const pts = [...activePointers.values()];
      const rect = this.container.getBoundingClientRect();
      const center = { x: (pts[0].x + pts[1].x) / 2 - rect.left, y: (pts[0].y + pts[1].y) / 2 - rect.top };
      const distNow = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      this.zoom = Math.min(3, Math.max(0.3, pinchStart.zoom * distNow / pinchStart.dist));
      this.panX = center.x - pinchStart.centerWorld.x * this.zoom;
      this.panY = center.y - pinchStart.centerWorld.y * this.zoom;
      this.updateTransform();
    };

    // Panorâmica / arrastar nó (1 dedo ou mouse)
    this.container.addEventListener('pointerdown', (e) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { this.container.setPointerCapture(e.pointerId); } catch (err) {}
      if (activePointers.size === 2) {
        startPinchIfNeeded();
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
      if (this.editingNodeId) this.finishNodeEditing(false);
      // Se clicou em um nó
      const nodeEl = (e.pointerType === 'mouse' && e.button !== 0) ? null : e.target.closest('.mind-node');
      if (nodeEl) {
        const id = nodeEl.dataset.id;
        if (this.connectMode) {
          this.completeRelation(id);
          return;
        }
        if (e.shiftKey) {
          this.toggleSelection(id);
          this.render();
          return;
        }
        if (!this.selectedIds.has(id)) {
          this.selectSingle(id);
          this.vibrate(6);
        } else this.selectedNodeId = id;
        this.render();

        // Inicia arrastar nó (soltar em cima de outro nó reanexa como filho)
        this.draggingNode = this.isReadOnly() ? null : this.findNode(id);
        if (this.draggingNode) {
          this.dragStartPos = { x: e.clientX, y: e.clientY };
          this.dragOffset = { x: this.draggingNode.x, y: this.draggingNode.y };
        }
        return;
      }

      // Se clicou no fundo: Panorâmica
      this.isPanning = true;
      this.panStartX = e.clientX - this.panX;
      this.panStartY = e.clientY - this.panY;
      this.selectedNodeId = null;
      this.selectedIds = new Set();
      this.selectedRelationId = null;
      this.render();
      this.shapeMenu.classList.add('hidden');
    });

    window.addEventListener('pointermove', (e) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (pinchStart && activePointers.size >= 2) {
        updatePinchFromPointers();
        return;
      }
      if (this.isPanning) {
        this.panX = e.clientX - this.panStartX;
        this.panY = e.clientY - this.panStartY;
        this.updateTransform();
      } else if (this.draggingNode) {
        const dx = (e.clientX - this.dragStartPos.x) / this.zoom;
        const dy = (e.clientY - this.dragStartPos.y) / this.zoom;
        this.draggingNode.x = this.dragOffset.x + dx;
        this.draggingNode.y = this.dragOffset.y + dy;
        this.render();
      }
    });

    const endPointer = (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) pinchStart = null;
      if (this.draggingNode) {
        const moved = this.tryReattach(this.draggingNode);
        this.saveState();
        this.draggingNode = null;
        if (moved) this.render();
      }
      this.isPanning = false;
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) pinchStart = null;
      this.draggingNode = null;
      this.isPanning = false;
    });

    // Duplo clique no nó para editar texto
    this.nodesLayer.addEventListener('dblclick', (e) => {
      const nodeEl = e.target.closest('.mind-node');
      if (nodeEl) {
        this.startEditing(nodeEl.dataset.id);
      }
    });

    // Duplo toque no nó (celular) também abre a edição
    let lastNodeTap = { id: null, time: 0 };
    this.nodesLayer.addEventListener('touchend', (e) => {
      const nodeEl = e.target.closest ? e.target.closest('.mind-node') : null;
      if (!nodeEl) return;
      const now = Date.now();
      const id = nodeEl.dataset.id;
      if (lastNodeTap.id === id && now - lastNodeTap.time < 350) {
        lastNodeTap = { id: null, time: 0 };
        this.startEditing(id);
      } else {
        lastNodeTap = { id: id, time: now };
      }
    }, { passive: true });

    // Editor de texto sobre o nó
    const nodeEditor = document.getElementById('nodeEditor');
    if (nodeEditor) {
      nodeEditor.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.finishNodeEditing(false);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.finishNodeEditing(true);
        }
      });
      nodeEditor.addEventListener('keyup', (e) => e.stopPropagation());
      nodeEditor.addEventListener('input', () => this.autoSizeNodeEditor());
      nodeEditor.addEventListener('blur', () => this.finishNodeEditing(false));
      nodeEditor.addEventListener('pointerdown', (e) => e.stopPropagation());
      nodeEditor.addEventListener('mousedown', (e) => e.stopPropagation());
    }

    // Barra de ferramentas do nó (horizontal rolável)
    const nodeToolbar = document.getElementById('nodeToolbar');
    if (nodeToolbar) nodeToolbar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const node = this.primaryNode();
      if (!node && action !== 'paste') return;
      this.vibrate(8);
      switch (action) {
        case 'edit': this.startEditing(node.id); break;
        case 'child': this.addChildNode(node.id); break;
        case 'sibling': this.addSiblingNode(node.id); break;
        case 'duplicate': this.duplicateNode(node.id); break;
        case 'copy': this.copyNode(node.id); break;
        case 'paste': this.pasteNode(node ? node.id : undefined); break;
        case 'delete':
          this.deleteNodes((this.selectedIds && this.selectedIds.size) ? [...this.selectedIds] : [node.id]);
          break;
        case 'color': this.nodeColorInput.click(); break;
        case 'textcolor': {
          const tc = document.getElementById('ppTextColor');
          if (tc) tc.click();
          break;
        }
        case 'shape': {
          const rect = btn.getBoundingClientRect();
          this.shapeMenu.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 210)) + 'px';
          this.shapeMenu.style.top = Math.max(64, Math.min(rect.bottom + 6, window.innerHeight - 340)) + 'px';
          this.shapeMenu.classList.toggle('hidden');
          break;
        }
        case 'panel': this.openPropsTab('node'); break;
        case 'float': this.setFloating(node.id); break;
        case 'relate': this.toggleConnectMode(); break;
        case 'done':
          node.done = !node.done;
          this.saveState();
          this.render();
          break;
        case 'priority': {
          const order = ['none', 'low', 'medium', 'high'];
          const cur = Math.max(0, order.indexOf(node.priority || 'none'));
          node.priority = order[(cur + 1) % order.length];
          this.saveState();
          this.render();
          break;
        }
        case 'notes':
          this.openPropsTab('node');
          setTimeout(() => { const n = document.getElementById('ppNotes'); if (n) n.focus(); }, 60);
          break;
        case 'image': {
          const inp = document.getElementById('nodeImageInput');
          if (inp) inp.click();
          break;
        }
        case 'link':
          this.openPropsTab('node');
          setTimeout(() => { const n = document.getElementById('ppLinkInput'); if (n) n.focus(); }, 60);
          break;
        case 'checklist':
          this.openPropsTab('node');
          setTimeout(() => { const n = document.getElementById('ppCheckInput'); if (n) n.focus(); }, 60);
          break;
        case 'collapse': this.toggleCollapse(node.id); break;
        case 'up': this.moveNodeOrder(node.id, -1); break;
        case 'down': this.moveNodeOrder(node.id, 1); break;
        case 'focus': this.toggleFocusNode(); break;
        case 'boundary': this.createBoundary(); break;
        case 'summary': this.createSummary(); break;
        case 'draw': {
          try {
            sessionStorage.setItem('synapse:draw-return', JSON.stringify({ nodeId: node.id, mapId: this.activeMapId, ts: Date.now() }));
          } catch (e) {}
          location.href = 'traco-livre/index.html?return=mindmap&node=' + encodeURIComponent(node.id);
          break;
        }
        case 'ai': this.openAIModal('expand'); break;
        case 'fit': this.fitView(); break;
      }
    });

    // Atalhos de Teclado Profissionais (miMind)
    window.addEventListener('keydown', (e) => {
      // Ignora se estiver digitando em input/textarea/select ou contentEditable
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement.isContentEditable) {
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        this.addChildNode();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.addSiblingNode();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        this.deleteNode();
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if (e.key === 'y' && (e.ctrlKey || e.metaKey)) {
        this.redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        this.duplicateNode();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        this.copyNode();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        this.pasteNode();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        this.openPropsTab('map');
        const s = document.getElementById('ppSearch');
        if (s) s.focus();
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (this.selectedNodeId) this.startEditing(this.selectedNodeId);
      }
    });

    // Botões da Barra de Ferramentas
    document.getElementById('btnChild').onclick = () => this.addChildNode();
    document.getElementById('btnSibling').onclick = () => this.addSiblingNode();
    document.getElementById('btnDelete').onclick = () => this.deleteNode();
    document.getElementById('btnUndo').onclick = () => this.undo();
    document.getElementById('btnRedo').onclick = () => this.redo();

    // Auto Layout
    document.getElementById('btnAutoLayout').onclick = () => {
      this.recalculatePositions(true);
      this.saveState();
      this.render();
    };

    // Zoom Buttons
    document.getElementById('btnZoomIn').onclick = () => {
      this.zoom = Math.min(3, this.zoom * 1.2);
      this.updateTransform();
    };
    document.getElementById('btnZoomOut').onclick = () => {
      this.zoom = Math.max(0.3, this.zoom / 1.2);
      this.updateTransform();
    };
    document.getElementById('btnCenter').onclick = () => this.centerView();
    document.getElementById('btnFit').onclick = () => this.fitView();

    // Mudar Cor do Nó
    const btnColorPicker = document.getElementById('btnColorPicker');
    btnColorPicker.onclick = () => this.nodeColorInput.click();
    this.nodeColorInput.oninput = (e) => {
      const targets = this.selectedNodes();
      targets.forEach(node => { node.color = e.target.value; });
      if (targets.length) this.render();
    };
    this.nodeColorInput.onchange = () => this.saveState();

    // Formato do Nó
    const btnShape = document.getElementById('btnShape');
    btnShape.onclick = (e) => {
      e.stopPropagation();
      const rect = btnShape.getBoundingClientRect();
      this.shapeMenu.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 210)) + 'px';
      this.shapeMenu.style.top = Math.max(64, Math.min(rect.bottom + 6, window.innerHeight - 340)) + 'px';
      this.shapeMenu.classList.toggle('hidden');
    };

    this.shapeMenu.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        const shape = btn.dataset.shape;
        const targets = this.selectedNodes();
        if (targets.length) {
          targets.forEach(node => { node.shape = shape; });
          this.saveState();
          this.render();
        }
        this.shapeMenu.classList.add('hidden');
      };
    });

    // Título do Mapa
    const titleInput = document.getElementById('mapTitleInput');
    titleInput.onchange = () => {
      this.data.title = titleInput.value;
      this.saveState();
    };

    /* ===== Painel de Propriedades / Mapas / Apresentação ===== */
    const propsPanel = document.getElementById('propsPanel');
    const btnProps = document.getElementById('btnProps');
    if (btnProps) btnProps.onclick = () => {
      const willOpen = propsPanel && !propsPanel.classList.contains('open');
      if (propsPanel) propsPanel.classList.toggle('open', willOpen);
      btnProps.classList.toggle('active', willOpen);
      if (willOpen) this.updatePropsPanel();
    };
    const btnCloseProps = document.getElementById('btnCloseProps');
    if (btnCloseProps) btnCloseProps.onclick = () => {
      if (propsPanel) propsPanel.classList.remove('open');
      if (btnProps) btnProps.classList.remove('active');
    };
    document.querySelectorAll('.props-tab').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => this.openPropsTab(tabBtn.getAttribute('data-ptab')));
    });

    const onEl = (id, ev, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(ev, fn);
    };
    const targets = () => {
      const s = this.selectedNodes();
      return s.length ? s : (this.primaryNode() ? [this.primaryNode()] : []);
    };

    onEl('ppBgColor', 'input', (e) => { targets().forEach(n => { n.color = e.target.value; }); this.render(); });
    onEl('ppBgColor', 'change', () => this.saveState());
    onEl('ppTextColor', 'input', (e) => { targets().forEach(n => { n.textColor = e.target.value; }); this.render(); });
    onEl('ppTextColor', 'change', () => this.saveState());
    onEl('ppShape', 'change', (e) => { targets().forEach(n => { n.shape = e.target.value; }); this.saveState(); this.render(); });
    onEl('ppFontSize', 'input', (e) => { const v = parseInt(e.target.value, 10); targets().forEach(n => { n.fontSize = v; }); this.render(); });
    onEl('ppFontSize', 'change', () => this.saveState());
    const toggleProp = (prop) => {
      const t = targets();
      if (!t.length) return;
      const v = !t[0][prop];
      t.forEach(n => { n[prop] = v; });
      this.saveState();
      this.render();
    };
    onEl('ppBold', 'click', () => toggleProp('bold'));
    onEl('ppItalic', 'click', () => toggleProp('italic'));
    onEl('ppUnderline', 'click', () => toggleProp('underline'));

    const emojiRow = document.getElementById('ppEmojiRow');
    if (emojiRow) emojiRow.addEventListener('click', (e) => {
      const b = e.target.closest('[data-emoji]');
      if (!b) return;
      const node = this.primaryNode();
      if (!node) return;
      node.icon = b.getAttribute('data-emoji') || '';
      this.saveState();
      this.render();
    });

    onEl('ppImageBtn', 'click', () => {
      const inp = document.getElementById('nodeImageInput');
      if (inp) inp.click();
    });
    const nodeImageInput = document.getElementById('nodeImageInput');
    if (nodeImageInput) nodeImageInput.addEventListener('change', () => {
      const file = nodeImageInput.files && nodeImageInput.files[0];
      nodeImageInput.value = '';
      if (!file) return;
      const node = this.primaryNode();
      if (!node) return;
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const max = 480;
          const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.naturalWidth * scale));
          cv.height = Math.max(1, Math.round(img.naturalHeight * scale));
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          node.image = cv.toDataURL('image/jpeg', 0.82);
        } catch (err) {
          node.image = url;
          return;
        }
        this.saveState();
        this.recalculatePositions();
        this.render();
      };
      img.onerror = () => this.setPropsHint('Não consegui ler essa imagem.');
      img.src = url;
    });
    onEl('ppImageRemove', 'click', () => {
      const node = this.primaryNode();
      if (!node) return;
      delete node.image;
      this.saveState();
      this.recalculatePositions();
      this.render();
    });
    onEl('ppLinkInput', 'change', (e) => {
      const node = this.primaryNode();
      if (!node) return;
      node.link = e.target.value.trim();
      this.saveState();
      this.render();
    });
    onEl('ppNotes', 'change', (e) => {
      const node = this.primaryNode();
      if (!node) return;
      node.notes = e.target.value;
      this.saveState();
      this.render();
    });
    onEl('ppDone', 'change', (e) => { targets().forEach(n => { n.done = e.target.checked; }); this.saveState(); this.render(); });
    onEl('ppPriority', 'change', (e) => { const node = this.primaryNode(); if (node) { node.priority = e.target.value; this.saveState(); this.render(); } });
    onEl('ppDue', 'change', (e) => { const node = this.primaryNode(); if (node) { node.due = e.target.value; this.saveState(); this.render(); } });

    const addChecklistItem = () => {
      const input = document.getElementById('ppCheckInput');
      const node = this.primaryNode();
      if (!input || !node) return;
      const text = input.value.trim();
      if (!text) return;
      node.checklist = node.checklist || [];
      node.checklist.push({ text: text, done: false });
      input.value = '';
      this.saveState();
      this.recalculatePositions();
      this.render();
      input.focus();
    };
    onEl('ppCheckAdd', 'click', addChecklistItem);
    onEl('ppCheckInput', 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addChecklistItem(); } });

    onEl('ppChild', 'click', () => { const n = this.primaryNode(); this.addChildNode(n ? n.id : undefined); });
    onEl('ppSibling', 'click', () => { const n = this.primaryNode(); this.addSiblingNode(n ? n.id : undefined); });
    onEl('ppDuplicate', 'click', () => this.duplicateNode());
    onEl('ppCopy', 'click', () => this.copyNode());
    onEl('ppPaste', 'click', () => { const n = this.primaryNode(); this.pasteNode(n ? n.id : undefined); });
    onEl('ppDelete', 'click', () => {
      const ids = (this.selectedIds && this.selectedIds.size) ? [...this.selectedIds] : [this.selectedNodeId];
      this.deleteNodes(ids);
    });
    onEl('ppFloat', 'click', () => this.setFloating());
    onEl('ppRelate', 'click', () => this.toggleConnectMode());
    onEl('ppUp', 'click', () => { if (this.selectedNodeId) this.moveNodeOrder(this.selectedNodeId, -1); });
    onEl('ppDown', 'click', () => { if (this.selectedNodeId) this.moveNodeOrder(this.selectedNodeId, 1); });
    onEl('ppCollapse', 'click', () => this.toggleCollapse());
    onEl('ppRelationLabel', 'change', (e) => {
      const rel = (this.data.relations || []).find(r => r.id === this.selectedRelationId);
      if (!rel) return;
      rel.label = e.target.value;
      this.saveState();
      this.render();
    });
    onEl('ppRelationDelete', 'click', () => {
      this.data.relations = (this.data.relations || []).filter(r => r.id !== this.selectedRelationId);
      this.selectedRelationId = null;
      this.saveState();
      this.render();
    });

    // Aba Mapa
    document.querySelectorAll('#layoutSeg .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.data.layout = btn.getAttribute('data-layout');
        this.saveState();
        this.recalculatePositions();
        this.render();
      });
    });
    const bgSwatches = document.getElementById('ppBgSwatches');
    if (bgSwatches) bgSwatches.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bg]');
      if (!b) return;
      this.data.theme = this.data.theme || { bg: '#f8fafc', line: 'curve', dashed: false };
      this.data.theme.bg = b.getAttribute('data-bg');
      this.saveState();
      this.render();
    });
    onEl('ppLineStyle', 'change', (e) => {
      this.data.theme = this.data.theme || { bg: '#f8fafc', line: 'curve', dashed: false };
      this.data.theme.line = e.target.value;
      this.saveState();
      this.render();
    });
    onEl('ppDashed', 'change', (e) => {
      this.data.theme = this.data.theme || { bg: '#f8fafc', line: 'curve', dashed: false };
      this.data.theme.dashed = e.target.checked;
      this.saveState();
      this.render();
    });
    onEl('ppSearchBtn', 'click', () => this.searchNext());
    onEl('ppSearch', 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.searchNext(); } });
    onEl('ppSearch', 'input', () => { this.searchIndex = -1; });
    onEl('ppFitMap', 'click', () => this.fitView());
    onEl('ppPresentMap', 'click', () => this.startPresentation());
    document.querySelectorAll('[data-template]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.createMapFromTemplate(btn.getAttribute('data-template'), 'Geral');
        this.openPropsTab('map');
      });
    });

    // Biblioteca de mapas
    const btnMaps = document.getElementById('btnMaps');
    const mapsModal = document.getElementById('mapsModal');
    if (btnMaps) btnMaps.onclick = () => {
      this.renderMapsList();
      if (mapsModal) mapsModal.classList.remove('hidden');
    };
    const btnCloseMaps = document.getElementById('btnCloseMaps');
    if (btnCloseMaps) btnCloseMaps.onclick = () => { if (mapsModal) mapsModal.classList.add('hidden'); };
    const folderChips = document.getElementById('folderChips');
    if (folderChips) folderChips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-folder]');
      if (!chip) return;
      this.folderFilter = chip.getAttribute('data-folder');
      this.renderMapsList();
    });
    const mapsList = document.getElementById('mapsList');
    if (mapsList) mapsList.addEventListener('click', (e) => {
      const row = e.target.closest('.map-row');
      if (!row) return;
      const id = row.getAttribute('data-id');
      const btn = e.target.closest('[data-act]');
      if (btn) {
        e.stopPropagation();
        const act = btn.getAttribute('data-act');
        if (act === 'rename') this.renameMap(id);
        else if (act === 'duplicate') this.duplicateMap(id);
        else if (act === 'delete') this.deleteMap(id);
        return;
      }
      this.switchMap(id);
    });
    document.querySelectorAll('[data-newmap]').forEach(btn => {
      btn.addEventListener('click', () => {
        const folderInput = document.getElementById('newMapFolder');
        this.createMapFromTemplate(btn.getAttribute('data-newmap'), folderInput ? folderInput.value : '');
      });
    });

    // Apresentação
    const btnPresent = document.getElementById('btnPresent');
    if (btnPresent) btnPresent.onclick = () => this.startPresentation();
    onEl('btnPresentPrev', 'click', () => this.presentStep(-1));
    onEl('btnPresentNext', 'click', () => this.presentStep(1));
    onEl('btnPresentExit', 'click', () => this.exitPresentation());

    window.addEventListener('beforeunload', () => this.persistMaps());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.persistMaps();
    });

    /* ===== Rodada completa: alinhamento, fonte, etiquetas, áudio, anexo, mapa ===== */
    onEl('ppAlign', 'change', (e) => { targets().forEach(n => { n.align = e.target.value; }); this.saveState(); this.render(); });
    onEl('ppFontFamily', 'change', (e) => { targets().forEach(n => { n.fontFamily = e.target.value; }); this.saveState(); this.render(); });
    onEl('ppIconInput', 'change', (e) => {
      const node = this.primaryNode();
      if (!node) return;
      node.icon = e.target.value.trim().slice(0, 4);
      this.saveState();
      this.render();
    });
    onEl('ppTags', 'change', (e) => {
      const node = this.primaryNode();
      if (!node) return;
      node.tags = e.target.value.split(',').map(t => t.trim()).filter(Boolean).slice(0, 12);
      this.saveState();
      this.render();
    });
    onEl('ppProgress', 'input', (e) => {
      const v = parseInt(e.target.value, 10);
      targets().forEach(n => { n.progress = v; });
      const out = document.getElementById('ppProgressOut');
      if (out) out.textContent = v + '%';
      this.render();
    });
    onEl('ppProgress', 'change', () => this.saveState());
    onEl('ppBoundaryLabel', 'change', (e) => {
      const b = (this.data.boundaries || []).find(x => x.id === this.selectedBoundaryId);
      if (!b) return;
      b.label = e.target.value.trim();
      this.saveState();
      this.render();
    });
    onEl('ppBoundaryDelete', 'click', () => {
      this.data.boundaries = (this.data.boundaries || []).filter(b => b.id !== this.selectedBoundaryId);
      this.selectedBoundaryId = null;
      this.saveState();
      this.render();
    });
    onEl('ppPalette', 'change', (e) => {
      if (!e.target.value) {
        this.data.theme = this.data.theme || {};
        this.data.theme.paletteId = '';
        this.saveState();
        this.render();
        return;
      }
      this.applyPalette(e.target.value);
    });
    onEl('ppPattern', 'change', (e) => {
      this.data.theme = this.data.theme || {};
      this.data.theme.pattern = e.target.value;
      this.saveState();
      this.render();
    });
    onEl('ppFilterTag', 'input', (e) => {
      this.filter.tag = e.target.value;
      this.render();
    });
    onEl('ppFilterOpen', 'change', (e) => {
      this.filter.openOnly = e.target.checked;
      this.render();
    });
    onEl('ppReplaceBtn', 'click', () => this.replaceAllInMap());
    onEl('ppReadOnly', 'change', (e) => {
      this.data.readOnly = e.target.checked;
      this.saveState();
      this.render();
      this.setPropsHint(e.target.checked ? 'Modo somente leitura ligado.' : 'Edição liberada.');
    });
    onEl('ppVibrate', 'change', (e) => {
      try { localStorage.setItem('synapse:haptics', e.target.checked ? '1' : '0'); } catch (err) {}
      if (e.target.checked) this.vibrate(12);
    });
    onEl('ppSaveVersion', 'click', () => this.saveVersionSnapshot());
    onEl('ppRestoreVersion', 'click', () => this.restoreVersion());
    onEl('ppSaveTemplate', 'click', () => this.saveCurrentAsTemplate());
    const customBox = document.getElementById('customTemplates');
    if (customBox) customBox.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-custom-del]');
      if (delBtn) {
        e.stopPropagation();
        const id = delBtn.getAttribute('data-custom-del');
        try {
          const list = this.loadCustomTemplates().filter(t => t.id !== id);
          localStorage.setItem('synapse:custom-templates', JSON.stringify(list));
        } catch (err) {}
        this.renderCustomTemplates();
        return;
      }
      const tplBtn = e.target.closest('[data-custom-id]');
      if (!tplBtn) return;
      const tpl = this.loadCustomTemplates().find(t => t.id === tplBtn.getAttribute('data-custom-id'));
      if (!tpl) return;
      this.persistMaps();
      const entry = {
        id: 'map-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        folder: 'Geral',
        updatedAt: Date.now(),
        data: JSON.parse(JSON.stringify(this.normalizeData(tpl.data)))
      };
      this.maps.unshift(entry);
      this.activeMapId = entry.id;
      this.resetSessionForData(entry.data);
      this.setPropsHint('Mapa criado a partir do modelo "' + tpl.name + '".');
    });

    // Nota de voz
    let mediaRecorder = null;
    let audioChunks = [];
    onEl('ppAudioBtn', 'click', async () => {
      const node = this.primaryNode();
      if (!node) return;
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
        return;
      }
      if (!navigator.mediaDevices || !window.MediaRecorder) {
        this.setPropsHint('Gravação de áudio não suportada neste navegador.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioChunks = [];
        mediaRecorder = new MediaRecorder(stream);
        this._recording = true;
        const btn = document.getElementById('ppAudioBtn');
        if (btn) btn.innerHTML = '■ Parar gravação';
        mediaRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) audioChunks.push(ev.data); };
        mediaRecorder.onstop = () => {
          this._recording = false;
          try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
          const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
          mediaRecorder = null;
          const reader = new FileReader();
          reader.onload = () => {
            node.audio = reader.result;
            this.saveState();
            this.render();
          };
          reader.readAsDataURL(blob);
        };
        mediaRecorder.start();
        setTimeout(() => {
          if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
        }, 60000);
      } catch (err) {
        this._recording = false;
        this.setPropsHint('Permita o microfone para gravar a nota de voz.');
      }
    });
    onEl('ppAudioRemove', 'click', () => {
      const node = this.primaryNode();
      if (!node) return;
      delete node.audio;
      this.saveState();
      this.render();
    });

    // Anexo de arquivo
    onEl('ppAttachBtn', 'click', () => {
      const inp = document.getElementById('nodeFileInput');
      if (inp) inp.click();
    });
    const nodeFileInput = document.getElementById('nodeFileInput');
    if (nodeFileInput) nodeFileInput.addEventListener('change', () => {
      const file = nodeFileInput.files && nodeFileInput.files[0];
      nodeFileInput.value = '';
      if (!file) return;
      const node = this.primaryNode();
      if (!node) return;
      if (file.size > 2.5 * 1024 * 1024) {
        this.setPropsHint('Arquivo maior que 2,5 MB — anexe um menor.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        node.attachment = { name: file.name, data: reader.result };
        this.saveState();
        this.render();
      };
      reader.readAsDataURL(file);
    });
    onEl('ppAttachRemove', 'click', () => {
      const node = this.primaryNode();
      if (!node) return;
      delete node.attachment;
      this.saveState();
      this.render();
    });

    // Esboço (outline)
    const btnOutline = document.getElementById('btnOutline');
    if (btnOutline) btnOutline.onclick = () => this.toggleOutline();
    const btnCloseOutline = document.getElementById('btnCloseOutline');
    if (btnCloseOutline) btnCloseOutline.onclick = () => this.toggleOutline(false);
    const outlineList = document.getElementById('outlineList');
    if (outlineList) {
      outlineList.addEventListener('click', (e) => {
        const b = e.target.closest('[data-oact]');
        if (!b) return;
        const id = b.getAttribute('data-node-id');
        const act = b.getAttribute('data-oact');
        if (act === 'delete') {
          this.deleteNode(id);
          this.renderOutline();
          return;
        }
        if (act === 'child') this.addChildNode(id);
        else this.addSiblingNode(id);
        setTimeout(() => {
          const inp = outlineList.querySelector('[data-node-id="' + this.selectedNodeId + '"]');
          if (inp) { inp.focus(); if (inp.select) inp.select(); }
        }, 120);
      });
      outlineList.addEventListener('change', (e) => {
        const inp = e.target.closest('.outline-input');
        if (!inp) return;
        const n = this.findNode(inp.getAttribute('data-node-id'));
        if (!n) return;
        n.text = inp.value.trim();
        this.saveState();
      });
      outlineList.addEventListener('keydown', (e) => {
        const inp = e.target.closest('.outline-input');
        if (!inp || e.key !== 'Enter') return;
        e.preventDefault();
        const id = inp.getAttribute('data-node-id');
        if (e.shiftKey) this.addChildNode(id);
        else this.addSiblingNode(id);
        setTimeout(() => {
          const ni = outlineList.querySelector('[data-node-id="' + this.selectedNodeId + '"]');
          if (ni) { ni.focus(); if (ni.select) ni.select(); }
        }, 120);
      });
    }

    // IA (Google AI Studio)
    const btnAI = document.getElementById('btnAI');
    if (btnAI) btnAI.onclick = () => this.openAIModal('create');
    onEl('btnCloseAI', 'click', () => this.closeAIModal());
    onEl('btnAISaveKey', 'click', () => {
      this.syncAISettingsFromInputs();
      const st = document.getElementById('aiStatus');
      if (st) st.textContent = 'Chave salva neste aparelho.';
    });
    onEl('btnAIRemoveKey', 'click', () => {
      this.saveAISettings({});
      const k = document.getElementById('aiApiKeyInput');
      if (k) k.value = '';
      const st = document.getElementById('aiStatus');
      if (st) st.textContent = 'Chave removida deste aparelho.';
    });
    onEl('btnAITest', 'click', () => this.testAIConnection());
    onEl('btnAIFetchModels', 'click', () => this.fetchAIModels());
    onEl('btnAIGenerate', 'click', () => this.generateWithAI());

    // Botão voltar do Android/navegador: fecha o que está aberto antes de sair
    try { history.pushState({ synapse: true }, ''); } catch (e) {}
    window.addEventListener('popstate', () => {
      const repush = () => { try { history.pushState({ synapse: true }, ''); } catch (e) {} };
      if (this.editingNodeId) { this.finishNodeEditing(true); repush(); return; }
      if (this.connectMode) { this.toggleConnectMode(); repush(); return; }
      const aiModal = document.getElementById('aiModal');
      if (aiModal && !aiModal.classList.contains('hidden')) { this.closeAIModal(); repush(); return; }
      const mapsModal = document.getElementById('mapsModal');
      if (mapsModal && !mapsModal.classList.contains('hidden')) { mapsModal.classList.add('hidden'); repush(); return; }
      if (this.exportModal && !this.exportModal.classList.contains('hidden')) { this.exportModal.classList.add('hidden'); repush(); return; }
      if (this.outlineOpen) { this.toggleOutline(false); repush(); return; }
      if (document.body.classList.contains('presenting')) { this.exitPresentation(); repush(); return; }
      const propsPanelEl = document.getElementById('propsPanel');
      if (propsPanelEl && propsPanelEl.classList.contains('open')) {
        propsPanelEl.classList.remove('open');
        const bp = document.getElementById('btnProps');
        if (bp) bp.classList.remove('active');
        repush();
        return;
      }
      if (!/index\.html$/.test(location.pathname)) {
        location.href = 'index.html';
        return;
      }
      repush();
    });

    /* ===== Rodada completa: painel estendido, esboço, IA, voltar ===== */
        // Exportação
    const btnExport = document.getElementById('btnExport');
    const btnCloseExport = document.getElementById('btnCloseExport');
    btnExport.onclick = () => this.exportModal.classList.remove('hidden');
    btnCloseExport.onclick = () => this.exportModal.classList.add('hidden');

    document.getElementById('exportJSON').onclick = () => this.exportJSON();
    document.getElementById('exportSVG').onclick = () => this.exportSVG();
    document.getElementById('exportPNG').onclick = () => this.exportPNG();
    document.getElementById('exportMD').onclick = () => this.exportMarkdown();
    document.getElementById('exportOPML').onclick = () => this.exportOPML();
    document.getElementById('exportMM').onclick = () => this.exportMM();
    document.getElementById('exportHTML').onclick = () => this.exportHTML();
    document.getElementById('exportCSV').onclick = () => this.exportCSV();
    document.getElementById('exportShare').onclick = () => this.sharePNG();

    // Importação
    const btnImport = document.getElementById('btnImport');
    const fileInput = document.getElementById('fileInput');
    btnImport.onclick = () => fileInput.click();
    fileInput.onchange = (e) => {
      const file = e.target.files[0];
      if (file) this.importFile(file);
      e.target.value = '';
    };
  }

  // Exportar para JSON (Compatível para salvar e reabrir)
  exportJSON() {
    const jsonStr = JSON.stringify(this.data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.data.title || 'mapa-mental'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.exportModal.classList.add('hidden');
  }

  // Exportar para SVG Vetorial
  exportSVG() {
    const bbox = this.calculateBoundingBox();
    const padding = 60;
    const width = bbox.width + padding * 2;
    const height = bbox.height + padding * 2;
    const minX = bbox.minX - padding;
    const minY = bbox.minY - padding;

    let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">`;
    svgContent += `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#f8fafc"/>`;

    // Desenha linhas
    const paths = this.connectionsGroup.innerHTML;
    svgContent += `<g>${paths}</g>`;

    // Desenha nós
    const renderNodeSVG = (node) => {
      const rx = node.shape === 'pill' ? 20 : (node.shape === 'rounded' ? 8 : 0);
      const w = 140;
      const h = 40;
      svgContent += `
        <g transform="translate(${node.x - w / 2}, ${node.y - h / 2})">
          <rect width="${w}" height="${h}" rx="${rx}" fill="${node.color}" />
          <text x="${w / 2}" y="${h / 2 + 5}" fill="${node.textColor || '#fff'}" font-size="13" font-family="${this.esc(FONT_FAMILIES[node.fontFamily] || 'sans-serif')}" font-weight="600" text-anchor="middle">${this.esc((node.icon ? node.icon + ' ' : '') + (node.text || ''))}</text>
        </g>
      `;
      if (!node.collapsed && node.children) {
        node.children.forEach(c => renderNodeSVG(c));
      }
    };
    renderNodeSVG(this.data.root);
    (this.data.floating || []).forEach(f => renderNodeSVG(f));

    svgContent += `</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.data.title || 'mapa-mental'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    this.exportModal.classList.add('hidden');
  }

  // Exportar para PNG Alta Definição
  buildPNGCanvas() {
    const bbox = this.calculateBoundingBox();
    const padding = 80;
    const width = Math.max(800, bbox.width + padding * 2);
    const height = Math.max(600, bbox.height + padding * 2);
    const minX = bbox.minX - padding;
    const minY = bbox.minY - padding;

    const canvas = document.createElement('canvas');
    canvas.width = width * 2; // 2x Retina
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);

    // Fundo
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    ctx.translate(-minX, -minY);

    // Desenha galhos
    const drawBranches = (parent) => {
      if (parent.collapsed || !parent.children) return;
      parent.children.forEach(child => {
        ctx.beginPath();
        ctx.moveTo(parent.x, parent.y);
        const dx = child.x - parent.x;
        ctx.bezierCurveTo(parent.x + dx * 0.5, parent.y, parent.x + dx * 0.5, child.y, child.x, child.y);
        ctx.strokeStyle = child.color || '#4A90E2';
        ctx.lineWidth = 3;
        ctx.stroke();
        drawBranches(child);
      });
    };
    drawBranches(this.data.root);
    (this.data.floating || []).forEach(f => drawBranches(f));

    // Desenha nós
    const drawNodes = (node) => {
      const w = 140;
      const h = 38;
      const x = node.x - w / 2;
      const y = node.y - h / 2;
      const r = node.shape === 'pill' ? 19 : (node.shape === 'rounded' ? 8 : 2);

      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fillStyle = node.color || '#4A90E2';
      ctx.fill();

      ctx.fillStyle = node.textColor || '#ffffff';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((node.icon ? node.icon + ' ' : '') + (node.text || ''), node.x, node.y);

      if (!node.collapsed && node.children) {
        node.children.forEach(c => drawNodes(c));
      }
    };
    drawNodes(this.data.root);
    (this.data.floating || []).forEach(f => drawNodes(f));

    return canvas;
  }
  exportPNG() {
    const canvas = this.buildPNGCanvas();
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${this.data.title || 'mapa-mental'}.png`;
    a.click();
    this.exportModal.classList.add('hidden');
  }

  /* ===== Exportações em texto (Markdown, OPML, FreeMind, HTML, CSV) ===== */
  downloadText(filename, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    if (this.exportModal) this.exportModal.classList.add('hidden');
  }
  mapFileBase() {
    return (this.data.title || this.data.root.text || 'mapa-mental').trim() || 'mapa-mental';
  }
  buildMarkdown() {
    const lines = ['# ' + (this.mapFileBase()), ''];
    const walk = (node, depth) => {
      const indent = '  '.repeat(depth);
      let check = '';
      if (node.checklist && node.checklist.length) {
        check = ' — ' + node.checklist.map(c => (c.done ? '[x] ' : '[ ] ') + (c.text || '')).join(' · ');
      }
      lines.push(indent + '- ' + ((node.icon ? node.icon + ' ' : '') + (node.text || '(sem título)') + check));
      if (node.due) lines.push(indent + '  - 📅 ' + node.due);
      if (node.notes) lines.push(indent + '  > ' + String(node.notes).replace(/\n/g, ' '));
      (node.children || []).forEach(c => walk(c, depth + 1));
    };
    walk(this.data.root, 0);
    (this.data.floating || []).forEach((f, i) => {
      if (i === 0) lines.push('', '## Flutuantes');
      walk(f, 0);
    });
    return lines.join('\n') + '\n';
  }
  exportMarkdown() {
    const content = this.buildMarkdown();
    this.downloadText(this.mapFileBase() + '.md', content, 'text/markdown;charset=utf-8');
    return content;
  }
  buildOPML() {
    const nodeXml = (node, depth) => {
      const ind = '    '.repeat(depth);
      const text = this.esc(node.text || '');
      const kids = node.children || [];
      if (!kids.length) return ind + '<outline text="' + text + '" _text="' + text + '"/>\n';
      return ind + '<outline text="' + text + '" _text="' + text + '">\n' +
        kids.map(c => nodeXml(c, depth + 1)).join('') + ind + '</outline>\n';
    };
    let body = nodeXml(this.data.root, 2);
    (this.data.floating || []).forEach(f => { body += nodeXml(f, 2); });
    return '<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head>\n    <title>' +
      this.esc(this.mapFileBase()) + '</title>\n  </head>\n  <body>\n' + body + '  </body>\n</opml>\n';
  }
  exportOPML() {
    const content = this.buildOPML();
    this.downloadText(this.mapFileBase() + '.opml', content, 'text/x-opml;charset=utf-8');
    return content;
  }
  buildMM() {
    const nodeXml = (node, depth) => {
      const ind = '  '.repeat(depth);
      const text = this.esc(node.text || '');
      const kids = node.children || [];
      if (!kids.length) return ind + '<node TEXT="' + text + '"/>\n';
      return ind + '<node TEXT="' + text + '">\n' +
        kids.map(c => nodeXml(c, depth + 1)).join('') + ind + '</node>\n';
    };
    let body = nodeXml(this.data.root, 1);
    (this.data.floating || []).forEach(f => { body += nodeXml(f, 1); });
    return '<?xml version="1.0" encoding="UTF-8"?>\n<map version="1.0.1">\n' + body + '</map>\n';
  }
  exportMM() {
    const content = this.buildMM();
    this.downloadText(this.mapFileBase() + '.mm', content, 'text/xml;charset=utf-8');
    return content;
  }
  buildHTMLExport() {
    const li = (node) => {
      const kids = (node.children && node.children.length)
        ? '<ul>' + node.children.map(li).join('') + '</ul>' : '';
      const notes = node.notes ? '<br><em>' + this.esc(node.notes).replace(/\n/g, '<br>') + '</em>' : '';
      const icon = node.icon ? this.esc(node.icon) + ' ' : '';
      return '<li>' + icon + '<strong>' + this.esc(node.text || '(sem título)') + '</strong>' + notes + kids + '</li>';
    };
    let floatingHtml = '';
    if ((this.data.floating || []).length) {
      floatingHtml = '<h2>Flutuantes</h2><ul>' + this.data.floating.map(li).join('') + '</ul>';
    }
    return '<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n<meta charset="UTF-8">\n<title>' +
      this.esc(this.mapFileBase()) + '</title>\n<style>body{font-family:system-ui,sans-serif;margin:40px auto;max-width:760px;padding:0 20px;color:#1e293b}h1{font-size:26px}li{margin:6px 0;line-height:1.5}ul{margin:4px 0 8px 18px}</style>\n</head>\n<body>\n<h1>' +
      this.esc(this.mapFileBase()) + '</h1>\n<ul>' + li(this.data.root) + '</ul>\n' + floatingHtml + '\n</body>\n</html>\n';
  }
  exportHTML() {
    const content = this.buildHTMLExport();
    this.downloadText(this.mapFileBase() + '.html', content, 'text/html;charset=utf-8');
    return content;
  }
  buildCSV() {
    const escField = (v) => {
      const s = String(v == null ? '' : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const rows = [];
    const walk = (node, path) => {
      const p = [...path, node.text || ''];
      rows.push(p);
      (node.children || []).forEach(c => walk(c, p));
    };
    walk(this.data.root, []);
    (this.data.floating || []).forEach(f => walk(f, []));
    return rows.map(r => r.map(escField).join(',')).join('\n') + '\n';
  }
  exportCSV() {
    const content = this.buildCSV();
    this.downloadText(this.mapFileBase() + '.csv', content, 'text/csv;charset=utf-8');
    return content;
  }

  /* ===== Importação (JSON, FreeMind .mm, OPML, Markdown, CSV) ===== */
  importFile(file) {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = this.parseImportedText(String(event.target.result || ''), file.name || '');
        this.persistMaps();
        const entry = {
          id: 'map-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          folder: 'Geral',
          updatedAt: Date.now(),
          data: JSON.parse(JSON.stringify(data))
        };
        this.maps.unshift(entry);
        this.activeMapId = entry.id;
        this.resetSessionForData(entry.data);
        this.setPropsHint('Arquivo importado como novo mapa.');
      } catch (err) {
        alert('Não consegui importar esse arquivo. Use JSON, .mm, OPML, Markdown ou CSV de um app de mapas.');
      }
    };
    reader.readAsText(file);
  }
  parseImportedText(text, filename) {
    const trimmed = (text || '').trim();
    const ext = ((filename || '').split('.').pop() || '').toLowerCase();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      return this.normalizeData(JSON.parse(trimmed));
    }
    if (ext === 'csv') return this.parseCSVOutline(text, filename);
    if (trimmed.startsWith('<')) {
      const doc = new DOMParser().parseFromString(text, 'text/xml');
      if (doc.querySelector('parsererror')) throw new Error('XML inválido');
      let root = null;
      const outline = doc.querySelector('opml outline') || doc.querySelector('body outline');
      if (outline) root = this.xmlToNode(outline, '_text');
      if (!root) {
        const fm = doc.querySelector('map > node') || doc.querySelector('node');
        if (fm) root = this.xmlToNode(fm, 'TEXT');
      }
      if (!root) throw new Error('Nenhum nó encontrado no XML');
      const data = this.createBlankData();
      data.root = root;
      data.title = root.text || (filename || 'Mapa importado').replace(/\.[^.]+$/, '');
      return this.normalizeData(data);
    }
    return this.parseMarkdownOutline(text, filename);
  }
  xmlToNode(el, textAttr) {
    const text = el.getAttribute(textAttr) || el.getAttribute('text') || el.getAttribute('_text') || el.getAttribute('TEXT') || 'Nó';
    const node = this.makeTemplateNode(text, '#4361EE', 'rounded', []);
    [...el.children].forEach(child => {
      if (['node', 'outline'].indexOf(child.tagName.toLowerCase()) !== -1) {
        node.children.push(this.xmlToNode(child, textAttr));
      }
    });
    return node;
  }
  parseCSVLine(line) {
    const fields = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; }
          else quoted = false;
        } else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { fields.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    fields.push(cur.trim());
    return fields;
  }
  parseCSVOutline(text, filename) {
    const data = this.createBlankData();
    let rootNode = null;
    const findOrCreate = (parent, label) => {
      let found = (parent.children || []).find(c => c.text === label);
      if (!found) {
        found = this.makeTemplateNode(label, '#4361EE', 'rounded', []);
        parent.children.push(found);
      }
      return found;
    };
    String(text || '').split(/\r?\n/).forEach(line => {
      if (!line.trim()) return;
      const fields = this.parseCSVLine(line).filter((f, i, arr) => f !== '' || i < arr.length - 1);
      if (!fields.length) return;
      let current = null;
      fields.forEach(label => {
        if (!current) {
          if (!rootNode) rootNode = this.makeTemplateNode(label, '#4361EE', 'rounded', []);
          current = rootNode;
        } else {
          current = findOrCreate(current, label);
        }
      });
    });
    data.root = rootNode || this.makeTemplateNode('', '#4361EE', 'pill', []);
    data.title = data.root.text || (filename || '').replace(/\.[^.]+$/, '');
    return this.normalizeData(data);
  }
  parseMarkdownOutline(text, filename) {
    const data = this.createBlankData();
    let root = null;
    let lastNode = null;
    let rootFromHeading = false;
    const stack = [];
    const lines = String(text || '').split(/\r?\n/);
    lines.forEach(rawLine => {
      const line = rawLine.replace(/\s+$/, '');
      if (!line.trim()) return;
      const heading = line.match(/^(#{1,6})\s+(.*)/);
      const list = line.match(/^(\s*)[-*+]\s+(.*)/);
      let label;
      let level;
      if (heading) {
        level = heading[1].length;
        label = heading[2].trim();
      } else if (list) {
        level = 2 + Math.floor(list[1].replace(/\t/g, '  ').length / 2);
        label = list[2].trim().replace(/^\[[ xX]\]\s*/, '');
      } else if (!root) {
        level = 1;
        label = line.trim();
      } else {
        if (lastNode) lastNode.notes = ((lastNode.notes || '') + '\n' + line.trim()).trim();
        return;
      }
      label = label.replace(/[*_`]/g, '').trim() || 'Nó';
      if (!root) {
        root = this.makeTemplateNode(label, '#4361EE', 'pill', []);
        rootFromHeading = !!heading;
        stack.length = 0;
        stack.push({ node: root, level: 1 });
        lastNode = root;
        return;
      }
      if (rootFromHeading && list && label === root.text && root.children.length === 0) {
        stack.length = 0;
        stack.push({ node: root, level: 2 });
        lastNode = root;
        return;
      }
      const node = this.makeTemplateNode(label, '#4361EE', 'rounded', []);
      if (heading && level === 1) {
        root.children.push(node);
        stack.push({ node: node, level: 2 });
        lastNode = node;
        return;
      }
      while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
      const parent = stack[stack.length - 1].node;
      parent.children.push(node);
      stack.push({ node: node, level: level });
      lastNode = node;
    });
    data.root = root || this.makeTemplateNode('', '#4361EE', 'pill', []);
    data.title = data.root.text || (filename || '').replace(/\.[^.]+$/, '');
    return this.normalizeData(data);
  }

  // Bounding Box para enquadramento perfeito na exportação
  calculateBoundingBox() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    const traverse = (node) => {
      minX = Math.min(minX, node.x - 80);
      maxX = Math.max(maxX, node.x + 80);
      minY = Math.min(minY, node.y - 30);
      maxY = Math.max(maxY, node.y + 30);

      if (!node.collapsed && node.children) {
        node.children.forEach(c => traverse(c));
      }
    };

    traverse(this.data.root);
    (this.data.floating || []).forEach(f => traverse(f));
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }
}

// Inicializa a aplicação
window.addEventListener('DOMContentLoaded', () => {
  window.app = new MiMindApp();
});
