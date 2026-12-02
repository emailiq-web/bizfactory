# Importe le jeton Supabase depuis le presse-papiers vers supabase/.env.deploy.
# Aucune valeur n'est affichee : seuls le prefixe et la longueur sont imprimes.
# Usage : .\supabase\setup\import-token-from-clipboard.ps1

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$target = Join-Path $repoRoot "supabase\.env.deploy"

$clip = $null
try { $clip = Get-Clipboard -Raw -ErrorAction Stop } catch { $clip = $null }
if ([string]::IsNullOrWhiteSpace($clip)) {
  Write-Output "CLIPBOARD: vide (copie d'abord le jeton dans le dashboard, bouton Copy)"
  exit 2
}

$candidate = $clip.Trim()
# Supprime d'eventuels guillemets ou retour ligne residuels
$candidate = $candidate.Trim('"').Trim("'").Trim()
if ($candidate -match '\r|\n|\s') {
  Write-Output "CLIPBOARD: contient des espaces/retours ligne -> probablement pas un jeton seul"
  exit 3
}
if ($candidate -notmatch '^sbp_[A-Za-z0-9_\-]{20,}$') {
  Write-Output ("CLIPBOARD: format inattendu (prefixe={0}, longueur={1})" -f $candidate.Substring(0, [Math]::Min(4, $candidate.Length)), $candidate.Length)
  exit 4
}

$lines = @()
if (Test-Path $target) {
  $lines = @(Get-Content $target | Where-Object { $_ -notmatch '^SUPABASE_ACCESS_TOKEN=' })
}
$lines += ("SUPABASE_ACCESS_TOKEN=" + $candidate)
[System.IO.File]::WriteAllText($target, (($lines -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))

Write-Output ("OK: jeton ecrit dans supabase/.env.deploy (prefixe={0}..., longueur={1})" -f $candidate.Substring(0, 4), $candidate.Length)
