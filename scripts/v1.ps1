#Requires -Version 5.1
param(
    [ValidateSet('Start', 'Verify', 'Environment', 'Catalogue', 'Build', 'Database', 'Smoke')]
    [string] $Action = 'Verify',
    [string] $BaseUrl
)
$ErrorActionPreference = 'Stop'
function Invoke-Checked {
    param([string] $Program, [string[]] $Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with code $LASTEXITCODE." }
}
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    switch ($Action) {
        'Start' {
            Invoke-Checked npm.cmd @('run', 'build:web')
            $worker = Start-Process -FilePath npm.cmd -ArgumentList 'run', 'dev:api' -WindowStyle Hidden -PassThru
            try { Invoke-Checked npm.cmd @('run', 'dev', '-w', 'apps/web-vite', '--', '--mode', 'local-test') }
            finally {
                if (-not $worker.HasExited) { & taskkill.exe /PID $worker.Id /T /F | Out-Null }
            }
        }
        'Verify' {
            Invoke-Checked npm.cmd @('ci')
            Invoke-Checked npm.cmd @('run', 'typecheck')
            Invoke-Checked npm.cmd @('test')
            Invoke-Checked node @('apps/api/scripts/verify-catalogue.mjs')
            Invoke-Checked npm.cmd @('run', 'build:web')
            Invoke-Checked npm.cmd @('run', 'build:test', '-w', 'apps/web-vite')
            Invoke-Checked npm.cmd @('exec', '--', 'playwright', 'install', 'chromium')
            Invoke-Checked npm.cmd @('run', 'test:e2e', '-w', 'apps/web-vite')
            Invoke-Checked npm.cmd @('run', 'build:api')
            Invoke-Checked npm.cmd @('audit', '--omit=dev')
            Invoke-Checked node @('apps/api/scripts/verify-release.mjs')
        }
        'Environment' { Invoke-Checked node @('apps/api/scripts/verify-release.mjs', '--environment') }
        'Catalogue' {
            $previous = $env:SUPABASE_DB_URL
            try {
                Remove-Item Env:SUPABASE_DB_URL -ErrorAction SilentlyContinue
                Invoke-Checked npm.cmd @('run', 'import:catalogue', '-w', 'apps/api')
            }
            finally { if ($null -ne $previous) { $env:SUPABASE_DB_URL = $previous } }
        }
        'Build' {
            Invoke-Checked npm.cmd @('run', 'build:web')
            Invoke-Checked npm.cmd @('run', 'build:api')
            Invoke-Checked node @('apps/api/scripts/verify-release.mjs')
        }
        'Database' {
            if (-not $env:PGSERVICE -and -not ($env:PGHOST -and $env:PGDATABASE -and $env:PGUSER)) {
                throw 'Set PGSERVICE or PGHOST, PGDATABASE and PGUSER for the confirmed database.'
            }
            Invoke-Checked psql @('-X', '-w', '-v', 'ON_ERROR_STOP=1', '-f', 'scripts/verify-database.sql')
        }
        'Smoke' {
            if (-not $BaseUrl) { throw 'Supply the confirmed HTTPS production origin in -BaseUrl.' }
            Invoke-Checked node @('apps/api/scripts/verify-deploy.mjs', $BaseUrl)
        }
    }
}
finally { Pop-Location }
