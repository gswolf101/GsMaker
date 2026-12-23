# GsMaker

Unificando minhas ferramentas de criação de thumbs, animações e skins relacionadas a Minecraft.

O GsThumbMaker, o GsAnimMaker e o GsSkinMaker em um site só, com uma tela inicial para escolher o editor.

- **GsThumbMaker** (`thumb/`): thumbnails em PNG ou JPG. [Guia](docs/thumb.md)
- **GsAnimMaker** (`anim/`): animações em MP4, WebM ou GIF. [Guia](docs/anim.md)
- **GsSkinMaker** (`skin/`): skins de 64×64 pintadas em 3D ou na textura, com isolamento de partes e faces. [Guia](docs/skin.md)

Para usar, abra o `index.html` ou publique a pasta no GitHub Pages.

## Pastas

| Pasta | Conteúdo |
| --- | --- |
| `js/` | código usado pelos editores (texturas, mobs, desenho, leitura do .jar, biblioteca de skins `skinlib.js` e shaders `fx.js`) |
| `thumb/`, `anim/`, `skin/` | o que é só de cada editor |
| `img/` | rosto, ícone e skin padrão |
| `android/` | gera um APK único com os dois: `.\android\build.ps1` |
| `tools/` | gera `js/mc-textures.js` a partir do jar do jogo |

Clicar na marca no topo de um editor volta para a tela inicial. Os projetos salvos no navegador usam as mesmas chaves de antes.

## Novidades

- **GsSkinMaker**: pinte direto no boneco 3D ou na textura, isole uma parte do corpo e escolha quais faces aparecem (frente, costas, lado de fora, lado de dentro, topo, base). Salve na biblioteca e use no GsThumb e no GsAnim (aba Jogador → Minhas skins). Também dá para soltar um PNG de skin no palco.
- **Movimento no celular**: arrastar o objeto anda pelo chão (o botão "No chão" muda para altura ou plano da tela), toque com folga, sem pulo ao começar a arrastar, câmera com inércia, dois dedos giram a câmera, e um direcional na tela (botão de controle na barra do objeto) com joystick, subir/descer e girar.
- **Bloco de luz** (aba Luz): lâmpada 3D que ilumina e faz sombra em jogadores, mobs e blocos; pode ficar invisível.
- **Shaders** (aba Luz): bloom, raios de luz, cinema, CRT, VHS, pixelado, Game Boy, preto e branco e outros, em cima da imagem final e na exportação.
