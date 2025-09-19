# === CONFIGURATION ===
$ConfigPath  = "C:\Windows\Temp\student_config.json"
$TimeLogPath = "C:\Windows\Temp\student_time_used.log"
$CheckInterval = 60   # seconds
# =====================

function Get-Configuration {
    if (-not (Test-Path $ConfigPath)) {
        Write-Error "Config file not found: $ConfigPath"
        exit 1
    }

    $content = Get-Content $ConfigPath -Raw
    if ([string]::IsNullOrWhiteSpace($content)) {
        Write-Host "[INFO] Config file is empty. Waiting for next interval..."
        return $null
    }

    try {
        return $content | ConvertFrom-Json
    } catch {
        Write-Error "Invalid JSON in config."
        exit 1
    }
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

function Set-UsedTime([int]$t) {
    $log = @{
        Date        = (Get-Date).ToString("yyyy-MM-dd")
        UsedSeconds = $t
    }
    $log | ConvertTo-Json | Out-File $TimeLogPath -Force
}

function Test-AppRunning {
    param($exePath)
    if ([string]::IsNullOrWhiteSpace($exePath)) { return $false }
    $procName = [System.IO.Path]::GetFileNameWithoutExtension($exePath)
    return @(Get-Process -Name $procName -ErrorAction SilentlyContinue).Count -gt 0
}

function Start-Application {
    param($exePath)
    if ([string]::IsNullOrWhiteSpace($exePath)) { return }
    if (-not (Test-AppRunning $exePath)) {
        Write-Host "[INFO] Launching $exePath"
        Start-Process -FilePath $exePath -ErrorAction SilentlyContinue
    }
}

function Update-Logic {
    $cfg = Get-Configuration
    if (-not $cfg) {
        # Config empty — skip this interval
        return $true
    }

    $now = Get-Date
    $start = [DateTime]::ParseExact($cfg.StartTime, "HH:mm", $null)
    $end   = [DateTime]::ParseExact($cfg.EndTime, "HH:mm", $null)
    if ($end -lt $start) { $end = $end.AddDays(1) } # overnight support

    $used = Get-UsedTime
    $remaining = [int]$cfg.MaxDailySeconds - $used

    Write-Host "[INFO] Now=$now | Allowed=$($cfg.MaxDailySeconds) | Used=$used | Remaining=$remaining"

    # === Scenario 1 & 2: Before Start or Missed Start ===
    if ($now -lt $start) {
        Write-Host "[WAIT] Before start time. Do nothing, let scheduler run."
        return $true
    }
    if ($now -gt $end -and $used -eq 0) {
        Write-Host "[WAIT] After window but no usage logged. Leaving for scheduler."
        return $true
    }

    # === Scenario 3: Usage allowed ===
    if ($remaining -gt 0) {
        Write-Host "[RUN] Usage not complete. Ensuring app runs."
        Start-Application $cfg.AllowedApplication
        return $true
    } else {
        Write-Host "[DONE] Usage completed. Nothing to do."
        return $true
    }
}

# === MAIN LOOP ===
Write-Host "[START] Xplorer Watchdog - $(Get-Date)"
$continue = Update-Logic

while ($continue) {
    Start-Sleep -Seconds $CheckInterval

    $cfg = Get-Configuration
    if ($null -ne $cfg -and (Test-AppRunning $cfg.AllowedApplication)) {
        $used = Get-UsedTime
        $newUsed = $used + $CheckInterval
        Set-UsedTime $newUsed
        Write-Host "[LOG] Incremented usage by $CheckInterval sec. Total=$newUsed"
    }

    $continue = Update-Logic
}

Write-Host "[END] Watchdog finished."
# === END OF SCRIPT ===
