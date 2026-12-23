#Requires -Version 5.1
param([Parameter(Mandatory)] [string] $BackupPath)
$ErrorActionPreference = 'Stop'
if (-not $env:PGSERVICE -and -not ($env:PGHOST -and $env:PGDATABASE -and $env:PGUSER)) {
    throw 'Set PGSERVICE or PGHOST, PGDATABASE and PGUSER for the confirmed database.'
}
$target = [IO.Path]::GetFullPath($BackupPath)
$repo = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '../..')).FullName
$repoPrefix = $repo.TrimEnd('\') + '\'
if ($target.StartsWith($repoPrefix, [StringComparison]::OrdinalIgnoreCase) -or (Test-Path -LiteralPath $target)) {
    throw 'Provide a new backup filename in a private directory outside the repository.'
}
$pending = "$target.partial"
if (Test-Path -LiteralPath $pending) { throw 'A partial backup already exists at the supplied destination.' }
& pg_dump --no-password --format=custom --file=$pending --schema=public --schema=resource_catalogue_private
if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed. Treat any partial file as private and incomplete.' }
& pg_restore --list $pending | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Archive validation failed.' }
Move-Item -LiteralPath $pending -Destination $target
Write-Output 'Application schema and data backup created and archive catalogue validated.'
