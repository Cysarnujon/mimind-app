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

---

## 🚀 Roadmap — profissionalização (fazer futuramente)

Ordem sugerida de prioridade. Nada disso está implementado ainda — é a fila do que fazer depois.

### Curto prazo (cara de app profissional, custo baixo)
- [ ] **Ícone próprio + tela de abertura (splash)** do Synapse Suite em todos os tamanhos (hoje usa o ícone padrão do Capacitor) e **identidade visual unificada** entre hub, mapa mental e Traço Livre (mesmas cores, raios e sombras).
- [ ] **Botão voltar do Android bem comportado**: fecha painel/menu/modal ou volta ao hub antes de sair do app (hoje o voltar fecha o app).
- [ ] **Aviso de nova versão**: ao abrir, checar a última Release e mostrar um aviso discreto de “atualização disponível” (sem bloquear o uso).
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
