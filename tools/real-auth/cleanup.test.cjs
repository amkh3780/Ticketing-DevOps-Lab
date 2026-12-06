'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const root = path.resolve(__dirname, '../..');

for (const mode of ['remote-context', 'preflight-fails', 'startup-fails']) {
  test('private secret cleanup when ' + mode, () => {
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'ticketing-cleanup-fixture-'));
    const parent = path.join(root, 'build/real-auth');
    const before = new Set(fs.existsSync(parent) ? fs.readdirSync(parent) : []);
    // This stub cannot contact a daemon. It tests failure lifecycle, not deployment.
    fs.writeFileSync(path.join(fixture, 'docker'), `#!/usr/bin/env python3
import json,sys
args=sys.argv[1:]
mode=${JSON.stringify(mode)}
if args==['context','show']:print('fixture')
elif args[:2]==['context','inspect']:print(json.dumps([{'Endpoints':{'docker':{'Host':'tcp://untrusted.invalid:2375' if mode=='remote-context' else 'unix:///fixture.sock'}}}]))
elif 'compose' in args and 'config' in args:
 if mode=='preflight-fails':sys.exit(1)
 print(json.dumps({'services':{'auth':{},'mongo':{},'collector':{},'prometheus':{},'grafana':{}}}))
elif 'compose' in args and 'up' in args:sys.exit(1)
`, { mode: 0o700 });
    try {
      const result = spawnSync(process.execPath, [path.join(__dirname, 'run.cjs')], {
        cwd: root, env: { ...process.env, PATH: fixture + path.delimiter + process.env.PATH },
        encoding: 'utf8', timeout: 15000,
      });
      assert.equal(result.status, 1);
      const created = fs.readdirSync(parent).filter(name=>!before.has(name));
      assert.equal(created.length, 1);
      const run = path.join(parent, created[0]);
      assert.equal(fs.existsSync(path.join(run,'auth-jwt')), false);
      assert.equal(fs.existsSync(path.join(run,'database.archive')), false);
      const summary = JSON.parse(fs.readFileSync(path.join(run,'public/summary.json')));
      assert.equal(summary.passed, false);
      assert.equal(summary.captures.length, 0);
      if (mode === 'startup-fails') assert.equal(summary.checks.ownedResourcesRemoved, true);
      fs.rmSync(run, { recursive: true });
    } finally { fs.rmSync(fixture, { recursive: true, force: true }); }
  });
}
