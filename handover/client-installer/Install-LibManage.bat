@echo off
setlocal
set SCRIPT_DIR=%~dp0
echo Starting LibManage Setup Wizard...
echo.
"%SCRIPT_DIR%LibManageSetup.exe" -Action Wizard
set EXITCODE=%ERRORLEVEL%
echo.
if not "%EXITCODE%"=="0" (
  echo Setup did not complete successfully. Exit code: %EXITCODE%
  echo Please retry and choose the default options in the wizard.
  pause
  exit /b %EXITCODE%
)
echo Setup completed successfully.
echo You can now open: http://127.0.0.1/
pause
exit /b 0
