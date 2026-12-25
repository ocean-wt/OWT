@echo off
setlocal
cd /d "%~dp0"
set "owtNode=F:\workspace\.openmausbot-runtime\node-v24.24.0-win-x64\node.exe"
if not exist "%owtNode%" set "owtNode=node"
echo OWT 正在启动...
echo 地址：http://127.0.0.1:5278/
powershell -NoProfile -ExecutionPolicy Bypass -Command "$listener=Get-NetTCPConnection -LocalPort 5278 -State Listen -ErrorAction SilentlyContinue; if(-not $listener){Start-Process -FilePath '%owtNode%' -ArgumentList 'server.cjs','5278' -WorkingDirectory '%~dp0' -WindowStyle Hidden}"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:5278/#home"
echo OWT 已打开。关闭本窗口不会停止后台服务。
endlocal
