[CmdletBinding()]
param(
    [string]$SourceScript = '',
    [string]$OutputExe = '',
    [switch]$Force
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$scriptRoot = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
if ([string]::IsNullOrWhiteSpace($SourceScript)) {
    $SourceScript = Join-Path $scriptRoot 'LibManageSetup.ps1'
}
if ([string]::IsNullOrWhiteSpace($OutputExe)) {
    $OutputExe = Join-Path $scriptRoot 'dist\LibManageSetup.exe'
}

if (-not (Test-Path -LiteralPath $SourceScript)) {
    throw "Source script not found: $SourceScript"
}

$outputDir = Split-Path -Parent $OutputExe
if (-not (Test-Path -LiteralPath $outputDir)) {
    New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
}

if ((Test-Path -LiteralPath $OutputExe) -and (-not $Force)) {
    throw "Output already exists: $OutputExe. Use -Force to overwrite."
}

if (-not (Get-Command Invoke-ps2exe -ErrorAction SilentlyContinue)) {
    Write-Host '[build-installer] Installing ps2exe module for current user' -ForegroundColor Cyan
    Install-Module ps2exe -Scope CurrentUser -Force -AllowClobber
}

Import-Module ps2exe -Force

Write-Host "[build-installer] Building $OutputExe" -ForegroundColor Cyan
Invoke-ps2exe -inputFile $SourceScript -outputFile $OutputExe -x64 -title 'LibManage Setup' -description 'LibManage one-click local installer and runtime manager' -product 'LibManage LMS' -company 'Dubai T1 Team 1' -version '1.0.0.0'

Write-Host '[build-installer] Build complete' -ForegroundColor Green
Write-Host "Output: $OutputExe"
