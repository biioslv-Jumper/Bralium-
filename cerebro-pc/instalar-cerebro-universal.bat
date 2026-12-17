@echo off
chcp 65001 >nul
title Instalar o cerebro universal do Rafa AI
cd /d "%~dp0"
echo.
echo  == Cerebro universal do Rafa AI ==
echo  Deixa a IA do site usar este PC (com senha) para todo mundo que estiver logado.
echo.
where node >nul 2>nul || (echo  [X] Node.js nao encontrado. Instale em https://nodejs.org e rode de novo. & pause & exit /b 1)
where tailscale >nul 2>nul || (echo  [X] Tailscale nao encontrado. & pause & exit /b 1)

for /f "delims=" %%t in ('node porteiro.js --token') do set TOKEN=%%t

echo  [1/3] Ligando o porteiro sempre que o PC iniciar...
set STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup
> "%STARTUP%\rafa-porteiro.bat" echo @echo off
>> "%STARTUP%\rafa-porteiro.bat" echo cd /d "%~dp0"
>> "%STARTUP%\rafa-porteiro.bat" echo start "Porteiro do cerebro" /min cmd /c node porteiro.js
start "Porteiro do cerebro" /min cmd /c "node porteiro.js"

echo  [2/3] Abrindo o porteiro na internet pelo Tailscale Funnel (porta 10000)...
echo        Se aparecer um link pedindo para ativar o Funnel, abra, ative e rode este arquivo de novo.
tailscale funnel --bg --https=10000 11500
if errorlevel 1 (echo. & echo  [!] O Funnel nao ligou. Veja a mensagem acima. & pause & exit /b 1)

for /f "delims=" %%d in ('powershell -NoProfile -Command "(tailscale status --json | ConvertFrom-Json).Self.DNSName.TrimEnd('.')"') do set DNS=%%d

echo  [3/3] Pronto! Agora cole estes 2 segredos no Supabase:
echo        supabase.com ^> projeto rafa-ai ^> Edge Functions ^> Secrets ^> Add new secret
> COLE-NO-SUPABASE.txt echo Cole no Supabase (Edge Functions ^> Secrets). NAO compartilhe este arquivo.
>> COLE-NO-SUPABASE.txt echo.
>> COLE-NO-SUPABASE.txt echo Nome:  PC_BRAIN_URL
>> COLE-NO-SUPABASE.txt echo Valor: https://%DNS%:10000
>> COLE-NO-SUPABASE.txt echo.
>> COLE-NO-SUPABASE.txt echo Nome:  PC_BRAIN_TOKEN
>> COLE-NO-SUPABASE.txt echo Valor: %TOKEN%
notepad COLE-NO-SUPABASE.txt
echo.
pause
