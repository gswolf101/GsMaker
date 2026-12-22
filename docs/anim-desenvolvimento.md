# GsAnimMaker: desenvolvimento

Este documento é para quem quer entender ou alterar o código. O guia de uso está no [README](../README.md).

## Visão geral

O GsAnimMaker começou como uma cópia do [GsThumbMaker](https://github.com/gswolf101/GsThumbMaker), com dois arquivos novos e ajustes no `app.js`:

- `js/anim.js`: linha do tempo, quadros-chave, ações prontas, reprodução e exportação.
- `js/encoders.js`: MP4, WebM e GIF gerados no navegador.

O motor 3D, as texturas, os mobs, o compositor e os painéis são os mesmos do ThumbMaker, explicados no [DESENVOLVIMENTO.md de lá](https://github.com/gswolf101/GsThumbMaker/blob/main/docs/DESENVOLVIMENTO.md). **Os dois repositórios são independentes:** uma correção em `pixel.js`, `scene3d.js`, `mobs.js` ou `jar.js` feita num não chega sozinha ao outro.

Continua sendo um site estático, sem build. Os scripts são clássicos para abrir por `file://`, e o Three.js vem por CDN.

## Estrutura

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Layout. O palco fica em `#stageArea` e a linha do tempo em `#timeline`, as duas dentro de `#stageWrap` |
| `js/encoders.js` | `ENC`: `video('mp4' \| 'webm', …)`, `gif(…)`, `canVideo(…)` |
| `js/anim.js` | `ANIM(api)`: devolve o módulo de animação, que recebe do `app.js` só o que precisa |
| `js/app.js` | O mesmo editor do ThumbMaker, mais a ligação com `ANIM` (veja abaixo) |
| `js/pixel.js`, `mobs.js`, `jar.js`, `mc-paths.js`, `scene3d.js` | Iguais aos do ThumbMaker |
| `css/style.css` | Inclui o estilo da linha do tempo (`.tl-*`), das ações (`.act*`) e da janela de exportação (`.modal`) |

Ordem dos scripts: `mc-paths` → `mc-textures` (opcional) → `pixel` → `mobs` → `jar` → `scene3d` → `encoders` → `anim` → `app`.

## Modelo da animação

Tudo fica em `S.anim`, que vai junto no desfazer e no arquivo do projeto:

```js
S.anim = {
  dur: 5, fps: 30,      // duração (s) e quadros por segundo
  t: 0,                 // tempo do cursor
  loop: true,
  rec: true,            // gravação automática das camadas
  camRec: false,        // a câmera anima?
  tracks: {
    '<id da camada>' | 'cam': {
      '<caminho>': [[tempo, valor, curva], ...],   // em ordem de tempo
    },
  },
}
```

- **Uma trilha por propriedade numérica.** O caminho é relativo ao objeto: `x`, `ry`, `scale`, `opacity`, `pose.rArm.0` (o grau X do braço direito), `heldAngle`, `size`, `rot`, `sunX`… Para a câmera: `theta phi dist tx ty tz fov`. A lista por tipo de camada está em `pathsOf()`.
- **A curva** de um quadro-chave vale para o trecho que **chega** nele: `suave`, `linear`, `saida`, `entrada`, `elastico` ou `constante` (objeto `EASE`).
- **Propriedade sem trilha não anima:** fica com o valor da camada. Assim, quem nunca foi animado pode ser editado livremente.

### Avaliar

`evaluate(t)` aplica o valor de cada trilha no tempo `t` direto nas camadas e na câmera (`S.layers`, `S.cam`). Depois disso o desenho normal do editor mostra aquele quadro: o motor de desenho não sabe nada de animação.

### Gravação automática

Ao fim de cada `evaluate`, os valores de tudo o que é animável ficam guardados em `lastEval`. No começo de todo `render()`, o `app.js` chama `AN.autoKey()`, que compara o estado atual com `lastEval`:

- **A propriedade já tem trilha:** grava ou atualiza o quadro-chave no tempo atual.
- **Não tem trilha e o tempo é maior que 0:** cria a trilha com dois quadros, o valor antigo em 0 s e o novo agora.
- **Não tem trilha e o tempo é 0:** só muda o valor da camada, sem criar trilha.

Isso só acontece com **● Marcar ao mexer** ligado (`rec`), ou, para a câmera, com `camRec`. Também não acontece durante a reprodução nem na exportação (`busy`).

Quem muda valores por fora (abrir projeto, desfazer, trocar formato) deve chamar `AN.resync()`, que limpa `lastEval` e reavalia. Senão a mudança vira quadro-chave.

### Ações prontas

As ações ficam nas listas `CHAR`, `OBJ3D`, `TWO_D` e `CAMERA`. Cada uma tem `id`, `name`, `dur`, `run(ctx)` e, se for o caso, `shift`.

`bake()` roda a ação, que **gera quadros-chave comuns** chamando `ctx.put(caminho, tempo, valor, curva)`. O valor de partida vem de `ctx.base(caminho)`, que é o valor no tempo de início. Depois `bake()`:

1. apaga os quadros dessas trilhas dentro do intervalo da ação;
2. insere os novos;
3. soma o deslocamento final nos quadros posteriores das trilhas listadas em `shift` (andar, correr, girar), para o personagem continuar de onde parou.

Para criar uma ação nova, basta acrescentar um objeto numa das listas. `actionsFor()` decide quem vê cada lista. Uma ação com `need: 'rArm'` só aparece para modelos que têm essa parte.

### Reprodução

`play()` usa `requestAnimationFrame` com o tempo real, sem encaixar no fps, para ficar fluido. Pausar volta a encaixar o cursor no quadro mais próximo.

## Exportação

O `app.js` entrega duas funções ao módulo:

- `renderAt(t, escala)` avalia o tempo, ajusta a escala de desenho (`RS`) e desenha. Devolve o canvas `#view`.
- `endRender()` volta a escala da prévia.

A exportação desenha **quadro a quadro**, em `t = i / fps`, independente do relógio. Por isso o vídeo sai certo mesmo se cada quadro demorar.

### MP4 e WebM (`ENC.video`)

- O codificador é o `VideoEncoder` do WebCodecs.
- Para MP4, tenta H.264 (`avc1.640033`, `640028`, `4d0028` e `42e01f`) com `avc: { format: 'avc' }`. Para WebM, tenta VP9 e VP8. Fica com o primeiro que o `isConfigSupported` aceitar.
- Há um quadro-chave a cada 2 s. Se a fila do codificador passar de 4 quadros, o laço espera.
- **Muxer MP4 próprio** (`muxMP4`): `ftyp` + `mdat` + `moov` sem fragmentos. Leva uma faixa de vídeo com `avcC` (vindo de `decoderConfig.description`), `stts` de duração fixa, `stss` com os quadros-chave, `stsz` e um único `stco`. Pressupõe que não há B-frames, o que vale para o codificador do Chrome e do Edge.
- **Muxer WebM próprio** (`muxWebM`): EBML com `Info`, `Tracks` e `Cluster`s de `SimpleBlock`s. Um cluster novo começa a cada quadro-chave. Não grava `Cues`.
- Largura e altura são arredondadas para números pares.

### GIF (`ENC.gif`)

1. **Paleta:** amostra até 12 quadros, monta um histograma de 5 bits por canal e faz corte de mediana até 255 cores. O índice 255 é reservado para a transparência.
2. **Cor mais próxima:** busca com cache por cor de 15 bits, com peso maior no verde.
3. **Quadros:** a partir do segundo, só entra o retângulo que mudou, e os pixels iguais ao quadro anterior ficam transparentes (disposal 1). Isso reduz bastante o tamanho.
4. **Compressão:** LZW com códigos de 9 a 12 bits e limpeza do dicionário ao chegar em 4096. O laço `NETSCAPE2.0` faz o GIF repetir.
5. **Tempo:** o atraso de cada quadro é distribuído em centésimos de segundo, para não acumular erro.

## Ligação com o `app.js`

Mudanças em relação ao ThumbMaker:

- `S.anim` entra no estado, no `snapshot()` do desfazer, no `projectJSON()` (`app: 'animmaker'`) e no `loadProject()`. `loadProject()` aceita `thumbmaker` e `animmaker`.
- O `AN` é criado logo depois do `R3.init` e recebe o objeto `api`: `S`, `h`, `toast`, `W`, `H`, `is3D`, `posableOf`, `canHold`, `selLayer`, `select`, `markDirty`, `renderNow`, `commit`, `commitSoon`, `refreshInspector`, `layerName`, `download`, `stamp`, `frameSize`, `renderAt` e `endRender`.
- `render()` chama `AN.autoKey()` antes de desenhar.
- `removeLayer` chama `AN.dropTracks`. `duplicate` chama `AN.copyTracks`.
- Teclado: `AN.handleKey` vem antes do resto. Por isso o Espaço não sobe mais a câmera: no WASD ela sobe com E e desce com Q.
- `fitStage()` mede `#stageArea`, que é o palco sem a linha do tempo.
- `defaultProject()` monta a cena inicial sem nenhum quadro-chave. `AN.runAction` e `AN.key` continuam exportados, para quem quiser montar uma cena animada por código.
- O menu Arquivo (`#btnFile` / `#fileMenu`) é `position: fixed`, porque a barra do topo rola na horizontal no celular e cortaria um menu absoluto.
- O salvamento automático usa `localStorage['animmaker.v1']`.

### Objeto câmera

Uma camada `type: 'camera'` tem `x, y, z, rx, ry, rz` (em graus, na ordem YXZ, com a lente apontando para -z) e `fov`. `is3D()` a inclui, então a seleção, o gizmo, o arrastar e o duplicar funcionam sem nada a mais. As trilhas dela são `x, y, z, rx, ry, rz, fov`, e as ações prontas ficam em `CAMOBJ`.

- **Visão atual:** `S.view` guarda o id da câmera por onde se olha, ou `null` para a visão livre (`S.cam`). Vai no projeto salvo, mas não no desfazer. `viewCam()` devolve a câmera válida. Na exportação vale `exportView`, que vem de "Filmar por".
- **Câmera no `render()`:** com `viewCam()`, o `render()` chama `R3.viewFrom(câmera)` em vez de `R3.updateCamera(S.cam)`.
- **Modelo escondido:** `camHidden(L)` esconde o modelo de todas as câmeras quando se olha por uma delas e durante a exportação (`hideCams`, ligado em `renderAt` e no PNG). Escondido, ele também não entra no clique.
- **O modelo:** `R3.buildCamera()` monta o corpo, os rolos, a lente e a pirâmide amarela. A pirâmide usa `LineSegments` com o `raycast` desligado. Ela é escalada em `applyTransform` pelo `fov` e pelo formato do vídeo.
- **Andar com a câmera:** olhando por ela, `camMove` / `camLook` mudam a camada em vez de `S.cam`. Isso vale para arrastar, roda, pinça e WASD. Por isso o `autoKey` grava os quadros-chave sozinho.
- **Câmera nova:** `addCamera()` cria a câmera com `R3.viewPose()`, a pose da visão de agora, e passa a olhar por ela. Ao voltar para a visão livre colada nela, `setView` recua a visão para mostrar a câmera.

## Atalhos de teste na URL

Valem todos os do ThumbMaker (`tab`, `sel`, `mob`, `sky`, `plat`…) e mais estes:

| Parâmetro | Efeito |
| --- | --- |
| `fresh=1` | ignora o projeto salvo e abre a cena inicial |
| `t=2.5` | põe o cursor em 2,5 s |
| `play=1` | começa tocando |
| `autokey=1` | simula arrastar o bloco "?" em 2 s e volta para 1 s (confere a gravação automática) |
| `exp=mp4` / `webm` / `gif` | exporta ao abrir e mostra o progresso e o tamanho no topo |
| `scale=0.5` | escala do vídeo nesse teste |
| `show=2.9` | mostra o resultado na tela; nos vídeos, pula para 2,9 s |
| `cam=1` | cria uma câmera e, em 2 s, leva ela 2 blocos para a frente, virada 30° para a direita |
| `view=free` | volta para a visão livre (com `cam=1`, seleciona a câmera) |

## Como testar

A conferência é visual, com prints do Edge sem janela. O jeito básico está no [documento do ThumbMaker](https://github.com/gswolf101/GsThumbMaker/blob/main/docs/DESENVOLVIMENTO.md#como-testar).

**A exportação precisa de cuidado extra:**

- **Tempo virtual** (`--virtual-time-budget`) **trava o WebCodecs**: o `isConfigSupported` nunca responde.
- **Sem tempo virtual**, o `--timeout` tira o print assim que a página termina de carregar, antes de a exportação acabar.

A solução é segurar o carregamento da página:

1. Sirva os arquivos por HTTP. Pode ser qualquer servidor local, até um `HttpListener` em PowerShell.
2. Abra uma página que tenha o editor num `<iframe>` e uma `<img>` apontando para um endereço que só responde depois de N segundos, servido por outro processo.
3. Rode o Edge com `--timeout` maior que esse tempo, sem tempo virtual, com `#fresh=1&exp=mp4&show=2.9` na URL do editor.

Com `swiftshader` (sem placa de vídeo), 150 quadros em 640×360 levam uns 45 s. Num computador comum é bem mais rápido.

## Publicar

```powershell
git add -A
git commit -m "Descrição da mudança"
git push origin main
gh api repos/gswolf101/GsAnimMaker/pages/builds/latest --jq .status   # espera dar "built"
```

## Regras do projeto

- **Nenhuma textura, som ou modelo da Mojang no repositório.** O `.gitignore` deixa de fora o `js/mc-textures.js` e o `skin.png`.
- O site tem de continuar abrindo por `file://`: nada de `import`/`export`.
- Textos para quem usa sempre em português.
