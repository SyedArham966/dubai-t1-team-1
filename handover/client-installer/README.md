# LibManage Client Installer (Windows)

This folder is the handover installer package for the client.

## What is included
- `Install-LibManage.bat` - double-click launcher (recommended)
- `LibManageSetup.exe` - setup wizard executable

## One-click install (no terminal commands)
1. Double-click `Install-LibManage.bat`.
2. In the wizard, choose **Clone latest dev from Bitbucket**.
3. Keep default install directory unless you need a different path.
4. Keep defaults for rebuild/seed options.
5. Wait until setup finishes.

After install:
- Website: `http://127.0.0.1/`
- API docs: `http://127.0.0.1/api/docs/`

Demo login:
- Username: `21749892`
- Password: `Apply@2024`

## Prerequisites
- Windows 10/11
- Docker Desktop installed and running
- Internet access (for cloning repo in wizard clone mode)

## Start/stop later
You can rerun `LibManageSetup.exe` with actions `Start`, `Stop`, `Status`, and `Health`.

## Troubleshooting
- If Docker is not running, start Docker Desktop and retry.
- If first run fails, rerun and choose `Reset docker volumes and recreate environment` = `Yes`.
- If port 80 is already in use, stop the conflicting service and run again.
