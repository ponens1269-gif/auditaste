@echo off
chcp 65001 > nul
cd /d "%~dp0"

echo.
echo Auditaste 다중 사용자 서버를 시작합니다.
echo.

if exist "C:\node\node.exe" (
  "C:\node\node.exe" server.js
) else (
  where node > nul 2>&1
  if errorlevel 1 (
    echo Node.js를 찾지 못했습니다.
    echo C:\node\node.exe 또는 PATH의 node가 필요합니다.
    pause
    exit /b 1
  )

  node server.js
)

pause
