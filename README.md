# GsMaker

Unificando minhas ferramentas de criação de thumbs e animações relacionadas a Minecraft.

O GsThumbMaker e o GsAnimMaker em um site só, com uma tela inicial para escolher o editor.

- **GsThumbMaker** (`thumb/`): thumbnails em PNG ou JPG. [Guia](docs/thumb.md)
- **GsAnimMaker** (`anim/`): animações em MP4, WebM ou GIF. [Guia](docs/anim.md)

Para usar, abra o `index.html` ou publique a pasta no GitHub Pages.

## Pastas

| Pasta | Conteúdo |
| --- | --- |
| `js/` | código usado pelos dois editores (texturas, mobs, desenho e leitura do .jar) |
| `thumb/`, `anim/` | o que é só de cada editor |
| `img/` | rosto, ícone e skin padrão |
| `android/` | gera um APK único com os dois: `.\android\build.ps1` |
| `tools/` | gera `js/mc-textures.js` a partir do jar do jogo |

Clicar na marca no topo de um editor volta para a tela inicial. Os projetos salvos no navegador usam as mesmas chaves de antes.
