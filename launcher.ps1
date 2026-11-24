Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$script:rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:logFile = Join-Path $script:rootDir "launcher.log"
$script:serverDir = Join-Path $script:rootDir "server"
$script:running = $false

function Write-Log {
    param($msg)
    $time = Get-Date -Format "HH:mm:ss"
    "$time | $msg" | Out-File -Append -FilePath $script:logFile
}

function Test-Port {
    param($Port)
    try {
        $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
        return ($listeners | Where-Object { $_.Port -eq $Port }).Count -gt 0
    } catch { return $false }
}

# ── Form ────────────────────────────────────────────
$form = New-Object System.Windows.Forms.Form
$form.Text = "BizFactory Launcher"
$form.Size = New-Object Drawing.Size(800, 560)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedSingle"
$form.MaximizeBox = $false
$form.BackColor = "#0d1117"
$form.Font = New-Object Drawing.Font("Segoe UI", 10)

# ── Notify Icon ─────────────────────────────────────
$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
$notifyIcon.Text = "BizFactory Launcher"
$notifyIcon.Icon = [System.Drawing.Icon]::ExtractAssociatedIcon((Get-Command powershell).Source)
$notifyIcon.BalloonTipTitle = "BizFactory"

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$showItem = $menu.Items.Add("Ouvrir BizFactory")
$showItem.Add_Click({
    $form.WindowState = "Normal"
    $form.ShowInTaskbar = $true
    $notifyIcon.Visible = $false
})
$exitItem = $menu.Items.Add("Quitter")
$exitItem.Add_Click({
    Stop-Services
    $notifyIcon.Visible = $false
    $form.Close()
    [System.Windows.Forms.Application]::Exit()
})
$notifyIcon.ContextMenuStrip = $menu
$notifyIcon.Add_MouseDoubleClick({
    $form.WindowState = "Normal"
    $form.ShowInTaskbar = $true
    $notifyIcon.Visible = $false
})

$form.Add_FormClosing({
    param($sender, $e)
    if ($script:running) {
        $e.Cancel = $true
        $form.WindowState = "Minimized"
        $form.ShowInTaskbar = $false
        $notifyIcon.Visible = $true
    }
})

# ── Header ──────────────────────────────────────────
$header = New-Object System.Windows.Forms.Panel
$header.Size = New-Object Drawing.Size(800, 100)
$header.BackColor = "#161b22"
$header.BorderStyle = "FixedSingle"

$logo = New-Object System.Windows.Forms.Label
$logo.Text = "BIZFACTORY"
$logo.Font = New-Object Drawing.Font("Segoe UI", 24, [Drawing.FontStyle]::Bold)
$logo.ForeColor = "#58a6ff"
$logo.Size = New-Object Drawing.Size(400, 50)
$logo.Location = New-Object Drawing.Point(30, 15)
$header.Controls.Add($logo)

$subtitle = New-Object System.Windows.Forms.Label
$subtitle.Text = "AI-Powered E-Commerce Empire Builder"
$subtitle.Font = New-Object Drawing.Font("Segoe UI", 10)
$subtitle.ForeColor = "#8b949e"
$subtitle.Size = New-Object Drawing.Size(400, 25)
$subtitle.Location = New-Object Drawing.Point(30, 60)
$header.Controls.Add($subtitle)

$script:statusDot = New-Object System.Windows.Forms.Label
$statusDot.Text = "●"
$statusDot.Font = New-Object Drawing.Font("Segoe UI", 18)
$statusDot.ForeColor = "#484f58"
$statusDot.Size = New-Object Drawing.Size(30, 30)
$statusDot.Location = New-Object Drawing.Point(720, 15)
$header.Controls.Add($statusDot)

$script:statusLabel = New-Object System.Windows.Forms.Label
$statusLabel.Text = "Arrete"
$statusLabel.Font = New-Object Drawing.Font("Segoe UI", 9)
$statusLabel.ForeColor = "#8b949e"
$statusLabel.Size = New-Object Drawing.Size(60, 20)
$statusLabel.Location = New-Object Drawing.Point(715, 45)
$header.Controls.Add($statusLabel)

$form.Controls.Add($header)

# ── Main Panel ──────────────────────────────────────
$mainPanel = New-Object System.Windows.Forms.Panel
$mainPanel.Size = New-Object Drawing.Size(800, 340)
$mainPanel.Location = New-Object Drawing.Point(0, 100)
$mainPanel.BackColor = "#0d1117"
$form.Controls.Add($mainPanel)

# ── Launch Button ───────────────────────────────────
$script:launchBtn = New-Object System.Windows.Forms.Button
$launchBtn.Text = "LANCER BIZFACTORY"
$launchBtn.Font = New-Object Drawing.Font("Segoe UI", 14, [Drawing.FontStyle]::Bold)
$launchBtn.Size = New-Object Drawing.Size(280, 70)
$launchBtn.Location = New-Object Drawing.Point(260, 30)
$launchBtn.BackColor = "#238636"
$launchBtn.ForeColor = "White"
$launchBtn.FlatStyle = "Flat"
$launchBtn.FlatAppearance.BorderSize = 0
$launchBtn.Cursor = "Hand"
$launchBtn.Add_Click({ Toggle-Services })
$mainPanel.Controls.Add($launchBtn)

# ── Status Cards ────────────────────────────────────
function New-Card {
    param($x, $y, $title, $desc, $color)

    $card = New-Object System.Windows.Forms.Panel
    $card.Size = New-Object Drawing.Size(210, 90)
    $card.Location = New-Object Drawing.Point($x, $y)
    $card.BackColor = "#161b22"
    $card.BorderStyle = "FixedSingle"

    $dot = New-Object System.Windows.Forms.Label
    $dot.Text = "●"
    $dot.Font = New-Object Drawing.Font("Segoe UI", 12)
    $dot.ForeColor = "#484f58"
    $dot.Size = New-Object Drawing.Size(20, 20)
    $dot.Location = New-Object Drawing.Point(12, 12)
    $card.Controls.Add($dot)

    $t = New-Object System.Windows.Forms.Label
    $t.Text = $title
    $t.Font = New-Object Drawing.Font("Segoe UI", 11, [Drawing.FontStyle]::Bold)
    $t.ForeColor = $color
    $t.Size = New-Object Drawing.Size(180, 22)
    $t.Location = New-Object Drawing.Point(35, 10)
    $card.Controls.Add($t)

    $d = New-Object System.Windows.Forms.Label
    $d.Text = $desc
    $d.Font = New-Object Drawing.Font("Segoe UI", 8)
    $d.ForeColor = "#8b949e"
    $d.Size = New-Object Drawing.Size(180, 40)
    $d.Location = New-Object Drawing.Point(14, 38)
    $card.Controls.Add($d)

    return $card
}

$script:cardFrontend = New-Card 60 130 "Frontend" "Vite React SPA`nPort 5173" "#58a6ff"
$mainPanel.Controls.Add($cardFrontend)

$script:cardBackend = New-Card 295 130 "Backend" "Express API Server`nPort 3001" "#3fb950"
$mainPanel.Controls.Add($cardBackend)

$cardDB = New-Card 530 130 "Base de donnees" "Supabase PostgreSQL`nConnecte" "#d2a8ff"
$mainPanel.Controls.Add($cardDB)

# ── Log Console ─────────────────────────────────────
$script:logBox = New-Object System.Windows.Forms.RichTextBox
$logBox.Size = New-Object Drawing.Size(740, 85)
$logBox.Location = New-Object Drawing.Point(30, 240)
$logBox.BackColor = "#0d1117"
$logBox.ForeColor = "#8b949e"
$logBox.Font = New-Object Drawing.Font("Consolas", 8)
$logBox.ReadOnly = $true
$logBox.BorderStyle = "FixedSingle"
$logBox.Text = "[BizFactory Launcher] En attente de lancement..."
$mainPanel.Controls.Add($logBox)

# ── Footer ──────────────────────────────────────────
$footer = New-Object System.Windows.Forms.Panel
$footer.Size = New-Object Drawing.Size(800, 40)
$footer.Location = New-Object Drawing.Point(0, 440)
$footer.BackColor = "#161b22"
$footer.BorderStyle = "FixedSingle"

$verLabel = New-Object System.Windows.Forms.Label
$verLabel.Text = "v1.0.0"
$verLabel.Font = New-Object Drawing.Font("Segoe UI", 8)
$verLabel.ForeColor = "#484f58"
$verLabel.Size = New-Object Drawing.Size(100, 20)
$verLabel.Location = New-Object Drawing.Point(15, 10)
$footer.Controls.Add($verLabel)

$nodeVer = node -v 2>$null
$nodeInfo = New-Object System.Windows.Forms.Label
$nodeInfo.Text = "Node.js $nodeVer | npm $(npm -v 2>$null)"
$nodeInfo.Font = New-Object Drawing.Font("Segoe UI", 8)
$nodeInfo.ForeColor = "#484f58"
$nodeInfo.Size = New-Object Drawing.Size(300, 20)
$nodeInfo.Location = New-Object Drawing.Point(250, 10)
$footer.Controls.Add($nodeInfo)

$closeBtn = New-Object System.Windows.Forms.Button
$closeBtn.Text = "Fermer"
$closeBtn.FlatStyle = "Flat"
$closeBtn.ForeColor = "#f85149"
$closeBtn.Font = New-Object Drawing.Font("Segoe UI", 9)
$closeBtn.Size = New-Object Drawing.Size(70, 25)
$closeBtn.Location = New-Object Drawing.Point(710, 8)
$closeBtn.Cursor = "Hand"
$closeBtn.Add_Click({ [System.Windows.Forms.Application]::Exit() })
$footer.Controls.Add($closeBtn)

$form.Controls.Add($footer)

# ── Bottom status bar ──────────────────────────────
try {
    $mock = (Get-Content (Join-Path $script:rootDir '.env') | Select-String 'VITE_MOCK_MODE=') -replace '.*='
} catch { $mock = "?" }

$statusBar = New-Object System.Windows.Forms.Label
$statusBar.Text = "Prets a lancer  |  Mode: $(if($mock -eq 'false'){'REEL'}elseif($mock -eq 'true'){'MOCK'}else{'?'})"
$statusBar.Font = New-Object Drawing.Font("Segoe UI", 8)
$statusBar.ForeColor = "#484f58"
$statusBar.Size = New-Object Drawing.Size(780, 20)
$statusBar.Location = New-Object Drawing.Point(15, 495)
$form.Controls.Add($statusBar)

# ── Core Logic ─────────────────────────────────────
function Write-LogBox {
    param($text)
    $script:logBox.AppendText("`n$((Get-Date -Format 'HH:mm:ss')) $text")
    $script:logBox.ScrollToCaret()
    Write-Log $text
}

function Update-Status {
    param($text, $color)
    $script:statusDot.ForeColor = $color
    $script:statusLabel.Text = $text
}

function Update-Cards {
    $s = Get-ServiceStatus
    $colorF = if ($s.FrontendRunning) { "#3fb950" } else { "#484f58" }
    $colorB = if ($s.BackendRunning) { "#3fb950" } else { "#484f58" }
    $script:cardFrontend.Controls[0].ForeColor = $colorF
    $script:cardBackend.Controls[0].ForeColor = $colorB
}

function Stop-Services {
    Write-LogBox "Arret des serveurs..."
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    $script:running = $false
    $script:launchBtn.Text = "LANCER BIZFACTORY"
    $script:launchBtn.BackColor = "#238636"
    Update-Status "Arrete" "#484f58"
    Update-Cards
    Write-LogBox "Serveurs arretes"
}

function Start-Services {
    Write-LogBox "Demarrage des serveurs..."

    if (Test-Path (Join-Path $script:serverDir "package.json")) {
        Push-Location $script:serverDir
        Start-Process "npx.cmd" -ArgumentList "tsx","src/index.ts" -WindowStyle Hidden
        Pop-Location
        Write-LogBox "Backend demarre (port 3001)"
    }

    Start-Sleep 2

    Push-Location $script:rootDir
    Start-Process "npx.cmd" -ArgumentList "vite","--host" -WindowStyle Hidden
    Pop-Location
    Write-LogBox "Frontend demarre (port 5173)"

    Start-Sleep 3
    $script:running = $true
    $script:launchBtn.Text = "ARRETER"
    $script:launchBtn.BackColor = "#da3633"
    Update-Status "En ligne" "#3fb950"
    Update-Cards
    Start-Process "http://localhost:5173"
    Write-LogBox "BizFactory est pret ! http://localhost:5173"
}

function Toggle-Services {
    if ($script:running) { Stop-Services }
    else { Start-Services }
}

# ── Timer ──────────────────────────────────────────
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 5000
$timer.Add_Tick({ Update-Cards })
$timer.Start()

# ── Launch ─────────────────────────────────────────
Write-Log "Launcher started"
[void]$form.ShowDialog()

$timer.Stop()
$notifyIcon.Visible = $false
