# miMind Web 🧠✨

Uma aplicação web completa de mapas mentais inspirada na interface e experiência do aplicativo **miMind** (Play Store).

![miMind Web Preview](https://img.shields.io/badge/Status-Conclu%C3%ADdo-brightgreen)
![miMind License](https://img.shields.io/badge/License-MIT-blue)

---

## 🚀 Funcionalidades Principais (Estilo miMind)

- 🌿 **Layouts Inteligentes & Automáticos**: Ramificação balanceada e orgânica para a esquerda e direita com curvas Bézier suaves.
- 🎛️ **Atalhos Rápidos**:
  - `Tab`: Adiciona um nó filho.
  - `Enter`: Adiciona um nó irmão no mesmo nível.
  - `Duplo Clique`: Edita o texto do nó diretamente.
  - `Delete` / `Backspace`: Exclui o nó selecionado.
  - `Ctrl + Z` / `Ctrl + Y`: Desfazer e Refazer ilimitados.
- 🎨 **Estilização Visual**:
  - Paletas de cores inteligentes por nível de hierarquia.
  - Formatos personalizáveis: Cápsula (estilo padrão miMind), Arredondado, Retângulo e Círculo.
  - Seletor de cores customizadas para qualquer nó.
- 🔍 **Navegação Fluida no Canvas**:
  - Zoom suave via botão ou roda do mouse (`wheel`).
  - Panorâmica infinita (clique e arraste o fundo).
  - Nós totalmente arrastáveis e reposicionáveis individualmente.
  - Botão de centralização e Auto-Layout instantâneo.
- 📁 **Importação e Exportação**:
  - Exportação em **PNG de Alta Resolução** (ideal para apresentações).
  - Exportação em **Vetor SVG** (sem perda de qualidade).
  - Salvar / Abrir projetos em formato **JSON** para continuar editando quando quiser.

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
- Pinça de dois dedos para zoom no celular.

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
