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
    def test_no_writes_by_default(self):
        f=Fixture()
        a.inspect(f,TOKEN,f.report)
        self.assertEqual(f.report['continuity']['identity'],'NOT_COMPARED')
        self.assertEqual(f.writes,0)
        self.assertEqual(len(f.calls),4)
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
    def test_wrong_address_never_connects(self):
        with patch.object(a.socket,'getaddrinfo',return_value=[(0,0,0,'',('127.0.0.1',443))]), \
             patch.object(a.http.client,'HTTPSConnection') as cls:
            with self.assertRaisesRegex(a.Stop,'APEX_DNS'):
                a.domain_ready('8.8.8.8')
            cls.assert_not_called()

if __name__=='__main__':
    unittest.main()
