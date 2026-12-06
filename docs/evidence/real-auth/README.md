# Actual auth infrastructure evidence

Actual compiled auth application → OTLP Collector → Prometheus → Grafana, with a disposable MongoDB and synthetic accounts. These measurements exercise real signup/signin handlers, not the separate middleware traffic harness.

## What the experiment established

The [patched hosted run](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/runs/47630660856) passed on 2026-12-06. It made **308 staged signin requests**: 76 successful healthy requests, 135 expected 503 responses during the injected database outage, and 97 successful recovery requests. Additional setup/probe/backup verification requests are separate from those stage counts.

| Stage | Configured requests/s | Signin requests | Observed HTTP counts | Client p95 |
|---|---:|---:|---|---:|
| healthy-low-rate | 0.25 | 8 | 201: 8 | 45.63 ms |
| healthy-nominal-rate | 0.75 | 68 | 201: 68 | 43.05 ms |
| database-unavailable | 0.75 | 135 | 503: 135 | 2.74 ms |
| database-recovered | 0.6 | 97 | 201: 97 | 42.74 ms |

- Database stop invocation to observed readiness 503: **0.19 s**.
- Database start invocation to readiness and verified signin recovery: **11.33 s**.
- Auth restart delta during the database scenario: **0**; the same container remained in use.
- Backup/restore: dump the single synthetic account, delete it, verify signin returns 400, restore it, then verify signin returns 201. Restore plus signin verification took **0.20 s** in this tiny fixture.
- Private account/password/JWT/header canaries were absent from actual auth logs and metric labels. Only loopback ports were published, and owned containers, database volume, network, unique image tag, secret file and archive were cleaned up.

These are small fixed-rate functional tests on temporary GitHub runners. They do not measure production capacity, high availability, Kubernetes/ingress behavior, a production recovery objective or authenticated browser sessions. The low outage latency is fast rejection with 503, **not faster successful authentication**. MongoDB has no auth in this isolated synthetic lab; it is not a production deployment template. No external notification delivery was tested.

## Healthy application traffic

Real signin requests returned 201, the non-probe server-error fraction was zero, and no demo alert was firing.

![Actual healthy application dashboard](images/healthy.png)

## Controlled MongoDB outage

The real signup/signin dependency guard returned 503 while liveness stayed 200 and readiness became 503. Prometheus fired `TicketingAuthServerErrorRatioHigh`; the Collector remained reachable. The 100% error fraction is the intended injected-fault result.

![Actual database outage and firing Prometheus alert](images/database-outage.png)

## Verified recovery

MongoDB reconnected, signin succeeded against the retained synthetic account, and the two-minute error window returned to zero with the alert cleared. The history remains visible in the actual charts.

![Actual recovered application dashboard](images/recovered.png)

An empty firing-alert panel means the successful query returned no firing alerts; it does not mean all dashboard panels lack data. API snapshots are taken immediately before browser capture; Grafana refreshes every five seconds, so instantaneous rates can differ slightly between the report and image.

## Source and execution provenance

- [Unmodified patched-run summary](summary.json): timestamps, source commit, source-file/image hashes, counts and checks.
- [Initial-run summary](initial-summary.json) and [initial hosted run](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/runs/47629818575): a separate successful rehearsal before the compatible dependency refresh. These two runs are **not** a controlled performance optimization comparison.
- Patched execution source: [`510975407b00`](https://github.com/amkh3780/Ticketing-DevOps-Lab/commit/510975407b006beef9a2e62dfda81ab6021a0212). The run's lockfile blob was independently matched to the published patched lockfile before importing evidence.
- [Reproduction and cleanup contract](../../../tools/real-auth/README.md).

Images are original browser captures. Their hashes were verified against the run summary and reviewed before publication; no raw environment, cookies, database archive or runtime logs are included.

![Actual successful infrastructure workflow and its public evidence artifact](images/hosted-run-success.jpg)

The hosted summary retains a warning about the pinned actions' original Node 20 runtime; GitHub executed them using Node 24. This did not fail the run and is not an application-runtime or performance measurement.

## Publication protection and dependency audit

[Security PR #5](https://github.com/amkh3780/Ticketing-DevOps-Lab/pull/5) restricts HTTP log fields, removes inherited runtime response files, distrusts forwarding headers by default, and requires sensitive-path plus secret checks for both the published tree and every introduced commit.

![Actual merged publication-security PR](images/security-pr-merged.jpg)

This browser capture records the actual public PR on 2026-12-06. Earlier failed checks and their fixes remain visible; the final merge records 21 passing checks. The old session-cookie finding remains documented in [SECURITY.md](../../../SECURITY.md); deleting its current file does not revoke the historical session.

[Dependency PR #8](https://github.com/amkh3780/Ticketing-DevOps-Lab/pull/8) refreshed the lockfile without a major-version migration. The [production audit snapshot](dependency-audit-summary.json) changed from 26 entries (including 6 high and 4 critical) to zero. The complete development-tooling audit still has 24 moderate entries, tracked in [issue #9](https://github.com/amkh3780/Ticketing-DevOps-Lab/issues/9). CI fails on high/critical production auth findings; this is not a whole-repository or permanent zero-vulnerability guarantee.
