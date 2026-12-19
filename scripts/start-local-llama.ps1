param(
    [string]$ModelPath = 'G:\models\qwen3-4b\Qwen3-4B-Instruct-2507-UD-Q2_K_XL.gguf',
    [string]$LlamaServerPath = 'G:\tools\llama.cpp\vulkan\llama-server.exe',
    [int]$Port = 9931
)

$ErrorActionPreference = 'Stop'
$hostAddress = '127.0.0.1'
$allowedOrigin = 'https://research.teamagents.top'

if (-not (Test-Path -LiteralPath $LlamaServerPath -PathType Leaf)) {
    throw "llama.cpp server executable was not found: $LlamaServerPath"
}
if (-not (Test-Path -LiteralPath $ModelPath -PathType Leaf)) {
    throw "GGUF model file was not found: $ModelPath"
}

$healthUrl = "http://${hostAddress}:$Port/health"
try {
    $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 3
    $models = Invoke-RestMethod -Uri "http://${hostAddress}:$Port/v1/models" -TimeoutSec 3
    if ($health.status -eq 'ok' -and $models.data.Count -gt 0) {
        Write-Output "llama.cpp is already ready at http://${hostAddress}:$Port. The model remains on this computer."
        exit 0
    }
} catch {
    # Start a new local service below.
}

$logDirectory = Join-Path $env:LOCALAPPDATA 'YanXuResearch'
New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
$stdoutPath = Join-Path $logDirectory 'llama-server.log'
$stderrPath = Join-Path $logDirectory 'llama-server-error.log'
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
    throw "Port $Port is already in use by a service that did not identify itself as llama.cpp. Choose another port or stop that service."
}
$startInfo = [System.Diagnostics.ProcessStartInfo]::new()
$startInfo.FileName = (Resolve-Path -LiteralPath $LlamaServerPath).Path
$startInfo.WorkingDirectory = Split-Path -LiteralPath $startInfo.FileName
$startInfo.UseShellExecute = $false
$startInfo.CreateNoWindow = $true
$startInfo.ArgumentList.Add('--log-file')
$startInfo.ArgumentList.Add($stdoutPath)
$startInfo.ArgumentList.Add('-m')
$startInfo.ArgumentList.Add((Resolve-Path -LiteralPath $ModelPath).Path)
$startInfo.ArgumentList.Add('--host')
$startInfo.ArgumentList.Add($hostAddress)
$startInfo.ArgumentList.Add('--port')
$startInfo.ArgumentList.Add([string]$Port)
$startInfo.ArgumentList.Add('--ctx-size')
$startInfo.ArgumentList.Add('4096')
$startInfo.ArgumentList.Add('--cors-origins')
$startInfo.ArgumentList.Add($allowedOrigin)
$process = [System.Diagnostics.Process]::Start($startInfo)
if (-not $process) { throw 'Could not start llama.cpp.' }

for ($attempt = 0; $attempt -lt 180; $attempt++) {
    Start-Sleep -Seconds 1
    try {
        $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
        $models = Invoke-RestMethod -Uri "http://${hostAddress}:$Port/v1/models" -TimeoutSec 2
        if ($health.status -eq 'ok' -and $models.data.Count -gt 0) {
            Write-Output "Local model is ready at http://${hostAddress}:$Port. The listener is bound to loopback and accepts the research site origin only."
            Write-Output "Process ID: $($process.Id)"
            Write-Output "Log: $stdoutPath"
            exit 0
        }
    } catch {
        if ($process.HasExited) {
            throw "llama.cpp exited before it became ready. See $stdoutPath"
        }
    }
}
throw "llama.cpp did not become ready within 180 seconds. See $stdoutPath"
