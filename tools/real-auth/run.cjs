#!/usr/bin/env node
'use strict';
// A disposable real-service experiment. No operator .env, kubeconfig or service is reused.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { randomBytes, randomUUID, createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: pause } = require('node:timers/promises');
const root = path.resolve(__dirname, '../..');
const runId = new Date().toISOString().replace(/[-:.]/g, '').toLowerCase() + '-' + randomUUID().slice(0, 8);
const project = 'ticketing-real-' + randomUUID().slice(0, 8);
const out = path.join(root, 'build/real-auth', runId);
const publicDir = path.join(out, 'public');
fs.mkdirSync(path.join(publicDir, 'images'), { recursive: true, mode: 0o700 });
fs.chmodSync(out, 0o700);
const secretFile = path.join(out, 'auth-jwt');
const secret = randomBytes(48).toString('hex');
const env = { PATH: process.env.PATH, HOME: process.env.HOME, LANG: 'C.UTF-8', LAB_RUN_ID: runId,
  LAB_UID: String(process.getuid()), LAB_GID: String(process.getgid()), LAB_JWT_FILE: secretFile,
  OTLP_PORT: '0', PROMETHEUS_PORT: '0', GRAFANA_PORT: '0' };
const compose = ['compose', '--env-file', '/dev/null', '-p', project,
  '-f', path.join(root, 'tools/observability/compose.yaml'), '-f', path.join(__dirname, 'compose.yaml')];
const report = { schema: 1, startedAt: new Date().toISOString(), scope: 'Actual compiled auth service and isolated synthetic MongoDB; Docker Compose, direct loopback HTTP; not Kubernetes, ingress, authenticated browser-session or production capacity evidence.',
  sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  sourceTreeDirty: execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim() !== '',
  checks: {}, stages: [], captures: [], passed: false };
const sourceFiles = ['tools/real-auth/run.cjs', 'tools/real-auth/compose.yaml', 'auth/src/health.ts', 'auth/src/index.ts', 'auth/src/observability/private-http-logger.ts', 'tools/observability/grafana/dashboards/real-auth.json', 'tools/observability/prometheus/rules.yaml'];
report.sourceFiles = sourceFiles.map(f => ({ path: f, sha256: createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex') }));
let started = false, browser, interrupted = false;
const cancel = () => { interrupted = true; };
process.once('SIGINT', cancel); process.once('SIGTERM', cancel);
function command(args, options = {}) {
  const result = spawnSync('docker', args, { cwd: root, env, encoding: 'utf8', timeout: 240000, maxBuffer: 8 * 1024 * 1024, ...options });
  if (result.error || result.status !== 0) {
    fs.writeFileSync(path.join(out, 'last-command-error.log'), String(result.stderr || result.error || 'command failed'), { mode: 0o600 });
    throw new Error('Docker operation failed; private diagnostics retained locally.');
  }
  return result.stdout.trim();
}
function dc(args, options) { return command(compose.concat(args), options); }
function endpoint(service, port) {
  const bound = dc(['port', service, String(port)]);
  assert.match(bound, /^127\.0\.0\.1:\d+$/);
  return 'http://' + bound;
}
async function until(label, operation, milliseconds = 90000) {
  const deadline = Date.now() + milliseconds;
  while (Date.now() < deadline) {
    if (interrupted) throw new Error('Experiment interrupted');
    try { const result = await operation(); if (result) return result; } catch (_) { /* bounded retry */ }
    await pause(1000);
  }
  throw new Error(label + ' did not satisfy its assertion before the deadline');
}
async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  assert.ok(r.ok); return r.json();
}
async function query(prom, expression) {
  const result = await getJson(prom + '/api/v1/query?query=' + encodeURIComponent(expression));
  assert.equal(result.status, 'success'); return result.data.result;
}
function scalar(rows) { assert.equal(rows.length, 1); const n = Number(rows[0].value[1]); assert.ok(Number.isFinite(n)); return n; }
const account = { email: 'lab-' + randomUUID().slice(0, 8) + '@example.invalid', password: randomBytes(9).toString('hex') };
async function request(base, route, body, expected) {
  const start = performance.now();
  const response = await fetch(base + route, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(8000),
    headers: { 'content-type': 'application/json', 'authorization': 'Bearer private-evidence-canary', 'x-request-id': 'private-evidence-canary' },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  await response.arrayBuffer();
  if (expected !== undefined) assert.equal(response.status, expected, 'Unexpected status for fixed lab route ' + route);
  return { status: response.status, milliseconds: performance.now() - start };
}
function percentile(values, p) { return [...values].sort((a,b) => a-b)[Math.min(values.length-1, Math.ceil(values.length*p)-1)]; }
async function traffic(base, label, seconds, rps, expected) {
  console.log('stage:', label);
  const samples = [], start = Date.now(), period = 1000 / rps;
  while (Date.now() - start < seconds * 1000) {
    if (interrupted) throw new Error('Experiment interrupted');
    const tick = Date.now();
    samples.push(await request(base, '/api/users/signin', account, expected));
    await request(base, '/api/users/healthz', null, 200);
    await request(base, '/api/users/readyz', null, expected === 503 ? 503 : 200);
    await pause(Math.max(0, period - (Date.now() - tick)));
  }
  const counts = {}; for (const sample of samples) counts[sample.status] = (counts[sample.status] || 0) + 1;
  const stage = { name: label, measuredAt: new Date().toISOString(), configuredRps: rps, elapsedSeconds: (Date.now()-start)/1000,
    requests: samples.length, statusCounts: counts, clientP50Milliseconds: percentile(samples.map(s=>s.milliseconds), .5), clientP95Milliseconds: percentile(samples.map(s=>s.milliseconds), .95) };
  report.stages.push(stage); return stage;
}
const expressions = { businessRps: 'ticketing_auth:http_requests:rate2m', serverErrorFraction: 'ticketing_auth:http_server_errors:ratio2m', estimatedP95Seconds: 'ticketing_auth:http_request_duration:p95_2m', collectorUp: 'up{job="auth-collector"}' };
async function capture(grafana, prom, stage) {
  const aggregates = {}; for (const [name, expression] of Object.entries(expressions)) aggregates[name] = scalar(await query(prom, expression));
  const firing = (await getJson(prom + '/api/v1/alerts')).data.alerts.filter(a => a.state === 'firing').map(a=>a.labels.alertname).filter(a=>/^Ticketing[A-Za-z]+$/.test(a));
  if (stage === 'database-outage') { assert.ok(aggregates.serverErrorFraction > .95); assert.ok(firing.includes('TicketingAuthServerErrorRatioHigh')); }
  else { assert.equal(aggregates.serverErrorFraction, 0); assert.ok(!firing.includes('TicketingAuthServerErrorRatioHigh')); }
  const capture = { stage, capturedAt: new Date().toISOString(), aggregates, firingAlerts: firing };
  if (browser) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1450 }, deviceScaleFactor: 1 });
    await page.goto(grafana + '/d/ticketing-real-auth?orgId=1&from=' + Date.parse(report.startedAt) + '&to=now&theme=dark&kiosk', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(12000);
    await page.getByText('Business request rate', { exact: true }).waitFor({ timeout: 20000 });
    const filename = stage + '.png';
    await page.screenshot({ path: path.join(publicDir, 'images', filename), fullPage: true });
    capture.image = 'images/' + filename;
    capture.imageSha256 = createHash('sha256').update(fs.readFileSync(path.join(publicDir, capture.image))).digest('hex');
    await page.close();
  }
  report.captures.push(capture);
  console.log('captured:', stage, JSON.stringify(aggregates));
}
async function main() {
  try {
    fs.writeFileSync(secretFile, secret, { mode: 0o600 });
    const context = command(['context', 'show']);
    const host = JSON.parse(command(['context', 'inspect', context]))[0].Endpoints.docker.Host;
    assert.ok(host.startsWith('unix://'), 'Only a local Docker socket is supported');
    assert.equal(command(['ps', '-aq', '--filter', 'label=com.docker.compose.project=' + project]), '');
    const config = JSON.parse(dc(['config', '--format', 'json']));
    for (const service of Object.values(config.services)) for (const port of service.ports || []) assert.equal(port.host_ip, '127.0.0.1');
    assert.equal(config.services.mongo.ports, undefined);
    started = true;
    console.log('Building and starting the isolated real-auth experiment');
    dc(['up', '-d', '--build'], { timeout: 900000 });
    report.imageIds = Object.fromEntries(['auth','mongo','collector','prometheus','grafana'].map(name => {
      const id = dc(['ps', '-q', name]); return [name, command(['inspect', '--format', '{{.Image}}', id])];
    }));
    const base = endpoint('auth', 3000), prom = endpoint('prometheus', 9090), grafana = endpoint('grafana', 3000);
    await until('Auth readiness', async () => (await request(base, '/api/users/readyz')).status === 200);
    await until('Grafana readiness', async () => (await getJson(grafana + '/api/health')).database === 'ok');
    if (process.argv.includes('--capture')) {
      const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
      browser = await chromium.launch({ headless: true });
    }
    await request(base, '/api/users/signup', account, 201);
    await request(base, '/api/users/healthz?private=private-evidence-canary', null, 200);
    await traffic(base, 'healthy-low-rate', 30, .25, 201);
    await traffic(base, 'healthy-nominal-rate', 90, .75, 201);
    await until('Healthy service metrics', async () => scalar(await query(prom, expressions.serverErrorFraction)) === 0);
    await capture(grafana, prom, 'healthy');
    const authId = dc(['ps', '-q', 'auth']);
    const baselineRestarts = Number(command(['inspect', '--format', '{{.RestartCount}}', authId]));
    const lost = performance.now(); dc(['stop', 'mongo']);
    await until('Database loss detection', async () => (await request(base, '/api/users/readyz')).status === 503);
    report.databaseLossDetectionSeconds = (performance.now()-lost)/1000;
    await request(base, '/api/users/healthz', null, 200);
    await request(base, '/api/users/signin', account, 503);
    await traffic(base, 'database-unavailable', 180, .75, 503);
    await until('Actual server-error alert', async () => (await getJson(prom + '/api/v1/alerts')).data.alerts.some(a=>a.labels.alertname==='TicketingAuthServerErrorRatioHigh' && a.state==='firing'));
    await capture(grafana, prom, 'database-outage');
    const restored = performance.now(); dc(['start', 'mongo']);
    await until('Database reconnection', async () => (await request(base, '/api/users/readyz')).status === 200);
    await request(base, '/api/users/signin', account, 201);
    report.databaseRecoverySeconds = (performance.now()-restored)/1000;
    await traffic(base, 'database-recovered', 160, .6, 201);
    await until('Healthy error window after recovery', async () => scalar(await query(prom, expressions.serverErrorFraction)) === 0);
    await capture(grafana, prom, 'recovered');
    assert.equal(dc(['ps','-q','auth']), authId);
    report.authRestartDelta = Number(command(['inspect', '--format', '{{.RestartCount}}', authId])) - baselineRestarts;
    assert.equal(report.authRestartDelta, 0);
    const archive = path.join(out, 'database.archive');
    const dump = spawnSync('docker', compose.concat(['exec','-T','mongo','mongodump','--db','ticketing_lab','--archive','--gzip']), { cwd: root, env, timeout: 60000, maxBuffer: 8*1024*1024 });
    assert.equal(dump.status, 0); fs.writeFileSync(archive, dump.stdout, { mode: 0o600 });
    dc(['exec','-T','mongo','mongosh','--quiet','ticketing_lab','--eval','db.users.deleteMany({})']);
    await request(base, '/api/users/signin', account, 400);
    const restoreStart = performance.now();
    command(compose.concat(['exec','-T','mongo','mongorestore','--archive','--gzip','--drop','--nsInclude=ticketing_lab.*']), { input: fs.readFileSync(archive) });
    await request(base, '/api/users/signin', account, 201);
    report.backupRestore = { syntheticAccountRemoved: true, signinFailedBeforeRestore: true, signinPassedAfterRestore: true, restoreAndVerifySeconds: (performance.now()-restoreStart)/1000 };
    const logs = dc(['logs','--no-color','auth']);
    const metrics = JSON.stringify(await query(prom, '{service_name="ticketing-auth"}'));
    for (const value of [account.email, account.password, secret, 'private-evidence-canary']) {
      assert.equal(logs.includes(value), false, 'Private value reached auth logs');
      assert.equal(metrics.includes(value), false, 'Private value reached metric labels');
    }
    report.checks = { realSigninStages: true, livenessSurvivedDatabaseLoss: true, business503DuringOutage: true, actualPrometheusAlert: true,
      authProcessPreserved: true, backupRestoreVerified: true, privateLogAndMetricCanariesAbsent: true, loopbackPortsOnly: true };
    report.passed = true;
  } finally {
    const cleanupFailures = [];
    async function clean(label, operation) {
      try { await operation(); } catch (_) { cleanupFailures.push(label); }
    }
    await clean('browser', async () => { if (browser) await browser.close(); });
    if (started) {
      await clean('compose-resources', () => dc(['down','--volumes','--remove-orphans'], { timeout: 120000 }));
      await clean('verify-owned-resources', () => {
        assert.equal(command(['ps','-aq','--filter','label=com.docker.compose.project='+project]), '');
        assert.equal(command(['volume','ls','-q','--filter','label=com.docker.compose.project='+project]), '');
        assert.equal(command(['network','ls','-q','--filter','label=com.docker.compose.project='+project]), '');
        report.checks.ownedResourcesRemoved = true;
      });
      // Remove only this run's unique image tag; never perform a global prune.
      await clean('own-image-tag', () => {
        const image = 'ticketing-real-auth:'+runId;
        if (command(['image','ls','-q',image])) command(['image','rm',image]);
      });
    }
    await clean('secret-file', () => fs.rmSync(secretFile, { force: true }));
    await clean('database-export', () => fs.rmSync(path.join(out,'database.archive'), { force: true }));
    if (cleanupFailures.length) { report.passed = false; report.cleanupFailures = cleanupFailures; }
    report.completedAt = new Date().toISOString();
    fs.writeFileSync(path.join(publicDir, 'summary.json'), JSON.stringify(report,null,2)+'\n');
    console.log('Public aggregate evidence:', path.relative(root, publicDir));
    process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel);
    if (cleanupFailures.length) throw new Error('Experiment cleanup failed: ' + cleanupFailures.join(', '));
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
