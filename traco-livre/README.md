# Traço Livre ✏️

> **No Synapse Suite (mimind-app):** esta ferramenta fica na pasta `traco-livre/` e abre pelo
> hub (`index.html` na raiz) ou pelo botão **Desenhar** do mapa mental. O botão de casinha no
> topo do quadro volta ao hub. O texto abaixo descreve o uso avulso dela.

Um quadro de desenho infinito, rápido e bonito — **100% original e sem nenhuma dependência**:
nada de bibliotecas, frameworks, CDNs ou fontes externas. É só HTML, CSS e JavaScript puro
escritos do zero neste repositório. Você é dono do código e pode usar, modificar e publicar
como quiser (licença MIT, veja [LICENSE](LICENSE)).

## Como abrir

- **Jeito mais simples:** dê dois cliques no arquivo `index.html`.
- **Com servidorzinho local (recomendado):** rode `node server.js` e abra
  <http://localhost:5173> no navegador. O `server.js` usa apenas a biblioteca padrão do
  Node — nenhuma instalação é necessária.

Não precisa de `npm install`, conta, internet ou chave de API. Funciona offline depois
da primeira abertura, inclusive no celular/tablet (toque, pinça para zoom).

## O que dá pra fazer

- **Quadro infinito** com pan (arrastar com a mão, `Espaço`, botão do meio/direito) e zoom
  (`Ctrl` + roda do mouse, pinça, botões `+`/`−`, `0` enquadra tudo, `1` volta a 100%).
- **Ferramentas:** selecionar/mover, mão, desenho livre, borracha, retângulo, elipse,
  losango, triângulo, estrela, linha, seta, texto, moldura com título, nota adesiva, apontador
  laser e inserção de imagens (botão ou arrastar o arquivo da imagem para dentro do quadro).
- **Texto onde quiser:** ferramenta de texto **ou duplo clique dentro de uma forma** para
  escrever dentro dela.
- **Estilo completo:** cores de traço e preenchimento (com cor personalizada), espessura,
  tracejado/pontilhado, **efeito tremido “à mão”**, cantos arredondados e opacidade.
- **Edição de verdade:** redimensionar pelas alças, girar, arrastar todas as pontas de
  linhas/setas (duplo clique no meio adiciona ponto, `Alt`+clique remove), setas **grudadas**
  nas formas que acompanham ao mover, espelhar (`Shift+H/V`), recortar imagem, busca no
  quadro (`Ctrl+F`), guias inteligentes de alinhamento, biblioteca de carimbos, copiar/colar
  estilo (`Ctrl+Alt+C/V`), duplicar arrastando com `Alt`, capturar cor (`Alt+Shift`+clique),
  seleção múltipla (Shift), mover vários juntos, alinhar e distribuir,
  agrupar/desagrupar (`Ctrl+G`), duplicar, copiar/colar, camadas com mostrar/ocultar,
  bloquear e reordenar, menu do botão direito e desfazer/refazer completos (`Ctrl+Z/Y`).
- **IA opcional (sua chave):** botão ✨ para usar a API do Google AI Studio (Gemini) — a chave
  fica salva só no aparelho — e gerar diagramas a partir de uma descrição, em quadro novo ou no atual.
- **Vários quadros:** crie quantos quiser, renomeie, troque o “papel” (branco, creme, menta,
  céu, grafite…), e tudo é **salvo automaticamente** no navegador (`localStorage`).
- **Exportar:** PNG em 1×/2×/3× (com ou sem fundo), SVG vetorial, copiar como imagem e
  arquivo próprio `.traco.json` para continuar editando depois (Menu → *Salvar desenho*).
- **Grade** visível/oculta, **ímã** que gruda os desenhos na grade, **minimapa** para navegar,
  tema claro/escuro da interface e atalhos de teclado completos (botão `?` no canto superior).

## Atalhos principais

| Tecla | Ação |
|---|---|
| `V` `H` `P` `E` `R` `O` `D` `L` `A` `T` `F` `N` `K` | Selecionar, Mão, Desenho livre, Borracha, Retângulo, Elipse, Losango, Linha, Seta, Texto, Moldura, Nota adesiva, Laser |
| `Ctrl+Z` / `Ctrl+Y` | Desfazer / Refazer |
| `Ctrl+C` `Ctrl+V` `Ctrl+X` `Ctrl+D` | Copiar, colar, recortar, duplicar |
| `Ctrl+G` / `Ctrl+Shift+G` | Agrupar / desagrupar |
| `Ctrl+S` | Salvar o desenho (.traco.json) |
| `Ctrl+F` | Buscar texto no quadro |
| `Ctrl+Alt+C` / `Ctrl+Alt+V` | Copiar / colar estilo do elemento |
| `Shift+H` / `Shift+V` | Virar horizontal / vertical |
| `Alt`+arrastar | Duplicar ao mover |
| `G` | Mostrar/ocultar grade |
| `Del` | Excluir seleção |
| Setas (+`Shift`) | Mover 1 px (10 px com Shift) |
| `Shift` ao desenhar | Forma perfeita / ângulo de 45° |
| `0` / `1` / `+` / `-` | Enquadrar tudo / 100% / zoom ± |

## Estrutura do projeto

```
index.html      interface (barras, painéis, janelas)
style.css       visual: tema claro/escuro, vidro, animações
server.js       servidor local opcional (zero dependências)
js/
  util.js       ajudantes gerais (geometria, download, cores…)
  model.js      elementos, quadros, histórico, salvamento, alinhamento
  render.js     desenho no canvas (efeito à mão, grade, alças, minimapa)
  interact.js   mouse/toque/teclado, gestos, editor de texto
  export.js     exportação PNG/SVG/JSON e importação
  ui.js         painéis de estilo/camadas/quadros, menus e janelas
  main.js       inicialização (os quadros começam em branco)
  ai.js         IA (Google AI Studio): gerar diagramas da descrição; enviar desenho ao mapa mental
```

## Privacidade

Tudo fica no seu navegador: nenhum dado sai da máquina, não há rastreador, login ou servidor.
Apagar o histórico do navegador apaga os quadros salvos — por isso existe o *Salvar desenho*
para guardar uma cópia em arquivo.

---

Feito do zero, sem copiar código de ninguém — só a ideia universal de “um quadro para desenhar
e organizar ideias”. Divirta-se! 🎨
