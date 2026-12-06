import unittest
from check_paths import forbidden


class PublicationPaths(unittest.TestCase):
    def test_blocks_nested_and_case_variants(self):
        for path in ['auth/.env', 'auth/.env.production', 'x/.ENV.local', '.aws/credentials', 'build/kubeconfig', 'docs/key.pem', 'evidence/database.archive', '.runtime/report.json', 'backups/data.json', 'build/runtime.log', 'tools/testing/runtime/session.json', 'auth/node_modules/private.json', 'production.env', 'production.env.local', '.docker/config.json', 'state/terraform.tfstate.backup']:
            with self.subTest(path=path):
                self.assertTrue(forbidden(path))

    def test_allows_templates_and_public_evidence(self):
        for path in ['auth/.env.example', 'docs/evidence/summary.json', 'docs/evidence/images/dashboard.png', 'infra/k8s/secrets.yaml']:
            with self.subTest(path=path):
                self.assertFalse(forbidden(path))


class IntroducedCommitPaths(unittest.TestCase):
    def test_detects_private_file_added_then_deleted_in_pr(self):
        import pathlib
        import subprocess
        import sys
        import tempfile
        checker = pathlib.Path(__file__).with_name('check_paths.py').resolve()
        with tempfile.TemporaryDirectory() as directory:
            repo = pathlib.Path(directory)
            def git(*args):
                return subprocess.check_output(['git', *args], cwd=repo, stderr=subprocess.DEVNULL, text=True).strip()
            git('init', '-q')
            git('config', 'user.name', 'Policy regression fixture')
            git('config', 'user.email', 'fixture@example.invalid')
            (repo/'README.md').write_text('Synthetic policy fixture\n')
            git('add', 'README.md'); git('commit', '-qm', 'baseline')
            base = git('rev-parse', 'HEAD')
            (repo/'.env.production').write_text('PRIVATE_NOTE=synthetic-fixture\n')
            git('add', '.env.production'); git('commit', '-qm', 'introduce private path')
            git('rm', '-q', '.env.production'); git('commit', '-qm', 'remove private path')
            current = subprocess.run([sys.executable, str(checker)], cwd=repo, capture_output=True)
            history = subprocess.run([sys.executable, str(checker), '--base', base], cwd=repo, capture_output=True)
            self.assertEqual(current.returncode, 0)
            self.assertEqual(history.returncode, 1)
            self.assertIn(b'.env.production', history.stderr)
            self.assertNotIn(b'PRIVATE_NOTE', history.stderr)
