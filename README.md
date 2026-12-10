# miMind Web 🧠✨

Uma aplicação web completa de mapas mentais inspirada na interface e experiência do aplicativo **miMind** (Play Store).

![miMind Web Preview](https://img.shields.io/badge/Status-Conclu%C3%ADdo-brightgreen)
![miMind License](https://img.shields.io/badge/License-MIT-blue)

---

## 🚀 Funcionalidades Principais (Estilo miMind)

- 🌿 **Layouts Inteligentes & Automáticos**: equilibrado (dois lados), só direita e árvore para baixo, com curvas Bézier suaves e recálculo automático ao editar.
- 🎛️ **Atalhos Rápidos**:
  - `Tab`: Adiciona um nó filho.
  - `Enter`: Adiciona um nó irmão no mesmo nível.
  - `Duplo Clique`: Edita o texto do nó diretamente.
  - `Delete` / `Backspace`: Exclui o nó selecionado.
  - `Ctrl + Z` / `Ctrl + Y`: Desfazer e Refazer ilimitados.
- 🎨 **Estilização Visual**:
  - Paletas de cores inteligentes por nível de hierarquia.
  - Formatos personalizáveis: Cápsula (estilo padrão miMind), Arredondado, Retângulo, Elipse, Losango, Hexágono, Nuvem, Estrela, Coração, Círculo e Sublinhado.
  - Seletor de cores customizadas para qualquer nó.
- 🔍 **Navegação Fluida no Canvas**:
  - Zoom suave via botão, roda do mouse (`wheel`) ou **pinça de dois dedos** no celular.
  - Panorâmica infinita com **um dedo** (ou clique e arraste o fundo no PC).
  - Nós arrastáveis; soltar em cima de outro nó **reanexa** como filho.
  - Enquadrar mapa inteiro, centralizar e Auto-Layout instantâneo.
- 📁 **Importação e Exportação**:
  - Exportação em **PNG de Alta Resolução** (ideal para apresentações).
  - Exportação em **Vetor SVG** (sem perda de qualidade).
  - Salvar / Abrir projetos em formato **JSON** para continuar editando quando quiser.
  - Também: Markdown, OPML, FreeMind (.mm), HTML e CSV (importar/exportar).

---

## 🧩 Synapse Suite — ferramentas

A página inicial (`index.html`) é o hub das ferramentas:

- **MindPulse** (`mindmap.html`) — o mapa mental descrito acima.
- **Traço Livre** (`traco-livre/index.html`) — quadro de desenho infinito e original, sem nenhuma biblioteca: formas, desenho livre, setas, texto, imagens, camadas, vários quadros com salvamento automático e exportação PNG/SVG/JSON. Também dá para abrir pelo botão **Desenhar** no topo do mapa mental; o botão de casinha dentro do quadro volta ao hub.
- **FlowCraft** e **VisionCanvas** — em breve.

As ferramentas abrem **em branco**: o mapa mental começa só com o nó central vazio (duplo clique para escrever, `Tab` para o primeiro ramo) e o quadro de desenho começa sem nenhum desenho de exemplo.

### MindPulse completo (estilo miMind)
- **Vários mapas** salvos automaticamente no aparelho, organizados por **pastas**, com renomear/duplicar/excluir.
- **Layouts**: equilibrado (dois lados), só direita e árvore para baixo; **temas de fundo** (claro, papel, menta, grafite, noite) e linhas **curvas, retas ou em cotovelo**, tracejadas ou não.
- **Formatos de nó**: cápsula, arredondado, retângulo, elipse, losango, hexágono, nuvem, estrela, coração, círculo e sublinhado.
- **Nó rico**: cor de fundo e de texto, fonte (tamanho, negrito, itálico, sublinhado), **ícone/emoji**, **imagem anexada**, **link**, **notas**, **checklist** marcável, **concluído**, **prioridade** e **prazo**.
- **Conexões entre nós** (linhas tracejadas com rótulo), **nós flutuantes** arrastáveis, arrastar e soltar em cima de outro nó para **reanexar** como filho, **seleção múltipla** (Shift) para estilizar vários nós, duplicar/copiar/colar, reordenar e recolher/expandir ramos.
- **Buscar** qualquer texto no mapa, enquadrar tudo, **modo apresentação** passo a passo e **modelos** (blank, estudos, projeto, SWOT, tarefas).
- **Importar/exportar**: JSON, PNG, SVG, Markdown, OPML, FreeMind (.mm), HTML e CSV.
- Ao **tocar num nó**, uma **barra de ferramentas horizontal rolável** aparece junto a ele com as ações do nó (editar, filho, irmão, duplicar, copiar, colar, excluir, cor, texto, formato, estilo, flutuar, ligar, concluir, prioridade, notas, imagem, link, checklist, recolher, subir/descer e enquadrar). A edição do texto também abre por duplo clique/duplo toque, com caixa de texto sobre o nó.
- **Vista em esboço (outline)** editável sincronizada, **modo foco** (escurece o resto do mapa), **paletas de cor nomeadas** por ramo, **delimitador de grupo** + **nó-resumo**, **etiquetas + progresso** com filtro, **buscar e substituir**, layouts **linha do tempo, fishbone e matriz**, apresentação por ramo (slide = ramo inteiro), **nota de voz**, **anexo de arquivo**, **desenhar dentro do nó** (abre o Traço Livre e volta com a imagem), **histórico de versões** restaurável, **modelos próprios** salvos, alinhamento/família de fonte e **modo somente leitura**.
- **IA (Google AI Studio):** botão **IA** para colar sua chave (fica só no aparelho) e gerar mapa novo a partir de um tema/texto, expandir um nó ou resumir um ramo nas notas do nó.
- Pinça de dois dedos para zoom no celular; **um dedo** move o mapa.

---

## 🛠️ Como Executar Localmente

Não requer instalação de dependências pesadas! Basta abrir o arquivo `index.html` em qualquer navegador (é o hub do Synapse Suite):

```bash
# Ou inicie um servidor local se preferir
npx serve .
```

---

## 🌐 Publicação no GitHub Pages

Este repositório pode ser ativado diretamente no **GitHub Pages** nas configurações do repositório (`Settings > Pages > Branch: main`) para rodar online gratuitamente!

---

## 📱 APK Android (celular)

Cada push na `main` gera automaticamente um APK novo na aba **Releases** do repositório
(abaixo de **Actions** dá para acompanhar o build). Para instalar no celular:

1. Abra a última Release e baixe o **`SynapseSuite.apk`**.
2. Toque no arquivo baixado e, se o Android pedir, permita instalar de fontes desconhecidas.
3. Abra o app **Synapse Suite** — o hub com o mapa mental (MindPulse) e o quadro de desenho (Traço Livre), tudo offline.

> O APK é gerado com Capacitor a partir desta mesma pasta `www` (hub + mapa mental + `traco-livre/`).

---

## 🔍 Análise vs. referências — o que falta (XMind, MindMeister, SimpleMind, miMind, Excalidraw, tldraw)

Levantamento feito contra as páginas oficiais dos concorrentes. “Temos” abaixo é o que já está no app; o foco é o que **eles têm e nós ainda não**.

> **Atualização:** boa parte dos itens P0/P1 abaixo já foi implementada (vista em esboço, modo foco, paletas de cor, delimitador/resumo, layouts linha do tempo/fishbone/matriz, etiquetas/progresso/filtros, buscar-e-substituir, apresentação por ramo, áudio/anexo, desenhar dentro do nó, histórico de versões, modelos próprios, setas ligadas, molduras, notas adesivas, busca no quadro, guias inteligentes, laser, carimbos, recorte/espelhar e IA com chave do Google AI Studio). Colaboração em nuvem, vídeo/locais/tabelas-gráficos e embeds seguem no backlog.

### Já temos (não precisa refazer)
Mapa com vários arquivos/pastas e autosave, 3 layouts, 11 formatos, temas de fundo, linhas curva/reta/cotovelo/tracejada, relações com rótulo, nós flutuantes, reanexar ao arrastar, seleção múltipla, checklist, notas, imagem, link, prioridade/prazo, busca, enquadrar, apresentação passo a passo, modelos básicos, barra de ferramentas ao tocar no nó e importar/exportar JSON/PNG/SVG/MD/OPML/.mm/HTML/CSV. No Traço Livre: quadro infinito, formas, seta, texto dentro de formas, camadas, agrupar, alinhar/distribuir, efeito à mão, minimapa e quadros com autosave.

### Lacunas prioritárias — MindPulse (mapa mental)
- **P0 · Vista Outline (esboço) sincronizada** — XMind, MindMeister e SimpleMind alternam mapa ↔ outline com um toque. É a forma mais rápida de editar textos longos e estruturar o mapa no celular (hoje só dá pelo canvas). Edição inline na lista, volta ao mapa já reorganizado.
- **P0 · Modo foco/Zen** — SimpleMind (autofocus) e XMind (ZEN) escurecem/ocultam o resto e destacam o ramo selecionado e seu caminho até a raiz.
- **P0 · Temas de cor completos (paletas nomeadas)** — o XMind aplica esquemas inteiros (fundo + ramo + nós) num toque. Hoje só trocamos o fundo; falta aplicar paleta por ramo principal e salvar “meus temas”.
- **P0 · Boundary + Summary** (XMind) — caixa tracejada envolvendo um grupo de irmãos com título, e um nó-resumo ligado ao grupo. É o organizador visual que falta para resumir partes do mapa.
- **P1 · Mais estruturas** — Linha do tempo (datas na horizontal) e Fishbone (espinha de causa-efeito) reaproveitando a árvore; matriz 2×2 para o SWOT visual; layout por ramo (misturar estruturas no mesmo mapa, como o XMind).
- **P1 · Marcadores e etiquetas** — selos de progresso (%), risco, sentimento e etiquetas pesquisáveis com filtro (mostrar só nós com a etiqueta). Hoje temos prioridade/prazo/checklist, mas sem filtro.
- **P1 · Buscar e substituir + filtros** — a busca atual salta de nó em nó; falta substituir tudo e filtrar por etiqueta/marcador/concluído (SimpleMind filtra até por data “hoje”).
- **P1 · Pitch/apresentação de verdade** — slide por ramo principal com enquadramento automático do ramo inteiro, transições suaves e autoplay (XMind Pitch / MindMeister). Hoje avançamos nó a nó centralizando.
- **P1 · Áudio por nó** — gravar nota de voz (XMind, SimpleMind, miMind) com player inline; e **anexo de qualquer arquivo** com selo de clipe (hoje só imagem/link).
- **P1 · Desenhar dentro do nó (integração com o Traço Livre)** — botão “Desenhar” na barra do nó abre o quadro de desenho e volta com a imagem inserida no nó (o miMind tem ferramenta de desenho nos nós; aqui vira diferencial da suíte).
- **P2 · Tabelas e gráficos no nó, equações (LaTeX), locais no mapa, vídeo incorporado** — presentes no miMind/XMind; avaliar depois do P0/P1.
- **P2 · Histórico de versões restaurável** — MindMeister volta no tempo e restaura versões; hoje temos só desfazer/refazer da sessão.
- **P2 · Galeria de modelos maior com miniaturas** — XMind/MindMeister têm 100+; temos 5. Foco em poucos bons modelos com pré-visualização desenhada.
- **P2 · Colaboração, comentários e votos** (MindMeister/miMind) — exige servidor; só após nuvem/sync do roadmap.

### Lacunas prioritárias — Traço Livre (desenho)
- **P0 · Setas presas às formas (binding) + setas em cotovelo/curvas e pontas nos dois lados** — Excalidraw/tldraw: a seta acompanha a forma quando ela se move. Hoje as setas são soltas.
- **P0 · Edição de pontos de linha/seta** — duplo clique para adicionar/remover/mover pontos intermediários e curvar (hoje só as duas pontas).
- **P0 · Frames (molduras com título)** — agrupar áreas do quadro, exportar só o frame e usar como slides (Excalidraw/tldraw).
- **P1 · Buscar texto no quadro** (`Ctrl+F` salta e enquadra o resultado, como a busca do Excalidraw) e **guia inteligente** (encaixar centro/bordas de outras formas, não só grade).
- **P1 · Notas adesivas (sticky notes)**, **cortar imagem** (crop) e **virar elemento** (espelhar horizontal/vertical, hoje não existe).
- **P1 · Apanhar cor da tela (eyedropper), estilos copiar/colar, duplicar arrastando com Alt** — pequenos gestos que os editors profissionais têm e agilizam o desenho.
- **P1 · Laser pointer para apresentar** (rastro temporário) — barato de fazer e muito usado em apresentações/aulas.
- **P2 · Biblioteca de formas/stickers** (diagramas, setas decorativas) salvas pelo usuário, **embed de vídeo/link** e **comentários fixados** — tldraw/Excalidraw têm; colaboração ao vivo exigiria servidor.

### Experiência dentro do APK (o que mais pesa no celular)
- **P0 · Tirar o FontAwesome da CDN** — hub e mapa mental carregam ícones de `cdnjs`; **offline no APK os ícones somem** (e no celular os botões são só ícone!). Trocar por SVGs embutidos (como o Traço Livre já faz) ou empacotar a fonte localmente.
- **P0 · Áreas seguras (notch)** — respeitar `safe-area-inset` no topo/rodapé para nada ficar sob o recorte ou a barra de gestos do Android.
- **P1 · Feedback tátil** — vibração curta (`navigator.vibrate`) ao selecionar/concluir/excluir, com opção de desligar.
- **P1 · Compartilhar de verdade** — botão compartilhar usando a folha nativa do Android (Web Share API) para enviar PNG/JSON direto ao WhatsApp etc., além do download.
- **P1 · Teclado não cobre a edição** — ao editar nó/texto, reposicionar a caixa acima do teclado (`visualViewport`) e usar `inputmode` certo por campo (URL, data).
- **P1 · Manter a tela acesa na apresentação** (WakeLock) e **desfazer pela notificação** (“Excluído · Desfazer”) — padrão de app profissional no celular.
- **P2 · Ícone adaptável/splash** (já no roadmap), aviso de atualização (roadmap) e página “Sobre” com versão do app no hub.

### Layout — direção visual proposta
- **Identidade única “Synapse”**: hoje hub é escuro, mapa é claro e Traço é vidro escuro/claro. Unificar tokens (mesmas cores de destaque, raio de canto, sombras, espaçamentos de 8px, tipografia com escala: título 700, corpo 400) nas três telas. O acento violeta do Traço pode virar a cor da suíte inteira.
- **MindPulse**: tamanhos de nó por profundidade (raiz grande → folhas pequenas) e galhos com espessura afinando até a folha (estilo miMind clássico); sombras suaves em camadas; fundo com padrão escolhível (pontos/linhas/liso/imagem); **tema escuro do mapa escurecendo também cabeçalho/painéis** (hoje ficam brancos mesmo no fundo noite); transições animadas ao trocar de layout e ao expandir/recolher.
- **Hub recuperando a última sessão**: card “Continuar” fixo no topo com o último mapa/quadro (miniatura) antes da grade de ferramentas; cards com **prévia viva** (mini mapa animado / mini rascunho) em vez de só ícone.
- **Microinterações**: nó novo “estoura” com animação curta, barra do nó nasce com fade+subida, toasts com ação (Desfazer), botões com estado premido claro. Movimento curto (150–250ms), nada de animações longas.
- **Traço Livre**: aproveitar o visual em vidro atual (já é o mais próximo da identidade proposta) e ganhar **galeria de modelos de quadro** (fluxograma, SWOT, wireframe vazio) com miniaturas — sem colocar desenho de exemplo ao abrir.

### Referências consultadas
- miMind (Play Store): https://play.google.com/store/apps/details?id=com.cryptobees.mimind
- XMind: https://xmind.app/mindmapping
- MindMeister: https://www.mindmeister.com/content/features
- SimpleMind: https://simplemind.eu
- Excalidraw: https://github.com/excalidraw/excalidraw
- tldraw: https://github.com/tldraw/tldraw

## 🚀 Roadmap — profissionalização (fazer futuramente)

Ordem sugerida de prioridade. Nada disso está implementado ainda — é a fila do que fazer depois.

### Curto prazo (cara de app profissional, custo baixo)
- [ ] **Ícone próprio + tela de abertura (splash)** do Synapse Suite em todos os tamanhos (hoje usa o ícone padrão do Capacitor) e **identidade visual unificada** entre hub, mapa mental e Traço Livre (mesmas cores, raios e sombras).
- [x] **Botão voltar do Android bem comportado**: fecha painel/menu/modal ou volta ao hub antes de sair do app. *(feito)*
- [x] **Aviso de nova versão**: ao abrir, checar a última Release e mostrar um aviso discreto de “atualização disponível” (sem bloquear o uso). *(feito — banner no hub)*
- [ ] **Onboarding curtinho** na primeira abertura (3 dicas: tocar no nó abre a barra de ferramentas, 1 dedo move o mapa, 2 dedos = zoom) e **“continuar de onde parei”** no hub (último mapa/quadro aberto em destaque).
- [ ] **Acessibilidade**: alvos de toque com tamanho mínimo confortável, contraste conferido nos temas, fonte escalável e rótulos em todos os botões só-ícone.

### Médio prazo (publicar e confiar)
- [ ] **Assinatura para a Play Store**: gerar AAB com keystore guardada em segredo do GitHub (nunca no repositório), ficha da loja com screenshots em PT-BR e política de privacidade.
- [ ] **Backup com lembrete**: avisar periodicamente para exportar um backup (JSON) e botão de “diagnóstico” que baixa um resumo técnico quando algo falha — sem enviar dados a terceiros.
- [ ] **Qualidade contínua**: testes automatizados de tela (celular/desktop) rodando no CI antes de gerar o APK, teste em aparelhos reais (Samsung/Xiaomi/Android Go) e otimização de performance para mapas muito grandes (centenas de nós).

### Longo prazo (serviços — exigem servidor/conta)
- [ ] **Sincronização em nuvem opcional** (ex.: Google Drive) com arquivos criptografados no aparelho.
- [ ] **Colaboração em tempo real** em um mapa compartilhado.
- [ ] **IA opcional** para gerar/resumir mapas a partir de texto (serviço externo, pago e desligado por padrão).
- [ ] **Conteúdo avançado nos nós** estilo miMind: vídeo/áudio, locais no mapa, tabelas e gráficos.
- [ ] **Completar a suíte**: FlowCraft (fluxogramas) e VisionCanvas (moodboard), hoje cards “em breve” no hub.
