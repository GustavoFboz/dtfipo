"""No outside network, shell, real Certbot or real Nginx writes."""
import contextlib
import hashlib
import os
from pathlib import Path
import tempfile
import tarfile
import unittest
from unittest.mock import patch
import https_prelaunch as h


class NginxArchive(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base=Path(tmp.name)/'etc/nginx'
        self.base.mkdir(parents=True)
        (self.base/'nginx.conf').write_text('synthetic')
        (self.base/'test-link').symlink_to('/missing/must-not-follow')
        (self.base/'extra').mkdir()
        self.archive=Path(tmp.name)/'copy.tar.gz'
        with tarfile.open(self.archive,'x:gz',dereference=False) as a:
            a.add(self.base,arcname='etc/nginx')

    def test_backup_reads_files_and_broken_symlinks(self):
        with patch.object(h,'BASE',self.base):
            h.verify_backup(self.archive)

    def test_backup_must_match_byte_for_byte(self):
        with patch.object(h,'BASE',self.base):
            (self.base/'nginx.conf').write_text('Synthetic')
            with self.assertRaisesRegex(h.Stop,'BACKUP_DIVERGENTE'):
                h.verify_backup(self.archive)

    def test_backup_rejects_inventory_and_permission_drift(self):
        with patch.object(h,'BASE',self.base):
            extra=self.base/'extra/later.conf'
            extra.write_text('new')
            with self.assertRaisesRegex(h.Stop,'BACKUP_INCOMPLETO'):
                h.verify_backup(self.archive)
            extra.unlink()
            current=self.base/'nginx.conf'
            current.chmod((current.stat().st_mode & 0o777)^0o100)
            with self.assertRaisesRegex(h.Stop,'BACKUP_ATRIBUTOS'):
                h.verify_backup(self.archive)


class Installation(unittest.TestCase):
    def test_compatible_with_existing_reversal(self):
        for part,digest in [(h.WAIT,'089bc26c2fb6ea4e8a828fa7d40585b5be103a70db1de5b18aa5a98532b2b1b9'),
                            (h.TLS,'72d6860c06dde61a034969c14ff1255dcb50e8f1b7c70cadd4513436c2aa1dfd'),
                            (h.RELOAD,'474b6786fa9752a4094ada1561d56c83ca417079489f15cfbbe49c0ed1312f7c')]:
            self.assertEqual(hashlib.sha256(part.encode()).hexdigest(),digest)
        for forbidden in ('proxy_pass','fastcgi_pass','qa.arcovya.com.br','default_server'):
            self.assertNotIn(forbidden,h.TLS)
        self.assertIn('if ($request_method = POST) { return 503; }',h.TLS)

    def test_unknown_host_or_ssh_session_stops_before_service_checks(self):
        previous=os.umask(0o077)
        try:
            with patch.object(h.os,'geteuid',return_value=0), patch.object(h,'IP','8.8.8.8'), \
                 patch.object(h,'run',return_value='1.1.1.1') as run,patch.object(h,'diagnose') as check:
                with self.assertRaisesRegex(h.Stop,'VPS_NAO_CONFIRMADA'):
                    h.main('check')
                run.return_value='8.8.8.8'
                with patch.dict(os.environ,{'SSH_CONNECTION':'client 22 1.1.1.1 22'}):
                    with self.assertRaisesRegex(h.Stop,'SESSAO_SSH_DIVERGENTE'):
                        h.main('check')
                check.assert_not_called()
        finally:
            os.umask(previous)

    @contextlib.contextmanager
    def isolate(self):
        with tempfile.TemporaryDirectory() as d, contextlib.ExitStack() as stack:
            paths={attr:Path(d)/attr for attr in ('CONF','LINK','TMP','HOOK','ROOT')}
            stack.enter_context(patch.multiple(h,**paths))
            stack.enter_context(patch.object(h.shutil,"which",return_value="/usr/sbin/nginx"))
            calls={}
            for fn in ('paths_ready','lookup','qa_check','requirements','trusted','fingerprint',
                       'backup','ensure_folder','reload_config','check_challenge','certify','verify_tls','own'):
                calls[fn]=stack.enter_context(patch.object(h,fn))
            calls['requirements'].return_value=([h.QA],True,True,True,True)
            calls['fingerprint'].side_effect=lambda: h.LINK.is_symlink() and os.readlink(h.LINK)==str(h.CONF) and h.CONF.is_file() and h.HOOK.is_file()
            calls['qa_check'].return_value=('unchanged',200)
            calls['own'].side_effect=lambda path,data: path.is_file() and path.read_text()==data
            yield calls

    def test_concurrent_vhost_and_incomplete_backup_do_not_change_config(self):
        with self.isolate() as m:
            h.CONF.write_text('unrelated')
            with self.assertRaisesRegex(h.Stop,'EXISTE_CONFIGURACAO'):
                h.prepare()
            self.assertEqual(h.CONF.read_text(),'unrelated')
            h.CONF.unlink()
            m['backup'].side_effect=h.Stop('BACKUP_INCOMPLETO')
            with self.assertRaisesRegex(h.Stop,'BACKUP_INCOMPLETO'):
                h.prepare()
            m['reload_config'].assert_not_called()
            m['certify'].assert_not_called()
            self.assertFalse(h.present(h.LINK))

    def test_reversal_on_challenge_certificate_or_final_test_failure(self):
        for phase in ('check_challenge','certify','verify_tls'):
            with self.isolate() as m, self.subTest(phase=phase):
                m[phase].side_effect=h.Stop('TEST')
                with self.assertRaisesRegex(h.Stop,'TEST'):
                    h.prepare()
                self.assertFalse(any(h.present(p) for p in (h.TMP,h.LINK,h.HOOK,h.CONF)))
                m['backup'].assert_called_once()
                self.assertGreaterEqual(m['reload_config'].call_count,2)

    def test_apply_repeat_and_undo(self):
        with self.isolate() as m:
            h.prepare()
            self.assertTrue(h.fingerprint())
            self.assertEqual(h.LINK.read_text(),h.TLS)
            self.assertFalse(h.present(h.TMP))
            h.prepare()
            m['certify'].assert_called_once()
            h.undo()
            self.assertFalse(any(h.present(p) for p in (h.TMP,h.LINK,h.HOOK,h.CONF)))
            self.assertEqual(m['backup'].call_count,2)

if __name__=='__main__':
    unittest.main()
