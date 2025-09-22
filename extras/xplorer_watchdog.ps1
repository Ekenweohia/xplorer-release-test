# ===============================================
# Xplorer Watchdog - PS/EXE Ready Version
# ===============================================

# === CONFIGURATION ===
$ConfigPath    = "C:\Windows\Temp\student_config.json"
$TimeLogPath   = "C:\Windows\Temp\student_time_used.log"
$CheckInterval = 60   # seconds

$TaskNames = @{
    "OnLogon"  = "XplorerWatchdog_OnLogon"
    "OnBoot"   = "XplorerWatchdog_OnBoot"
    "Periodic" = "XplorerWatchdog_Periodic"
}

# === DETERMINE SCRIPT PATH ===
try {
    $SelfPath = $MyInvocation.MyCommand.Path
    if ([string]::IsNullOrWhiteSpace($SelfPath)) { $SelfPath = $PSCommandPath }
    $SelfPathQuoted = "`"$SelfPath`""
} catch {
    Write-Warning "Cannot determine script path. Scheduled tasks may fail."
    $SelfPathQuoted = "powershell.exe"
}

# =====================
# HELPER FUNCTIONS
# =====================

# Create config file if missing
function Initialize-Config {
    if (-not (Test-Path $ConfigPath)) {
        $default = @{
            AllowedApplication = "notepad.exe"
            StartTime = "08:00"
            EndTime   = "20:00"
            MaxDailySeconds = 120
        }
        $default | ConvertTo-Json | Out-File $ConfigPath -Force
        Write-Host "[INFO] Default config created at $ConfigPath"
    }
}

# Create time log file if missing
function Initialize-TimeLog {
    if (-not (Test-Path $TimeLogPath)) {
        $log = @{
            Date = (Get-Date).ToString("yyyy-MM-dd")
            UsedSeconds = 0
        }
        $log | ConvertTo-Json | Out-File $TimeLogPath -Force
        Write-Host "[INFO] Time log created at $TimeLogPath"
    }
}

# Load configuration
function Get-Configuration {
    try {
        return Get-Content $ConfigPath -Raw | ConvertFrom-Json
    } catch {
        Write-Warning "Invalid or unreadable config. Using default."
        Initialize-Config
        return Get-Content $ConfigPath -Raw | ConvertFrom-Json
    }
}

# Read used seconds
function Get-UsedTime {
    try {
        $log = Get-Content $TimeLogPath -Raw | ConvertFrom-Json
        if ($log.Date -eq (Get-Date).ToString("yyyy-MM-dd")) { return [int]$log.UsedSeconds }
    } catch { Write-Warning "Failed to read usage log." }
    return 0
}

# Write used seconds
function Set-UsedTime([int]$seconds) {
    $log = @{
        Date = (Get-Date).ToString("yyyy-MM-dd")
        UsedSeconds = $seconds
    }
    $log | ConvertTo-Json | Out-File $TimeLogPath -Force
}

# Check if app is running
function Test-AppRunning {
    param([string]$ExePath)
    if ([string]::IsNullOrWhiteSpace($ExePath)) { return $false }
    $procName = [System.IO.Path]::GetFileNameWithoutExtension($ExePath)
    return @(Get-Process -Name $procName -ErrorAction SilentlyContinue).Count -gt 0
}

# Start app if not running
function Start-Application {
    param([string]$ExePath)
    if ([string]::IsNullOrWhiteSpace($ExePath)) { return }
    if (-not (Test-AppRunning $ExePath)) {
        Write-Host "[INFO] Launching $ExePath"
        Start-Process -FilePath $ExePath -Verb RunAs -ErrorAction SilentlyContinue
    }
}

# Register tasks
function Register-Tasks {
    foreach ($key in $TaskNames.Keys) {
        $taskName = $TaskNames[$key]
        try {
            schtasks /Query /TN $taskName 2>$null
            if ($LASTEXITCODE -ne 0) {
                Write-Host "[TASK] Creating task: $taskName"
                switch ($key) {
                    "OnLogon"  { schtasks /Create /TN $taskName /TR $SelfPathQuoted /SC ONLOGON /RL HIGHEST /RU SYSTEM /F | Out-Null }
                    "OnBoot"   { schtasks /Create /TN $taskName /TR $SelfPathQuoted /SC ONSTART  /RL HIGHEST /RU SYSTEM /F | Out-Null }
                    "Periodic" { schtasks /Create /TN $taskName /TR $SelfPathQuoted /SC MINUTE /MO 5 /RL HIGHEST /RU SYSTEM /F | Out-Null }
                }
                Write-Host "[TASK] Task $taskName created"
            } else { Write-Host "[TASK] Task exists: $taskName" }
        } catch { Write-Warning "Failed to create/query task $taskName" }
    }
}

# Update logic
function Update-Logic {
    $cfg = Get-Configuration
    if ($null -eq $cfg) { return }

    $now   = Get-Date
    $start = [DateTime]::ParseExact($cfg.StartTime, "HH:mm", $null)
    $end   = [DateTime]::ParseExact($cfg.EndTime, "HH:mm", $null)
    if ($end -lt $start) { $end = $end.AddDays(1) }

    $used      = Get-UsedTime
    $remaining = [int]$cfg.MaxDailySeconds - $used

    Write-Host "[INFO] Now=$now | Used=$used | Remaining=$remaining"

    if ($now -lt $start -or $now -gt $end) { return }

    if ($remaining -gt 0) {
        Start-Application $cfg.AllowedApplication
    } else {
        Write-Host "[DONE] Daily limit reached."
    }
}

# =====================
# MAIN
# =====================
Write-Host "[START] Xplorer Watchdog - $(Get-Date)"

# Ensure all required files exist
Initialize-Config
Initialize-TimeLog

# Register tasks
Register-Tasks

# Main loop
while ($true) {
    Start-Sleep -Seconds $CheckInterval
    try {
        $cfg = Get-Configuration
        if ($null -ne $cfg -and (Test-AppRunning $cfg.AllowedApplication)) {
            $used    = Get-UsedTime
            $newUsed = $used + $CheckInterval
            Set-UsedTime $newUsed
            Write-Host "[LOG] Incremented usage by $CheckInterval sec. Total=$newUsed"
        }
        Update-Logic
    } catch { Write-Warning "Loop error: $_" }
}
