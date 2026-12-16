"""Operator-only Asaas inspection. No worker, subscription or payment mutations."""
import argparse
import fcntl
import hashlib
import hmac
import http.client
import ipaddress
import json
import math
import ssl
from datetime import date
import os
import re
import socket
import stat
import sys
import unicodedata
from urllib.parse import urlsplit

DOMAIN = 'arcovya.com.br'
ROUTE = '/api/billing/asaas-webhook'
TARGET = 'https://' + DOMAIN + ROUTE
LEGACY = 'https://dtfipo.lovable.app' + ROUTE
FILE = '/etc/dentalflow-qa-asaas-production.env'
KEYS = ('ASAAS_PRODUCTION_API_KEY', 'ASAAS_PRODUCTION_WEBHOOK_TOKEN',
        'BILLING_PRODUCTION_WORKER_TOKEN', 'BILLING_PRODUCTION_REPLAY_TOKEN')
EVENTS = ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED', 'PAYMENT_OVERDUE', 'PAYMENT_REFUNDED',
          'SUBSCRIPTION_CREATED', 'SUBSCRIPTION_UPDATED', 'SUBSCRIPTION_INACTIVATED',
          'PAYMENT_PARTIALLY_REFUNDED', 'PAYMENT_REFUND_IN_PROGRESS', 'PAYMENT_CHARGEBACK_REQUESTED',
          'PAYMENT_CHARGEBACK_DISPUTE', 'PAYMENT_AWAITING_CHARGEBACK_REVERSAL', 'SUBSCRIPTION_DELETED')
WEBHOOKS = '/v3/webhooks'
LIST = WEBHOOKS + '?offset=0&limit=100'
ACCOUNT = '/v3/myAccount/status/'
SUBS = '/v3/subscriptions?status=ACTIVE&offset=0&limit=100'
RESPONSE_LIMIT = 2**20
PAYMENT_PATH = re.compile(r'/v3/subscriptions/sub_[A-Za-z0-9]+/payments\?offset=0&limit=100')

class Stop(Exception):
    """All messages are local fixed codes. Never pass an upstream message here."""

def check(ok, label):
    if not ok:
        raise Stop(label)

def credentials(content):
    values = {}
    for line in content.splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        key, sep, value = line.partition('=')
        check(sep and key in KEYS and key not in values, 'SECRET_LAYOUT')
        if value[:1] in ("'", '"') and value[-1:] == value[:1]:
            value = value[1:-1]
        check(re.fullmatch(r'[!-~]+', value), 'SECRET_FORMAT')
        values[key] = value
    check(set(values) == set(KEYS) and len(set(values.values())) == 4, 'SECRET_SET')
    check(values[KEYS[0]].startswith('$aact_prod_') and len(values[KEYS[0]]) > 20, 'ENVIRONMENT')
    for k in KEYS[1:]:
        check(32 <= len(values[k]) <= 255 and not values[k].startswith('$aact_'), 'TOKEN_RULE')
    return values

def token_warning(value):
    return bool(re.search(r'([a-zA-Z])\1{3}', value) or any(
        seq[i:i+5] in value for seq in ('0123456789', '9876543210') for i in range(6)))

def rejection(status, data):
    # A provider can reflect input, IDs, names, addresses or tokens in either field.
    # Only emit our constants, even for errors with apparently safe strings.
    errors = data.get('errors') if isinstance(data, dict) else None
    categories = set()
    for error in errors[:12] if isinstance(errors, list) else []:
        if not isinstance(error, dict):
            continue
        code = str(error.get('code', '')).lower()
        desc = str(error.get('description', ''))[:2000].lower()
        norm = unicodedata.normalize('NFKD', code + ' ' + desc).encode('ascii','ignore').decode()
        for tag, pattern in (
            ('API_ACCESS',r'access_token|api key|chave de api|permiss|unauthor|escopo'),
            ('TOKEN',r'token de autentic|authtoken|auth_token|authentication token|token.{0,40}(forte|invalido|caracter)|complexidade'),
            ('DUPLICATE',r'cadastrad|ja existe|duplic|already exists|already registered'),
            ('ADDRESS',r'url|endereco|dominio|hostname|https?://|publico|dns'),
            ('EMAIL',r'e-?mail'), ('EVENTS',r'event'), ('NAME',r'nome|name'),
            ('DELIVERY',r'tipo de envio|sendtype|send_type|sequencial'),
            ('QUEUE',r'interrompid|interrupted|fila'), ('ENABLED',r'enabled|ativado|desativado'),
            ('VERSION',r'versao|version'), ('LIMIT',r'limite|maximum|quantidade maxima'),
            ('ACCOUNT',r'conta bancaria|documentacao|cadastro pendente|account status')):
            if re.search(pattern, norm):
                categories.add(tag)
        if code in {'invalid_object','invalid_action','invalid_value','invalid_access_token',
                    'invalid_webhook','invalid_url','invalid_email','invalid_auth_token','invalid_event',
                    'invalid_token','invalid_parameter','invalid_request','invalid_field','unauthorized'}:
            categories.add(code.upper())
    return 'HTTP_' + str(int(status)) + '_' + ('+'.join(sorted(categories)) or 'CHECK_REQUEST_LOG')

def api_call(api_key, path, body=None):
    if body is None:
        check(path in (LIST, SUBS, ACCOUNT) or PAYMENT_PATH.fullmatch(path), 'GET_DENIED')
    else:
        check(path == WEBHOOKS and valid_disabled(body) and not (set(body) - {
            'name','email','url','authToken','apiVersion','enabled','interrupted','sendType','events'
        }), 'WRITE_DENIED')
    conn = http.client.HTTPSConnection('api.asaas.com', timeout=15)
    try:
        headers = {'access_token':api_key, 'User-Agent':'Arcovya/1.0', 'Accept':'application/json'}
        if body is not None:
            headers['Content-Type'] = 'application/json'
        conn.request('GET' if body is None else 'POST', path,
                     body=None if body is None else json.dumps(body).encode(), headers=headers)
        response = conn.getresponse()
        raw = response.read(RESPONSE_LIMIT + 1)
        check(len(raw) <= RESPONSE_LIMIT, 'RESPONSE_TOO_LARGE')
        try:
            data = json.loads(raw)
        except (ValueError, UnicodeError):
            data = None
        if response.status not in (200, 201):
            raise Stop(rejection(response.status, data))
        check(isinstance(data, dict), 'INVALID_RESPONSE')
        return data
    finally:
        conn.close()

def domain_ready(expected):
    """Check the public host and exact route with unauthenticated GETs only."""
    try:
        ip = ipaddress.IPv4Address(expected)
    except ValueError:
        raise Stop('EXPECTED_PUBLIC_IP') from None
    check(ip.is_global, 'EXPECTED_PUBLIC_IP')
    for name, label in ((DOMAIN, 'APEX_DNS'), ('qa.' + DOMAIN, 'QA_DNS')):
        try:
            records = {e[4][0] for e in socket.getaddrinfo(name,443,type=socket.SOCK_STREAM)}
        except socket.gaierror:
            raise Stop(label + '_UNRESOLVED') from None
        check(records == {str(ip)}, label)
    for path in ('/_health', ROUTE):
        conn = http.client.HTTPSConnection(DOMAIN, timeout=8)
        try:
            conn.connect()
            check(conn.sock.getpeername()[0] == str(ip), 'HTTPS_PEER')
            conn.request('GET', path)
            res = conn.getresponse()
            if path == '/_health':
                check(res.status == 200 and res.read(64) == b'arcovya-prelaunch-v1\n', 'HTTPS_PRELAUNCH')
            else:
                check(res.status == 405 and res.getheader('Allow') == 'POST'
                      and res.read(1) == b'', 'WEBHOOK_ROUTE_REVIEW')
        except ssl.SSLCertVerificationError:
            raise Stop('HTTPS_CERTIFICATE') from None
        except ssl.SSLError:
            raise Stop('HTTPS_TLS') from None
        except (http.client.HTTPException, OSError):
            raise Stop('HTTPS_UNAVAILABLE') from None
        finally:
            conn.close()

def listed(result):
    rows = result.get('data')
    check(isinstance(rows,list) and result.get('hasMore') is False
          and len(rows) <= 100 and result.get('totalCount',len(rows)) == len(rows)
          and all(isinstance(x,dict) for x in rows), 'INCOMPLETE_LIST')
    return rows

def valid_target(row, *, enabled):
    events = row.get('events')
    return (row.get('url') == TARGET and row.get('enabled') is enabled
            and row.get('interrupted') is False and row.get('apiVersion') == 3
            and row.get('sendType') == 'SEQUENTIALLY' and isinstance(events, list)
            and all(isinstance(x,str) for x in events) and sorted(events) == sorted(EVENTS))

def valid_disabled(row):
    return valid_target(row, enabled=False)

def split_hooks(rows, *, audit_only=False):
    check(all(isinstance(x.get('url'),str) and isinstance(x.get('enabled'),bool) for x in rows), 'HOOK_FORMAT')
    old = [h for h in rows if h['url'] == LEGACY]
    check(len(old)==1 and old[0]['enabled'] and old[0].get('interrupted') is False
          and old[0].get('id'), 'LEGACY_REVIEW')
    targets = [h for h in rows if (urlsplit(h['url']).hostname or '').rstrip('.').lower()
               in (DOMAIN,'www.'+DOMAIN,'qa.'+DOMAIN)]
    check(len(targets)<=1, 'TARGET_REVIEW')
    active_target = bool(targets and targets[0]['enabled'])
    if active_target:
        # Only the read-only inventory supports coexistence. Never relax the write preflight.
        target = targets[0]
        check(audit_only is True and valid_target(target, enabled=True), 'TARGET_REVIEW')
        check(isinstance(target.get('id'), str) and target['id'].strip()
              and target['id'] != old[0]['id'], 'TARGET_ID_REVIEW')
    elif targets:
        check(valid_disabled(targets[0]), 'TARGET_REVIEW')
    check(sum(x['enabled'] for x in rows)==1+int(active_target), 'OTHER_ACTIVE_WEBHOOK')
    return old[0], targets

def event_coverage(row):
    """Compare event names locally. An omitted list is not evidence of zero coverage."""
    events = row.get('events')
    if not isinstance(events, list) or not all(isinstance(e, str) for e in events):
        return None
    actual, expected = set(events), set(EVENTS)
    return {'expected':len(expected), 'matched':len(expected & actual),
            'extra':len(actual - expected), 'duplicates':len(events) - len(actual)}

def invoice_link_counts(payments):
    """Classify the invoiceUrl shape only. Never open, echo or log an invoice link."""
    counts = {'production':0, 'sandbox':0, 'missing':0, 'other':0, 'repeated':0}
    seen = set()
    for payment in payments:
        url = payment.get('invoiceUrl')
        if url is None or url == '':
            counts['missing'] += 1
            continue
        parsed = (re.fullmatch(r'https://(www|sandbox)\.asaas\.com/i/([A-Za-z0-9_-]+)/?', url)
                  if isinstance(url, str) else None)
        if not parsed:
            counts['other'] += 1
            continue
        counts['production' if parsed[1] == 'www' else 'sandbox'] += 1
        if parsed.groups() in seen:
            counts['repeated'] += 1
        seen.add(parsed.groups())
    return counts

def invoice_schedule(sub, payments):
    """Check all monthly rows, including provider-generated future invoices."""
    value = sub.get('value')
    check(type(value) in (int,float) and math.isfinite(value) and value > 0, 'AMOUNT_REVIEW')
    periods = {}
    seen = set()
    counts = {'settled':0, 'pending':0, 'overdue':0}
    for row in payments:
        invoice = row['id']
        check(invoice not in seen, 'DUPLICATE_INVOICE')
        seen.add(invoice)
        check(not row.get('deleted') and type(row.get('value')) in (int,float)
              and row['value'] == value, 'AMOUNT_REVIEW')
        raw = row.get('dueDate')
        check(isinstance(raw, str) and re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}',raw), 'DUE_DATE_REVIEW')
        try:
            when = date.fromisoformat(raw)
        except ValueError:
            raise Stop('DUE_DATE_REVIEW') from None
        month = when.year * 12 + when.month
        check(month not in periods, 'OVERLAPPING_CYCLE')
        periods[month] = invoice
        state = row.get('status')
        if state in ('RECEIVED','CONFIRMED','RECEIVED_IN_CASH'):
            counts['settled'] += 1
        elif state in ('PENDING','OVERDUE'):
            counts[state.lower()] += 1
        else:
            raise Stop('INVOICE_STATE_REVIEW')
    check(periods and max(periods) - min(periods) + 1 == len(periods), 'MISSING_CYCLE')
    return counts

def match_ref(sub, payments, proof):
    sid = sub.get('id')
    cid = sub.get('customer')
    check(sub.get('status') == 'ACTIVE' and sub.get('cycle') == 'MONTHLY' and not sub.get('deleted')
          and re.fullmatch(r'sub_[a-zA-Z0-9]+',sid or '') and re.fullmatch(r'cus_[a-zA-Z0-9]+',cid or ''), 'CONTRACT_REVIEW')
    check(all(p.get('subscription') == sid and p.get('customer') == cid and
              re.fullmatch(r'pay_[a-zA-Z0-9_]+',p.get('id') or '') for p in payments), 'PAYMENT_REVIEW')
    def fp(value):
        return hashlib.sha256(value.encode('ascii')).hexdigest()
    schedule = invoice_schedule(sub, payments)
    if proof is None:
        return {'identity':'NOT_COMPARED', 'cycles':schedule}
    if isinstance(proof,dict) and set(proof)=={'match_only'}:
        # The former ledger has two linked periods. Compare one digest without
        # transferring identifiers or individual fingerprints between systems.
        check(isinstance(proof['match_only'],str) and
              re.fullmatch('[a-f0-9]{64}',proof['match_only']), 'PROOF_FORMAT')
        ordered=sorted(payments,key=lambda p:p['dueDate'])
        check(len(ordered)>=2, 'INVOICE_MISMATCH')
        parts=[fp(sid+':'+cid),fp(ordered[0]['id']),fp(ordered[1]['id'])]
        expected=fp('arcovya-cutover-1:'+':'.join(parts))
        check(hmac.compare_digest(expected,proof['match_only']), 'LEDGER_MISMATCH')
        proof=dict(zip(('contract','paid','pending'),parts))
    check(isinstance(proof,dict) and all(re.fullmatch('[a-f0-9]{64}', proof.get(k,''))
          for k in ('contract','paid','pending')), 'PROOF_FORMAT')
    check(hmac.compare_digest(fp(sid+':'+cid),proof['contract']), 'CONTRACT_MISMATCH')
    check(not hmac.compare_digest(proof['paid'],proof['pending']), 'INVOICE_MISMATCH')
    result = {'identity':'MATCH', 'cycles':schedule}
    linked = {}
    for field in ('paid','pending'):
        found = [p for p in payments if hmac.compare_digest(fp(p['id']), proof[field])]
        check(len(found)==1, 'INVOICE_MISMATCH')
        p = found[0]
        check(not p.get('deleted') and p.get('value') == sub.get('value'), 'AMOUNT_REVIEW')
        result[field] = p['status']
        linked[field] = p
    check(linked['paid']['dueDate'] < linked['pending']['dueDate'], 'CYCLE_ORDER')
    # Unmatched future periods must remain pending on this one-contract handover.
    # Additional paid or overdue periods require reconciliation before registration.
    result['remaining_pending_only'] = all(
        p['dueDate'] > linked['pending']['dueDate'] and p['status'] == 'PENDING'
        for p in payments if p['id'] not in (linked['paid']['id'], linked['pending']['id']))
    return result

def inspect(api, token, report, proof=None, register=False, ready=None):
    account = api(ACCOUNT)
    report['account'] = {k: account.get(k) if account.get(k) in ('APPROVED','PENDING','REJECTED',
        'AWAITING_APPROVAL','EXPIRED') else 'UNKNOWN' for k in ('general','commercialInfo','documentation','bankAccountInfo')}
    hooks = listed(api(LIST))
    old, targets = split_hooks(hooks, audit_only=register is False)
    state = ('ENABLED' if targets[0]['enabled'] else 'DISABLED') if targets else 'ABSENT'
    report.update(legacy='ENABLED', target=state, token_rule_warning=token_warning(token))
    report['target_events'] = event_coverage(targets[0]) if targets else None
    report['legacy_events'] = event_coverage(old)
    contracts = listed(api(SUBS))
    report['active_count'] = len(contracts)
    check(len(contracts)==1, 'ACTIVE_COUNT')
    sub = contracts[0]
    check(re.fullmatch(r'sub_[a-zA-Z0-9]+', sub.get('id','')), 'CONTRACT_FORMAT')
    payment_path = '/v3/subscriptions/' + sub['id'] + '/payments?offset=0&limit=100'
    payments = listed(api(payment_path))
    report.update(continuity=match_ref(sub, payments, proof), invoices=len(payments))
    report['invoice_links'] = invoice_link_counts(payments)
    if targets:
        disclosed = targets[0].get('authToken')
        if disclosed and not re.fullmatch(r'\*+',disclosed):
            check(hmac.compare_digest(disclosed,token), 'TOKEN_MISMATCH')
        report['delivery'] = 'UNVERIFIED'
        return
    if not register:
        return
    check(proof is not None and ready and not token_warning(token), 'PRECHECK_REQUIRED')
    check(len(hooks)<10 and all(report['account'][k]=='APPROVED' for k in
          ('general','commercialInfo','documentation')), 'ACCOUNT_REVIEW')
    check(report['continuity']['paid'] in ('RECEIVED','CONFIRMED','RECEIVED_IN_CASH')
          and report['continuity']['pending'] in ('PENDING','OVERDUE')
          and report['continuity']['remaining_pending_only'], 'RECONCILE_FIRST')
    email = old.get('email')
    check(isinstance(email,str) and re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email), 'CONTACT_REVIEW')
    check(ready() is True, 'DOMAIN_NOT_READY')
    check(listed(api(SUBS)) == contracts, 'CONTRACT_CHANGED')
    def snapshot(rows):
        return sorted((p['id'],p.get('subscription'),p.get('customer'),p.get('dueDate'),
                       p.get('status'),p.get('value'),p.get('deleted')) for p in rows)
    check(snapshot(listed(api(payment_path))) == snapshot(payments), 'INVOICES_CHANGED')
    check(listed(api(LIST))==hooks, 'CONCURRENT_CHANGE')
    payload = dict(name='Arcovya', url=TARGET, email=email, authToken=token, events=list(EVENTS),
                   enabled=False, interrupted=False, apiVersion=3, sendType='SEQUENTIALLY')
    report['registration'] = 'CHECK_BEFORE_RETRY'
    created = api(WEBHOOKS, payload)
    check(valid_disabled(created) and created.get('id'), 'CREATE_UNVERIFIED')
    if created.get('authToken'):
        check(hmac.compare_digest(token,created['authToken']), 'TOKEN_MISMATCH')
    after = listed(api(LIST))
    current, targets = split_hooks(after)
    check(current.get('id')==old['id'] and len(targets)==1 and targets[0].get('id')==created['id']
          and len(after)==len(hooks)+1 and all(item in after for item in hooks), 'POSTCHECK_REVIEW')
    report.update(target='DISABLED',registration='CONFIRMED_DISABLED',delivery='UNVERIFIED',
                  target_events=event_coverage(targets[0]))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof-stdin', action='store_true')
    parser.add_argument('--register-disabled', action='store_true')
    parser.add_argument('--expected-ip')
    parser.add_argument('--domain-only', action='store_true')
    args = parser.parse_args()
    report = {'charges_enabled_by_tool':False, 'delivery':'UNVERIFIED'}
    try:
        if args.domain_only:
            check(args.expected_ip and not args.register_disabled and not args.proof_stdin, 'DOMAIN_OPTIONS')
            domain_ready(args.expected_ip)
            report['domain'] = 'READY'
            print(json.dumps(report,sort_keys=True))
            return 0
        check(os.geteuid()==0,'ROOT_ONLY')
        proof = json.loads(sys.stdin.read(2048)) if args.proof_stdin else None
        check(not args.register_disabled or (proof is not None and args.expected_ip), 'PRECHECK_REQUIRED')
        def validate():
            domain_ready(args.expected_ip)
            return True
        fd = os.open(FILE, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_CLOEXEC)
        with os.fdopen(fd,'r',encoding='ascii') as f:
            meta = os.fstat(fd)
            check(stat.S_ISREG(meta.st_mode) and meta.st_uid == 0 and meta.st_nlink == 1
                  and not (meta.st_mode & 0o077) and 0 < meta.st_size < 16384, 'SECRET_FILE')
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            secrets = credentials(f.read(16384))
            inspect(lambda path,body=None:api_call(secrets[KEYS[0]],path,body),secrets[KEYS[1]],report,
                    proof,args.register_disabled,validate)
        if args.expected_ip and not args.register_disabled:
            validate()
            report['domain']='READY'
    except Stop as err:
        report['block'] = str(err)
    except Exception:
        report['block'] = 'LOCAL_OR_TRANSPORT_ERROR_VERIFY_BEFORE_RETRY'
    print(json.dumps(report,sort_keys=True))
    return int('block' in report)

if __name__ == '__main__':
    sys.exit(main())
