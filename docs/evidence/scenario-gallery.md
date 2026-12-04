# Measured scenario gallery

These are actual rendered charts and live Grafana captures from controlled
experiments. Two evidence tracks are kept separate:

| Track | Workload and scope | Source |
| --- | --- | --- |
| Kind/k6 reliability | Real auth routes, synthetic users and an ephemeral MongoDB in a disposable single-node Kind cluster; direct pod tunnel | [Local aggregate](../../tools/reliability/evidence/2026-12-05-summary.json), [hosted aggregate](reliability-hosted-summary.json) |
| Observability scenarios | Local Express harness using the real auth telemetry middleware; no deployed auth routes or database | [Safe query snapshots](scenario-captures.json), [reproduction guide](../AUTH_OBSERVABILITY.md) |

Both tracks use synthetic data. They establish the stated functional scenarios,
not a performance improvement, capacity benchmark, whole-system availability or
production SLO. There are no before/after optimization claims.

## Real auth/MongoDB reliability runs

![HTTP p50, p95 and p99 for the independent local and hosted runs](images/reliability-http-latency.png)

Each run made 63 HTTP requests and passed 62/62 functional checks, with no observed
HTTP errors or dropped iterations. The local p50/p95/p99 were **40.40 / 46.69 /
49.53 ms**; the hosted values were **42.59 / 46.76 / 65.56 ms**. These are independent
runs in different environments. The percentiles are k6 request-duration results,
separate from the dashboard's bucket-estimated p95.

![Rollout undo checks, database loss/recovery timings and verified assertions](images/reliability-fault-recovery.png)

The missing-image rollout retained the old ready replica. Undo-to-authenticated-
smoke confirmation took **0.164 s locally / 0.197 s hosted**; this is not outage
duration. The port-forward stayed pinned to one pod, so it does not establish
Service/Ingress failover.

In the separate database scenario, readiness changed to 503 while liveness stayed
200 after **1.077 / 1.091 s**. Restoring MongoDB and verifying fresh authentication
took **8.016 / 8.075 s**. The auth pod identity and restart count were preserved,
and owned-resource cleanup was verified. A graceful local database stop is not
a stalled-network-partition test.

The original measurement source commits remain `13aaa0d` locally and `7e8dbfc`
for the [successful original hosted run](https://github.com/amkh3780/Ticketing-Microservices/actions/runs/47512501068).
Its source and result are retained from the original fork; creating this derived
lab does not relabel that historical run as a new lab execution. Chart generation is reproducible with:

```sh
python3 tools/evidence/render_reliability.py
```

The generator reads only sanitized aggregates. It does not read raw runtime logs,
resource identifiers or kubeconfig. Full scenario details are in the
[reliability guide](../../tools/reliability/README.md).

## Independent query snapshots

These API observations were sampled on **2026-12-05 UTC**. They are not pixel
readings from the screenshots and are not completed-run throughput reports.
The Collector-outage row contains retained window data, which cannot establish
fresh application health while Collector UP is 0.

| Query stage | UTC sample time | 2-minute rate (req/s) | 5xx fraction | Histogram p95 | Collector UP |
| --- | --- | --- | --- | --- | --- |
| healthy | 13:17:56 | 0.649 | 0% | 87.5 ms | 1 |
| degraded (initial query) | 13:22:23 | 2.313 | 50% | 725.0 ms | 1 |
| recovery | 13:27:17 | 5.217 | 0% | 87.5 ms | 1 |
| collector-outage | 13:28:53 | 0.886 | 0% | 87.5 ms | 0 |
| collector-recovered | 13:30:12 | 1.066 | 0% | 87.5 ms | 1 |
| degraded-confirmation | 13:33:55 | 2.313 | 50% | 725.0 ms | 1 |

The [image manifest](image-manifest.json) records screenshot/render save times,
image hashes and dimensions. Browser screenshots display **Asia/Tehran** time;
query capture times are UTC. The [completed traffic reports](traffic-runs.json)
record producer counts and requested pacing separately. A subsequent
`degraded-confirmation` query and fresh degraded screenshot are separate evidence;
the initial query above remains preserved in the JSON.

## Live middleware dashboard: healthy

![Actual Grafana capture during the healthy synthetic middleware phase](images/dashboard-healthy.png)

The completed healthy producer run made **375 requests over 75 seconds** at the
requested 5 requests/s. The safe Prometheus query snapshot records **0% server
errors**, **87.5 ms estimated p95** and Collector scrape status 1, with no firing
Ticketing alerts. Its rate observation was 0.649 requests/s at that query instant;
that two-minute-window value is not the producer's completed-run throughput.

## Live middleware dashboard: degraded

![Actual Grafana capture with intentional errors and slow middleware requests](images/dashboard-degraded.png)

The degraded profile deliberately alternates a 700 ms slow response with a 500
response. A completed serialized producer run made **421 requests in 190 seconds**, about
**2.22 requests/s**, despite requesting 5 requests/s. The initial safe query snapshot
records **50% server errors**, **725 ms estimated histogram p95** and a 2.313
requests/s rate observation. The server-error and latency alerts are firing.
These values demonstrate deliberate fault injection, not a measured application
regression or an achieved 5 requests/s load.

The fresh confirmation was sampled at **13:33:55 UTC**, source commit `9461a0f`,
after the dashboard stat colors were mapped to their configured thresholds. Its
safe query again records **2.313 requests/s, 50% errors, 725 ms estimated p95 and
Collector UP 1**, with both warning alerts firing. The PNGs are fresh live captures
of that rerun; the original `degraded` query remains a separate preserved sample.
The color correction changes presentation, not the measured workload results.

![Legible live Grafana alert table with both degraded-state warnings firing](images/dashboard-degraded-alerts.png)

`TicketingAuthServerErrorRatioHigh` and `TicketingAuthLatencyHigh` are both firing
in this capture. Their configured two-minute hold time is part of the scenario;
no external notification delivery is claimed.

## Live middleware dashboard: recovery

![Actual Grafana capture after returning to the healthy middleware profile](images/dashboard-recovery.png)

The safe recovery query snapshot records **0% server errors**, **87.5 ms estimated
p95**, Collector scrape status 1 and no firing Ticketing alerts. Its rate observation
is 5.217 requests/s. The recovery evidence is a live query/screenshot state; no
completed producer request total is claimed for that capture.

## Collector outage: telemetry path unavailable

![Actual Grafana capture while the isolated demo Collector is stopped](images/dashboard-collector-outage.png)

Only the `collector` service in Compose project `ticketing-evidence-issue1` was
stopped. Prometheus and Grafana remained running. The safe outage snapshot records
Collector scrape status **0** and firing critical `TicketingCollectorUnavailable`.
`TicketingAuthTelemetryMissing` is not firing because it is suppressed during a
Collector outage.

Recent business panels can still display 0% errors or 87.5 ms from a query window.
**Those panels are not fresh healthy-application evidence while the Collector is
down.** The unavailable telemetry path takes precedence over the retained numbers.

![Firing availability alert during the isolated Collector outage](images/dashboard-collector-outage-alerts.png)

This is a Prometheus/Grafana alert-state demonstration. No Alertmanager, email or
other notification delivery is configured.

## Collector restored

![Actual Grafana capture after the isolated Collector returns and receives fresh telemetry](images/dashboard-collector-recovered.png)

The Collector was restarted in the same isolated Compose project, followed by
fresh healthy synthetic telemetry. The safe recovered snapshot records Collector scrape
status **1**, **0% errors**, **87.5 ms estimated p95**, a **1.066 requests/s**
rate observation and no firing Ticketing alerts. This concerns the
telemetry pipeline; it is separate from the Kind/MongoDB recovery above.

## Reading and reproducing the captures

[scenario-captures.json](scenario-captures.json), [image-manifest.json](image-manifest.json)
and [traffic-runs.json](traffic-runs.json) keep query observations, image capture
metadata and completed producer reports distinct. The query file records the query capture's UTC
time, source commit, source-file SHA-256 values, bounded alert names and aggregate
values. Screenshots were taken at separate live instants and cover rolling windows;
individual displayed numbers can differ from the saved query snapshots. Original
measurement commits and source hashes remain as captured, including earlier source
history. They are not replaced with the gallery's documentation commit.

Use the named-profile **75 s healthy → 190 s degraded → 200 s healthy** recipe in
[the observability guide](../AUTH_OBSERVABILITY.md). The generator accepts 10–300
seconds; its requested rate is a target and slow serial responses reduce throughput.
The dashboard p95 is `histogram_quantile` over explicit buckets and a two-minute
rate window. It is an estimate, not a raw-request percentile or a trace percentile.

Keep fault injection inside the explicitly named disposable demo project. The
guide shows how to stop and restart only its Collector, retain Prometheus/Grafana
for observation and clean up the owned project. Do not stop unrelated containers,
modify existing application clusters or publish raw logs or credentials.
