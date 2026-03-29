# LibManage Windows Installer

This folder contains a one-click Windows installer pipeline for local deployment.
It now supports a wizard flow that can install from:
- current local repo
- Bitbucket clone (branch-selectable)
- a zip package

## Files

- `LibManageSetup.ps1`: Main setup/runtime script.
- `build-installer.ps1`: Builds `LibManageSetup.exe` using PS2EXE.
- `dist/LibManageSetup.exe`: Generated installer executable output.

## Build `.exe`

Run from repo root in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\windows\build-installer.ps1 -Force
```

## Run Installer

```powershell
.\deploy\windows\dist\LibManageSetup.exe -Action Install
```

## Run Wizard Installer

```powershell
.\deploy\windows\dist\LibManageSetup.exe -Action Wizard
```

Wizard prompts let you choose source mode and setup behavior (sync latest code, rebuild containers, recreate env, seed data).

## Supported Actions

- `Install`: Full setup (env + docker up + migrate + seed + health + chatbot check)
- `Start`: Start stack
- `Stop`: Stop stack
- `Restart`: Restart stack
- `Status`: Show container status
- `Health`: Run API health + chatbot verification
- `Seed`: Reseed demo data
- `Migrate`: Run migrations
- `Wizard`: Interactive setup flow

## Non-interactive Bootstrap Examples

Clone latest `dev` to Downloads and install:

```powershell
.\deploy\windows\dist\LibManageSetup.exe -Action Install -InstallDir "$env:USERPROFILE\Downloads\LibManageProduct" -SyncCode
```

Install from zip package:

```powershell
.\deploy\windows\dist\LibManageSetup.exe -Action Install -ZipPath "C:\path\to\dubai-t1-team-1.zip" -InstallDir "$env:USERPROFILE\Downloads\LibManageProduct"
```

## Defaults

- Uses `deploy/.env.prod` (created from `deploy/.env.prod.example` if missing).
- Expects model artifact at `ml_artifacts/intent_model_v1.joblib`.
- Seeds demo login:
  - Username: `21749892`
  - Password: `Apply@2024`
