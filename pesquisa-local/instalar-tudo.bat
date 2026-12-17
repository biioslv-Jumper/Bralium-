@echo off
REM Rafa AI - instala e liga a pesquisa propria (modo direto, sem Docker).
REM Rode com botao direito > "Executar como administrador".
setlocal
cd /d "%~dp0"
echo.
echo === 1/4 Node.js ===
set "NODE=%ProgramFiles%\nodejs\node.exe"
if exist "%NODE%" (
  echo Node.js ja instalado.
) else (
  echo Instalando o Node.js LTS pelo winget...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
)
if not exist "%NODE%" (
  echo.
  echo Nao achei o Node.js depois da instalacao. Instale pelo site https://nodejs.org e rode de novo.
  pause
  exit /b 1
)
echo.
echo === 2/4 Iniciar junto com o Windows ===
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
> "%STARTUP%\Rafa AI - pesquisa.bat" echo @echo off
>> "%STARTUP%\Rafa AI - pesquisa.bat" echo start "Rafa AI - pesquisa" /min "%NODE%" "%~dp0busca.js"
echo Atalho criado em: %STARTUP%
echo.
echo === 3/4 Tailscale (porta 8443) ===
set "TS=%ProgramFiles%\Tailscale\tailscale.exe"
if not exist "%TS%" set "TS=tailscale"
"%TS%" serve --bg --https=8443 8890
echo.
echo === 4/4 Ligando a pesquisa ===
start "Rafa AI - pesquisa" /min "%NODE%" "%~dp0busca.js"
timeout /t 3 >nul
echo.
echo Pronto! Teste no navegador: http://localhost:8890/search?q=teste
echo No chat use o endereco do Tailscale acima com :8443 no fim.
echo.
pause
