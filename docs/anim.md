# GsAnimMaker

Editor de animações no estilo Minecraft que roda direto no navegador. Você monta a cena em 3D, anima com uma linha do tempo e exporta em **MP4, WebM ou GIF**.

**Usar online:** https://gswolf101.github.io/GsAnimMaker/

O GsAnimMaker usa o mesmo motor do [GsThumbMaker](https://github.com/gswolf101/GsThumbMaker), o editor de thumbs (https://gswolf101.github.io/GsThumbMaker/). Tudo o que existe lá existe aqui: jogadores com skin pelo nick, mobs, blocos, itens, texto, céus e efeitos de luz. A diferença é a **linha do tempo** e a exportação em vídeo.

---

## Sumário

- [Como abrir](#como-abrir)
- [Primeiros passos](#primeiros-passos)
- [A linha do tempo](#a-linha-do-tempo)
- [Animações prontas](#animações-prontas)
- [Animar a câmera](#animar-a-câmera)
- [Quadros-chave e curvas](#quadros-chave-e-curvas)
- [Exportar](#exportar)
- [Montar a cena](#montar-a-cena)
- [Salvar e abrir](#salvar-e-abrir)
- [No celular](#no-celular)
- [Atalhos](#atalhos)
- [Texturas e privacidade](#texturas-e-privacidade)
- [Para quem quer mexer no código](#para-quem-quer-mexer-no-código)

---

## Como abrir

Use o link acima. Para exportar em **MP4 ou WebM**, use o **Chrome ou o Edge atualizados**: o vídeo é montado pela API WebCodecs do navegador. O GIF funciona em qualquer navegador atual.

Também dá para baixar o repositório e abrir o `index.html` direto, sem servidor e sem instalação. Só precisa de internet na primeira vez, para o Three.js, as fontes e as texturas.

## Primeiros passos

O editor abre com uma cena pronta (céu, plataforma, o jogador, um bloco ? e o texto "MINHA ANIMAÇÃO"), mas **sem nenhum quadro-chave**: a animação começa vazia.

1. Selecione o jogador no palco e abra a aba **Animar** (primeiro ícone da esquerda) para aplicar uma ação pronta, ou mexa nele com o cursor em outro tempo.
2. Aperte **▶** (ou Espaço) para ver.
3. Clique na régua da linha do tempo, ou arraste o cursor vermelho, para ir a qualquer momento.
4. Clique em **Exportar vídeo** (no topo).

O ícone de pasta (**Arquivo**, no topo) guarda **Novo projeto**, **Abrir**, **Salvar** e **Salvar PNG do quadro**. Novo volta para a cena inicial, sem animação.

## A linha do tempo

Ela fica embaixo do palco. Os botões ficam em duas linhas, que cabem na tela do celular sem arrastar para o lado.

Linha de cima (tocar e tempo):

| Controle | O que faz |
| --- | --- |
| ⏮ ◀ ▶ ▶︎ | início, quadro anterior, tocar/pausar, próximo quadro |
| tempo | onde está o cursor (em segundos) |
| "de 5 s" | duração total da animação (até 120 s) |
| 24 / 30 / 60 fps | quadros por segundo do vídeo |
| Repetir | repetir ao tocar |

Linha de baixo (quadros-chave):

| Controle | O que faz |
| --- | --- |
| **◆ Marcar** | grava um quadro-chave do selecionado com tudo como está agora |
| **Tirar marca** | apaga o quadro-chave clicado (ou o do selecionado bem no cursor) |
| **Chegar até aqui** | como o movimento chega até esse quadro-chave: suave, linear, com elástico... |
| **● Marcar ao mexer** | ligado: mover, girar ou mudar a pose de algo já cria o quadro-chave sozinho. Desligado: dá para arrumar a cena sem criar quadros |
| **Visão livre se move no vídeo** | ligado: a visão livre também anima (veja abaixo; os objetos câmera animam sempre). Desligado: ela fica parada onde você deixou |

Embaixo ficam as linhas: uma para a visão livre e uma para cada camada (os objetos câmera também têm a sua). Cada **◆** é um quadro-chave.

**O jeito mais simples de animar:**

1. Ponha o cursor em **0 s** e deixe a cena como deve começar.
2. Leve o cursor para **2 s** e mova, gire ou mude a pose de alguém.
3. Pronto: com **● Marcar ao mexer** ligado, o editor cria sozinho um quadro-chave em 0 s (como estava) e outro em 2 s (como ficou). Entre os dois, o movimento é feito suave.

Isso vale para posição, rotação, tamanho, opacidade, cada junta da pose, ângulo do item na mão, e em texto e imagens também. Também anima o sol e o brilho do fundo.

## Animações prontas

Aba **Animar**. As ações começam **onde está o cursor**. A duração de cada uma pode ser mudada no campo ao lado (em segundos). Depois de aplicadas, viram quadros-chave normais, que dá para ajustar.

**Jogadores e mobs**

| Ação | O que faz |
| --- | --- |
| Andar / Correr | balança braços e pernas e anda para a frente, na direção em que o personagem olha |
| Pular | sobe e desce, com os braços abrindo |
| Acenar | levanta o braço direito e balança |
| Atacar | golpe com o braço direito, com giro do tronco |
| Dançar | braços alternando, corpo balançando e quicando |
| Comemorar | braços para cima e pulinhos |
| Olhar em volta | a cabeça vira para um lado e para o outro |
| Apontar | estica o braço para a frente e volta |
| Cair | tomba para trás e fica no chão |

Mobs de quatro patas (porco, vaca, lobo, cavalo…) andam e correm mexendo as patas em pares.

**Blocos, itens 3D e também personagens**

Girar, aparecer, sumir, quicar, flutuar, tremer e crescer.

**Texto, itens 2D, imagens e efeitos de luz**

Aparecer (com pulo), sumir, pulsar, tremer, entrar pela esquerda, entrar pela direita, cair de cima, girar e aparecer aos poucos.

Depois de andar ou girar, o personagem **continua de onde parou**: os quadros-chave que vinham depois acompanham o deslocamento.

## Animar a câmera

### Objeto câmera (igual ao Mine-imator)

Clique em **+ Câmera**, no canto de cima do palco. Uma câmera entra na cena **exatamente onde você está olhando**, e a visão passa a ser a dela (moldura amarela no palco). Olhando por ela:

| Comando | O que faz |
| --- | --- |
| **WASD** | anda para a frente, para trás e para os lados |
| **E** / **Q** ou **Shift** | sobe / desce |
| **arrastar** no vazio | olha em volta (vira e inclina) |
| **roda do mouse** | vai para a frente ou para trás, na direção em que ela olha |
| **Shift+arrastar** | move de lado |
| **celular**: dois dedos | abrir os dedos anda para a frente, arrastar move de lado |

Com **● Marcar ao mexer** ligado, cada lugar por onde você leva a câmera vira um quadro-chave no tempo do cursor. Ponha o cursor em 0 s, deixe a câmera no começo, vá para 3 s, ande com ela e aperte ▶.

- **Trocar de visão:** a lista no canto do palco (ou a tecla **V**) alterna entre a **visão livre** e cada câmera. Na visão livre, a câmera aparece como um modelo com uma pirâmide amarela mostrando o que ela enxerga. Dá para pegar, mover e girar como qualquer objeto.
- **Ajustes da câmera:** zoom da lente, posição, virar, inclinar e tombar, mais o botão "Trazer pra onde estou olhando".
- **Ações prontas** (aba Animar, com a câmera selecionada): avançar, recuar, virar para a esquerda ou para a direita, subir, zoom na lente e tremor.
- **No vídeo:** na exportação, "Filmar por" escolhe a câmera (já vem a que está no palco). O modelo da câmera nunca aparece no vídeo nem no PNG.
- Pode ter várias câmeras na cena, por exemplo uma geral e uma de perto.

### Visão livre

A visão de trabalho (a de quando não há câmera escolhida) **não anima** por padrão. Você pode girar e aproximar à vontade, e o vídeo sai do jeito que está na tela.

Para ela se mexer no vídeo, ligue **Visão livre se move no vídeo**. A partir daí:

- mover a visão (arrastar, roda do mouse, WASD) num tempo diferente de 0 grava quadros-chave na linha "Visão livre";
- as ações dela ficam na aba **Animar**: aproximar, afastar, girar em volta (¼ de volta), volta completa, subir olhando de cima e tremor.

Desligar a opção mantém os quadros-chave guardados, só que ignorados.

## Quadros-chave e curvas

- **Clique num ◆** para selecioná-lo. O cursor vai até ele e aparece a escolha da **curva**, que define como o movimento chega naquele ponto:

  | Curva | Uso |
  | --- | --- |
  | Suave | padrão: começa e termina devagar |
  | Linear | velocidade constante (bom para andar e girar sem parar) |
  | Rápido → devagar | entrada de texto, freada |
  | Devagar → rápido | queda, arrancada |
  | Com elástico | passa um pouco do ponto e volta (efeito "pop") |
  | Pulo (sem transição) | troca de uma vez, sem movimento |

- **Arraste um ◆** para mudar o tempo dele. Ele encaixa nos quadros do fps escolhido.
- **Del** (ou o botão de lixeira) apaga o ◆ selecionado.
- **Duplo clique** numa linha cria um ◆ ali, com tudo como está.
- Clicar no **nome da linha** seleciona a camada no palco.
- Desfazer (Ctrl+Z) também desfaz mudanças na animação.

## Exportar

**Exportar vídeo**, no topo:

| Formato | Para quê | Opções |
| --- | --- | --- |
| **MP4** (H.264) | celular, WhatsApp, CapCut, YouTube, TikTok, Reels | tamanho cheio ou metade |
| **WebM** (VP9) | navegador, YouTube, Discord | tamanho cheio ou metade |
| **GIF** | figurinhas, Discord, fóruns | 320, 480 ou 640 px de largura, com 10, 15 ou 20 quadros/s |

- O tamanho cheio é o do formato escolhido no topo: 1280×720, 1920×1080, 1080×1920 (Shorts) ou 1080×1080.
- O vídeo é desenhado **quadro a quadro**, então sai sem engasgos mesmo num computador lento. Só demora mais.
- Uma barra mostra o progresso, e dá para cancelar.
- **Salvar PNG do quadro** (no menu Arquivo, no topo) salva só a imagem do momento atual. Serve de thumb do próprio vídeo.
- O GIF usa uma paleta de 255 cores tirada da animação e só grava o que muda de um quadro para o outro, o que deixa o arquivo menor.

## Montar a cena

Os ícones da esquerda são iguais aos do GsThumbMaker. O [README dele](https://github.com/gswolf101/GsThumbMaker#o-que-dá-para-fazer) tem a lista completa:

- **Jogador:** skin pelo nick ou por arquivo, poses e item na mão.
- **Blocos:** encaixe ao arrastar, modo construir, plataformas, árvores e planícies.
- **Mobs:** 20 e poucos, com pose editável.
- **Itens:** em 3D ou 2D.
- **Texto e imagem:** estilos de thumb, contorno, brilho e sombra.
- **Luz:** efeitos 2D e clima da cena 3D.
- **Fundo:** céus prontos com sol, nuvens, chuva, neve e aurora.

**Editar pose:** selecione o personagem, clique em "Editar pose" (ou P) e **arraste o braço, a perna ou a cabeça**. Com **● Marcar ao mexer** ligado, cada pose vira um quadro-chave no tempo do cursor. É o jeito de fazer animações próprias, quadro a quadro.

## Salvar e abrir

- O projeto é salvo sozinho no navegador.
- **Salvar** baixa um `.anim.json` com a cena, a animação, as skins e as imagens. **Abrir** carrega esse arquivo.
- **Abrir também aceita projetos do GsThumbMaker** (`.thumb.json`): a thumb vira o começo de uma animação.

## No celular

**App para Android:** baixe o [GsAnimMaker.apk](https://github.com/gswolf101/GsAnimMaker/releases/latest) pelo celular, abra o arquivo e permita instalar apps de fontes desconhecidas. O app roda melhor que o navegador e salva os vídeos e GIFs em **Downloads/GsWolf**. Na primeira vez, precisa de internet para baixar as texturas. Para gerar o APK a partir do código, rode `android\build.ps1 -Version x.y.z` (precisa do Android SDK e do JDK).

Funciona, mas a linha do tempo fica apertada. No computador é bem mais confortável.

- A barra de controles rola para o lado e os painéis abrem como gaveta.
- Um dedo move, dois dedos dão zoom.
- Exportar no celular depende do navegador. O GIF funciona em todos. Se o navegador não gravar MP4 ou WebM, o site avisa.

## Atalhos

O botão **Ajuda** (barra da direita) ou a tecla **?** mostra esta lista dentro do editor. A linha de dica embaixo do palco muda conforme o que você está fazendo.

| Tecla | Ação |
| --- | --- |
| Espaço | tocar / pausar |
| K | marcar quadro-chave do selecionado (ou da câmera, sem seleção) |
| , e . | quadro anterior / próximo |
| Home / End | início / fim |
| Del | apagar o quadro-chave selecionado (sem ◆ selecionado, apaga a camada) |
| W A S D | andar com a câmera (E sobe, Q ou Shift desce) |
| V | trocar a visão: livre → Câmera 1 → Câmera 2 → … |
| G / R | mover / girar o selecionado |
| Setas | mover o selecionado |
| P | editar pose |
| B | construir (estruturas) |
| I / L | painel de ajustes / camadas |
| F | tela cheia |
| Ctrl+Z / Ctrl+Y | desfazer / refazer |
| Ctrl+D | duplicar (a cópia leva a animação junto) |
| Ctrl+S | salvar o projeto |
| Esc | voltar um passo / tirar a seleção |

## Texturas e privacidade

Na primeira visita, as texturas do Minecraft são baixadas no navegador de quem usa, a partir de um espelho público dos arquivos do jogo, o [InventivetalentDev/minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets). Elas ficam guardadas para as próximas visitas.

Também dá para abrir o `.jar` do seu próprio Minecraft na aba Blocos, Mobs ou Itens. **Nenhuma textura da Mojang fica neste repositório.**

Tudo roda no seu navegador: projetos, vídeos e GIFs são gerados e guardados aí, e nada é enviado para servidor nenhum. O site só busca na internet:

- o Three.js e as fontes;
- as texturas, no espelho citado acima;
- as skins pelo nick, em mc-heads.net ou minotar.net.

## Para quem quer mexer no código

A estrutura, o modelo da animação, os codificadores de vídeo, os atalhos de teste e a publicação estão em [docs/DESENVOLVIMENTO.md](anim-desenvolvimento.md).

---

Projeto independente, sem ligação com a Mojang ou a Microsoft. Minecraft é marca da Mojang Studios.
