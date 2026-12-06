# Actual auth infrastructure experiment

This lab exercises the compiled application's real signup/signin routes against a disposable MongoDB, exports real request metrics through OTLP, and captures Grafana during healthy traffic, database loss and recovery.

## Run

Requirements: local Docker Engine/Compose, Node 22, approximately 2 CPU / 2 GiB available memory, and image-registry access. The workflow runs the same experiment on a temporary GitHub runner when local registry access is unavailable.

```sh
node tools/real-auth/run.cjs
# Optional screenshots: install playwright@1.58.2 and Chromium separately,
# then provide PLAYWRIGHT_MODULE_PATH and append --capture.
```

The runner supplies a fresh secret file, unique Compose project and unique application image. It explicitly disables Compose `.env` loading, passes a small environment allowlist, publishes only loopback ports, and never opens a database port. JWT material is file-mounted to the unprivileged auth process. Auth runs with production secure-cookie settings: direct HTTP signin checks verify credential processing, not authenticated browser sessions. MongoDB has no authentication in this isolated synthetic lab; it is not a production deployment template.

Traffic stays below the existing rate limiter: 0.25 requests/s for 30 seconds, 0.75 for 90 seconds; then 0.75 for 180 seconds while the database is stopped; then 0.6 for 160 seconds after recovery. These are small fixed-rate functional experiments, not saturation tests or capacity claims. Readiness reports 503 on database loss while liveness stays 200. Actual signup/signin handlers fail fast with 503 while disconnected; they do not buffer requests indefinitely.

After recovery the runner dumps only the synthetic lab database, deletes the synthetic accounts, verifies signin fails, restores the archive and verifies signin succeeds. It checks private canaries against actual auth logs and metric labels. Raw values, responses, logs, database exports and secret files are not publication artifacts.

## Evidence and cleanup

Only `build/real-auth/<run>/public/summary.json` and its `images/` are eligible for review and publication. The report records measured timestamps, source commit, source-file digests, runtime image IDs, stage counts/latency and verification results. Screenshots are actual browser captures, not drawn dashboard mockups. Review them before committing.

The runner removes its own labelled containers, volumes and network, its unique image tag, secret file and database export, including on failure. Shared base-image layers and build cache may remain; no global prune is performed. SIGINT/SIGTERM request cancellation between bounded operations. SIGKILL or host failure cannot guarantee cleanup; inspect only this run's `ticketing-real-*` resources before manual removal.
