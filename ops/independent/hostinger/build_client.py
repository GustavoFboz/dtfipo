import sys
from pathlib import Path
root=Path(sys.argv[1]).resolve()
sha=(root/'hash').read_text().strip()
cmd=r"""@echo off
setlocal EnableExtensions DisableDelayedExpansion
title DentalFlow - Hostinger - Homologacao privada
pushd "%~dp0" || exit /b 1
set "DFSSH=%SystemRoot%\System32\OpenSSH"
set "DFPS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%DFSSH%\ssh.exe" goto need
if not exist "%DFSSH%\scp.exe" goto need
if not exist "%DFPS%" goto need
echo.
echo  DENTALFLOW   /   HOSTINGER     f932c654
echo  Apenas VPS nova, Ubuntu 24.04 LTS x64, SSH padrao.
echo  Site privado. Nao altera DNS, firewall, pagamentos ou Lovable.
echo  O OpenSSH do Windows fara a autenticacao diretamente.
echo.
if not exist "dentalflow.tgz" goto badpack
"%DFPS%" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -Algorithm SHA256 -LiteralPath '.\dentalflow.tgz').Hash -ne '__HASH__') {exit 1}"
if errorlevel 1 goto badpack
set "DF_SERVER="
set /p "DF_SERVER=Digite somente o IPv4 da VPS nova e pressione Enter: "
"%DFPS%" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $v=$env:DF_SERVER; if (!$v -or $v -notmatch '^[0-9]{1,3}(\.[0-9]{1,3}){3}$' -or ([System.Net.IPAddress]::Parse($v)).ToString() -cne $v -or $v.StartsWith('127.') -or $v.StartsWith('0.')) {exit 1}"
if errorlevel 1 goto badip
echo.
echo  Verifique o servidor %DF_SERVER% e a impressao digital no hPanel.
echo  Se a chave nao conferir, cancele. A senha fica apenas no terminal.
echo  O OpenSSH pode pedir a senha da VPS duas vezes.
echo.
echo  [1] Primeira instalacao ou verificacao da mesma versao
echo  [2] Abrir novamente o site ja instalado
echo  [3] Cancelar
"%SystemRoot%\System32\choice.exe" /C 123 /N /M "  Sua escolha: "
if errorlevel 3 goto done
if errorlevel 2 goto open
if not errorlevel 1 goto done
set "FILE=dfqa-f932c654-%RANDOM%%RANDOM%%RANDOM%.tgz"
echo  Enviando o pacote para a VPS...
"%DFSSH%\scp.exe" -o HostKeyAlgorithms=ssh-ed25519 -o StrictHostKeyChecking=ask -o ConnectTimeout=20 ".\dentalflow.tgz" root@%DF_SERVER%:/root/%FILE%
if errorlevel 1 goto failed
echo  Conferindo o envio e preparando o servidor...
"%DFSSH%\ssh.exe" -T -o HostKeyAlgorithms=ssh-ed25519 -o StrictHostKeyChecking=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ConnectTimeout=20 -L 127.0.0.1:13080:127.0.0.1:3080 root@%DF_SERVER% "set -euo pipefail; cd /root; echo '__HASH__  %FILE%' | sha256sum -c -; tar -xOzf %FILE% install.sh | bash -s -- %FILE%; echo 'Abra no navegador deste computador: http://127.0.0.1:13080/auth'; echo 'Mantenha esta janela aberta. Pressione Enter somente para desconectar.'; read -r end"
if errorlevel 1 goto failed
goto done
:open
"%DFSSH%\ssh.exe" -T -o HostKeyAlgorithms=ssh-ed25519 -o StrictHostKeyChecking=ask -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ConnectTimeout=20 -L 127.0.0.1:13080:127.0.0.1:3080 root@%DF_SERVER% "set -eu; test -f /srv/dentalflow/.first-stage-f932c654; systemctl is-active --quiet dentalflow-qa.service; curl --noproxy '*' --max-time 5 -fsS http://127.0.0.1:3080/auth -o /dev/null; echo 'Abra no navegador deste computador: http://127.0.0.1:13080/auth'; echo 'Mantenha esta janela aberta. Pressione Enter somente para desconectar.'; read -r end"
if errorlevel 1 goto failed
goto done
:badip
echo  Endereco invalido. Copie somente o IPv4, sem espacos nem porta.
goto error
:badpack
echo  Extraia o ZIP completo em uma pasta nova antes de iniciar.
goto error
:need
echo  Este assistente exige o Cliente OpenSSH e o Windows PowerShell.
goto error
:failed
echo  A conexao nao foi confirmada. Confira a mensagem acima.
echo  Nao reinstale o sistema e nao compartilhe senhas ou chaves.
:error
pause
popd
exit /b 1
:done
popd
endlocal
exit /b 0
"""
(root/'kit'/'INICIAR.cmd').write_bytes(cmd.replace('__HASH__',sha).replace('\n','\r\n').encode('ascii'))
(root/'kit'/'Abrir-DentalFlow.url').write_bytes(b'[InternetShortcut]\r\nURL=http://127.0.0.1:13080/auth\r\n')
