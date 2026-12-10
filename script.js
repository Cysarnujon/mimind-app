/**
 * miMind Web Core Engine
 * Inspirado na arquitetura e UX do aplicativo miMind (Android/Play Store)
 */

const MAPS_STORAGE_KEY = 'synapse-maps:v1';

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
    if (!id || id === this.data.root.id) return; // Não exclui raiz

    const parent = this.findParent(id);
    if (parent) {
      parent.children = parent.children.filter(c => c.id !== id);
      this.selectedNodeId = parent.id;
      this.selectedIds = new Set([parent.id]);
      this.data.relations = (this.data.relations || []).filter(r => r.from !== id && r.to !== id);
      this.selectedRelationId = null;
      this.saveState();
      this.recalculatePositions();
      this.render();
      return;
    }
    const fi = (this.data.floating || []).findIndex(f => f.id === id);
    if (fi >= 0) {
      this.data.floating.splice(fi, 1);
      this.data.relations = (this.data.relations || []).filter(r => r.from !== id && r.to !== id);
      this.selectedNodeId = this.data.root.id;
      this.selectedIds = new Set([this.data.root.id]);
      this.selectedRelationId = null;
      this.saveState();
      this.render();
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

    const renderNodeAndLinks = (node, isRoot = false) => {
      // Elemento DOM do Nó
      const nodeEl = document.createElement('div');
      nodeEl.className = `mind-node shape-${node.shape || 'rounded'} ${isRoot ? 'root-node' : ''} ${((this.selectedIds && this.selectedIds.has(node.id)) || this.selectedNodeId === node.id) ? 'selected' : ''} ${node.done ? 'is-done' : ''}`;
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
    path.setAttribute('stroke-width', Math.max(2, 4 - this.getNodeLevel(child) * 0.6));
    path.setAttribute('stroke-opacity', '0.85');
    if (this.data.theme && this.data.theme.dashed) path.setAttribute('stroke-dasharray', '8 6');

    this.connectionsGroup.appendChild(path);
  }

  // Edição de texto do nó com textarea sobre o nó (confiável no celular;
  // contentEditable não recebia foco/teclado de forma confiável na WebView)
  startEditing(nodeId) {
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
      theme: { bg: "#f8fafc", line: "curve", dashed: false },
      floating: [],
      relations: [],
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
    out.theme = Object.assign({ bg: "#f8fafc", line: "curve", dashed: false }, data.theme || {});
    if (['balanced', 'right', 'down'].indexOf(out.layout) === -1) out.layout = 'balanced';
    if (!Array.isArray(out.floating)) out.floating = [];
    if (!Array.isArray(out.relations)) out.relations = [];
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
    row.appendChild(contentEl);
    wrap.appendChild(row);

    const badges = [];
    if (node.priority && node.priority !== 'none') {
      const labels = { low: 'Baixa', medium: 'Média', high: 'Alta' };
      badges.push({ cls: 'priority-' + node.priority, label: '⚑ ' + (labels[node.priority] || node.priority) });
    }
    if (node.due) badges.push({ cls: 'due', label: '📅 ' + this.formatDue(node.due) });
    if (node.notes) badges.push({ cls: 'notes', label: '✎ notas' });
    if (node.link) badges.push({ cls: 'link', label: '🔗 link' });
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

  applyTheme() {
    if (!this.container) return;
    const t = this.data.theme || {};
    const bg = t.bg || '#f8fafc';
    const dark = ['#0f172a', '#1e293b', '#111827'].indexOf(bg) !== -1;
    this.container.style.backgroundColor = bg;
    this.container.style.backgroundImage = 'radial-gradient(circle, ' + (dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)') + ' 1px, transparent 1px)';
    this.container.style.backgroundSize = '24px 24px';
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
    const node = this.findNode(id);
    if (!node || !node.children || !node.children.length) return;
    node.collapsed = !node.collapsed;
    this.saveState();
    this.recalculatePositions();
    this.render();
  }
  setFloating(id = this.selectedNodeId) {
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
      changed = true;
    });
    if (!changed) return;
    this.selectSingle(lastParent ? lastParent.id : this.data.root.id);
    this.saveState();
    this.recalculatePositions();
    this.render();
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
    const steps = [];
    const walk = (n) => {
      steps.push(n);
      if (!n.collapsed) (n.children || []).forEach(walk);
    };
    walk(this.data.root);
    (this.data.floating || []).forEach(walk);
    if (!steps.length) return;
    this.presentSteps = steps;
    this.presentIndex = 0;
    document.body.classList.add('presenting');
    const bar = document.getElementById('presentBar');
    if (bar) bar.classList.remove('hidden');
    this.showPresentStep();
  }
  showPresentStep() {
    const node = this.presentSteps[this.presentIndex];
    if (!node) return;
    this.selectSingle(node.id);
    this.render();
    this.centerOnNode(node, 1.05);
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
  updatePropsPanel() {
    const panel = document.getElementById('propsPanel');
    if (!panel) return;
    const node = this.primaryNode();
    const empty = document.getElementById('propsEmpty');
    const body = document.getElementById('propsBody');
    if (empty) empty.style.display = node ? 'none' : '';
    if (body) body.style.display = node ? '' : 'none';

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
        if (!this.selectedIds.has(id)) this.selectSingle(id);
        else this.selectedNodeId = id;
        this.render();

        // Inicia arrastar nó (soltar em cima de outro nó reanexa como filho)
        this.draggingNode = this.findNode(id);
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
          <text x="${w / 2}" y="${h / 2 + 5}" fill="${node.textColor || '#fff'}" font-size="13" font-family="sans-serif" font-weight="600" text-anchor="middle">${this.esc((node.icon ? node.icon + ' ' : '') + (node.text || ''))}</text>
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
  exportPNG() {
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
