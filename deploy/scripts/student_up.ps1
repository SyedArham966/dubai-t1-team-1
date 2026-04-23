param(
    [string]$EnvFile = "deploy/.env.prod"
)

$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $repoRoot

if (-not (Test-Path $EnvFile)) {
    throw "[student-up] env file not found: $EnvFile"
}

$python = Join-Path $repoRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    $python = "python"
}

Write-Host "[student-up] validating env (student mode)"
& $python "backend/scripts/validate_prod_env.py" --mode student --env-file $EnvFile

Write-Host "[student-up] starting stack"
docker compose --env-file $EnvFile -f "deploy/docker-compose.student.yml" up -d --build

Write-Host "[student-up] services"
docker compose --env-file $EnvFile -f "deploy/docker-compose.student.yml" ps

Write-Host "[student-up] done"
