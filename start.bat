@echo off
setlocal
title StreamSim v1.1.0
cd /d "%~dp0"

echo ============================================
echo   StreamSim v1.1.0 - your own audience
echo ============================================
echo.

rem ---------- Node.js ----------
set "NODE="
where node >nul 2>nul && set "NODE=node"
if not defined NODE if exist "tools\node\node.exe" set "NODE=tools\node\node.exe"
if not defined NODE (
  echo Node.js not found. Downloading a private copy ^(one time, ~30 MB^)...
  powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$ErrorActionPreference='Stop'; New-Item -ItemType Directory -Force tools | Out-Null; Invoke-WebRequest 'https://nodejs.org/dist/v22.14.0/node-v22.14.0-win-x64.zip' -OutFile 'tools\node.zip'; Expand-Archive 'tools\node.zip' -DestinationPath 'tools' -Force; Rename-Item 'tools\node-v22.14.0-win-x64' 'tools\node'; Remove-Item 'tools\node.zip'"
  if exist "tools\node\node.exe" set "NODE=tools\node\node.exe"
)
if not defined NODE (
  echo.
  echo Could not get Node.js automatically. Install it from https://nodejs.org then run start.bat again.
  pause
  exit /b 1
)
echo Node: %NODE%

rem ---------- ffmpeg (receives the OBS stream) ----------
set "FFMPEG_PATH="
where ffmpeg >nul 2>nul && set "FFMPEG_PATH=ffmpeg"
if not defined FFMPEG_PATH if exist "tools\ffmpeg\bin\ffmpeg.exe" set "FFMPEG_PATH=%CD%\tools\ffmpeg\bin\ffmpeg.exe"
if not defined FFMPEG_PATH (
  echo ffmpeg not found. Downloading a private copy ^(one time, ~80 MB^)...
  powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$ErrorActionPreference='Stop'; New-Item -ItemType Directory -Force tools | Out-Null; Invoke-WebRequest 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip' -OutFile 'tools\ffmpeg.zip'; Expand-Archive 'tools\ffmpeg.zip' -DestinationPath 'tools\ffmpeg-tmp' -Force; $d = Get-ChildItem 'tools\ffmpeg-tmp' -Directory | Select-Object -First 1; Move-Item $d.FullName 'tools\ffmpeg'; Remove-Item 'tools\ffmpeg-tmp' -Recurse; Remove-Item 'tools\ffmpeg.zip'"
  if exist "tools\ffmpeg\bin\ffmpeg.exe" set "FFMPEG_PATH=%CD%\tools\ffmpeg\bin\ffmpeg.exe"
)
if not defined FFMPEG_PATH (
  echo.
  echo Warning: ffmpeg missing - OBS RTMP mode will not work, but Virtual Camera,
  echo Screen share and Demo mode still will.
) else (
  echo ffmpeg: %FFMPEG_PATH%
)

echo.
echo Starting StreamSim... your browser will open in a few seconds.
echo OBS settings:  Service = Custom,  Server = rtmp://localhost:1935/live,  Stream key = stream
echo Keep this window open while you stream. Close it to stop StreamSim.
echo.
start "" /min powershell -NoProfile -Command "Start-Sleep 3; Start-Process 'http://localhost:8787'"
"%NODE%" server.js
pause
