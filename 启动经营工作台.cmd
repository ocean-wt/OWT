@echo off
setlocal
cd /d "%~dp0"
set "opcNode=F:\workspace\.openmausbot-runtime\node-v24.24.0-win-x64\node.exe"
if not exist "%opcNode%" set "opcNode=node"
echo OWT - http://127.0.0.1:5278/
echo Keep this window open. Press Ctrl+C to stop.
"%opcNode%" server.cjs
if errorlevel 1 pause
