<#
.SYNOPSIS
    Restores PostgreSQL backups for uniline_auth and uniline_academic databases.
#>
param(
    [Parameter(Mandatory=$true)][string]$AuthDumpFile,
    [Parameter(Mandatory=$true)][string]$AcademicDumpFile,
    [string]$PgHost = "localhost",
    [int]$PgPort = 5432,
    [string]$PgUser = "postgres"
)

Write-Host "[RESTORE] Restoring uniline_auth from $AuthDumpFile"
pg_restore -h $PgHost -p $PgPort -U $PgUser --clean --if-exists -d uniline_auth $AuthDumpFile

Write-Host "[RESTORE] Restoring uniline_academic from $AcademicDumpFile"
pg_restore -h $PgHost -p $PgPort -U $PgUser --clean --if-exists -d uniline_academic $AcademicDumpFile

Write-Host "[OK] Databases restored." -ForegroundColor Green
