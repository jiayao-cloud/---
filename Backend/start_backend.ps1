$ErrorActionPreference = 'Stop'

$projectBackend = "c:\Users\X\Desktop\PRISM\PRISM\Backend"
$port = 5000

Write-Host "[PRISM] Checking existing listener on port $port..." -ForegroundColor Cyan
$conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) {
  $oldPid = $conn.OwningProcess
  Write-Host "[PRISM] Found existing process on $port: PID=$oldPid, stopping..." -ForegroundColor Yellow
  Stop-Process -Id $oldPid -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
}

Write-Host "[PRISM] Starting backend with explicit app-dir..." -ForegroundColor Cyan
$python = "python"
$args = @(
  "-m", "uvicorn",
  "api_app:app",
  "--app-dir", $projectBackend,
  "--host", "0.0.0.0",
  "--port", "$port"
)

$proc = Start-Process -FilePath $python -ArgumentList $args -PassThru -WindowStyle Normal
Start-Sleep -Seconds 2

function Test-Endpoint($url) {
  try {
    $resp = Invoke-WebRequest -Uri $url -Method Get -TimeoutSec 5 -UseBasicParsing
    return "OK ($($resp.StatusCode))"
  }
  catch {
    if ($_.Exception.Response) {
      return "FAIL ($($_.Exception.Response.StatusCode.value__))"
    }
    return "FAIL (NO_RESPONSE)"
  }
}

$health = Test-Endpoint "http://localhost:$port/api/health"
$methods = Test-Endpoint "http://localhost:$port/api/attack-methods"
$docs = Test-Endpoint "http://localhost:$port/docs"

Write-Host ""
Write-Host "[PRISM] Backend PID: $($proc.Id)" -ForegroundColor Green
Write-Host "[PRISM] /api/health         => $health"
Write-Host "[PRISM] /api/attack-methods => $methods"
Write-Host "[PRISM] /docs               => $docs"
Write-Host ""
Write-Host "If attack-methods is FAIL, make sure you are in the correct project and api_app.py contains that route." -ForegroundColor Yellow
Write-Host ""
Write-Host "Backend running. To stop: Stop-Process -Id $($proc.Id)" -ForegroundColor Cyan
