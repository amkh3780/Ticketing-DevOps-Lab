# Publication and local runtime security

Do not commit operator `.env` files, keys, kubeconfigs, database exports or raw runtime logs. `.env.example` may contain placeholders only. Lab configuration must never load the operator's environment file or reuse production credentials.

Before every push:

```sh
python3 tools/security/check_paths.py
python3 tools/security/check_paths.py --staged
gitleaks git --redact --no-banner .
gitleaks git --redact --no-banner --pre-commit --staged .
```

Use Gitleaks 8.30.1 (the CI download is SHA-256 pinned). The path policy supplements secret scanning; neither proves the absence of every possible secret. CI scans the full published tree and every introduced commit, and fails closed on findings. This catches secrets added and removed within the same PR. Do not add blanket exclusions to pass it.

HTTP logs allow only generated request IDs, methods, status codes and timing; they deliberately omit request/response headers, raw URLs, query strings, bodies and exception messages. OTLP attributes use bounded route templates and omit credentials and user identities. Regression tests exercise private request/response canaries.

Screenshots are reviewed visually before publication. Publish only purpose-built lab dashboards and allowlisted aggregate reports. Keep raw logs, database exports, cookies and runtime secret files under ignored `build/` or `.runtime/`; delete lab secrets and dumps after the experiment. Synthetic demo secret manifests under `infra/k8s-ci/` are not production credentials.

Forwarded headers are untrusted by default. Set `TRUST_PROXY_HOPS=1` only behind a single controlled ingress that overwrites incoming forwarding headers and prevents direct client access to the application. The local Compose lab uses direct loopback HTTP and does not enable this setting.

## Legacy history finding

The initial full-history audit found an inherited session cookie without an expiry in `tools/testing/cookies.txt`. Runtime cookie/order response files are removed from the current tree and blocked from future publication. Removal does not revoke a historical token. If its original environment still accepts that signing key, treat the session as compromised and revoke it (or rotate that environment's signing key if per-session revocation is unavailable). Finding a session token does not establish that the signing key itself was disclosed. New labs generate unrelated, short-lived signing material. This change does not rewrite shared history or claim historical credential revocation.

The scanner configuration permits only exact reviewed non-secret matches: captured dashboard hashes, a deliberate missing-image reference, and literal `dummy-key` TLS placeholder data. It does not ignore cookie/token findings or whole directories. Full-history audits remain useful separately from the required current-tree and introduced-commit gates.
