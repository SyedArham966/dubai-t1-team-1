[CmdletBinding()]
param(
    [ValidateSet('Install','Start','Stop','Restart','Status','Health','Seed','Migrate')]
    [string]$Action = 'Install',
    [string]$RepoRoot = '',
    [string]$EnvFile = '',
    [switch]$ForceRecreateEnv,
    [switch]$SkipSeed,
    [switch]$NoBuild
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
    $cwd = (Get-Location).Path
    $cwdCompose = Join-Path $cwd 'deploy\docker-compose.prod.yml'
    if (Test-Path -LiteralPath $cwdCompose) {
        $RepoRoot = $cwd
    } else {
        $scriptRoot = $PSScriptRoot
        if (-not [string]::IsNullOrWhiteSpace($scriptRoot)) {
            $candidate = Join-Path $scriptRoot '..\..'
            $candidateCompose = Join-Path $candidate 'deploy\docker-compose.prod.yml'
            if (Test-Path -LiteralPath $candidateCompose) {
                $RepoRoot = Convert-Path $candidate
            }
        }
    }

    if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
        throw 'Could not determine RepoRoot. Run the installer from repository root, or pass -RepoRoot explicitly.'
    }
}

if ([string]::IsNullOrWhiteSpace($EnvFile)) {
    $EnvFile = Join-Path $RepoRoot 'deploy\.env.prod'
}

$ComposeFile = Join-Path $RepoRoot 'deploy\docker-compose.prod.yml'
$EnvTemplate = Join-Path $RepoRoot 'deploy\.env.prod.example'
$ModelFile = Join-Path $RepoRoot 'ml_artifacts\intent_model_v1.joblib'

function Write-Step([string]$Message) {
    Write-Host "[LibManageSetup] $Message" -ForegroundColor Cyan
}

function Require-Path([string]$Path, [string]$Label) {
    if (-not (Test-Path -LiteralPath $Path)) {
        throw "$Label not found: $Path"
    }
}

function Require-Command([string]$Name) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command not found: $Name"
    }
}

function New-RandomToken([int]$Length = 64) {
    # Keep characters compose-safe (avoid '$' and shell/meta expansion characters).
    $alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'
    $chars = for ($i = 0; $i -lt $Length; $i++) {
        $alphabet[(Get-Random -Minimum 0 -Maximum $alphabet.Length)]
    }
    -join $chars
}

function Set-EnvValue([string]$Path, [string]$Key, [string]$Value) {
    $content = @()
    if (Test-Path -LiteralPath $Path) {
        $content = Get-Content -LiteralPath $Path
    }
    $pattern = "^$([Regex]::Escape($Key))="
    $updated = $false
    for ($i = 0; $i -lt $content.Count; $i++) {
        if ($content[$i] -match $pattern) {
            $content[$i] = "$Key=$Value"
            $updated = $true
            break
        }
    }
    if (-not $updated) {
        $content += "$Key=$Value"
    }
    Set-Content -LiteralPath $Path -Value $content -Encoding UTF8
}

function Initialize-EnvFile {
    if ($ForceRecreateEnv -or -not (Test-Path -LiteralPath $EnvFile)) {
        Write-Step "Creating env file: $EnvFile"
        Copy-Item -LiteralPath $EnvTemplate -Destination $EnvFile -Force
    } else {
        Write-Step "Using existing env file: $EnvFile"
    }

    $secret = New-RandomToken 64
    # Keep DB password stable for local repeated installs unless user edits manually.
    $dbPassword = 'lexi_local_password'

    # Local-safe defaults for one-click setup.
    Set-EnvValue $EnvFile 'APP_DOMAIN' 'localhost'
    Set-EnvValue $EnvFile 'ACME_EMAIL' 'local@libmanage.local'
    Set-EnvValue $EnvFile 'DJANGO_DEBUG' 'False'
    Set-EnvValue $EnvFile 'POSTGRES_DB' 'lexi'
    Set-EnvValue $EnvFile 'POSTGRES_USER' 'lexi'
    Set-EnvValue $EnvFile 'POSTGRES_PASSWORD' $dbPassword
    Set-EnvValue $EnvFile 'DJANGO_SECRET_KEY' $secret
    Set-EnvValue $EnvFile 'DJANGO_ALLOWED_HOSTS' 'localhost,127.0.0.1'
    Set-EnvValue $EnvFile 'DJANGO_CORS_ALLOWED_ORIGINS' 'http://localhost,http://127.0.0.1,http://localhost:5500,http://127.0.0.1:5500'
    Set-EnvValue $EnvFile 'DJANGO_CSRF_TRUSTED_ORIGINS' 'http://localhost,http://127.0.0.1'
    Set-EnvValue $EnvFile 'DJANGO_REQUIRE_POSTGRES' 'True'
    Set-EnvValue $EnvFile 'DJANGO_SECURE_SSL_REDIRECT' 'False'

    Set-EnvValue $EnvFile 'DJANGO_EMAIL_BACKEND' 'django.core.mail.backends.console.EmailBackend'
    Set-EnvValue $EnvFile 'DJANGO_EMAIL_HOST' 'localhost'
    Set-EnvValue $EnvFile 'DJANGO_EMAIL_PORT' '25'
    Set-EnvValue $EnvFile 'DJANGO_EMAIL_HOST_USER' ''
    Set-EnvValue $EnvFile 'DJANGO_EMAIL_HOST_PASSWORD' ''
    Set-EnvValue $EnvFile 'DJANGO_EMAIL_USE_TLS' 'False'
    Set-EnvValue $EnvFile 'DJANGO_DEFAULT_FROM_EMAIL' 'noreply@localhost'

    Set-EnvValue $EnvFile 'DJANGO_CACHE_URL' 'redis://redis:6379/1'
    Set-EnvValue $EnvFile 'CHATBOT_CONTEXT_CACHE_TTL_SECONDS' '604800'
    Set-EnvValue $EnvFile 'DRF_THROTTLE_ML_PREDICT' '60/minute'
    Set-EnvValue $EnvFile 'DRF_THROTTLE_ML_CHAT' '45/minute'
    Set-EnvValue $EnvFile 'ML_MODEL_VERSION' 'intent_model_v1'
    Set-EnvValue $EnvFile 'ML_MODEL_PATH' '/app/ml_artifacts/intent_model_v1.joblib'
    Set-EnvValue $EnvFile 'CHATBOT_LLM_ENABLED' 'False'
    Set-EnvValue $EnvFile 'CHATBOT_LLM_MODEL' 'gpt-5-mini'
    Set-EnvValue $EnvFile 'CHATBOT_LLM_TIMEOUT_SECONDS' '8'
    Set-EnvValue $EnvFile 'CHATBOT_LLM_MAX_OUTPUT_TOKENS' '220'
    Set-EnvValue $EnvFile 'OPENAI_API_KEY' ''
    Set-EnvValue $EnvFile 'OPENAI_BASE_URL' 'https://api.openai.com'

    Set-EnvValue $EnvFile 'HOLD_JOBS_INTERVAL_SECONDS' '300'
    Set-EnvValue $EnvFile 'GUNICORN_TIMEOUT' '120'
    Set-EnvValue $EnvFile 'GUNICORN_WORKERS' '2'
}

function Invoke-Compose([string[]]$ComposeArgs) {
    $args = @('compose', '--env-file', $EnvFile, '-f', $ComposeFile) + $ComposeArgs
    $previousPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $lines = & docker @args 2>&1
        foreach ($line in $lines) {
            if ($line -is [System.Management.Automation.ErrorRecord]) {
                Write-Host $line.ToString()
            } else {
                Write-Host $line
            }
        }
    } finally {
        $ErrorActionPreference = $previousPreference
    }
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) {
        throw "docker compose failed with exit code $exitCode"
    }
}

function Wait-ForHealth([int]$TimeoutSeconds = 180) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    $url = 'http://127.0.0.1/api/health/'
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-RestMethod -Uri $url -Method GET -TimeoutSec 10
            if ($null -ne $resp) {
                Write-Step "Health endpoint is reachable"
                return
            }
        } catch {
            Start-Sleep -Seconds 3
        }
    }
    throw "Timed out waiting for API health at $url"
}

function Test-ChatbotApi {
    Write-Step 'Testing auth login and chatbot endpoint'
    $loginBody = @{ username = '21749892'; password = 'Apply@2024' } | ConvertTo-Json
    $login = Invoke-RestMethod -Uri 'http://127.0.0.1/api/auth/login/' -Method POST -ContentType 'application/json' -Body $loginBody -TimeoutSec 20
    if (-not $login.access) {
        throw 'Login test failed: access token missing'
    }

    $headers = @{ Authorization = "Bearer $($login.access)" }
    $chatBody = @{ text = 'Do you have Organic Chemistry by Bruice?' } | ConvertTo-Json
    $chat = Invoke-RestMethod -Uri 'http://127.0.0.1/api/v1/ml/chat/' -Method POST -Headers $headers -ContentType 'application/json' -Body $chatBody -TimeoutSec 30

    if (-not $chat.reply) {
        throw 'Chatbot test failed: reply missing'
    }
    Write-Step "Chatbot test passed: $($chat.reply)"
}

function Run-Install {
    Write-Step "Repo root: $RepoRoot"
    Require-Path $ComposeFile 'Compose file'
    Require-Path $EnvTemplate 'Env template'
    Require-Path $ModelFile 'ML model artifact'

    Require-Command docker
    docker info | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker is not running. Start Docker Desktop and retry.'
    }

    Initialize-EnvFile

    if ($ForceRecreateEnv) {
        Write-Step 'Force mode enabled: resetting compose stack and volumes'
        Invoke-Compose @('down','-v','--remove-orphans')
    }

    Write-Step 'Starting stack (db, redis, backend, jobs, caddy)'
    $upArgs = @('up', '-d')
    if (-not $NoBuild) {
        $upArgs += '--build'
    }
    Invoke-Compose $upArgs

    if (-not $SkipSeed) {
        Write-Step 'Waiting for backend startup migrations to complete'
        Wait-ForHealth
        Write-Step 'Seeding demo data'
        Invoke-Compose @('exec','-T','backend','python','scripts/seed_full_demo_data.py')
    }

    Wait-ForHealth
    Test-ChatbotApi

    Write-Step 'Install completed successfully'
    Write-Host ''
    Write-Host 'Access URLs:' -ForegroundColor Green
    Write-Host '  Website: http://127.0.0.1/'
    Write-Host '  API Docs: http://127.0.0.1/api/docs/'
    Write-Host ''
    Write-Host 'Demo login credentials:' -ForegroundColor Green
    Write-Host '  Username: 21749892'
    Write-Host '  Password: Apply@2024'
}

function Run-Start {
    Initialize-EnvFile
    $upArgs = @('up','-d')
    if (-not $NoBuild) {
        $upArgs += '--build'
    }
    Invoke-Compose $upArgs
}

function Run-Stop {
    Invoke-Compose @('down')
}

function Run-Restart {
    Run-Stop
    Run-Start
}

function Run-Status {
    Invoke-Compose @('ps')
}

function Run-Health {
    Wait-ForHealth
    Test-ChatbotApi
}

function Run-Seed {
    Invoke-Compose @('exec','-T','backend','python','scripts/seed_full_demo_data.py')
}

function Run-Migrate {
    Invoke-Compose @('exec','-T','backend','python','manage.py','migrate')
}

Push-Location $RepoRoot
try {
    switch ($Action) {
        'Install' { Run-Install }
        'Start' { Run-Start }
        'Stop' { Run-Stop }
        'Restart' { Run-Restart }
        'Status' { Run-Status }
        'Health' { Run-Health }
        'Seed' { Run-Seed }
        'Migrate' { Run-Migrate }
        default { throw "Unsupported action: $Action" }
    }
} finally {
    Pop-Location
}
