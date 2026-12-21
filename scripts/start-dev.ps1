<#
.SYNOPSIS
    Starts UniLine Backend (FastAPI on 0.0.0.0:8000) and Web Portal (Vite on 0.0.0.0:5173).
#>
$Root = Split-Path -Parent $PSScriptRoot

$LocalIp = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.InterfaceAlias -notmatch "Loopback|vEthernet" -and $_.IPAddress -notlike "169.254.*" } |
    Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host "=================================================" -ForegroundColor Cyan
Write-Host "  UniLine University Management System (Dev)" -ForegroundColor Green
Write-Host "=================================================" -ForegroundColor Cyan
Write-Host "Backend Local:    http://localhost:8000"
Write-Host "Swagger Docs:     http://localhost:8000/docs"
Write-Host "Web Portal:       http://localhost:5173"
if ($LocalIp) {
    Write-Host "Wi-Fi Backend:    http://${LocalIp}:8000/api/v1/" -ForegroundColor Yellow
    Write-Host "Wi-Fi Web:        http://${LocalIp}:5173" -ForegroundColor Yellow
}
Write-Host "Android Emulator: http://10.0.2.2:8000/api/v1/"
Write-Host "=================================================" -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\web'; npm run dev"
