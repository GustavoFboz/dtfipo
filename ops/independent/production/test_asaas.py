"""Synthetic provider only. No real IDs, invoices or credentials."""
import copy
import hashlib
import json
import re
import unittest
from pathlib import Path
from unittest.mock import patch
import asaas as a

TOKEN = 'synthetic-x7-'*5
def fp(value):
    return hashlib.sha256(value.encode()).hexdigest()

class Fixture:
    def __init__(self):
        self.calls=[]
        self.old = {'id':'old','enabled':True,'interrupted':False,'url':a.LEGACY,'email':'owner@example.invalid'}
        self.hooks=[self.old,{'id':'other','url':'https://example.invalid','enabled':False}]
        self.proof={'contract':fp('sub_A:cus_B'),'paid':fp('pay_F'),'pending':fp('pay_G')}
        self.sub={'id':'sub_A','customer':'cus_B','cycle':'MONTHLY','value':15,'status':'ACTIVE'}
        self.pay=[dict(id=i,customer='cus_B',subscription='sub_A',value=15,status=s)
                  for i,s in [('pay_F','RECEIVED'),('pay_G','OVERDUE')]]
        self.pay[0]['dueDate']='2030-09-11'
        self.pay[1]['dueDate']='2030-10-11'
        self.pay.extend(dict(self.pay[0],id=key,dueDate=due,status='PENDING')
                        for key,due in [('pay_Z','2030-11-11'),('pay_W','2030-12-11')])
        self.writes=0
        self.fail=False
        self.report={}
    def __call__(self,path,body=None):
        self.calls.append(path)
        if body is not None:
            assert path==a.WEBHOOKS and a.valid_disabled(body)
            self.writes+=1
            self.hooks.append({**body,'id':'target'})
            if self.fail:
                raise TimeoutError()
            return self.hooks[-1]
        if path == a.ACCOUNT:
            return dict(general='APPROVED',commercialInfo='APPROVED',documentation='APPROVED',bankAccountInfo='PENDING')
        rows={a.LIST:self.hooks,a.SUBS:[self.sub],'/v3/subscriptions/sub_A/payments?offset=0&limit=100':self.pay}[path]
        return {'data':copy.deepcopy(rows),'hasMore':False,'totalCount':len(rows)}
    def run(self,ready=True):
        a.inspect(self,TOKEN,self.report,self.proof,True,lambda:ready)

class Safety(unittest.TestCase):
    def test_contract_matches_existing_preflight(self):
        source=Path(__file__).resolve().parents[3]/'src/lib/billing/asaas-production-preflight.server.ts'
        code=source.read_text().split('const automatedEvents = ')[1].split('const knownEvents')[0]
        self.assertEqual(tuple(re.findall(r'"([A-Z_]+)"',code)),a.EVENTS)
    def test_single_ledger_digest_checks_contract_and_earliest_periods(self):
        f=Fixture()
        f.pay.reverse()
        combined=fp('arcovya-cutover-1:'+':'.join(f.proof[k] for k in ('contract','paid','pending')))
        f.proof={'match_only':combined}
        a.inspect(f,TOKEN,f.report,f.proof)
        self.assertEqual(f.report['continuity']['identity'],'MATCH')
        self.assertEqual(f.report['continuity']['pending'],'OVERDUE')
        self.assertEqual(f.writes,0)
        self.assertNotIn(combined,json.dumps(f.report))
        f.run()
        self.assertEqual(f.writes,1)
        self.assertTrue(a.valid_disabled(f.hooks[-1]))
    def test_ledger_change_or_malformed_digest_denies_registration(self):
        for action in (lambda f:f.pay[0].update(id='pay_x'),
                       lambda f:f.pay[1].update(id='pay_y'),
                       lambda f:f.proof.update(match_only=None),
                       lambda f:f.proof.update(match_only=fp('wrong')),
                       lambda f:f.pay.pop(0)):
            f=Fixture()
            combined=fp('arcovya-cutover-1:'+':'.join(f.proof[k] for k in ('contract','paid','pending')))
            f.proof={'match_only':combined}
            action(f)
            with self.assertRaises(a.Stop):
                f.run()
            self.assertEqual(f.writes,0)
    def active_pair(self):
        f=Fixture()
        f.old['events']=list(a.EVENTS)
        f.hooks.append(dict(id='current',url=a.TARGET,enabled=True,interrupted=False,
                            apiVersion=3,sendType='SEQUENTIALLY',events=list(a.EVENTS)))
        return f
    def test_two_live_receivers_only_in_read_mode(self):
        f=self.active_pair()
        a.inspect(f,TOKEN,f.report,f.proof)
        self.assertEqual((f.report['legacy'],f.report['target']),('ENABLED','ENABLED'))
        self.assertEqual(f.report['target_events'],f.report['legacy_events'])
        self.assertEqual(f.report['target_events']['matched'],13)
        self.assertEqual(f.report['delivery'],'UNVERIFIED')
        self.assertEqual(f.report['continuity']['identity'],'MATCH')
        self.assertEqual(len(f.calls),4)
        with self.assertRaisesRegex(a.Stop, 'TARGET_REVIEW'):
            f.run()
        self.assertEqual(f.writes,0)
        for private in (a.TARGET,a.LEGACY,TOKEN,'sub_A','cus_B','pay_F'):
            self.assertNotIn(private,json.dumps(f.report))
    def test_active_target_is_exact_and_cannot_replace_legacy(self):
        for changes in (dict(id='old'),dict(id=''),dict(interrupted=True),dict(events=list(a.EVENTS[:-1])),
                        dict(events=[*a.EVENTS,a.EVENTS[0]]),dict(apiVersion=2),dict(sendType='NON_SEQUENTIALLY'),
                        dict(url=a.TARGET+'/'),dict(url=a.TARGET.replace('://','://qa.')),dict(authToken='wrong')):
            with self.subTest(changes=changes):
                f=self.active_pair()
                f.hooks[-1].update(changes)
                with self.assertRaises(a.Stop):
                    a.inspect(f,TOKEN,f.report,f.proof)
                self.assertEqual(f.writes,0)
        for change in (lambda f:f.old.update(enabled=False),lambda f:f.old.update(interrupted=True),
                       lambda f:f.hooks[1].update(enabled=True),lambda f:f.hooks.append(dict(f.hooks[-1]))):
            f=self.active_pair()
            change(f)
            with self.assertRaises(a.Stop):
                a.inspect(f,TOKEN,f.report)
            self.assertEqual(f.writes,0)
    def test_no_writes_by_default(self):
        f=Fixture()
        a.inspect(f,TOKEN,f.report)
        self.assertEqual(f.report['continuity']['identity'],'NOT_COMPARED')
        self.assertEqual(f.writes,0)
        self.assertEqual(len(f.calls),4)
    def test_links_summarize_only_the_existing_responses(self):
        f=Fixture()
        f.old['events']=list(reversed(a.EVENTS))
        for i,p in enumerate(f.pay):
            p['invoiceUrl']='https://www.asaas.com/i/SYNTHETIC_'+str(i)
        a.inspect(f,TOKEN,f.report)
        self.assertEqual(f.report['legacy_events'],{'expected':13,'matched':13,'extra':0,'duplicates':0})
        self.assertEqual(f.report['invoice_links'],
                         {'production':4,'sandbox':0,'missing':0,'other':0,'repeated':0})
        self.assertEqual(f.report['target'],'ABSENT')
        self.assertEqual((len(f.calls),f.writes),(4,0))
        self.assertNotIn('SYNTHETIC',json.dumps(f.report))
    def test_url_omission_duplicate_and_environment_are_distinct(self):
        f=Fixture()
        f.pay[0]['invoiceUrl']='https://sandbox.asaas.com/i/SYNTHETIC_1'
        f.pay[1]['invoiceUrl']='https://www.asaas.com/i/SYNTHETIC_2'
        f.pay[2]['invoiceUrl']=f.pay[1]['invoiceUrl']+'/'
        a.inspect(f,TOKEN,f.report)
        self.assertEqual(f.report['invoice_links'],
                         {'production':2,'sandbox':1,'missing':1,'other':0,'repeated':1})
        self.assertIsNone(f.report['legacy_events'])
        self.assertEqual(f.writes,0)
    def test_unrecognized_invoice_data_never_appears_in_report(self):
        for value in ('http://www.asaas.com/i/private','https://user@www.asaas.com/i/private',
                      'https://www.asaas.com:8443/i/private','https://www.asaas.com/i/private?x=1',
                      'https://www.asaas.com.invalid/i/private','https://www.asaas.com/i/private/other',
                      'https://www.asaas.com/i/private#fragment',{'url':'private'}):
            with self.subTest(value=value):
                f=Fixture()
                f.pay[1]['invoiceUrl']=value
                f.old['events']=[*a.EVENTS[:-1],a.EVENTS[0],'PRIVATE_EVENT']
                a.inspect(f,TOKEN,f.report)
                self.assertEqual(f.report['invoice_links']['other'],1)
                self.assertEqual(f.report['legacy_events'],{'expected':13,'matched':12,'extra':1,'duplicates':1})
                self.assertNotIn('private',json.dumps(f.report).lower())
                self.assertEqual(f.writes,0)
    def test_legacy_and_retry(self):
        f=Fixture()
        old=copy.deepcopy(f.hooks)
        f.run()
        self.assertEqual(f.report['continuity']['pending'],'OVERDUE')
        self.assertEqual(f.report['registration'],'CONFIRMED_DISABLED')
        self.assertEqual(f.report['delivery'],'UNVERIFIED')
        self.assertEqual(f.hooks[:2],old)
        f.run()
        self.assertEqual(f.writes,1)
        self.assertTrue(a.valid_disabled(f.hooks[-1]))
        output=json.dumps(f.report)
        for fragment in ('pay_',TOKEN,'cus_','sub_','@',a.LEGACY):
            self.assertNotIn(fragment,output)
    def test_write_timeout_reconciliation(self):
        f=Fixture()
        f.fail=True
        with self.assertRaises(TimeoutError):
            f.run()
        self.assertEqual(f.writes,1)
        self.assertEqual(f.report['registration'],'CHECK_BEFORE_RETRY')
        f.run()
        self.assertEqual(f.writes,1)
    def test_no_extra_writes(self):
        for action in [lambda f:f.hooks.clear(),lambda f:f.old.update(interrupted=True),
                       lambda f:f.old.update(enabled=False),lambda f:f.proof.clear(),
                       lambda f:f.proof.update(paid=fp('wrong')),lambda f:f.proof.update(contract=fp('wrong')),
                       lambda f:f.pay[0].update(customer='cus_X'),lambda f:f.pay[1].update(status='CONFIRMED'),
                       lambda f:f.pay[1].update(value=30),lambda f:f.sub.update(status='INACTIVE'),
                       lambda f:f.hooks.append(dict(enabled=False,url=a.TARGET+'/')),
                       lambda f:f.hooks.append(dict(enabled=True,url=a.TARGET))]:
            f=Fixture()
            action(f)
            with self.assertRaises(a.Stop):
                f.run()
            self.assertEqual(f.writes,0)
        f=Fixture()
        with self.assertRaises(a.Stop):
            f.run(False)
        self.assertEqual(f.writes,0)
    def test_incomplete_list_fails(self):
        for data in [dict(hasMore=True,data=[]),dict(data=[]),dict(hasMore=False,data=[],totalCount=1)]:
            with self.assertRaises(a.Stop):
                a.listed(data)
    def test_400_classification_without_provider_echo(self):
        secret='not-for-display@example.invalid '+TOKEN
        errors={'errors':[{'code':'invalid_object','description':'Token de autenticação inválido '+secret},
                          {'code':secret,'description':'URL já cadastrada '+secret}]}
        self.assertEqual(a.rejection(400,errors),'HTTP_400_ADDRESS+DUPLICATE+INVALID_OBJECT+TOKEN')
        self.assertEqual(a.rejection(400,None),'HTTP_400_CHECK_REQUEST_LOG')
        with patch.object(a.http.client,'HTTPSConnection') as cls:
            res=cls.return_value.getresponse.return_value
            res.status=400
            res.read.return_value=json.dumps(errors).encode()
            with self.assertRaisesRegex(a.Stop,'HTTP_400_ADDRESS') as ctx:
                a.api_call(TOKEN,a.LIST)
            self.assertNotIn(TOKEN,str(ctx.exception))
            self.assertEqual(cls.return_value.request.call_count,1)
    def test_redirects_and_disallowed_endpoints(self):
        with patch.object(a.http.client,'HTTPSConnection') as cls:
            for path,body in [('/v3/payments',{}),(a.SUBS,{}),(a.WEBHOOKS,{'enabled':True}),
                              ('https://example.invalid',None),(a.WEBHOOKS+'/other',None)]:
                with self.assertRaises(a.Stop):
                    a.api_call(TOKEN,path,body)
            cls.assert_not_called()
            res=cls.return_value.getresponse.return_value
            res.status=307
            res.read.return_value=b'{}'
            with self.assertRaisesRegex(a.Stop,'HTTP_307'):
                a.api_call(TOKEN,a.LIST)
            self.assertEqual(cls.call_count,1)
    def test_environment_and_token(self):
        values=['$aact_'+'prod_'+TOKEN,TOKEN,TOKEN+'w',TOKEN+'r']
        data='\n'.join(k+'='+v for k,v in zip(a.KEYS,values))
        self.assertEqual(a.credentials(data)[a.KEYS[1]],TOKEN)
        for bad in (data.replace('prod_','hmlg_'), data.replace(TOKEN+'w',TOKEN),data+'\nPORT=3080'):
            with self.assertRaises(a.Stop):
                a.credentials(bad)
        self.assertTrue(a.token_warning(TOKEN+'aaaa'))
        self.assertTrue(a.token_warning(TOKEN+'76543'))
        self.assertFalse(a.token_warning(TOKEN))
    def test_complete_monthly_schedule_in_any_order(self):
        f=Fixture()
        f.pay.reverse()
        f.run()
        self.assertEqual(f.report['invoices'],4)
        self.assertEqual(f.report['continuity']['cycles'],{'settled':1,'overdue':1,'pending':2})
        self.assertTrue(f.report['continuity']['remaining_pending_only'])
        self.assertEqual(f.writes,1)
        self.assertNotIn('2030-',json.dumps(f.report))
        f=Fixture()
        f.pay.append(dict(f.pay[-1],id='pay_New',dueDate='2031-01-11'))
        f.run()
        self.assertEqual(f.report['invoices'],5)
    def test_future_invoice_guard(self):
        for action,code in [
            (lambda f:f.pay[-1].update(dueDate='2030-12-32'),'DUE_DATE_REVIEW'),
            (lambda f:f.pay[-1].pop('dueDate'),'DUE_DATE_REVIEW'),
            (lambda f:f.pay[-1].update(dueDate='2030-11-12'),'OVERLAPPING_CYCLE'),
            (lambda f:f.pay[-1].update(id='pay_Z'),'DUPLICATE_INVOICE'),
            (lambda f:f.pay.pop(2),'MISSING_CYCLE'),
            (lambda f:f.pay[-1].update(value=23),'AMOUNT_REVIEW'),
            (lambda f:f.pay[-1].update(deleted=True),'AMOUNT_REVIEW'),
            (lambda f:f.pay[-1].update(status='RECEIVED'),'RECONCILE_FIRST'),
            (lambda f:f.pay[-1].update(status='OVERDUE'),'RECONCILE_FIRST'),
            (lambda f:f.pay[-1].update(status='REFUNDED'),'INVOICE_STATE_REVIEW'),
            (lambda f:f.pay[-1].update(subscription='sub_X'),'PAYMENT_REVIEW'),
            (lambda f:f.proof.update(pending=f.proof['paid']),'INVOICE_MISMATCH')]:
            with self.subTest(reason=code):
                f=Fixture()
                action(f)
                with self.assertRaisesRegex(a.Stop,code):
                    f.run()
                self.assertEqual(f.writes,0)
    def test_change_during_checks(self):
        for reason in ('CONTRACT_CHANGED','INVOICES_CHANGED'):
            f=Fixture()
            def change():
                if reason == 'CONTRACT_CHANGED':
                    f.sub.update(status='INACTIVE')
                else:
                    f.pay[-1].update(status='CONFIRMED')
                return True
            with self.assertRaisesRegex(a.Stop,reason):
                a.inspect(f,TOKEN,f.report,f.proof,True,change)
            self.assertEqual(f.writes,0)
    def test_confirmed_url_error_category(self):
        response={'errors':[{'code':'invalid_object','description':'A url informada é inválida.'}]}
        self.assertEqual(a.rejection(400,response),'HTTP_400_ADDRESS+INVALID_OBJECT')
    def test_exact_route_requires_no_auth_or_post(self):
        addr='8.8.8.8'
        with patch.object(a.socket,'getaddrinfo',return_value=[(0,0,0,'',(addr,443))]), \
             patch.object(a.http.client,'HTTPSConnection') as cls:
            conn=cls.return_value
            conn.sock.getpeername.return_value=(addr,443)
            from unittest.mock import Mock,call
            health=Mock(status=200)
            health.read.return_value=b'arcovya-prelaunch-v1\n'
            hook=Mock(status=405)
            hook.getheader.return_value='POST'
            hook.read.return_value=b''
            conn.getresponse.side_effect=[health,hook]
            a.domain_ready(addr)
            self.assertEqual(conn.request.call_args_list,[call('GET','/_health'),call('GET',a.ROUTE)])
            for status,allow in [(302,'POST'),(200,'POST'),(405,'GET')]:
                hook.status=status
                hook.getheader.return_value=allow
                conn.getresponse.side_effect=[health,hook]
                with self.assertRaisesRegex(a.Stop,'WEBHOOK_ROUTE_REVIEW'):
                    a.domain_ready(addr)
            conn.connect.side_effect=a.ssl.SSLCertVerificationError()
            with self.assertRaisesRegex(a.Stop,'HTTPS_CERTIFICATE'):
                a.domain_ready(addr)
    def test_domain_only_never_loads_credentials(self):
        with patch.object(a.os,'open') as opener, patch.object(a,'api_call') as api, \
             patch.object(a,'domain_ready') as checked, patch('builtins.print') as log:
            with patch.object(a.sys,'argv',['asaas.py','--domain-only','--expected-ip','8.8.8.8']):
                self.assertEqual(a.main(),0)
                checked.assert_called_once_with('8.8.8.8')
                self.assertEqual(json.loads(log.call_args.args[0])['domain'],'READY')
            with patch.object(a.sys,'argv',['asaas.py','--domain-only','--expected-ip','8.8.8.8','--register-disabled']):
                self.assertEqual(a.main(),1)
            opener.assert_not_called()
            api.assert_not_called()
    def test_wrong_address_never_connects(self):
        with patch.object(a.socket,'getaddrinfo',return_value=[(0,0,0,'',('127.0.0.1',443))]), \
             patch.object(a.http.client,'HTTPSConnection') as cls:
            with self.assertRaisesRegex(a.Stop,'APEX_DNS'):
                a.domain_ready('8.8.8.8')
            cls.assert_not_called()

if __name__=='__main__':
    unittest.main()
