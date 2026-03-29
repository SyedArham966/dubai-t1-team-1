[CmdletBinding()]
param(
    [ValidateSet('Install','Start','Stop','Restart','Status','Health','Seed','Migrate','Wizard')]
    [string]$Action = 'Install',
    [string]$RepoRoot = '',
    [string]$EnvFile = '',
    [switch]$ForceRecreateEnv,
    [switch]$SkipSeed,
    [switch]$NoBuild,
    [switch]$SyncCode,
    [string]$InstallDir = '',
    [string]$ZipPath = '',
    [string]$GitRemote = 'https://bitbucket.org/curtincomputingprojects/dubai-t1-team-1.git',
    [string]$GitBranch = 'dev'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ComposeFile = ''
$EnvTemplate = ''
$ModelFile = ''
$ModelSourceFile = ''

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
    $alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'
    $chars = for ($i = 0; $i -lt $Length; $i++) {
        $alphabet[(Get-Random -Minimum 0 -Maximum $alphabet.Length)]
    }
    -join $chars
}

function Test-RepoRoot([string]$Path) {
    if ([string]::IsNullOrWhiteSpace($Path)) { return $false }
    $composePath = Join-Path $Path 'deploy\docker-compose.prod.yml'
    return (Test-Path -LiteralPath $composePath)
}

function Resolve-DefaultInstallDir {
    if (-not [string]::IsNullOrWhiteSpace($InstallDir)) {
        return $InstallDir
    }
    return (Join-Path $env:USERPROFILE 'Downloads\LibManageProduct')
}

function Resolve-RepoRoot {
    if (Test-RepoRoot $RepoRoot) {
        $script:RepoRoot = Convert-Path $RepoRoot
        return
    }

    $cwd = (Get-Location).Path
    if (Test-RepoRoot $cwd) {
        $script:RepoRoot = $cwd
        return
    }

    if (-not [string]::IsNullOrWhiteSpace($PSScriptRoot)) {
        $candidate = Join-Path $PSScriptRoot '..\..'
        if (Test-RepoRoot $candidate) {
            $script:RepoRoot = Convert-Path $candidate
            return
        }
    }

    $script:RepoRoot = ''
}

function Invoke-Git([string[]]$GitArgs, [string]$WorkingDir = '') {
    $invokeArgs = @()
    if (-not [string]::IsNullOrWhiteSpace($WorkingDir)) {
        $invokeArgs += '-C'
        $invokeArgs += $WorkingDir
    }
    $invokeArgs += $GitArgs
    & git @invokeArgs
    if ($LASTEXITCODE -ne 0) {
        throw "git command failed: git $($invokeArgs -join ' ')"
    }
}

function Ensure-RepoFromZip {
    Require-Path $ZipPath 'Zip package'
    $targetDir = Resolve-DefaultInstallDir
    if (-not (Test-Path -LiteralPath $targetDir)) {
        New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
    }
    Write-Step "Extracting zip package to $targetDir"
    Expand-Archive -LiteralPath $ZipPath -DestinationPath $targetDir -Force

    if (Test-RepoRoot $targetDir) {
        $script:RepoRoot = Convert-Path $targetDir
        return
    }

    $match = Get-ChildItem -Path $targetDir -Recurse -File -Filter 'docker-compose.prod.yml' |
        Where-Object { $_.FullName -like '*\\deploy\\docker-compose.prod.yml' } |
        Select-Object -First 1
    if (-not $match) {
        throw 'Could not locate deploy/docker-compose.prod.yml after zip extraction.'
    }
    $script:RepoRoot = Split-Path -Parent (Split-Path -Parent $match.FullName)
}

function Ensure-RepoFromGit {
    Require-Command git
    $targetDir = Resolve-DefaultInstallDir

    if (Test-RepoRoot $targetDir) {
        $script:RepoRoot = Convert-Path $targetDir
        if ($SyncCode) {
            Write-Step "Syncing repository with origin/$GitBranch"
            Invoke-Git @('fetch','origin') $RepoRoot
            Invoke-Git @('checkout',$GitBranch) $RepoRoot
            Invoke-Git @('pull','--ff-only','origin',$GitBranch) $RepoRoot
        }
        return
    }

    if (-not (Test-Path -LiteralPath $targetDir)) {
        New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
    }

    if ((Get-ChildItem -LiteralPath $targetDir -Force | Measure-Object).Count -gt 0) {
        throw "InstallDir is not empty and not a recognized repo: $targetDir"
    }

    Write-Step "Cloning $GitRemote ($GitBranch) into $targetDir"
    Invoke-Git @('clone','--branch',$GitBranch,$GitRemote,$targetDir)
    $script:RepoRoot = Convert-Path $targetDir
}

function Ensure-Repository {
    Resolve-RepoRoot
    if (Test-RepoRoot $RepoRoot) {
        if ($SyncCode) {
            Require-Command git
            Write-Step "Syncing repository with origin/$GitBranch"
            Invoke-Git @('fetch','origin') $RepoRoot
            Invoke-Git @('checkout',$GitBranch) $RepoRoot
            Invoke-Git @('pull','--ff-only','origin',$GitBranch) $RepoRoot
        }
        return
    }

    if (-not [string]::IsNullOrWhiteSpace($ZipPath)) {
        Ensure-RepoFromZip
        return
    }

    Ensure-RepoFromGit
}

function Initialize-Paths {
    if (-not (Test-RepoRoot $RepoRoot)) {
        throw 'Could not determine RepoRoot. Pass -RepoRoot, or use -ZipPath/-InstallDir for bootstrap.'
    }
    $script:ComposeFile = Join-Path $RepoRoot 'deploy\docker-compose.prod.yml'
    $script:EnvTemplate = Join-Path $RepoRoot 'deploy\.env.prod.example'
    if ([string]::IsNullOrWhiteSpace($EnvFile)) {
        $script:EnvFile = Join-Path $RepoRoot 'deploy\.env.prod'
    }
    $script:ModelFile = Join-Path $RepoRoot 'ml_artifacts\intent_model_v1.joblib'
    $script:ModelSourceFile = Join-Path $RepoRoot 'backend\ml\models\intent_model_v1.joblib'
}

function Ensure-ModelArtifact {
    if (Test-Path -LiteralPath $ModelFile) {
        return
    }
    if (-not (Test-Path -LiteralPath (Split-Path -Parent $ModelFile))) {
        New-Item -ItemType Directory -Path (Split-Path -Parent $ModelFile) -Force | Out-Null
    }
    if (Test-Path -LiteralPath $ModelSourceFile) {
        Write-Step "Copying model artifact to ml_artifacts"
        Copy-Item -LiteralPath $ModelSourceFile -Destination $ModelFile -Force
        return
    }
    throw "ML model artifact missing: $ModelFile and source model not found: $ModelSourceFile"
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
    $dbPassword = 'lexi_local_password'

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

function Wait-ForHealth([int]$TimeoutSeconds = 240) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    $url = 'http://127.0.0.1/api/health/'
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-RestMethod -Uri $url -Method GET -TimeoutSec 10
            if ($null -ne $resp) {
                Write-Step 'Health endpoint is reachable'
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
    $chatBody = @{ text = 'What events are happening next week?' } | ConvertTo-Json
    $chat = Invoke-RestMethod -Uri 'http://127.0.0.1/api/v1/ml/chat/' -Method POST -Headers $headers -ContentType 'application/json' -Body $chatBody -TimeoutSec 30

    if (-not $chat.reply) {
        throw 'Chatbot test failed: reply missing'
    }
    Write-Step "Chatbot test passed: $($chat.reply)"
}

function Show-Wizard {
    Write-Host 'LibManage Setup Wizard' -ForegroundColor Green
    Write-Host '---------------------' -ForegroundColor Green
    Write-Host 'Choose code source:'
    Write-Host '  1) Use current repo (if already open at repo root)'
    Write-Host '  2) Clone latest dev from Bitbucket'
    Write-Host '  3) Install from zip package'
    $choice = Read-Host 'Enter choice [1/2/3] (default 2)'
    if ([string]::IsNullOrWhiteSpace($choice)) { $choice = '2' }

    switch ($choice) {
        '1' {
            $pathInput = Read-Host "Repo path (blank = current folder: $((Get-Location).Path))"
            if ([string]::IsNullOrWhiteSpace($pathInput)) {
                $script:RepoRoot = (Get-Location).Path
            } else {
                $script:RepoRoot = $pathInput
            }
        }
        '2' {
            $dirInput = Read-Host "Install directory (blank = $([IO.Path]::Combine($env:USERPROFILE,'Downloads','LibManageProduct')))"
            if (-not [string]::IsNullOrWhiteSpace($dirInput)) {
                $script:InstallDir = $dirInput
            }
            $branchInput = Read-Host "Git branch (blank = $GitBranch)"
            if (-not [string]::IsNullOrWhiteSpace($branchInput)) {
                $script:GitBranch = $branchInput
            }
            $syncInput = Read-Host 'Always sync latest from remote before install? [y/N]'
            if ($syncInput -match '^(y|yes)$') { $script:SyncCode = $true }
        }
        '3' {
            $zipInput = Read-Host 'Path to product zip file'
            if ([string]::IsNullOrWhiteSpace($zipInput)) {
                throw 'Zip path is required for option 3.'
            }
            $script:ZipPath = $zipInput
            $dirInput = Read-Host "Extraction directory (blank = $([IO.Path]::Combine($env:USERPROFILE,'Downloads','LibManageProduct')))"
            if (-not [string]::IsNullOrWhiteSpace($dirInput)) {
                $script:InstallDir = $dirInput
            }
        }
        default {
            throw "Invalid wizard choice: $choice"
        }
    }

    $recreateInput = Read-Host 'Reset docker volumes and recreate environment? [y/N]'
    if ($recreateInput -match '^(y|yes)$') { $script:ForceRecreateEnv = $true }

    $buildInput = Read-Host 'Rebuild containers during startup? [Y/n]'
    if ($buildInput -match '^(n|no)$') { $script:NoBuild = $true }

    $seedInput = Read-Host 'Seed demo data after startup? [Y/n]'
    if ($seedInput -match '^(n|no)$') { $script:SkipSeed = $true }

    $script:Action = 'Install'
}

function Run-Install {
    Ensure-Repository
    Initialize-Paths

    Write-Step "Repo root: $RepoRoot"
    Require-Path $ComposeFile 'Compose file'
    Require-Path $EnvTemplate 'Env template'

    Ensure-ModelArtifact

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
    Ensure-Repository
    Initialize-Paths
    Ensure-ModelArtifact
    Initialize-EnvFile
    $upArgs = @('up','-d')
    if (-not $NoBuild) {
        $upArgs += '--build'
    }
    Invoke-Compose $upArgs
}

function Run-Stop {
    Ensure-Repository
    Initialize-Paths
    Invoke-Compose @('down')
}

function Run-Restart {
    Run-Stop
    Run-Start
}

function Run-Status {
    Ensure-Repository
    Initialize-Paths
    Invoke-Compose @('ps')
}

function Run-Health {
    Ensure-Repository
    Initialize-Paths
    Wait-ForHealth
    Test-ChatbotApi
}

function Run-Seed {
    Ensure-Repository
    Initialize-Paths
    Invoke-Compose @('exec','-T','backend','python','scripts/seed_full_demo_data.py')
}

function Run-Migrate {
    Ensure-Repository
    Initialize-Paths
    Invoke-Compose @('exec','-T','backend','python','manage.py','migrate')
}

if ($Action -eq 'Wizard') {
    Show-Wizard
}

Push-Location (Get-Location)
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
