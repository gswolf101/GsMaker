#!/usr/bin/env bash
# Gera o APK Android do GsMaker (tela inicial + editores) no Linux, sem Gradle (mesmo processo do build.ps1).
#   ./android/build.sh 1.0.1
# Saída: android/build/<NOME>.apk
# Precisa: JDK 17+, Android SDK (build-tools e uma plataforma), python3 com Pillow, curl.
# A chave de assinatura fica FORA do repositório, em $GSWOLF_KEYS (padrão ~/.local/share/GsWolfApps),
# com os mesmos nomes da pasta %LOCALAPPDATA%\GsWolfApps do Windows: gswolf-release.jks e keystore-senha.txt.
# Atualizações do app precisam ser assinadas com a MESMA chave; por isso o script não cria uma
# chave nova sozinho: para criar, rode com CRIAR_CHAVE=1.
set -euo pipefail
VERSION="${1:-1.0.0}"
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$HERE")"

# ---------- o que muda de um app pro outro (lido do app.ps1) ----------
val() { grep -E "^\\\$$1 *=" "$HERE/app.ps1" | sed -E "s/^[^=]*= *'([^']*)'.*/\1/"; }
APP_ID="$(val APP_ID)"; LABEL="$(val LABEL)"; APK_NAME="$(val APK_NAME)"; ICON_BG="$(val ICON_BG)"; ICON_BORDER="$(val ICON_BORDER)"

SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)"
PLAT="$(ls -d "$SDK"/platforms/* | sort -V | tail -1)"
ANDROID_JAR="$PLAT/android.jar"
KEYS="${GSWOLF_KEYS:-$HOME/.local/share/GsWolfApps}"
mkdir -p "$KEYS"
echo "build-tools: $BT"
echo "plataforma:  $PLAT"

W="$HERE/build"
rm -rf "$W"; mkdir -p "$W/assets/www" "$W/res" "$W/classes" "$W/dex"

# ---------- 1. o site vai dentro do APK ----------
WWW="$W/assets/www"
cp "$REPO/index.html" "$WWW/"
# todas as pastas do site (css, img, js e uma por editor: thumb, anim, skin...), menos as de ferramentas
for d in "$REPO"/*/; do
  n="$(basename "$d")"
  case "$n" in android|docs|tools|Exemplos) continue ;; esac
  cp -r "$d" "$WWW/$n"
done
rm -f "$WWW/js/mc-textures.js"   # texturas da Mojang (arquivo local) nunca entram no APK
THREE="$KEYS/three-0.149.0.min.js"
[ -f "$THREE" ] || curl -fsSL 'https://unpkg.com/three@0.149.0/build/three.min.js' -o "$THREE"
cp "$THREE" "$WWW/js/three.min.js"
# Three.js dentro do app: cada editor fica numa subpasta, então o caminho é ../js/
for pagina in "$WWW"/*/index.html; do
  sed -i 's#https://unpkg.com/three@0.149.0/build/three.min.js#../js/three.min.js#' "$pagina"
done
sed -i 's#https://unpkg.com/three@0.149.0/build/three.min.js#js/three.min.js#' "$WWW/index.html"

# ---------- 2. ícones (pixel art ampliado, num quadrado arredondado) ----------
python3 - "$HERE/icon.png" "$W/res" "$ICON_BG" "$ICON_BORDER" <<'PY'
import sys, os
from PIL import Image, ImageDraw
src, res, bg, border = sys.argv[1:]
icon = Image.open(src).convert('RGBA')
for name, n in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    S = 4  # desenha grande e reduz, pra borda sair suave
    big = Image.new('RGBA', (n * S, n * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    w = max(2, n * 0.05) * S
    d.rounded_rectangle([w / 2, w / 2, n * S - 1 - w / 2, n * S - 1 - w / 2], radius=int(n * 0.22 * S), fill=bg, outline=border, width=int(w))
    img = big.resize((n, n), Image.LANCZOS)
    m = int(n * 0.17)
    img.alpha_composite(icon.resize((n - 2 * m, n - 2 * m), Image.NEAREST), (m, m))
    os.makedirs(f'{res}/mipmap-{name}', exist_ok=True)
    img.save(f'{res}/mipmap-{name}/ic_launcher.png')
PY

# ---------- 3. manifest ----------
sed -e "s/{{ID}}/$APP_ID/g" -e "s/{{LABEL}}/$LABEL/g" "$HERE/AndroidManifest.xml" > "$W/AndroidManifest.xml"

# ---------- 4. recursos ----------
CODE=$(( ( $(date -u +%s) - $(date -u -d 2026-01-01 +%s) ) / 60 ))
"$BT/aapt2" compile --dir "$W/res" -o "$W/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$ANDROID_JAR" --manifest "$W/AndroidManifest.xml" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$CODE" --version-name "$VERSION" "$W/res.zip"

# ---------- 5. código Java -> dex, e assets ----------
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$ANDROID_JAR" -d "$W/classes" "$HERE/MainActivity.java"
mapfile -t CLASSES < <(find "$W/classes" -name '*.class')
"$BT/d8" --release --min-api 24 --lib "$ANDROID_JAR" --output "$W/dex" "${CLASSES[@]}"
(cd "$W/dex" && zip -q -X "$W/base.apk" classes.dex)
(cd "$W" && zip -q -r -X base.apk assets)

# ---------- 6. alinhar e assinar ----------
"$BT/zipalign" -f -p 4 "$W/base.apk" "$W/aligned.apk"
KS="$KEYS/gswolf-release.jks"; PW_FILE="$KEYS/keystore-senha.txt"
if [ ! -f "$KS" ]; then
  if [ "${CRIAR_CHAVE:-}" != 1 ]; then
    echo "Chave não encontrada em $KS." >&2
    echo "Copie gswolf-release.jks e keystore-senha.txt da pasta %LOCALAPPDATA%\\GsWolfApps do Windows," >&2
    echo "ou rode com CRIAR_CHAVE=1 (o APK novo não instala por cima do antigo assinado com outra chave)." >&2
    exit 1
  fi
  python3 -c 'import secrets,string; print("".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(24)), end="")' > "$PW_FILE"
  keytool -genkeypair -keystore "$KS" -alias gswolf -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$(cat "$PW_FILE")" -keypass "$(cat "$PW_FILE")" -dname 'CN=GsWolf101, O=GsWolf101, C=BR'
  echo "Chave criada em $KS (guarde essa pasta!)"
fi
PW="$(cat "$PW_FILE")"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias gswolf --ks-pass "pass:$PW" --key-pass "pass:$PW" --out "$W/$APK_NAME" "$W/aligned.apk"
"$BT/apksigner" verify "$W/$APK_NAME"
echo "Pronto: $W/$APK_NAME ($(du -h "$W/$APK_NAME" | cut -f1), versão $VERSION)"
