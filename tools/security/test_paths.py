import unittest
from check_paths import forbidden


class PublicationPaths(unittest.TestCase):
    def test_blocks_nested_and_case_variants(self):
        for path in ['auth/.env', 'auth/.env.production', 'x/.ENV.local', '.aws/credentials', 'build/kubeconfig', 'docs/key.pem', 'evidence/database.archive', '.runtime/report.json', 'backups/data.json', 'build/runtime.log', 'tools/testing/runtime/session.json', 'auth/node_modules/private.json']:
            with self.subTest(path=path):
                self.assertTrue(forbidden(path))

    def test_allows_templates_and_public_evidence(self):
        for path in ['auth/.env.example', 'docs/evidence/summary.json', 'docs/evidence/images/dashboard.png', 'infra/k8s/secrets.yaml']:
            with self.subTest(path=path):
                self.assertFalse(forbidden(path))
