@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo A pre-visualizacao local exige Node.js 22 ou 24 instalado.
 pause
 exit /b 1
)
echo DentalFlow - homologacao. Nao utilize dados reais.
echo Abra http://127.0.0.1:3080/auth depois da inicializacao.
echo Para encerrar, pressione Ctrl+C.
node start.mjs
if errorlevel 1 pause
