/* Traço Livre — IA (Google AI Studio / Gemini).
   A chave fica salva só neste aparelho (localStorage), nunca no código.
   Gera diagramas a partir de descrição e pode enviar o desenho para um nó do mapa mental. */
(function () {
  'use strict';

  var KEY = 'synapse:ai-settings';

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
  }
  function saveSettings(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s || {})); } catch (e) {}
  }
  function syncFromInputs() {
    var k = document.getElementById('aiApiKeyInput');
    var m = document.getElementById('aiModelSel');
    var s = { apiKey: k ? k.value.trim() : '', model: m ? m.value : 'gemini-2.5-flash' };
    saveSettings(s);
    return s;
  }
  function setStatus(msg) {
    var st = document.getElementById('aiStatus');
    if (st) st.textContent = msg;
  }
  function openModal() {
    var s = loadSettings();
    var k = document.getElementById('aiApiKeyInput');
    var m = document.getElementById('aiModelSel');
    if (k) k.value = s.apiKey || '';
    if (m) m.value = s.model || 'gemini-2.5-flash';
    loadCachedModels();
    if (m && s.model) m.value = s.model;
    var modal = document.getElementById('aiModal');
    if (modal) modal.classList.add('open');
  }
  function closeModal() {
    var modal = document.getElementById('aiModal');
    if (modal) modal.classList.remove('open');
  }
  function callGemini(userPrompt, systemInstruction) {
    var s = loadSettings();
    var key = (s.apiKey || '').trim();
    if (!key) return Promise.reject(new Error('Adicione sua chave da API do Google AI Studio acima (botão Salvar chave).'));
    var model = s.model || 'gemini-2.5-flash';
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json' }
      })
    }).then(function (resp) {
      return resp.json().catch(function () { return null; }).then(function (data) {
        if (!resp.ok) {
          var msg = (data && data.error && data.error.message) || ('HTTP ' + resp.status);
          throw new Error('O Google recusou: ' + msg);
        }
        var parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        var text = parts.map(function (p) { return p.text || ''; }).join('');
        if (!text) throw new Error('A IA respondeu vazia. Tente de novo.');
        return text;
      });
    });
  }
  function parseAIJSON(text) {
    var t = String(text || '').trim().replace(/```(json)?/gi, '').trim();
    var start = t.search(/[\[{]/);
    var end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (start >= 0 && end > start) t = t.slice(start, end + 1);
    return JSON.parse(t);
  }
  function validColor(c, allowTransparent) {
    if (allowTransparent && c === 'transparent') return c;
    return (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? c : null;
  }
  function num(v, fallback, min, max) {
    var n = parseFloat(v);
    if (!isFinite(n)) n = fallback;
    return Math.min(max, Math.max(min, n));
  }

  function generateDiagram() {
    var promptEl = document.getElementById('aiPromptInput');
    var actionEl = document.getElementById('aiActionSel');
    var btn = document.getElementById('btnAIGenerate');
    var prompt = promptEl ? promptEl.value.trim() : '';
    if (!prompt) { setStatus('Descreva o desenho primeiro.'); return; }
    syncFromInputs();
    var system = 'Você cria diagramas simples para um quadro de desenho. Responda SOMENTE JSON válido, sem markdown, no formato ' +
      '{"elements":[{"type":"rect|ellipse|diamond|triangle|star|text|arrow","text":"...","x":0,"y":0,"w":180,"h":90,"fill":"#d0ebff","stroke":"#1971c2","from":0,"to":1}]}. ' +
      'Coordenadas x/y são o centro de cada forma numa área aproximada de -500..500 (largura) e -330..330 (altura). Use no máximo 12 elementos, textos curtos em português, cores hexadecimais suaves. Setas usam from/to com os índices das formas (base 0).';
    if (btn) { btn.disabled = true; btn.textContent = 'Gerando...'; }
    setStatus('Enviando ao Google AI Studio...');
    callGemini('Desenhe:\n' + prompt, system).then(function (raw) {
      var json = parseAIJSON(raw);
      var specs = Array.isArray(json.elements) ? json.elements : (Array.isArray(json) ? json : []);
      if (!specs.length) throw new Error('A IA não devolveu elementos desta vez.');
      var action = actionEl ? actionEl.value : 'new';
      if (action === 'new') {
        var nb = newBoard('Desenho IA');
        activateBoard(nb, false);
        camera = { x: viewW / 2, y: viewH / 2, zoom: 1 };
        nb.camera = { x: camera.x, y: camera.y, zoom: 1 };
        syncBoardUI();
      }
      var center = centerWorld();
      var created = [];
      var byIndex = [];
      var pendingArrows = [];
      specs.slice(0, 24).forEach(function (spec, i) {
        var type = String(spec.type || '').toLowerCase();
        if (type === 'arrow' || type === 'line') { pendingArrows.push(spec); return; }
        if (['rect', 'ellipse', 'diamond', 'triangle', 'star', 'text'].indexOf(type) === -1) return;
        var cx = center.x + num(spec.x, 0, -600, 600);
        var cy = center.y + num(spec.y, 0, -400, 400);
        var el;
        if (type === 'text') {
          el = makeElement('text', cx, cy, 10, 10, {
            stroke: validColor(spec.stroke) || defaults.stroke,
            fill: 'transparent',
            roughness: 0,
            fontSize: num(spec.fontSize, 20, 10, 72)
          });
          el.text = String(spec.text || '').slice(0, 300);
          measureTextEl(el);
        } else {
          var w = num(spec.w, 180, 40, 520);
          var h = num(spec.h, 90, 36, 420);
          el = makeElement(type, cx - w / 2, cy - h / 2, w, h, {
            stroke: validColor(spec.stroke) || defaults.stroke,
            fill: validColor(spec.fill, true) || 'transparent',
            roughness: num(spec.roughness, 0.5, 0, 1.5)
          });
          if (spec.text) el.label = String(spec.text).slice(0, 120);
        }
        board.elements.push(el);
        created.push(el);
        byIndex[i] = el;
      });
      pendingArrows.forEach(function (spec) {
        var fromEl = byIndex[spec.from];
        var toEl = byIndex[spec.to];
        if (!fromEl || !toEl) return;
        var a = elCenter(fromEl);
        var b = elCenter(toEl);
        var arrowEl = makeElement('arrow', a.x, a.y, 10, 10, {
          stroke: validColor(spec.stroke) || defaults.stroke,
          fill: 'transparent'
        });
        arrowEl.points = [[0, 0], [0, 0]];
        board.elements.push(arrowEl);
        setLinePoint(arrowEl, 0, a);
        setLinePoint(arrowEl, 1, b);
        if (spec.text) arrowEl.label = String(spec.text).slice(0, 80);
        bindArrowEndpoints(arrowEl);
        created.push(arrowEl);
      });
      if (!created.length) throw new Error('Nenhum elemento válido veio da IA.');
      rehydrateImages(created);
      selectedIds = new Set(created.map(function (e) { return e.id; }));
      commitChange();
      onSelectionChanged();
      syncLayers();
      fitView(created, 100);
      setStatus('Desenho criado com IA (' + created.length + ' elementos).');
      setTimeout(closeModal, 800);
    }).catch(function (err) {
      setStatus('Não consegui gerar: ' + (err.message || err));
    }).finally(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Gerar com IA'; }
    });
  }

  function modelRank(id) {
    var prefs = ['gemini-3-flash', 'gemini-3-pro', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'];
    for (var i = 0; i < prefs.length; i++) {
      if (id === prefs[i] || id.indexOf(prefs[i]) === 0) return i;
    }
    return 50;
  }
  function populateModels(list, selected) {
    var sel = document.getElementById('aiModelSel');
    if (!sel) return;
    sel.innerHTML = '';
    list.forEach(function (m) {
      var o = document.createElement('option');
      o.value = m.id;
      o.textContent = (m.label && m.label !== m.id) ? (m.label + ' (' + m.id + ')') : m.id;
      sel.appendChild(o);
    });
    if (selected && !list.some(function (m) { return m.id === selected; })) {
      var o2 = document.createElement('option');
      o2.value = selected;
      o2.textContent = selected + ' (salvo)';
      sel.appendChild(o2);
    }
    sel.value = selected || 'gemini-2.5-flash';
  }
  function loadCachedModels() {
    try {
      var list = JSON.parse(localStorage.getItem('synapse:models') || '[]');
      if (list.length) populateModels(list, loadSettings().model);
    } catch (e) {}
  }
  function fetchModelList() {
    var keyEl = document.getElementById('aiApiKeyInput');
    var key = ((keyEl ? keyEl.value : '') || loadSettings().apiKey || '').trim();
    if (!key) { setStatus('Cole sua chave primeiro e toque em Buscar modelos.'); return; }
    setStatus('Buscando todos os modelos que a sua chave pode usar...');
    fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': key }
    }).then(function (resp) {
      return resp.json().catch(function () { return null; }).then(function (data) {
        if (!resp.ok) throw new Error(((data && data.error && data.error.message) || ('HTTP ' + resp.status)));
        var list = ((data && data.models) || [])
          .filter(function (m) { return m && (m.supportedGenerationMethods || []).indexOf('generateContent') !== -1; })
          .map(function (m) {
            return {
              id: String(m.name || '').replace(/^models\//, ''),
              label: String(m.displayName || m.name || '').replace(/^models\//, '')
            };
          })
          .filter(function (m) { return !!m.id; });
        list.sort(function (a, b) {
          var d = modelRank(a.id) - modelRank(b.id);
          return d !== 0 ? d : a.id.localeCompare(b.id);
        });
        if (!list.length) throw new Error('Nenhum modelo de chat retornou para esta chave.');
        try { localStorage.setItem('synapse:models', JSON.stringify(list)); } catch (e) {}
        var sel = document.getElementById('aiModelSel');
        populateModels(list, (sel ? sel.value : '') || loadSettings().model);
        setStatus(list.length + ' modelos encontrados para a sua chave. Escolha na lista de modelos.');
        toast(list.length + ' modelos carregados.');
      });
    }).catch(function (err) {
      setStatus('Não consegui listar: ' + (err.message || err));
    });
  }
  function testConnection() {
    syncFromInputs();
    setStatus('Testando conexão com o Google AI Studio...');
    callGemini('Responda apenas {"ok":true}', 'Responda somente com JSON válido.').then(function (raw) {
      parseAIJSON(raw);
      setStatus('Conexão funcionando. Sua chave está ativa.');
    }).catch(function (err) {
      setStatus('Não funcionou: ' + (err.message || err));
    });
  }

  function exportToMindmap() {
    var off = renderToCanvas(2, true);
    if (!off) { toast('Desenhe algo primeiro.'); return; }
    if (!off.toBlob) { toast('Não consegui gerar a imagem.'); return; }
    off.toBlob(function (blob) {
      if (!blob) return;
      var max = 640;
      var img = new Image();
      var url = URL.createObjectURL(blob);
      img.onload = function () {
        var scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.naturalWidth * scale));
        cv.height = Math.max(1, Math.round(img.naturalHeight * scale));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        var params = new URLSearchParams(location.search);
        var handoff = {
          dataUrl: cv.toDataURL('image/jpeg', 0.82),
          nodeId: params.get('node') || '',
          mapId: '',
          ts: Date.now()
        };
        try {
          var ret = JSON.parse(sessionStorage.getItem('synapse:draw-return') || '{}');
          handoff.nodeId = ret.nodeId || handoff.nodeId;
          handoff.mapId = ret.mapId || '';
        } catch (e) {}
        try { localStorage.setItem('synapse:handoff:image', JSON.stringify(handoff)); } catch (e) {
          toast('Imagem grande demais para enviar ao mapa.');
          return;
        }
        location.href = '../mindmap.html';
      };
      img.src = url;
    }, 'image/png');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var btnAI = document.getElementById('btnAI');
    if (btnAI) btnAI.addEventListener('click', openModal);
    var closeBtn = document.querySelector('#aiModal [data-close-modal]');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    var backdrop = document.getElementById('aiModal');
    if (backdrop) backdrop.addEventListener('pointerdown', function (e) { if (e.target === backdrop) closeModal(); });
    var saveBtn = document.getElementById('btnAISaveKey');
    if (saveBtn) saveBtn.addEventListener('click', function () {
      syncFromInputs();
      setStatus('Chave salva neste aparelho.');
    });
    var testBtn = document.getElementById('btnAITest');
    if (testBtn) testBtn.addEventListener('click', testConnection);
    var fetchModelsBtn = document.getElementById('btnAIFetchModels');
    if (fetchModelsBtn) fetchModelsBtn.addEventListener('click', fetchModelList);
    var removeBtn = document.getElementById('btnAIRemoveKey');
    if (removeBtn) removeBtn.addEventListener('click', function () {
      saveSettings({});
      var k = document.getElementById('aiApiKeyInput');
      if (k) k.value = '';
      setStatus('Chave removida deste aparelho.');
    });
    var genBtn = document.getElementById('btnAIGenerate');
    if (genBtn) genBtn.addEventListener('click', generateDiagram);
    var toMapBtn = document.getElementById('btnExportToMap');
    if (toMapBtn) {
      var params = new URLSearchParams(location.search);
      if (params.get('return') === 'mindmap') {
        toMapBtn.style.display = '';
        toMapBtn.addEventListener('click', exportToMindmap);
        setTimeout(function () { toast('Desenhe e toque em "Enviar para o mapa mental".'); }, 600);
      }
    }
  });
})();
