# Gera js/mc-textures.js com as texturas do Minecraft tiradas do jar do jogo, e a skin padrão.
# Uso pessoal: o arquivo gerado fica fora do git (.gitignore), não publique.
#   .\tools\gerar_texturas.ps1 [-Jar versao-nova.jar] [-JarAntigo 1.20.1.jar] [-Skin skin.png]
# -Jar: versão nova (blocos e itens, inclusive maça e lança). Padrão: o client-*.jar mais novo em
#       %LOCALAPPDATA%\GsThumbMaker (baixado do servidor oficial da Mojang).
# -JarAntigo: versão 1.20.1, preferida para os mobs (formato das texturas que o editor conhece).
# Sem -Skin, usa skin.png na pasta do projeto (se existir).
param(
   [string]$Jar = "",
   [string]$JarAntigo = "$env:USERPROFILE\curseforge\minecraft\Install\versions\1.20.1\1.20.1.jar",
   [string]$Skin = (Join-Path (Split-Path -Parent $PSScriptRoot) "skin.png")
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing

$PASTA = Split-Path -Parent $PSScriptRoot
$SAIDA = Join-Path $PASTA "js\mc-textures.js"
if (-not $Jar) {
   $novo = Get-ChildItem "$env:LOCALAPPDATA\GsThumbMaker\client-*.jar" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
   if ($novo) { $Jar = $novo.FullName }
}
$jars = @()
foreach ($j in @($Jar, $JarAntigo)) { if ($j -and (Test-Path $j)) { $jars += $j } }
if ($jars.Count -eq 0) { throw "Nenhum jar do Minecraft encontrado. Passe -Jar caminho\versao.jar" }
Write-Host "Jars: $($jars -join ' | ')"

# lista compartilhada com o site (js/mc-paths.js)
$pathsJs = Get-Content (Join-Path $PASTA "js\mc-paths.js") -Raw -Encoding UTF8
$json = $pathsJs.Substring($pathsJs.IndexOf('{')); $json = $json.Substring(0, $json.LastIndexOf('}') + 1)
$MC_PATHS = $json | ConvertFrom-Json

function Read-Bitmap($zip, [string]$caminho) {
   $e = $zip.GetEntry("assets/minecraft/textures/$caminho.png")
   if ($null -eq $e) { return $null }
   $s = $e.Open(); $ms = New-Object IO.MemoryStream; $s.CopyTo($ms); $s.Close()
   $ms.Position = 0
   $tmp = [Drawing.Bitmap]::FromStream($ms)
   $bmp = New-Object Drawing.Bitmap($tmp.Width, $tmp.Height, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
   $g = [Drawing.Graphics]::FromImage($bmp); $g.DrawImage($tmp, 0, 0, $tmp.Width, $tmp.Height); $g.Dispose()
   $tmp.Dispose(); $ms.Dispose()
   return $bmp
}
function Get-Crop($bmp, [int]$x, [int]$y, [int]$w, [int]$h) {
   $out = New-Object Drawing.Bitmap($w, $h, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
   $g = [Drawing.Graphics]::FromImage($out)
   $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
   $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
   $g.DrawImage($bmp, (New-Object Drawing.Rectangle(0, 0, $w, $h)), $x, $y, $w, $h, [Drawing.GraphicsUnit]::Pixel)
   $g.Dispose()
   return $out
}
function Get-DataUrl($bmp) {
   $ms = New-Object IO.MemoryStream
   $bmp.Save($ms, [Drawing.Imaging.ImageFormat]::Png)
   $url = "data:image/png;base64," + [Convert]::ToBase64String($ms.ToArray())
   $ms.Dispose()
   return $url
}

$zips = $jars | ForEach-Object { [IO.Compression.ZipFile]::OpenRead($_) }
$sb = New-Object Text.StringBuilder
[void]$sb.Append("// Gerado por tools/gerar_texturas.ps1 a partir do jar do Minecraft. Uso pessoal.`n")
[void]$sb.Append("window.MC_TEX = {`n")
$feitos = @{}
try {
   # blocos e itens: o primeiro jar (versão nova) ganha
   foreach ($zip in $zips) {
      foreach ($e in $zip.Entries) {
         $m = [regex]::Match($e.FullName, '^assets/minecraft/textures/((block|item)/[a-z0-9_]+)\.png$')
         if (-not $m.Success) { continue }
         $nome = $m.Groups[1].Value
         if ($feitos.ContainsKey($nome)) { continue }
         $bmp = Read-Bitmap $zip $nome
         if ($null -eq $bmp) { continue }
         # texturas animadas são uma tira vertical: fica só o primeiro quadro
         if ($bmp.Height -gt $bmp.Width) { $c = Get-Crop $bmp 0 0 $bmp.Width $bmp.Width; $bmp.Dispose(); $bmp = $c }
         if ($bmp.Width -gt 64) { $bmp.Dispose(); continue }
         [void]$sb.Append("""$nome"":""$(Get-DataUrl $bmp)"",`n")
         $bmp.Dispose(); $feitos[$nome] = 1
      }
   }
   # mobs, escudo, interface: por caminho; o jar antigo tem preferência (formato conhecido dos mobs)
   $ordem = @($zips); [array]::Reverse($ordem)
   foreach ($p in $MC_PATHS.PSObject.Properties) {
      $achou = $false
      foreach ($cand in $p.Value) {
         $partes = $cand.Split('@'); $caminho = $partes[0]; $tam = if ($partes.Count -gt 1) { $partes[1] } else { '' }
         foreach ($zip in $ordem) {
            $bmp = Read-Bitmap $zip $caminho
            if ($null -eq $bmp) { continue }
            if ($tam -and "$($bmp.Width)x$($bmp.Height)" -ne $tam) { $bmp.Dispose(); continue }
            [void]$sb.Append("""$($p.Name)"":""$(Get-DataUrl $bmp)"",`n")
            $bmp.Dispose(); $feitos[$p.Name] = 1; $achou = $true; break
         }
         if ($achou) { break }
      }
      if (-not $achou) { Write-Host "  (sem textura para $($p.Name))" }
   }
}
finally { $zips | ForEach-Object { $_.Dispose() } }
[void]$sb.Append("};`n")

if (Test-Path $Skin) {
   $bytes = [IO.File]::ReadAllBytes($Skin)
   [void]$sb.Append("window.MC_SKIN = ""data:image/png;base64,$([Convert]::ToBase64String($bytes))"";`n")
   Write-Host "Skin padrão: $Skin"
} else { Write-Host "Skin não encontrada ($Skin): o site usa a skin desenhada por código." }

[IO.File]::WriteAllText($SAIDA, $sb.ToString(), (New-Object Text.UTF8Encoding($false)))
Write-Host "$($feitos.Count) texturas -> $SAIDA ($([math]::Round((Get-Item $SAIDA).Length / 1KB)) KB)"
