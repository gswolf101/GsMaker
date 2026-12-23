# GsThumbMaker

Editor de thumbnails no estilo Minecraft que roda direto no navegador. Você monta uma cena 3D com jogadores, mobs, blocos e itens, põe texto e efeitos de luz e exporta em PNG ou JPG.

**Usar online:** https://gswolf101.github.io/GsThumbMaker/

Para animar a mesma cena e exportar em vídeo, existe o projeto irmão: [GsAnimMaker](https://github.com/gswolf101/GsAnimMaker) (https://gswolf101.github.io/GsAnimMaker/).

---

## Sumário

- [Como abrir](#como-abrir)
- [Primeiros passos](#primeiros-passos)
- [O que dá para fazer](#o-que-dá-para-fazer)
- [Câmera e palco](#câmera-e-palco)
- [Editar pose](#editar-pose)
- [Salvar, abrir e exportar](#salvar-abrir-e-exportar)
- [No celular](#no-celular)
- [Texturas do Minecraft](#texturas-do-minecraft)
- [Atalhos](#atalhos)
- [Privacidade](#privacidade)
- [Para quem quer mexer no código](#para-quem-quer-mexer-no-código)

---

## Como abrir

Use o link acima, no computador ou no celular, em qualquer navegador atual (Chrome, Edge, Firefox ou Safari).

Também dá para baixar o repositório e abrir o `index.html` direto no navegador. Não precisa de servidor nem de instalação. Só precisa de internet na primeira vez, para carregar o Three.js, as fontes e as texturas.

## Primeiros passos

1. O editor abre com uma cena de exemplo: o jogador em cima de um bloco "?" e um texto.
2. **Clique em algo no palco** para selecionar. Uma barra aparece em cima do objeto, com Mover, Girar, Editar pose, Ajustes, Duplicar e Apagar.
3. **Arraste as setas** para mover e **os anéis** para girar.
4. **Arraste no vazio** para girar a câmera. A roda do mouse dá zoom.
5. Use os ícones da esquerda para adicionar mais coisas: Jogador, Blocos, Mobs, Itens, Texto, Imagem, Luz e Fundo.
6. Clique em **Exportar PNG** no topo. O JPG fica no menu **Arquivo** (ícone de pasta).

O projeto é salvo sozinho no navegador. Ao voltar, ele está como você deixou.

## O que dá para fazer

**Formatos**
- YouTube (1280×720), Full HD (1920×1080), Shorts/TikTok (1080×1920) e quadrado (1080×1080).
- O botão "Shorts" troca para o formato em pé e já ajusta a câmera.

**Jogadores**
- Skin pelo nick do Minecraft (precisa de internet) ou por arquivo PNG. Skins finas (Alex) são detectadas sozinhas.
- Poses prontas: em pé, segurando item, andando, correndo, acenando, apontando, comemorando, atacando, chocado, pensando, zumbi e sentado.
- Esqueleto ligado: girar o tronco leva junto a cabeça e os braços.
- **Item na mão** em cada braço, com ângulo, tamanho e "Virar item" separados por mão. A lança usa a textura própria de segurar.
- Efeito "levando dano" (vermelho).

**Mobs**
- Zumbi, husk, afogado, esqueleto, errante, esqueleto wither, creeper, enderman, aranha, aranha das cavernas, porco, vaca, ovelha, galinha, lobo, aldeão, golem de ferro, slime, blaze, piglin, piglin zumbi e cavalos (marrom, branco e preto).
- Todos com pose editável. Os que têm braços também seguram itens.

**Blocos e construções**
- Blocos de construção, minérios, madeiras, folhas, vidro, TNT, bloco "?" e outros.
- Os blocos **se encaixam** uns nos outros ao arrastar. Segurar Ctrl solta o encaixe.
- **Modo construir** (B): clique numa face para pôr bloco; com o botão direito (ou Alt + clique), tira.
- **Prontos:** plataformas 5×5, 10×10 e 20×20, árvores (carvalho, bétula, pinheiro e cerejeira) e planícies de 10×10, 15×15 e 20×20. As plataformas e as planícies entram por baixo da cena.

**Itens**
- Espadas, ferramentas, comida, minérios, poções, lança, maça, escudo e outros.
- Cada item pode entrar **em 3D na cena** ou **em 2D como figurinha**, com brilho de encantamento opcional.

**Texto e imagens**
- Estilos de thumb prontos: Amarelo YouTube, Branco forte, Pixel, Vermelho alerta e Verde bloco.
- Para cada texto: fonte, tamanho, cor ou degradê, contorno e rotação.
- Imagem do computador (rosto, print, logo) e formas prontas: seta, círculo, X e selo "NOVO".

**Efeitos**
- Em qualquer camada: contorno, brilho, sombra e ajustes (brilho, contraste, saturação e desfoque).
- **Efeitos de luz** que ficam por cima de tudo: brilho, raios de luz, holofote, reflexo de lente, luz lateral, brilhinhos e vinheta.
- **Clima da cena 3D:** dia, pôr do sol, noite, Nether, caverna, dramático e neon. O ajuste fino fica em Ajustes → "Luz da cena 3D": ambiente, sol, direção, altura e contraluz.

**Fundos**
- Céu, pôr do sol, amanhecer, noite, nublado, tempestade com raio, neve, aurora, embaixo d'água, Nether, End, cor sólida, degradê e imagem própria.
- Nos céus dá para mudar:
  - a posição, a altura e o tamanho do sol ou da lua;
  - a quantidade, o tamanho e a altura das nuvens;
  - o clima (chuva ou neve) e o brilho no horizonte;
  - as cores, em "Usar minhas cores".
- O botão "Sortear de novo" redistribui nuvens e estrelas.

**Camadas**
- Cada coisa é uma camada, com visibilidade, opacidade, ordem (▲▼), duplicar e apagar.

## Câmera e palco

- **Arrastar no vazio:** gira a câmera.
- **Shift + arrastar:** move a câmera para os lados.
- **Roda do mouse:** zoom. Com Alt ou Ctrl, muda o tamanho do selecionado.
- **W A S D:** anda com a câmera como no Minecraft. **Espaço** sobe, **Shift** desce e **Q/E** giram. Quanto mais longe a câmera está, mais rápido ela anda.
- **Câmera padrão** (no topo) volta ao enquadramento inicial.
- Em Ajustes, sem nada selecionado, ficam o zoom da lente (FOV), a distância e a luz da cena.

## Editar pose

1. Selecione um jogador ou mob e clique em **Editar pose** (ou dê duplo clique nele, ou aperte P).
2. **Pegue a parte do corpo e arraste:** braço, perna, cabeça ou tronco giram na junta, seguindo o mouse ou o dedo.
3. Para o ajuste fino, clique na parte e use os anéis ou os controles deslizantes do painel.
4. "Espelhar pose" troca os lados. Esc sai do modo.

## Salvar, abrir e exportar

- Novo, Abrir, Salvar e JPG ficam no menu **Arquivo** (ícone de pasta, no topo).
- **Salvar** baixa um arquivo `.thumb.json` com tudo, inclusive skins e imagens. **Abrir** carrega esse arquivo.
- **Novo** começa do zero.
- **Exportar PNG** sai sempre no tamanho cheio do formato, mesmo que a prévia na tela seja menor.
- **JPG** fica menor. O YouTube aceita thumbs de até 2 MB, e o site avisa quando o PNG passa disso.
- Desfazer e refazer: Ctrl+Z e Ctrl+Y, ou as setas ↶ ↷ do topo.

## No celular

**App para Android:** baixe o [GsThumbMaker.apk](https://github.com/gswolf101/GsThumbMaker/releases/latest) pelo celular, abra o arquivo e permita instalar apps de fontes desconhecidas. O app roda melhor que o navegador e salva as imagens em **Downloads/GsWolf**. Na primeira vez, precisa de internet para baixar as texturas. Para gerar o APK a partir do código, rode `android\build.ps1 -Version x.y.z` (precisa do Android SDK e do JDK).

- O palco fica em cima e a barra de ícones embaixo. Os painéis abrem como uma gaveta.
- **Um dedo** move o selecionado ou gira a câmera. **Dois dedos** dão zoom e movem a câmera.
- Em telas bem estreitas, os botões viram só ícones.

## Texturas do Minecraft

Na primeira visita, o site baixa sozinho as texturas do jogo, direto no navegador de quem usa. Elas vêm de um espelho público dos arquivos do Minecraft, o [InventivetalentDev/minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets), e ficam guardadas no navegador para as próximas visitas.

**Nenhuma textura da Mojang fica neste repositório.** Sem internet, o editor usa texturas desenhadas por código.

Também dá para usar as texturas do seu próprio jogo:

1. **No próprio site:** na aba Blocos, Mobs ou Itens, clique em "Abrir .jar do Minecraft…" e escolha o `.jar` da versão instalada (por exemplo `%APPDATA%\.minecraft\versions\1.21.4\1.21.4.jar`). As texturas são lidas no seu navegador, não são enviadas para lugar nenhum e ficam guardadas para a próxima visita. Dá para escolher dois jars juntos: um novo, que traz a maça e a lança, e o da 1.20.1, para os mobs.
2. **Gerando um arquivo** para uso offline: rode o script abaixo para criar `js/mc-textures.js`.

```powershell
.\tools\gerar_texturas.ps1 -Jar "caminho\para\versao.jar" -JarAntigo "caminho\para\1.20.1.jar" -Skin "caminho\para\sua-skin.png"
```

Esse arquivo contém texturas da Mojang e fica fora do repositório (`.gitignore`). Ele é só para uso pessoal.

## Atalhos

O botão **Ajuda** (barra da direita) ou a tecla **?** mostra esta lista dentro do editor. A linha de dica embaixo do palco muda conforme o que você está fazendo.

| Tecla | Ação |
| --- | --- |
| W A S D | andar com a câmera (como no Minecraft) |
| Espaço / Shift | subir / descer a câmera |
| Q / E | girar a câmera |
| G / R | mover / girar o selecionado |
| Setas | mover o selecionado (Shift: passo maior) |
| P | editar pose do jogador ou mob |
| B | construir (estruturas) |
| I / L | painel de ajustes / camadas |
| F | tela cheia |
| Ctrl+Z / Ctrl+Y | desfazer / refazer |
| Ctrl+D | duplicar |
| Ctrl+S | salvar o projeto |
| Del | apagar |
| Esc | voltar um passo / tirar a seleção |

## Privacidade

Tudo roda no seu navegador. Os projetos, as imagens e as texturas ficam guardados nele (localStorage e IndexedDB). O site só busca na internet:

- o Three.js e as fontes do Google;
- as texturas do jogo, do espelho público citado acima;
- as skins pelo nick, em mc-heads.net ou minotar.net, quando você digita um nick.

## Para quem quer mexer no código

A estrutura, o funcionamento interno, os atalhos de teste e a publicação estão em [docs/DESENVOLVIMENTO.md](thumb-desenvolvimento.md).

---

Projeto independente, sem ligação com a Mojang ou a Microsoft. Minecraft é marca da Mojang Studios.
