param(
  [switch]$Install
)

$ROOT = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$BUILD = Join-Path $ROOT "build"

$EXTENSIONS = @(
  @{ Name = "bizfactory-vinted"; Source = "src\extension" },
  @{ Name = "bizfactory-aliexpress"; Source = "src\extension-aliexpress" }
)

Write-Host "=== Build Extensions BizFactory ===" -ForegroundColor Cyan
Write-Host ""

if (Test-Path $BUILD) {
  Remove-Item -Recurse -Force $BUILD
  Write-Host "  Nettoyage du dossier build..." -ForegroundColor Yellow
}
New-Item -ItemType Directory -Path $BUILD -Force | Out-Null

foreach ($ext in $EXTENSIONS) {
  $srcPath = Join-Path $ROOT $ext.Source
  $zipPath = Join-Path $BUILD "$($ext.Name).zip"
  $tmpPath = Join-Path $BUILD $ext.Name

  Write-Host "  [$($ext.Name)]" -ForegroundColor Green

  New-Item -ItemType Directory -Path $tmpPath -Force | Out-Null

  $files = @(Get-ChildItem -Path $srcPath -File | Where-Object {
    $_.Name -notin @("dev-chrome-mock.js") -and $_.Directory.Name -ne "icons"
  })
  $iconDir = Join-Path $srcPath "icons"

  foreach ($file in $files) {
    Copy-Item $file.FullName (Join-Path $tmpPath $file.Name)
  }

  if (Test-Path $iconDir) {
    $iconsDir = Join-Path $tmpPath "icons"
    New-Item -ItemType Directory -Path $iconsDir -Force | Out-Null
    foreach ($icon in Get-ChildItem -Path $iconDir | Where-Object { $_.Extension -ne ".svg" }) {
      Copy-Item $icon.FullName (Join-Path $iconsDir $icon.Name)
    }
  }

  Compress-Archive -Path "$tmpPath\*" -DestinationPath $zipPath -Force
  Remove-Item -Recurse -Force $tmpPath

  Write-Host "    -> $zipPath" -ForegroundColor White
}

Write-Host ""
Write-Host "Terminé !" -ForegroundColor Cyan

if ($Install) {
  Write-Host ""
  Write-Host "Installation des extensions en mode développeur..." -ForegroundColor Yellow
  foreach ($ext in $EXTENSIONS) {
    Expand-Archive -Path (Join-Path $BUILD "$($ext.Name).zip") -DestinationPath (Join-Path $BUILD $ext.Name) -Force
  }

  Write-Host "Pour installer :" -ForegroundColor White
  Write-Host "  1. Ouvre chrome://extensions" -ForegroundColor White
  Write-Host "  2. Active 'Mode développeur'" -ForegroundColor White
  Write-Host "  3. Clique 'Charger l'extension non empaquetée'" -ForegroundColor White
  foreach ($ext in $EXTENSIONS) {
    $p = Join-Path $BUILD $ext.Name
    Write-Host "     - $($ext.Name) : $p" -ForegroundColor Gray
  }
}
