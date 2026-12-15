"""Arcovya HTTPS v1.2 - Ubuntu / Nginx / existing Certbot. No payment access."""
import os, sys, socket, ssl, subprocess, re, time, shutil, fcntl, stat, secrets, tarfile, signal
from pathlib import Path
import argparse, hashlib, ipaddress
from http.client import HTTPResponse

APEX = 'arcovya.com.br'
QA = 'qa.' + APEX
IP = None  # Supplied at the console, verified against a local interface and both DNS names.
ROUTE = '/api/billing/asaas-webhook'
BASE = Path('/etc/nginx')
LINK = BASE/'sites-enabled/zz-arcovya-espera-v1.conf'
CONF = BASE/'sites-available/zz-arcovya-espera-v1.conf'
TMP = BASE/'sites-available/zz-arcovya-acme-v1.conf'
ROOT = Path('/var/www/arcovya-acme-v1')
LE = Path('/etc/letsencrypt')
RENEWAL = LE/'renewal'/('arcovya.com.br.conf')
CERT = LE/'live/arcovya.com.br/fullchain.pem'
HOOK = LE/'renewal-hooks/deploy/zz-arcovya-espera-v1'
QA_DIR = Path('/srv/dentalflow/current')
ENV = {'PATH':'/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin','HOME':'/root', 'LANG':'C.UTF-8'}
HTTP = """# Arcovya HTTPS 1.0 - isolated certificate challenge
server {
    listen 80;
    server_name arcovya.com.br;
    access_log off;
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/arcovya-acme-v1;
        default_type text/plain;
        try_files $uri =404;
    }
    location / { return 503; }
}
"""
WAIT = HTTP + """server {
    listen 443 ssl;
    server_name arcovya.com.br;
    ssl_reject_handshake on;
    return 503;
}
"""
TLS = HTTP + r"""# Local readiness only. No upstream, credential forwarding, payment or app.
server {
    listen 443 ssl;
    server_name arcovya.com.br;
    ssl_certificate /etc/letsencrypt/live/arcovya.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/arcovya.com.br/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    access_log off;
    client_max_body_size 32k;
    client_body_timeout 10s;
    default_type text/plain;
    set $arcovya_empty "";
    if ($ssl_server_name != arcovya.com.br) { return 421; }
    add_header Cache-Control "no-store" always;
    add_header X-Robots-Tag "noindex, nofollow" always;
    add_header X-Content-Type-Options "nosniff" always;
    location = /_health {
        if ($request_uri != "/_health") { return 404; }
        if ($request_method !~ ^(GET|HEAD)$) { return 405; }
        return 200 "arcovya-prelaunch-v1\n";
    }
    location = /api/billing/asaas-webhook {
        if ($request_uri != "/api/billing/asaas-webhook") { return 404; }
        add_header Cache-Control "no-store" always;
        add_header Allow "POST" always;
        if ($request_method = POST) { return 503; }
        return 405 "$arcovya_empty";
    }
    location = / { return 503 "Arcovya em preparacao.\n"; }
    location / { return 404; }
}
"""
RELOAD = '''#!/bin/sh
set -eu
[ "${RENEWED_LINEAGE:-}" = "/etc/letsencrypt/live/arcovya.com.br" ] || exit 0
[ "$(readlink /etc/nginx/sites-enabled/zz-arcovya-espera-v1.conf || true)" = "/etc/nginx/sites-available/zz-arcovya-espera-v1.conf" ] || exit 0
/usr/sbin/nginx -t && /usr/bin/systemctl reload nginx
'''
class Stop(Exception): pass

def require(condition, reason):
    if not condition: raise Stop(reason)

def interrupted(sig,frame):
    raise Stop('SESSAO_INTERROMPIDA')

def run(*args, timeout=20):
    try:
        p=subprocess.run(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                         timeout=timeout,env=ENV)
    except subprocess.TimeoutExpired: raise Stop('TEMPO_EXCEDIDO_'+Path(args[0]).name) from None
    except OSError: raise Stop('COMANDO_INDISPONIVEL_'+Path(args[0]).name) from None
    require(p.returncode == 0, 'FALHA_'+Path(args[0]).name+'_'+str(p.returncode))
    return p.stdout.decode('utf8','replace')

def state_of_config():
    s=run('nginx','-T')
    require('conflicting server name' not in s.lower(),'CONFLITO_NGINX')
    names=[n.lower().rstrip('.') for row in re.findall(r'(?m)^\s*server_name\s+([^;\n]+);',s)
           for item in row.split() for n in [item.strip("\"'")]]
    require(QA in names,'QA_NAO_IDENTIFICADO')
    return s,names

def reload_config():
    s=run('nginx','-t')
    require('conflicting server name' not in s.lower(),'CONFLITO_NGINX')
    run('systemctl','reload','nginx')
    time.sleep(1)

def lookup():
    for name, kind in ((APEX,'RAIZ'),(QA,'QA')):
        try: addresses={s[4][0] for s in socket.getaddrinfo(name,443,type=socket.SOCK_STREAM)}
        except socket.gaierror: addresses=set()
        require(addresses=={IP}, 'AGUARDE_DNS_'+kind)
    print('DNS_VPS=OK')

def checkhost(name, path, port=443, method='GET', dest='127.0.0.1'):
    remote=socket.create_connection((dest,port),timeout=7)
    try:
        if port==443:
            remote=ssl.create_default_context().wrap_socket(remote,server_hostname=name)
        msg=method+' '+path+' HTTP/1.1\r\nHost: '+name+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'
        remote.sendall(msg.encode('ascii'))
        with HTTPResponse(remote,method=method) as resp:
            # HTTPResponse is constructed directly over a connected socket.
            # Read the status line and headers before consulting either value.
            resp.begin()
            return resp.status,resp.getheader('Allow'),resp.read(128)
    finally: remote.close()

def release():
    current=QA_DIR.resolve(strict=True)
    require(current.parent==Path('/srv/dentalflow/releases') and
            current.name.startswith('hostinger-c52097a5093a-'),'VERSAO_DIFERENTE')
    return current

def qa_status(port):
    code=checkhost(QA,'/auth',port)[0]
    allowed={200} if port==3080 else {200,301,302,303,307,308,401,403}
    require(code in allowed,('QA_LOCAL_' if port==3080 else 'QA_HTTPS_')+str(code))
    return code

def qa_check():
    run('systemctl','is-active','--quiet','dentalflow-qa')
    run('systemctl','is-active','--quiet','nginx')
    qa_status(3080)
    code=qa_status(443)
    return (release(),code)

def verify_tls(probe_post=True):
    require(checkhost(APEX,'/_health')[::2]==(200,b'arcovya-prelaunch-v1\n'),'MARCADOR')
    require(checkhost(APEX,ROUTE)==(405,'POST',b''),'ROTA_DE_ESPERA')
    require(checkhost(APEX,'/')[0]==503 and checkhost(APEX,'/auth')[0]==404,'ISOLAMENTO')
    if probe_post:
        require(checkhost(APEX,ROUTE,method='POST')[0]==503,'POST_NAO_BLOQUEADO')
        print('HTTPS_LOCAL=OK WEBHOOK_EM_ESPERA=OK POST_LOCAL=BLOQUEADO')
    else:
        print('HTTPS_LOCAL=OK WEBHOOK_GET=405 POST=NAO_TESTADO')

def present(p): return p.exists() or p.is_symlink()

def trusted(d):
    require(d.is_dir() and d.resolve()==d,'DIRETORIO_INESPERADO_'+d.name)
    for p in (d,*d.parents):
        st=p.stat()
        require(st.st_uid==0 and not st.st_mode&0o022,'PERMISSAO_'+p.name)

def own(p,text):
    return (not p.is_symlink() and p.is_file() and p.stat().st_uid==0 and
            p.stat().st_nlink==1 and not p.stat().st_mode&0o022 and p.read_bytes()==text.encode())

def fingerprint():
    return (LINK.is_symlink() and os.readlink(LINK)==str(CONF) and
            own(CONF,TLS) and own(HOOK,RELOAD))

def verify_backup(archive_path):
    # Never extract an untrusted path, dereference a symlink or print a file body.
    sources = {p.relative_to(BASE.parent.parent).as_posix():p for p in (BASE, *BASE.rglob('*'))}
    with tarfile.open(archive_path, 'r:gz') as data:
        seen = set()
        for entry in data:
            name = entry.name
            require(name in sources and name not in seen, 'BACKUP_INVENTARIO')
            seen.add(name)
            current = sources[name]
            st = current.lstat()
            require((entry.uid, entry.gid, entry.mode & 0o7777) ==
                    (st.st_uid, st.st_gid, st.st_mode & 0o7777), 'BACKUP_ATRIBUTOS')
            if stat.S_ISLNK(st.st_mode):
                require(entry.issym() and entry.linkname == os.readlink(current), 'BACKUP_LINK')
            elif stat.S_ISDIR(st.st_mode):
                require(entry.isdir(), 'BACKUP_DIRETORIO')
            else:
                require(stat.S_ISREG(st.st_mode) and entry.isfile() and entry.size == st.st_size, 'BACKUP_TIPO')
                with data.extractfile(entry) as copy, current.open('rb') as original:
                    require(hashlib.file_digest(copy,'sha256').digest() ==
                            hashlib.file_digest(original,'sha256').digest(), 'BACKUP_DIVERGENTE')
        require(seen == set(sources), 'BACKUP_INCOMPLETO')

def backup():
    backup_dir=Path('/var/backups')
    trusted(backup_dir)
    target=backup_dir/('arcovya-nginx-'+time.strftime('%Y%m%d-%H%M%S')+'-'+secrets.token_hex(3)+'.tar.gz')
    with tarfile.open(target,'x:gz',dereference=False) as archive:
        archive.add(BASE,arcname='etc/nginx')
    with tarfile.open(target,'r:gz') as archive:
        require(archive.extractfile('etc/nginx/nginx.conf').read()==(BASE/'nginx.conf').read_bytes(),'BACKUP_INVALIDO')
        require(all(not x.name.startswith('/') for x in archive),'BACKUP_CAMINHO')
    require(target.stat().st_mode & 0o077 == 0 and target.stat().st_uid == os.geteuid(),
            'BACKUP_PERMISSAO')
    verify_backup(target)
    with target.open('rb') as backup_stream:
        digest = hashlib.file_digest(backup_stream, 'sha256').hexdigest()
    with Path(str(target)+'.sha256').open('x') as check_stream:
        check_stream.write(digest+'  '+target.name+'\n')
    print('BACKUP_PRIVADO='+str(target))
    print('COPIA_COMPLETA_NGINX=OK SHA256=OK')

def ensure_folder(p):
    if not present(p):
        trusted(p.parent)
        p.mkdir(mode=0o755)
        p.chmod(0o755)
    trusted(p)

def requirements():
    s,names=state_of_config()
    layout=bool(re.search(r'(?m)^\s*include\s+/etc/nginx/sites-enabled/\*(?:\.conf)?\s*;',s))
    client=bool(shutil.which('certbot',path=ENV['PATH']))
    renewal=any((LE/'renewal').glob('qa.arcovya.com.br*.conf'))
    timer='certbot' in run('systemctl','list-timers','--all','--no-pager')
    for name,ok in [('SITES_ENABLED',layout),('CERTBOT',client),('CERTBOT_QA',renewal),('TIMER_CERTBOT',timer)]:
        print(name+('=OK' if ok else '=REVISAR'))
    if APEX in names:
        print('RAIZ_NGINX=CONFIGURADA')
    else: print('RAIZ_NGINX=AUSENTE')
    return names,layout,client,renewal,timer

def certify():
    if present(CERT):
        require(RENEWAL.is_file() and 'authenticator = webroot' in RENEWAL.read_text()
                and str(ROOT) in RENEWAL.read_text(),'CERTIFICADO_EXISTENTE_REVISAR')
    else:
        require(not any(present(p) for p in (RENEWAL,CERT.parent,LE/'archive'/APEX)), 'CERTIFICADO_PARCIAL')
        run('certbot','certonly','--non-interactive','--webroot','-w',str(ROOT),
            '--cert-name',APEX,'-d',APEX,'--keep-until-expiring','--no-directory-hooks',timeout=170)
    require(CERT.is_file() and RENEWAL.is_file(),'CERTIFICADO_AUSENTE')
    run('openssl','x509','-in',str(CERT),'-checkend','86400','-noout')
    require('does match' in run('openssl','x509','-in',str(CERT),'-checkhost',APEX,'-noout'),'CERTIFICADO_NOME')
    print('CERTIFICADO_RAIZ=OK')

def check_challenge():
    folder=ROOT/'.well-known/acme-challenge'
    challenge=folder/secrets.token_hex(22)
    msg=secrets.token_hex(30)
    with challenge.open('x') as f: f.write(msg)
    try:
        challenge.chmod(0o644)
        require(checkhost(APEX,'/.well-known/acme-challenge/'+challenge.name,80)[::2]==(200,msg.encode()),'DESAFIO_HTTP')
    finally:
        if own(challenge,msg): challenge.unlink()

def prepare():
    paths_ready()
    lookup()
    initial=qa_check()
    names,layout,client,renewal,timer=requirements()
    for p in (CONF.parent,LINK.parent,HOOK.parent,Path('/var/www')): trusted(p)
    if fingerprint():
        verify_tls()
        print('CONFIGURACAO_JA_ATIVA')
        return
    require(APEX not in names and not any(present(p) for p in (LINK,CONF,TMP,HOOK)), 'EXISTE_CONFIGURACAO_REVISAR')
    require(layout,'SITES_ENABLED_NAO_LOCALIZADO')
    require(client and renewal, 'CONFERIR_CERTBOT_QA')
    require(timer,'CONFERIR_RENOVACAO')
    require('/usr/sbin/nginx'==shutil.which('nginx',path=ENV['PATH']),'CAMINHO_NGINX')
    backup()
    for path in (ROOT,ROOT/'.well-known',ROOT/'.well-known/acme-challenge'):
        ensure_folder(path)
    staged=[]
    active=None
    def create(path,content,mode=0o644):
        with path.open('x') as stream: stream.write(content)
        staged.append((path,content))
        path.chmod(mode)
    try:
        create(TMP,WAIT)
        LINK.symlink_to(TMP)
        active=TMP
        reload_config()
        require(qa_check()==initial, 'QA_ALTERADO')
        check_challenge()
        lookup()
        certify()
        create(CONF,TLS)
        create(HOOK,RELOAD,0o755)
        require(LINK.is_symlink() and os.readlink(LINK)==str(TMP),'LINK_MODIFICADO')
        staged_link = CONF.parent/('zz-arcovya-swap-'+secrets.token_hex(8))
        staged_link.symlink_to(CONF)
        try:
            os.replace(staged_link, LINK)
            active=CONF
        finally:
            if staged_link.is_symlink() and os.readlink(staged_link)==str(CONF):
                staged_link.unlink()
        reload_config()
        verify_tls()
        require(qa_check()==initial and fingerprint(),'QA_REVISAR')
        if own(TMP,WAIT): TMP.unlink()
        print('QA_PRESERVADO=OK RESULTADO=HTTPS_PRONTO_PARA_VALIDACAO_EXTERNA')
    except BaseException:
        if active and LINK.is_symlink() and os.readlink(LINK)==str(active):
            LINK.unlink()
        if not present(LINK):
            reload_config()
            for path,value in reversed(staged):
                if own(path,value): path.unlink()
            require(qa_check()==initial,'REVER_QA')
            print('REVERSAO_NGINX=OK QA=OK')
        else:
            print('REVISAO_MANUAL_NECESSARIA')
        raise

def undo():
    require(fingerprint(),'SEM_CONFIGURACAO_IDENTICA_PARA_REVERTER')
    initial=qa_check()
    backup()
    LINK.unlink()
    try:
        reload_config()
        require(qa_check()==initial, 'QA_ALTERADO')
    except BaseException:
        if not present(LINK):
            LINK.symlink_to(CONF)
            reload_config()
        raise
    if own(HOOK,RELOAD): HOOK.unlink()
    if own(CONF,TLS): CONF.unlink()
    print('REVERSAO_NGINX=OK QA=OK CERTIFICADO_E_DNS=PRESERVADOS')

def reason(err):
    if isinstance(err,Stop): return str(err)
    if isinstance(err,ssl.SSLCertVerificationError):
        return 'CERTIFICADO_INVALIDO_'+str(getattr(err,'verify_code',0))
    return type(err).__name__

def apex_handshake():
    # Only inspect the TLS handshake. Never request a route on an unknown host.
    try:
        with socket.create_connection(('127.0.0.1',443),timeout=7) as sock:
            with ssl.create_default_context().wrap_socket(sock,server_hostname=APEX):
                return 'VALIDO'
    except ssl.SSLCertVerificationError as err:
        if getattr(err,'verify_code',None)==62: return 'NOME_INCOMPATIVEL'
        return reason(err)

def paths_ready():
    for folder in (CONF.parent,LINK.parent,HOOK.parent,Path('/var/www'),Path('/var/backups')):
        trusted(folder)
    require(shutil.which('nginx',path=ENV['PATH'])=='/usr/sbin/nginx','CAMINHO_NGINX')
    require(bool(shutil.which('openssl',path=ENV['PATH'])),'OPENSSL_AUSENTE')
    for p in (ROOT,ROOT/'.well-known',ROOT/'.well-known/acme-challenge'):
        if present(p): trusted(p)

def diagnose():
    # Independent read-only checks. Avoid printing HTTP bodies, headers or config.
    failures=[]
    def check(label,func,display=False):
        try:
            value=func()
        except Exception as err:
            failures.append(label)
            print(label+'=REVISAR '+reason(err),flush=True)
            return None
        if display:
            print(label+'='+('OK' if value is None else str(value)),flush=True)
        return value
    print('SSH_VPS=OK MODO=SOMENTE_LEITURA',flush=True)
    check('DNS_VPS',lookup)
    def services():
        for name in ('dentalflow-qa','nginx'):
            try: run('systemctl','is-active','--quiet',name)
            except Stop: raise Stop(name+'_INATIVO_OU_INDISPONIVEL') from None
    check('SERVICOS',services,True)
    check('QA_LOCAL',lambda:qa_status(3080),True)
    check('QA_HTTPS',lambda:qa_status(443),True)
    check('VERSAO_QA',lambda:release() and 'OK',True)
    req=check('NGINX',requirements)
    check('DIRETORIOS',paths_ready,True)
    cert=check('TLS_RAIZ',apex_handshake,True)
    installed=check('CONFIGURACAO',fingerprint)
    if installed:
        check('ESPERA',lambda:verify_tls(probe_post=False))
        if cert!='VALIDO': failures.append('TLS_RAIZ')
    elif req:
        names,layout,client,renewal,timer=req
        if not all((layout,client,renewal,timer)):
            failures.append('REQUISITOS')
        if (APEX in names or cert=='VALIDO' or
            any(present(p) for p in (LINK,CONF,TMP,HOOK,CERT.parent,RENEWAL,LE/'archive'/APEX))):
            print('RAIZ_EXISTENTE=REVISAR')
            failures.append('RAIZ')
        elif cert and cert!='NOME_INCOMPATIVEL':
            failures.append('TLS_RAIZ')
    require(not failures,'REVISAR_'+'_'.join(failures))
    if installed: print('RESULTADO=ESPERA_JA_CONFIGURADA')
    else: print('RESULTADO=REQUISITOS_OK HTTPS_RAIZ=PENDENTE')

def main(mode):
    os.umask(0o077)
    require(os.geteuid()==0,'CONTA_DA_VPS')
    require(sys.version_info >= (3,11), 'PYTHON_311')
    try:
        expected = ipaddress.IPv4Address(IP)
    except ValueError:
        raise Stop('IP_INVALIDO') from None
    require(expected.is_global and str(expected) == IP, 'IP_INVALIDO')
    require(IP in run('hostname','-I').split(), 'VPS_NAO_CONFIRMADA')
    session = os.environ.get('SSH_CONNECTION')
    if session:
        require(session.split()[2:3]==[IP], 'SESSAO_SSH_DIVERGENTE')
    if mode=='check':
        diagnose()
        return
    require(mode in {'apply','undo'},'MODO_INVALIDO')
    for sig in (signal.SIGHUP,signal.SIGTERM):
        signal.signal(sig,interrupted)
    with open('/run/arcovya-https-v1.lock','a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        if mode=='apply': prepare()
        else: undo()

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('mode', choices=['check','apply','undo'])
    cli.add_argument('--expected-ip', required=True)
    args=cli.parse_args()
    IP=args.expected_ip
    print('ARCOVYA HTTPS 1.2',flush=True)
    try:
        main(args.mode)
    except (Exception,KeyboardInterrupt) as err:
        print('INTERROMPIDO='+reason(err))
        sys.exit(1)
    finally:
        print('FIM')
