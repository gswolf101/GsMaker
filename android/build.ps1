# Gera o APK Android do editor, sem Gradle: só o JDK e o Android SDK (build-tools e uma plataforma).
#   .\android\build.ps1 -Version 1.0.0
# Saída: android\build\<NOME>.apk
# A chave de assinatura fica FORA do repositório, em %LOCALAPPDATA%\GsWolfApps (criada na primeira vez).
# Guarde essa pasta: atualizações do app precisam ser assinadas com a mesma chave.
param([string]$Version = '1.0.0')
$ErrorActionPreference = 'Stop'

# ---------- o que muda de um app pro outro ----------
. (Join-Path $PSScriptRoot 'app.ps1')   # define $APP_ID, $LABEL, $APK_NAME, $ICON_BORDER, $ICON_BG

$HERE = $PSScriptRoot
$REPO = Split-Path $HERE -Parent
$SDK = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$BT = (Get-ChildItem "$SDK\build-tools" -Directory | Sort-Object { [version]($_.Name -replace '[^0-9.]', '') } | Select-Object -Last 1).FullName
$PLAT = (Get-ChildItem "$SDK\platforms" -Directory | Where-Object { Test-Path "$($_.FullName)\android.jar" } | Sort-Object Name | Select-Object -Last 1).FullName
$ANDROID_JAR = "$PLAT\android.jar"
if (-not $env:JAVA_HOME) { throw 'Defina JAVA_HOME (JDK 17 ou mais novo).' }
$JBIN = "$env:JAVA_HOME\bin"
$env:PATH = "$JBIN;$env:PATH"
$CACHE = "$env:LOCALAPPDATA\GsWolfApps"
New-Item -ItemType Directory -Force $CACHE | Out-Null
Write-Host "build-tools: $BT"
Write-Host "plataforma:  $PLAT"

$W = Join-Path $HERE 'build'
if (Test-Path $W) { Remove-Item -Recurse -Force $W }
New-Item -ItemType Directory -Force "$W\assets\www", "$W\res", "$W\classes", "$W\dex" | Out-Null

# daqui pra frente, quem decide se deu erro é o código de saída das ferramentas (avisos no stderr não param)
$ErrorActionPreference = 'Continue'

# ---------- 1. o site vai dentro do APK ----------
$WWW = "$W\assets\www"
Copy-Item "$REPO\index.html" $WWW
foreach ($d in 'css', 'img', 'js', 'thumb', 'anim', 'skin') { Copy-Item -Recurse "$REPO\$d" "$WWW\$d" }
# texturas da Mojang (arquivo local) nunca entram no APK
Remove-Item -Force "$WWW\js\mc-textures.js" -ErrorAction SilentlyContinue
# Three.js dentro do app, pra abrir sem depender do CDN
$THREE = "$CACHE\three-0.149.0.min.js"
if (-not (Test-Path $THREE)) { Invoke-WebRequest 'https://unpkg.com/three@0.149.0/build/three.min.js' -OutFile $THREE -UseBasicParsing }
Copy-Item $THREE "$WWW\js\three.min.js"
foreach ($pagina in "$WWW\thumb\index.html", "$WWW\anim\index.html", "$WWW\skin\index.html") {
  $html = [IO.File]::ReadAllText($pagina)
  $html = $html.Replace('https://unpkg.com/three@0.149.0/build/three.min.js', '../js/three.min.js')
  [IO.File]::WriteAllText($pagina, $html, (New-Object Text.UTF8Encoding $false))
}

# ---------- 2. ícones (pixel art ampliado, num quadrado arredondado) ----------
Add-Type -AssemblyName System.Drawing
$src = [Drawing.Image]::FromFile((Join-Path $HERE 'icon.png'))
foreach ($p in @(@('mdpi', 48), @('hdpi', 72), @('xhdpi', 96), @('xxhdpi', 144), @('xxxhdpi', 192))) {
  $n = $p[1]; $dir = "$W\res\mipmap-$($p[0])"; New-Item -ItemType Directory -Force $dir | Out-Null
  $bmp = New-Object Drawing.Bitmap $n, $n
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $r = [int]($n * 0.22); $path = New-Object Drawing.Drawing2D.GraphicsPath
  $path.AddArc(0, 0, $r * 2, $r * 2, 180, 90); $path.AddArc($n - $r * 2 - 1, 0, $r * 2, $r * 2, 270, 90)
  $path.AddArc($n - $r * 2 - 1, $n - $r * 2 - 1, $r * 2, $r * 2, 0, 90); $path.AddArc(0, $n - $r * 2 - 1, $r * 2, $r * 2, 90, 90); $path.CloseFigure()
  $g.FillPath((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml($ICON_BG))), $path)
  $pen = New-Object Drawing.Pen ([Drawing.ColorTranslator]::FromHtml($ICON_BORDER)), ([Math]::Max(2, $n * 0.05))
  $g.DrawPath($pen, $path)
  $g.InterpolationMode = 'NearestNeighbor'; $g.PixelOffsetMode = 'Half'
  $m = [int]($n * 0.17); $g.DrawImage($src, $m, $m, $n - 2 * $m, $n - 2 * $m)
  $g.Dispose(); $bmp.Save("$dir\ic_launcher.png", [Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
}
$src.Dispose()

# ---------- 3. manifest ----------
$man = [IO.File]::ReadAllText("$HERE\AndroidManifest.xml").Replace('{{ID}}', $APP_ID).Replace('{{LABEL}}', $LABEL)
[IO.File]::WriteAllText("$W\AndroidManifest.xml", $man, (New-Object Text.UTF8Encoding $false))

# ---------- 4. recursos + assets ----------
$code = [int]((Get-Date).ToUniversalTime() - [datetime]'2026-01-01').TotalMinutes
& "$BT\aapt2.exe" compile --dir "$W\res" -o "$W\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 compile falhou' }
& "$BT\aapt2.exe" link -o "$W\base.apk" -I $ANDROID_JAR --manifest "$W\AndroidManifest.xml" `
  --min-sdk-version 24 --target-sdk-version 34 --version-code $code --version-name $Version "$W\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 link falhou' }

# ---------- 5. código Java -> dex ----------
& "$JBIN\javac.exe" -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp $ANDROID_JAR -d "$W\classes" "$HERE\MainActivity.java"
if ($LASTEXITCODE) { throw 'javac falhou' }
$classes = (Get-ChildItem "$W\classes" -Recurse -Filter *.class).FullName
& "$BT\d8.bat" --release --min-api 24 --lib $ANDROID_JAR --output "$W\dex" @classes
if ($LASTEXITCODE) { throw 'd8 falhou' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::Open("$W\base.apk", 'Update')
[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$W\dex\classes.dex", 'classes.dex')
# assets entram aqui (e não pelo aapt2 -A): no Windows o aapt2 grava os caminhos com '\', e o Android não acha
$base = (Resolve-Path "$W\assets").Path
foreach ($f in Get-ChildItem $base -Recurse -File) {
  $name = 'assets/' + $f.FullName.Substring($base.Length + 1).Replace('\', '/')
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $name)
}
$zip.Dispose()

# ---------- 6. alinhar e assinar ----------
& "$BT\zipalign.exe" -f -p 4 "$W\base.apk" "$W\aligned.apk"
if ($LASTEXITCODE) { throw 'zipalign falhou' }
$KS = "$CACHE\gswolf-release.jks"; $PW_FILE = "$CACHE\keystore-senha.txt"
if (-not (Test-Path $KS)) {
  $pw = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
  Set-Content -Path $PW_FILE -Value $pw -NoNewline
  & "$JBIN\keytool.exe" -genkeypair -keystore $KS -alias gswolf -keyalg RSA -keysize 2048 -validity 10000 `
    -storepass $pw -keypass $pw -dname 'CN=GsWolf101, O=GsWolf101, C=BR'
  if ($LASTEXITCODE) { throw 'keytool falhou' }
  Write-Host "Chave criada em $KS (guarde essa pasta!)"
}
$pw = Get-Content $PW_FILE -Raw
& "$BT\apksigner.bat" sign --ks $KS --ks-key-alias gswolf --ks-pass "pass:$pw" --key-pass "pass:$pw" --out "$W\$APK_NAME" "$W\aligned.apk"
if ($LASTEXITCODE) { throw 'apksigner falhou' }
& "$BT\apksigner.bat" verify "$W\$APK_NAME"
if ($LASTEXITCODE) { throw 'a assinatura não confere' }
Write-Host ("Pronto: $W\$APK_NAME  ({0:N1} MB, versão $Version)" -f ((Get-Item "$W\$APK_NAME").Length / 1MB))
