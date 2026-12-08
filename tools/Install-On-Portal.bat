@echo off
REM Install-On-Portal: drag one or more .apk files onto this file to install them on the Meta Portal.
REM Put it in the platform-tools folder (next to adb.exe). The Portal must be plugged in by USB-C
REM with Settings > Debug > ADB Enabled on (it switches off whenever the Portal restarts).
setlocal
set "ADB=%~dp0adb.exe"
if not exist "%ADB%" set "ADB=adb"
if "%~1"=="" (
  echo Drag one or more .apk files onto Install-On-Portal to install them on the Portal.
  pause
  exit /b
)
"%ADB%" -d get-state >nul 2>&1
if errorlevel 1 (
  echo The Portal isn't connected. Plug it in by USB-C and turn on Settings ^> Debug ^> ADB Enabled.
  pause
  exit /b
)
:next
if "%~1"=="" goto done
echo.
echo Installing %~nx1 ...
"%ADB%" -d install -r -g "%~1"
shift
goto next
:done
echo.
echo All done.
pause
