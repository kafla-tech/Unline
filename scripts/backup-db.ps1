<#
.SYNOPSIS
    Creates timestamped PostgreSQL backups for both uniline_auth and uniline_academic databases.
#>
param(
    [string]$PgHost = "localhost",
    [int]$PgPort = 5432,
    [string]$PgUser = "postgres"
)

$Root = Split-Path -Parent $PSScriptRoot
$BackupDir = Join-Path $Root "database\backups"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$Stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$AuthFile = Join-Path $BackupDir "uniline_auth_${Stamp}.dump"
$AcademicFile = Join-Path $BackupDir "uniline_academic_${Stamp}.dump"

Write-Host "[BACKUP] Dumping uniline_auth -> $AuthFile"
pg_dump -h $PgHost -p $PgPort -U $PgUser -Fc -f $AuthFile uniline_auth
Write-Host "[BACKUP] Dumping uniline_academic -> $AcademicFile"
pg_dump -h $PgHost -p $PgPort -U $PgUser -Fc -f $AcademicFile uniline_academic
Write-Host "[OK] Backups completed." -ForegroundColor Green
