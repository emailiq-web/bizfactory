# Déploiement ciblé des 4 Edge Functions IA / statut d'intégrations.
# Aucun secret n'est affiché : les valeurs sont lues depuis l'environnement de
# session ou depuis des fichiers locaux ignorés par git.
#
# Jeton Supabase (compte propriétaire du projet cxjjvedlfalkrtmghiqr) :
#   1) soit $env:SUPABASE_ACCESS_TOKEN
#   2) soit une ligne SUPABASE_ACCESS_TOKEN=... dans supabase/.env.deploy
#      (fichier ignoré par git : .env.*)
#
# Clé OpenAI :
#   1) soit $env:OPENAI_API_KEY
#   2) soit la ligne OPENAI_API_KEY=... de server/.env (déjà présente et vérifiée)
#
# Usage :
#   .\supabase\setup\deploy-ai-functions.ps1
#   .\supabase\setup\deploy-ai-functions.ps1 -WhatIf

param(
  [switch]$WhatIf
)

$ErrorActionPreference = "Stop"
$projectRef = "cxjjvedlfalkrtmghiqr"
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$deployEnvPath = Join-Path $repoRoot "supabase\.env.deploy"
$serverEnvPath = Join-Path $repoRoot "server\.env"

function Read-DotEnvValue([string]$path, [string]$name) {
  if (-not (Test-Path $path)) { return $null }
  foreach ($line in Get-Content $path) {
    if ($line -match "^\s*$([regex]::Escape($name))\s*=") {
      $value = ($line -split '=', 2)[1].Trim().Trim('"').Trim("'")
      if (-not [string]::IsNullOrWhiteSpace($value)) { return $value }
    }
  }
  return $null
}

function Resolve-Secret([string]$name, [string]$fallbackPath) {
  $fromEnv = [Environment]::GetEnvironmentVariable($name)
  if (-not [string]::IsNullOrWhiteSpace($fromEnv)) { return $fromEnv }
  return Read-DotEnvValue $fallbackPath $name
}

$token = Resolve-Secret "SUPABASE_ACCESS_TOKEN" $deployEnvPath
if ([string]::IsNullOrWhiteSpace($token)) {
  throw "SUPABASE_ACCESS_TOKEN manquant : définissez-le dans l'environnement ou dans supabase/.env.deploy."
}

$openaiKey = Resolve-Secret "OPENAI_API_KEY" $serverEnvPath
if ([string]::IsNullOrWhiteSpace($openaiKey)) {
  throw "OPENAI_API_KEY manquante : définissez-la dans l'environnement ou dans server/.env."
}

$openaiModel = Resolve-Secret "OPENAI_MODEL" $serverEnvPath
if ([string]::IsNullOrWhiteSpace($openaiModel)) { $openaiModel = "gpt-4o-mini" }

$functions = @(
  "ressel-estimate-product",
  "ressel-chat-assistant",
  "builder-generate-catalog",
  "admin-integrations-status"
)

Write-Host "Projet cible : $projectRef"
Write-Host "Fonctions    : $($functions -join ', ')"
Write-Host "Modèle IA    : $openaiModel"
Write-Host "Jeton        : présent (non affiché)"
Write-Host "Clé OpenAI   : présente (non affichée)"

if ($WhatIf) {
  Write-Host "[WhatIf] Aucune commande exécutée."
  return
}

# Le jeton est passé par variable d'environnement du processus enfant,
# jamais en argument de ligne de commande (évite la journalisation).
$env:SUPABASE_ACCESS_TOKEN = $token

Push-Location $repoRoot
try {
  & supabase link --project-ref $projectRef
  if ($LASTEXITCODE -ne 0) { throw "supabase link a échoué (code $LASTEXITCODE)." }

  foreach ($fn in $functions) {
    Write-Host "Déploiement de $fn..."
    & supabase functions deploy $fn
    if ($LASTEXITCODE -ne 0) { throw "Déploiement de $fn échoué (code $LASTEXITCODE)." }
  }

  & supabase secrets set "OPENAI_API_KEY=$openaiKey" "OPENAI_MODEL=$openaiModel"
  if ($LASTEXITCODE -ne 0) { throw "Écriture des secrets échouée (code $LASTEXITCODE)." }
}
finally {
  Pop-Location
}

Write-Host "Terminé : 4 fonctions déployées et secrets OPENAI posés."
