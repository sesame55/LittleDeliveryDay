@echo off
chcp 65001 >nul
rem 壓縮 models 裡的 GLB：從 Blender 匯出新檔到 models 之後，雙擊這個檔案就好（已壓縮過的會自動跳過）
cd /d "%~dp0tools"
if not exist node_modules (
  echo 第一次使用，正在安裝壓縮工具……
  call npm install --no-audit --no-fund
)
node compress-models.mjs
echo.
pause
