/**
 * miMind Web Core Engine
 * Inspirado na arquitetura e UX do aplicativo miMind (Android/Play Store)
 */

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

    // Estado da Árvore
    this.data = {
      title: "Meu Mapa Mental",
      root: {
        id: "root-1",
        text: "Ideia Principal",
        color: "#4361EE",
        textColor: "#ffffff",
        shape: "pill",
        x: 0,
        y: 0,
        collapsed: false,
        children: [
          {
            id: "node-2",
            text: "Planejamento",
            color: "#3b82f6",
            textColor: "#ffffff",
            shape: "rounded",
            x: 240,
            y: -100,
            collapsed: false,
            children: [
              { id: "node-2-1", text: "Metas e Prazos", color: "#60a5fa", textColor: "#ffffff", shape: "rounded", x: 440, y: -140, children: [] },
              { id: "node-2-2", text: "Recursos Necessários", color: "#60a5fa", textColor: "#ffffff", shape: "rounded", x: 440, y: -60, children: [] }
            ]
          },
          {
            id: "node-3",
            text: "Execução & Tarefas",
            color: "#10b981",
            textColor: "#ffffff",
            shape: "rounded",
            x: 240,
            y: 40,
            collapsed: false,
            children: [
              { id: "node-3-1", text: "Fase 1: Protótipo", color: "#34d399", textColor: "#ffffff", shape: "rounded", x: 440, y: 10, children: [] },
              { id: "node-3-2", text: "Fase 2: Validação", color: "#34d399", textColor: "#ffffff", shape: "rounded", x: 440, y: 70, children: [] }
            ]
          },
          {
            id: "node-4",
            text: "Revisão e Melhorias",
            color: "#f59e0b",
            textColor: "#ffffff",
            shape: "rounded",
            x: -240,
            y: -30,
            collapsed: false,
            children: [
              { id: "node-4-1", text: "Feedback de Usuários", color: "#fbbf24", textColor: "#1e293b", shape: "rounded", x: -440, y: -30, children: [] }
            ]
          }
        ]
      }
    };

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

    this.init();
  }

  init() {
    this.bindEvents();
    this.saveState();
    this.recalculatePositions(true);
    this.centerView();
    this.render();
  }

  // Salva no histórico para desfazer/refazer
  saveState() {
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }
    this.history.push(JSON.stringify(this.data));
    this.historyIndex++;
  }

  undo() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.data = JSON.parse(this.history[this.historyIndex]);
      this.render();
    }
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.data = JSON.parse(this.history[this.historyIndex]);
      this.render();
    }
  }

  // Localiza nó na árvore recursivamente
  findNode(id, current = this.data.root) {
    if (!current) return null;
    if (current.id === id) return current;
    if (current.children) {
      for (const child of current.children) {
        const found = this.findNode(id, child);
        if (found) return found;
      }
    }
    return null;
  }

  // Localiza pai do nó
  findParent(id, current = this.data.root) {
    if (!current || !current.children) return null;
    for (const child of current.children) {
      if (child.id === id) return current;
      const found = this.findParent(id, child);
      if (found) return found;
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

  // Exclui nó
  deleteNode(id = this.selectedNodeId) {
    if (!id || id === this.data.root.id) return; // Não exclui raiz

    const parent = this.findParent(id);
    if (parent) {
      parent.children = parent.children.filter(c => c.id !== id);
      this.selectedNodeId = parent.id;
      this.saveState();
      this.recalculatePositions();
      this.render();
    }
  }

  // Nível de profundidade do nó
  getNodeLevel(target, current = this.data.root, level = 0) {
    if (current.id === target.id) return level;
    if (current.children) {
      for (const child of current.children) {
        const res = this.getNodeLevel(target, child, level + 1);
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

    const layoutSubtree = (node, direction, depth) => {
      if (!node.children || node.children.length === 0 || node.collapsed) {
        node._height = 50;
        return node._height;
      }
      let totalH = 0;
      node.children.forEach(c => {
        totalH += layoutSubtree(c, direction, depth + 1);
      });
      node._height = Math.max(50, totalH);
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
  }

  // Renderiza tudo (nós + conexões miMind Bézier)
  render() {
    this.nodesLayer.innerHTML = '';
    this.connectionsGroup.innerHTML = '';

    const renderNodeAndLinks = (node, isRoot = false) => {
      // Elemento DOM do Nó
      const nodeEl = document.createElement('div');
      nodeEl.className = `mind-node shape-${node.shape || 'rounded'} ${isRoot ? 'root-node' : ''} ${this.selectedNodeId === node.id ? 'selected' : ''}`;
      nodeEl.style.backgroundColor = node.color || '#4A90E2';
      nodeEl.style.color = node.textColor || '#ffffff';
      nodeEl.dataset.id = node.id;

      // Posicionamento centralizado no nó
      nodeEl.style.transform = `translate(${node.x}px, ${node.y}px) translate(-50%, -50%)`;

      const contentEl = document.createElement('div');
      contentEl.className = 'node-content';
      contentEl.textContent = node.text;
      nodeEl.appendChild(contentEl);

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
  }

  // Desenha curva Bézier cúbica suave estilo miMind
  drawConnection(parent, child) {
    const pX = parent.x;
    const pY = parent.y;
    const cX = child.x;
    const cY = child.y;

    const dx = cX - pX;
    // Ponto de controle orgânico
    const cp1x = pX + dx * 0.5;
    const cp1y = pY;
    const cp2x = pX + dx * 0.5;
    const cp2y = cY;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const d = `M ${pX} ${pY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${cX} ${cY}`;

    path.setAttribute('d', d);
    path.setAttribute('class', 'branch-path');
    path.setAttribute('stroke', child.color || '#4A90E2');
    path.setAttribute('stroke-width', Math.max(2, 4 - this.getNodeLevel(child) * 0.6));
    path.setAttribute('stroke-opacity', '0.85');

    this.connectionsGroup.appendChild(path);
  }

  // Modo de edição de texto Inline
  startEditing(nodeId) {
    const nodeEl = this.nodesLayer.querySelector(`[data-id="${nodeId}"] .node-content`);
    const node = this.findNode(nodeId);
    if (!nodeEl || !node) return;

    nodeEl.contentEditable = true;
    nodeEl.focus();

    // Seleciona todo o texto
    const range = document.createRange();
    range.selectNodeContents(nodeEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);

    const finishEdit = () => {
      nodeEl.contentEditable = false;
      const text = nodeEl.textContent.trim();
      if (text) {
        node.text = text;
        this.saveState();
      } else {
        nodeEl.textContent = node.text;
      }
    };

    nodeEl.onblur = finishEdit;
    nodeEl.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        nodeEl.blur();
      }
    };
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

    // Panorâmica (Arrastar Canvas)
    this.container.addEventListener('mousedown', (e) => {
      // Se clicou em um nó
      const nodeEl = e.target.closest('.mind-node');
      if (nodeEl) {
        const id = nodeEl.dataset.id;
        this.selectedNodeId = id;
        this.render();

        // Inicia arrastar nó
        this.draggingNode = this.findNode(id);
        this.dragStartPos = { x: e.clientX, y: e.clientY };
        this.dragOffset = { x: this.draggingNode.x, y: this.draggingNode.y };
        return;
      }

      // Se clicou no fundo: Panorâmica
      this.isPanning = true;
      this.panStartX = e.clientX - this.panX;
      this.panStartY = e.clientY - this.panY;
      this.selectedNodeId = null;
      this.render();
      this.shapeMenu.classList.add('hidden');
    });

    window.addEventListener('mousemove', (e) => {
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

    window.addEventListener('mouseup', () => {
      if (this.draggingNode) {
        this.saveState();
        this.draggingNode = null;
      }
      this.isPanning = false;
    });

    // Duplo clique no nó para editar texto
    this.nodesLayer.addEventListener('dblclick', (e) => {
      const nodeEl = e.target.closest('.mind-node');
      if (nodeEl) {
        this.startEditing(nodeEl.dataset.id);
      }
    });

    // Atalhos de Teclado Profissionais (miMind)
    window.addEventListener('keydown', (e) => {
      // Ignora se estiver digitando em input ou contentEditable
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.isContentEditable) {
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

    // Mudar Cor do Nó
    const btnColorPicker = document.getElementById('btnColorPicker');
    btnColorPicker.onclick = () => this.nodeColorInput.click();
    this.nodeColorInput.oninput = (e) => {
      const node = this.findNode(this.selectedNodeId);
      if (node) {
        node.color = e.target.value;
        this.render();
      }
    };
    this.nodeColorInput.onchange = () => this.saveState();

    // Formato do Nó
    const btnShape = document.getElementById('btnShape');
    btnShape.onclick = (e) => {
      e.stopPropagation();
      const rect = btnShape.getBoundingClientRect();
      this.shapeMenu.style.left = `${rect.left}px`;
      this.shapeMenu.style.top = `${rect.bottom + 6}px`;
      this.shapeMenu.classList.toggle('hidden');
    };

    this.shapeMenu.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        const shape = btn.dataset.shape;
        const node = this.findNode(this.selectedNodeId);
        if (node) {
          node.shape = shape;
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

    // Exportação
    const btnExport = document.getElementById('btnExport');
    const btnCloseExport = document.getElementById('btnCloseExport');
    btnExport.onclick = () => this.exportModal.classList.remove('hidden');
    btnCloseExport.onclick = () => this.exportModal.classList.add('hidden');

    document.getElementById('exportJSON').onclick = () => this.exportJSON();
    document.getElementById('exportSVG').onclick = () => this.exportSVG();
    document.getElementById('exportPNG').onclick = () => this.exportPNG();

    // Importação
    const btnImport = document.getElementById('btnImport');
    const fileInput = document.getElementById('fileInput');
    btnImport.onclick = () => fileInput.click();
    fileInput.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            this.data = JSON.parse(event.target.result);
            titleInput.value = this.data.title || "Meu Mapa Mental";
            this.saveState();
            this.centerView();
            this.render();
          } catch (err) {
            alert("Arquivo JSON inválido!");
          }
        };
        reader.readAsText(file);
      }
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
          <text x="${w / 2}" y="${h / 2 + 5}" fill="${node.textColor || '#fff'}" font-size="13" font-family="sans-serif" font-weight="600" text-anchor="middle">${node.text}</text>
        </g>
      `;
      if (!node.collapsed && node.children) {
        node.children.forEach(c => renderNodeSVG(c));
      }
    };
    renderNodeSVG(this.data.root);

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
      ctx.fillText(node.text, node.x, node.y);

      if (!node.collapsed && node.children) {
        node.children.forEach(c => drawNodes(c));
      }
    };
    drawNodes(this.data.root);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${this.data.title || 'mapa-mental'}.png`;
    a.click();
    this.exportModal.classList.add('hidden');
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
    return { minX, minY, width: maxX - minX, height: maxY - minY };
  }
}

// Inicializa a aplicação
window.addEventListener('DOMContentLoaded', () => {
  window.app = new MiMindApp();
});
