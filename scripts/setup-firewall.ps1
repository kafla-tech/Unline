<#
.SYNOPSIS
    Opens Windows Firewall inbound rules for UniLine Backend (8000) and Web (5173) on Private Wi-Fi networks.
    Run this script as Administrator.
#>
New-NetFirewallRule -DisplayName "UniLine Backend API (TCP 8000)" -Direction Inbound -LocalPort 8000 -Protocol TCP -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "UniLine Web Portal (TCP 5173)" -Direction Inbound -LocalPort 5173 -Protocol TCP -Action Allow -Profile Private
Write-Host "[OK] Firewall rules added for ports 8000 and 5173 (Private network)." -ForegroundColor Green
