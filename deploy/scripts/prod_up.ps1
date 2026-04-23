param(
    [string]$EnvFile = "deploy/.env.prod"
)

$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $repoRoot

if (-not (Test-Path $EnvFile)) {
    throw "[prod-up] env file not found: $EnvFile"
}

$python = Join-Path $repoRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    $python = "python"
}

Write-Host "[prod-up] validating production env"
& $python "backend/scripts/validate_prod_env.py" --env-file $EnvFile

Write-Host "[prod-up] starting stack"
docker compose --env-file $EnvFile -f "deploy/docker-compose.prod.yml" up -d --build

Write-Host "[prod-up] services"
docker compose --env-file $EnvFile -f "deploy/docker-compose.prod.yml" ps

Write-Host "[prod-up] done"
