# Recoit le jeton Supabase envoye par la page du dashboard Supabase
# (navigation vers http://127.0.0.1:<port>/token/<valeur>) et l'ecrit dans
# supabase/.env.deploy. Aucune valeur n'est affichee sur la sortie.
# Usage : powershell -NoProfile -ExecutionPolicy Bypass -File .\supabase\setup\receive-token.ps1 [-Port 8787] [-TimeoutSeconds 120]

param(
  [int]$Port = 8787,
  [int]$TimeoutSeconds = 120
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$target = Join-Path $repoRoot "supabase\.env.deploy"

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
Write-Output ("LISTENING 127.0.0.1:{0}" -f $Port)

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$token = $null
try {
  while ((Get-Date) -lt $deadline -and $null -eq $token) {
    if (-not $listener.Pending()) { Start-Sleep -Milliseconds 150; continue }
    $client = $listener.AcceptTcpClient()
    $stream = $client.GetStream()
    $stream.ReadTimeout = 10000
    $buffer = New-Object byte[] 32768
    $sb = New-Object System.Text.StringBuilder
    try {
      do {
        $read = $stream.Read($buffer, 0, $buffer.Length)
        if ($read -gt 0) { [void]$sb.Append([System.Text.Encoding]::ASCII.GetString($buffer, 0, $read)) }
      } while ($read -gt 0 -and $sb.ToString().IndexOf("`r`n`r`n") -lt 0 -and $sb.Length -lt 32768)
    } catch { }
    $raw = $sb.ToString()
    $firstLine = ($raw -split "`r`n")[0]

    $ok = "HTTP/1.1 200 OK`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: 2`r`nConnection: close`r`n`r`nOK"
    $rb = [System.Text.Encoding]::ASCII.GetBytes($ok)
    try { $stream.Write($rb, 0, $rb.Length); $stream.Flush() } catch { }
    $client.Close()

    if ($firstLine -match '^GET\s+/token/([^\s]+)\s+HTTP') {
      $candidate = [System.Uri]::UnescapeDataString($Matches[1]).Trim().Trim('"').Trim("'").Trim()
      if ($candidate -match '^sbp_[A-Za-z0-9_\-]{20,}$') { $token = $candidate }
      else { Write-Output ("REFUSE: format inattendu (longueur={0})" -f $candidate.Length) }
    } else {
      Write-Output ("IGNORE: {0}" -f ($firstLine.Substring(0, [Math]::Min(80, $firstLine.Length))))
    }
  }
}
finally {
  $listener.Stop()
}

if ($null -eq $token) {
  Write-Output "TIMEOUT: aucun jeton recu"
  exit 2
}

$lines = @()
if (Test-Path $target) {
  $lines = @(Get-Content $target | Where-Object { $_ -notmatch '^SUPABASE_ACCESS_TOKEN=' })
}
$lines += ("SUPABASE_ACCESS_TOKEN=" + $token)
[System.IO.File]::WriteAllText($target, (($lines -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("OK: jeton ecrit dans supabase/.env.deploy (prefixe={0}..., longueur={1})" -f $token.Substring(0, 4), $token.Length)
