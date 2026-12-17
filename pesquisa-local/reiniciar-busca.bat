@echo off
REM Reinicia a pesquisa propria do Rafa AI (fecha a que esta rodando na porta 8890 e abre de novo, minimizada).
cd /d "%~dp0"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8890" ^| findstr LISTENING') do taskkill /PID %%p /F >nul 2>nul
timeout /t 1 >nul
start "Rafa AI - pesquisa" /min "%ProgramFiles%\nodejs\node.exe" "%~dp0busca.js"
echo Pesquisa reiniciada.
timeout /t 2 >nul
