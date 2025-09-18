# === CONFIGURATION ===
$ConfigPath    = "C:\Windows\Temp\student_config.json"
$TimeLogPath   = "C:\Windows\Temp\student_time_used.log"
$CheckInterval = 1000   # seconds
# =====================

function Get-Configuration {
    if (Test-Path $ConfigPath) {
        try {
            return Get-Content $ConfigPath | ConvertFrom-Json
        } catch {
            Write-Warning "[WARN] Config file invalid JSON. Exiting."
            exit 1
        }
    }
    else {
        Write-Warning "[WARN] Config not found at $ConfigPath"
        exit 1
    }
}

function Get-TodaysAllowedSeconds {
    $cfg = Get-Configuration
    $start = [DateTime]::ParseExact($cfg.StartTime, "HH:mm", $null)
    $end   = [DateTime]::ParseExact($cfg.EndTime, "HH:mm", $null)

    if ($end -lt $start) { $end = $end.AddDays(1) } # handle overnight schedules
    return [int]($end - $start).TotalSeconds
}

function Get-UsedTime {
    if (Test-Path $TimeLogPath) {
        try {
            $log = Get-Content $TimeLogPath | ConvertFrom-Json
            if ($log.Date -eq (Get-Date).ToString("yyyy-MM-dd")) {
                return [int]$log.UsedSeconds
            }
        } catch { }
    }
    return 0
}

function Set-UsedTime {
    param([int]$t)
    $log = @{
        Date        = (Get-Date).ToString("yyyy-MM-dd")
        UsedSeconds = $t
    }
    $log | ConvertTo-Json | Out-File $TimeLogPath -Force
}

function Test-AppRunning {
    $cfg = Get-Configuration
    return @(Get-Process -Name $cfg.AllowedApplication -ErrorAction SilentlyContinue).Count -gt 0
}

function Start-Application {
    $cfg = Get-Configuration
    if (-not (Test-AppRunning)) {
        Write-Host "[INFO] Launching $($cfg.AllowedApplication)"
        Start-Process -FilePath $cfg.AllowedApplication -ErrorAction SilentlyContinue
    }
}

function Stop-Application {
    $cfg = Get-Configuration
    if (Test-AppRunning) {
        Write-Host "[INFO] Closing $($cfg.AllowedApplication)"
        Stop-Process -Name $cfg.AllowedApplication -ErrorAction SilentlyContinue -Force
    }
}

function Update-Watchdog {
    $allowed   = Get-TodaysAllowedSeconds
    $used      = Get-UsedTime
    $remaining = $allowed - $used

    Write-Host "[INFO] Allowed=$allowed | Used=$used | Remaining=$remaining sec"

    if ($remaining -le 0) {
        Write-Host "[STOP] Time expired. Closing app."
        Stop-Application
        return $false
    }
    else {
        Write-Host "[OK] Time remains. Ensuring app is running."
        Start-Application
        return $true
    }
}

# === MAIN LOOP ===
Write-Host "[START] Xplorer Watchdog Started - $(Get-Date)"
$shouldContinue = Update-Watchdog
$lastCheck = Get-Date

while ($shouldContinue) {
    $now = Get-Date
    $elapsed = ($now - $lastCheck).TotalSeconds
    $lastCheck = $now

    if ($elapsed -gt 0) {
        $used = Get-UsedTime
        Set-UsedTime ($used + [math]::Round($elapsed))
        Write-Host "[LOG] Logged $elapsed sec of usage."
    }

    $shouldContinue = Update-Watchdog
    Start-Sleep -Seconds $CheckInterval
}

Write-Host "[END] Watchdog finished for today."
