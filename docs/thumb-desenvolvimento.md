# GsThumbMaker: desenvolvimento

Este documento é para quem quer entender ou alterar o código. O guia de uso está no [README](../README.md).

## Visão geral

- Site estático: HTML, CSS e JavaScript puro, **sem build e sem dependências instaladas**.
- O Three.js 0.149 vem por CDN (unpkg, com jsDelivr de reserva).
- Os scripts são **clássicos** (não ES modules), para o `index.html` abrir direto por `file://`.
- Toda a interface e os comentários estão em português.
- Publicação: cada push na branch `main` atualiza o GitHub Pages.

## Estrutura

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Layout: topo, trilhos de ícones, painéis laterais, palco (dois canvas) e ordem dos scripts |
| `css/style.css` | Tema escuro, layout em grid, versão de celular (`max-width: 820px` e `480px`) |
| `js/pixel.js` | `PX`: texturas desenhadas por código (reserva), lista de blocos (`BLOCKS`) e itens (`ITEMS`), carregamento das texturas reais (`loadMC`) e utilidades de canvas |
| `js/mobs.js` | `MOBS`: modelos dos mobs (caixas e UV no formato do jogo), partes posáveis e poses padrão |
| `js/mc-paths.js` | `MC_PATHS`: caminhos das texturas extras (mobs, armaduras) dentro do jar do jogo |
| `js/jar.js` | `JAR`: lê o `.jar` no navegador, baixa as texturas do espelho público e guarda tudo no IndexedDB |
| `js/scene3d.js` | `R3`: motor 3D (montagem dos modelos, pose, gizmo, seleção por raio, desenho com recorte) |
| `js/app.js` | Estado, compositor 2D, interação no palco, painéis, histórico, salvar/abrir/exportar |
| `js/mc-textures.js` | **Opcional e fora do git.** Texturas reais em data URL, geradas por `tools/gerar_texturas.ps1` |
| `tools/gerar_texturas.ps1` | Gera o `mc-textures.js` a partir dos jars do jogo (uso pessoal) |
| `img/` | Logo, favicon e skin padrão (`skin-padrao.png`, usada no site publicado) |

A ordem dos scripts importa: `mc-paths` → `mc-textures` (pode faltar) → `pixel` → `mobs` → `jar` → `scene3d` → `app`.

## Estado e camadas

Todo o documento fica no objeto `S` de `app.js`:

```js
S = {
  doc: { w, h },            // tamanho da imagem final
  cam: { theta, phi, dist, tx, ty, tz, fov },   // câmera orbital em volta de (tx, ty, tz)
  light: { ambient, sun, angle, height, ambColor, sunColor, rim, rimColor, rimSide },
  layers: [ ... ],          // de trás pra frente
  assets: { id: dataURL },  // skins e imagens enviadas
}
```

Cada camada tem `id`, `type`, `name`, `visible`, `opacity` e `fx` (contorno, brilho, sombra e ajustes). Os tipos:

| `type` | Campos principais |
| --- | --- |
| `backdrop` | `style` (céu, noite, cor, imagem…), cores, nuvens, sol, clima |
| `player` | `x y z rx ry rz scale`, `skin`, `slim`, `pose` (graus por parte), `held {r,l}`, `heldAngle`, `heldScale`, `heldTwist {r,l}` |
| `mob` | os mesmos do jogador + `mob` (id em `MOBS.D`) |
| `structure` | `x y z rx ry rz scale`, `blocks: [[x, y, z, tipo], ...]` |
| `item3d` | transformação 3D + `item` |
| `text`, `item`, `image`, `light` | camadas 2D em pixels do documento: `x y`, tamanho, `rot` |

As funções `mkPlayer`, `mkMob`, `mkStructure`, `mkText`… criam as camadas. Depois de mudar algo, chame `changed()` (ou `changed(true)` para também refazer os painéis).

## Desenho (compositor)

O desenho fica em `render()`, em `app.js`.

1. **Cache por camada.** Cada camada guarda a própria imagem pronta, já com os efeitos, e só redesenha quando a chave muda. A chave é o JSON da camada mais o tamanho e o contador `assetGen`. Mexer numa camada não refaz as outras.
2. **Escala da prévia (`RS`).** A prévia desenha na resolução que o palco realmente mostra, em degraus de 1/8 (mínimo 0.25). `SW()` e `SH()` dão o tamanho em pixels. **Exportar usa `RS = 1`.**
3. **Recorte.** Cada camada 3D desenha só o retângulo que ocupa na tela (`screenRect` + `fxMargin`). No WebGL isso é feito com scissor. Os efeitos também trabalham só nesse retângulo (`blit`).
4. **Camadas 3D.** Cada uma tem a própria cena no `R3`. As outras camadas 3D que cruzam com ela na tela entram **só na profundidade**. Assim um jogador fica atrás de um bloco, e cada um continua uma camada separada, com efeitos próprios.
5. **Efeitos.** `finish()` aplica ajustes, sombra, brilho e contorno sobre a silhueta da camada.

O `overlay` é um segundo canvas por cima. Ele mostra a seleção, o gizmo e as guias, e nunca entra na exportação.

## Motor 3D (`scene3d.js`)

- **Medidas:** 1 bloco = 1 unidade; 1 pixel de textura = 1/16.
- `buildPlayer` e `buildModel` (mobs) montam as caixas com UV no formato das texturas do jogo.
- `connectSkeleton` põe o pivô do tronco na cintura e prende cabeça e braços nele. Assim girar o tronco leva o resto junto.
- **Pose por arrasto (arcball):** `poseStart` guarda o estado inicial e `arcPose` transforma o movimento do mouse numa rotação da junta. O raio mínimo depende do tamanho da parte, para não ficar sensível demais perto da junta.
- **Item na mão** (`attachHeld`): sprite com espessura, preso no ponto de pega do item (`grip`). A lança usa `item/<material>_spear_in_hand` espelhada (`handGrip`).
- `pick`, `pickPart` e `screenBox` cuidam da seleção e das caixas na tela. `gizmo` desenha setas e anéis.

## Texturas

Ordem de prioridade na abertura:

1. `js/mc-textures.js`, se existir (versão local).
2. O que está guardado no IndexedDB (de um `.jar` aberto ou de um download anterior).
3. Download em segundo plano do espelho público ([InventivetalentDev/minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets) pelo jsDelivr, com raw.githubusercontent de reserva).

Detalhes:
- As versões ficam em `jar.js`: `NEW = '26.4'` para blocos e itens, e `OLD = '1.20.1'` para os mobs, cujo formato de textura o editor conhece.
- As texturas baixadas levam `__source = JAR.ONLINE_TAG`. **Mudar o número em `ONLINE_TAG` faz todo mundo baixar de novo**, o que é útil quando entram texturas novas.
- `PX.mcKeys()` mais `MC_PATHS` definem quais arquivos baixar. Para pôr um bloco ou item novo, inclua a textura nessas listas.

## Histórico, salvamento e formato do projeto

- **Desfazer:** `commit()` guarda um retrato JSON de `doc`, `light` e `layers` (até 80). `commitSoon()` agrupa mudanças seguidas.
- **Salvamento automático:** `localStorage['thumbmaker.v1']`, com as preferências em `thumbmaker.*`.
- **Arquivo `.thumb.json`:**

```json
{ "app": "thumbmaker", "version": 1, "doc": {}, "cam": {}, "light": {}, "layers": [], "assets": {} }
```

`assets` leva só as skins e imagens usadas. O GsAnimMaker também abre esse arquivo.

## Atalhos de teste na URL

Vão depois do `#` e podem ser combinados com `&`. Servem para abrir o editor direto num estado e conferir por print.

| Parâmetro | Efeito |
| --- | --- |
| `tab=blocks` / `panel=props` | abre a aba da esquerda / o painel da direita |
| `sel=N` (+ `build=1`) | seleciona a camada N (e liga o modo construir) |
| `gz=rot` | gizmo de girar |
| `sel=3&edit=rArm` | entra na edição de pose do selecionado, naquela parte |
| `mob=zombie,cow` / `item3d=shield` | adiciona mobs / itens 3D |
| `row=pig,cow&th=0.5` | fila só com esses mobs, para conferir modelos |
| `held=iron_spear` ou `held=l:iron_spear&twist=90` | item na mão (e giro do item) |
| `stack=stone,dirt` | empilha blocos sobre o bloco "?" |
| `light=rays` | adiciona um efeito de luz |
| `sky=aurora` | troca o fundo |
| `nat=oak,spruce,plains` | cena só com essas árvores (ou a planície), lado a lado |
| `plains=20` / `plat=10` | adiciona uma planície / plataforma por baixo da cena |
| `fmt=1080x1920` | muda o formato |
| `posedrag=rArm,-60,-120` | simula arrastar uma parte do corpo |
| `fly=wd,1200` | segura teclas da câmera (W e D) por 1,2 s |
| `perf=1` | mede o tempo de desenho, com e sem recorte |

## Como testar

O projeto não tem testes automatizados: a conferência é visual, com prints do Edge sem janela.

```powershell
& "$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --user-data-dir="$env:TEMP\gs" `
  --use-angle=swiftshader --enable-unsafe-swiftshader --window-size=1400,900 `
  --virtual-time-budget=9000 --screenshot="$env:TEMP\print.png" "file:///CAMINHO/index.html#sky=aurora&tab=bg"
```

Cuidados:
- `--virtual-time-budget` congela `performance.now()`. Para medir tempo ou testar algo que depende do relógio (a câmera WASD), use `--timeout=30000` sem virtual time.
- O Edge sem janela não fica mais estreito que uns 500 px. Para ver a versão de celular, ponha o site num `<iframe>` de 390 px de largura.

## Publicar

```powershell
git add -A
git commit -m "Descrição da mudança"
git push origin main
gh api repos/gswolf101/GsThumbMaker/pages/builds/latest --jq .status   # espera dar "built"
```

## Regras do projeto

- **Nenhuma textura, som ou modelo da Mojang no repositório.** O `.gitignore` já deixa de fora o `js/mc-textures.js` e o `skin.png`.
- O site tem de continuar abrindo por `file://`: nada de `import`/`export` nem de `fetch` de arquivos locais.
- Textos para quem usa sempre em português.
