@echo off
REM Pesquisa propria do Rafa AI - modo direto (sem Docker). Deixe esta janela aberta.
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js LTS em https://nodejs.org e rode de novo. & pause & exit /b 1)
node busca.js
pause
