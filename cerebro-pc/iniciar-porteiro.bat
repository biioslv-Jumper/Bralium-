@echo off
chcp 65001 >nul
title Porteiro do cerebro (Rafa AI)
cd /d "%~dp0"
node porteiro.js
pause
