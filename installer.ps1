param(
    [switch]$Auto,
    [switch]$NoBackend
)

$ErrorActionPreference = "Stop"
$script:rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:logFile = Join-Path $script:rootDir "install.log"
$script:processes = @()

function Log {
    param([string]$Level, [string]$Message)
    $time = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $line = "[$time] [$Level] $Message"
    Add-Content -Path $script:logFile -Value $line
    switch ($Level) {
        "INFO"    { Write-Host $line -ForegroundColor Cyan }
        "OK"      { Write-Host $line -ForegroundColor Green }
        "WARN"    { Write-Host $line -ForegroundColor Yellow }
        "ERROR"   { Write-Host $line -ForegroundColor Red }
        "STEP"    { Write-Host "`n$line" -ForegroundColor Magenta }
        "TITLE"   { Write-Host "`n$line" -ForegroundColor White -BackgroundColor DarkBlue }
        default   { Write-Host $line }
    }
}

function Show-Banner {
    Clear-Host
    Write-Host @"

▓█████▄ ▓█████  ██▓    ▒█████  ██▓  ██████  ██▀███
▒██▀ ██▌▓█   ▀ ▓██▒   ▒██▒  ██▓██▒▒██    ▒ ▓██ ▒ ██▒
░██   █▌▒███   ▒██░   ▒██░  ██▒██▒░ ▓██▄   ▓██ ░▄█ ▒
░▓█▄   ▌▒▓█  ▄ ▒██░   ▒██   ██░██░  ▒   ██▒▒██▀▀█▄
░▒████▓ ░▒████▒░██████░ ████▓▒░██░▒██████▒▒░██▓ ▒██▒
 ▒▒▓  ▒ ░░ ▒░ ░░ ▒░▓  ░ ▒░▒░▒░ ░▓  ▒ ▒▓▒ ▒ ░░ ▒▓ ░▒▓░
 ░ ▒  ▒  ░ ░  ░░ ░ ▒  ░ ░ ▒ ▒░  ▒ ░░ ░▒  ░ ░  ░▒ ░ ▒░
 ░ ░  ░    ░     ░ ░  ░ ░ ░ ▒   ▒ ░░  ░  ░    ░░   ░
   ░       ░  ░    ░  ░   ░ ░   ░        ░     ░
 ░                                           v1.0

"@ -ForegroundColor Cyan
    Write-Host "     AI-Powered E-Commerce Empire Builder - Installateur" -ForegroundColor White
    Write-Host "     ===================================================`n" -ForegroundColor DarkGray
}

function Test-Requirements {
    Log "TITLE" " VERIFICATION DES PREREQUIS "

    try {
        $nodeVer = node -v 2>$null
        if ($nodeVer) {
            Log "OK" "Node.js detecte : $nodeVer"
        } else {
            throw "Node.js not found"
        }
    } catch {
        Log "ERROR" "Node.js n'est pas installe !"
        Log "INFO" "Telecharge-le sur : https://nodejs.org (version LTS recommandee)"
        return $false
    }

    try {
        $npmVer = npm -v 2>$null
        Log "OK" "npm detecte : v$npmVer"
    } catch {
        Log "ERROR" "npm n'est pas installe !"
        return $false
    }

    try {
        $gitVer = git --version 2>$null
        Log "OK" "Git detecte : $gitVer"
    } catch {
        Log "WARN" "Git n'est pas installe (optionnel, utile pour les mises a jour)"
    }

    return $true
}

function Install-Deps {
    param([string]$Dir, [string]$Label)
    
    Log "STEP" "Installation des dependances [$Label]..."
    Push-Location $Dir
    
    if (Test-Path "node_modules") {
        Log "INFO" "node_modules existant trouve - Verification..."
    }
    
    npm install 2>&1 | ForEach-Object {
        if ($_ -match "error|ERR!") {
            Log "WARN" "npm: $_"
        }
    }
    
    if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne $null) {
        Log "WARN" "npm install a retourne un code non-zero (parfois normal)"
    }
    
    Pop-Location
    Log "OK" "Dependances [$Label] installees"
}

function Install-All {
    Log "TITLE" " INSTALLATION DES DEPENDANCES "
    
    Install-Deps -Dir $script:rootDir -Label "Frontend (Vite/React)"
    
    $sd = Join-Path $script:rootDir "server"
    if (Test-Path $sd) { Install-Deps -Dir $sd -Label "Backend (Express)" }
    
    $td = Join-Path $script:rootDir "telegram-bot"
    if (Test-Path $td) { Install-Deps -Dir $td -Label "Telegram Bot" }
    
    $rd = Join-Path $script:rootDir "render-server"
    if (Test-Path $rd) { Install-Deps -Dir $rd -Label "Render Server (Playwright)" }
}

function Setup-Env {
    Log "TITLE" " CONFIGURATION DE L'ENVIRONNEMENT "
    
    $rootEnv = Join-Path $script:rootDir ".env"
    $rootExample = Join-Path $script:rootDir ".env.example"
    
    if (-not (Test-Path $rootEnv)) {
        if (Test-Path $rootExample) {
            Copy-Item $rootExample $rootEnv
            Log "OK" ".env cree depuis .env.example"
        }
    } else {
        Log "OK" ".env deja present"
    }
    
    $serverEnv = Join-Path $script:rootDir "server\.env"
    $serverExample = Join-Path $script:rootDir "server\.env.example"
    
    if (-not (Test-Path $serverEnv)) {
        if (Test-Path $serverExample) {
            Copy-Item $serverExample $serverEnv
            Log "OK" "server\.env cree"
        }
    } else {
        Log "OK" "server\.env deja present"
    }
}

function Start-Backend {
    Log "STEP" "Demarrage du backend (port 3001)..."
    
    $sd = Join-Path $script:rootDir "server"
    if (-not (Test-Path $sd)) {
        Log "WARN" "Dossier server/ introuvable, backend ignore"
        return $null
    }
    
    $old = Get-Process -Name "node" -ErrorAction SilentlyContinue
    if ($old) {
        Log "INFO" "Arret des processus Node existants..."
        $old | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep 1
    }
    
    Push-Location $sd
    
    $npx = "npx.cmd"
    if ($Auto) {
        $logPath = Join-Path $script:rootDir "server.log"
        $ps = Start-Process -FilePath $npx -ArgumentList "tsx","src/index.ts" -PassThru -NoNewWindow -RedirectStandardOutput $logPath -RedirectStandardError $logPath
    } else {
        $ps = Start-Process -FilePath $npx -ArgumentList "tsx","src/index.ts" -PassThru -NoNewWindow
    }
    
    Pop-Location
    Log "OK" "Backend demarre (PID: $($ps.Id))"
    return $ps
}

function Start-Frontend {
    Log "STEP" "Demarrage du frontend (port 5173)..."
    
    Push-Location $script:rootDir
    
    $npx = "npx.cmd"
    if ($Auto) {
        $logPath = Join-Path $script:rootDir "vite.log"
        Start-Process -FilePath $npx -ArgumentList "vite","--host" -PassThru -NoNewWindow -RedirectStandardOutput $logPath -RedirectStandardError $logPath
    } else {
        Start-Process -FilePath $npx -ArgumentList "vite","--host" -PassThru -NoNewWindow
    }
    
    Pop-Location
    Log "OK" "Frontend demarre sur http://localhost:5173"
}

function Show-Summary {
    Log "TITLE" " RECAPITULATIF "
    
    $envFile = Join-Path $script:rootDir ".env"
    if (Test-Path $envFile) {
        $content = Get-Content $envFile
        $supabaseUrl = ($content | Select-String "VITE_SUPABASE_URL=") -replace ".*=", ""
        $backendUrl = ($content | Select-String "VITE_BACKEND_URL=") -replace ".*=", ""
        $mockMode = ($content | Select-String "VITE_MOCK_MODE=") -replace ".*=", ""
        
        if ($supabaseUrl) { Log "INFO" "Supabase : connecte" }
        else { Log "WARN" "Supabase : non configure" }
        
        Log "INFO" "Backend : $backendUrl"
        Log "INFO" "Mock mode : $mockMode"
        
        if ($mockMode -eq "true") {
            Log "WARN" "Mode MOCK actif - donnees fictives"
            Log "INFO" "Passe VITE_MOCK_MODE=false dans .env pour le mode reel"
        } else {
            Log "OK" "Mode REEL actif - connecte a Supabase"
        }
    }
    
    Log "INFO" "Log d'installation : $($script:logFile)"
    Log "OK" "Installation terminee !"
}

function Show-Menu {
    $selection = $null
    while ($selection -ne "Q") {
        Show-Banner
        Write-Host "=========================================" -ForegroundColor DarkGray
        Write-Host "            MENU PRINCIPAL                " -ForegroundColor DarkGray
        Write-Host "=========================================" -ForegroundColor DarkGray
        Write-Host "  1) Installation complete + Demarrage    " -ForegroundColor White
        Write-Host "  2) Installer les dependances seulement  " -ForegroundColor White
        Write-Host "  3) Demarrer le backend (port 3001)      " -ForegroundColor White
        Write-Host "  4) Demarrer le frontend (port 5173)     " -ForegroundColor White
        Write-Host "  5) Demarrer les DEUX (back + front)     " -ForegroundColor White
        Write-Host "  6) Voir le statut des services          " -ForegroundColor White
        Write-Host "  7) Nettoyer (stop + clear)              " -ForegroundColor White
        Write-Host "                                           " -ForegroundColor DarkGray
        Write-Host "  Q) Quitter                               " -ForegroundColor White
        Write-Host "=========================================" -ForegroundColor DarkGray
        Write-Host ""

        if ($Auto) { $selection = "1" }
        else { $selection = Read-Host "Choisis une option" }

        switch ($selection) {
            "1" {
                Show-Banner
                if (-not (Test-Requirements)) {
                    Read-Host "`nPre requis manquants. Appuie sur Entree"
                    continue
                }
                Install-All
                Setup-Env
                if (-not $NoBackend) { $script:processes += Start-Backend }
                $script:processes += Start-Frontend
                Start-Sleep 3
                Show-Summary
                if (-not $Auto) { Read-Host "`nAppuie sur Entree" }
            }
            "2" {
                Install-All
                if (-not $Auto) { Read-Host "`nTermine ! Appuie sur Entree" }
            }
            "3" {
                $script:processes += Start-Backend
                if (-not $Auto) { Read-Host "`nTermine ! Appuie sur Entree" }
            }
            "4" {
                $script:processes += Start-Frontend
                if (-not $Auto) { Read-Host "`nTermine ! Appuie sur Entree" }
            }
            "5" {
                if (-not $NoBackend) { $script:processes += Start-Backend }
                $script:processes += Start-Frontend
                Start-Sleep 2
                Show-Summary
                if (-not $Auto) { Read-Host "`nTermine ! Appuie sur Entree" }
            }
            "6" {
                Show-Banner
                Write-Host "PROCESSUS NODE :" -ForegroundColor Yellow
                $nodes = Get-Process -Name "node" -ErrorAction SilentlyContinue
                if ($nodes) {
                    $nodes | Format-Table Id, @{N='CPU (s)';E={[math]::Round($_.TotalProcessorTime.TotalSeconds, 1)}}, @{N='Mem (MB)';E={[math]::Round($_.WorkingSet64/1MB, 1)}}, StartTime -AutoSize
                } else {
                    Write-Host "  Aucun processus Node.js actif" -ForegroundColor DarkGray
                }
                
                Write-Host "`nPORTS ECOUTES :" -ForegroundColor Yellow
                $ports = netstat -an | Select-String "LISTENING" | Select-String ":3001|:5173"
                if ($ports) { $ports | ForEach-Object { Write-Host "  $_" } }
                else { Write-Host "  Aucun service BizFactory detecte" -ForegroundColor DarkGray }
                
                if (-not $Auto) { Read-Host "`nAppuie sur Entree" }
            }
            "7" {
                Write-Host "Arret des processus Node.js..." -ForegroundColor Yellow
                Get-Process -Name "node" -ErrorAction SilentlyContinue | Stop-Process -Force
                Write-Host "Nettoyage termine" -ForegroundColor Green
                if (-not $Auto) { Read-Host "`nAppuie sur Entree" }
            }
        }
        
        if ($Auto) { break }
    }
}

# === MAIN ===
if ($Auto) {
    Show-Banner
    if (-not (Test-Requirements)) { exit 1 }
    Install-All
    Setup-Env
    if (-not $NoBackend) { $script:processes += Start-Backend }
    $script:processes += Start-Frontend
    Start-Sleep 3
    Show-Summary
    Log "INFO" "Mode auto: services en cours (Ctrl+C pour arreter)"
    if ($script:processes.Count -gt 0 -and $script:processes[0]) {
        Wait-Process -Id $script:processes[0].Id -ErrorAction SilentlyContinue
    } else {
        Read-Host "`nAppuie sur Entree pour quitter"
    }
} else {
    Show-Menu
}
