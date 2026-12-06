#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const { Writable } = require('node:stream');
const authRequire = createRequire(path.resolve(__dirname, '../../auth/package.json'));
const express = authRequire('express');
const pino = authRequire('pino');
const { privateHttpLogger } = authRequire('./build/observability/private-http-logger.js');
const canary = 'private-log-canary-never-publish';
const chunks = [];
const sink = new Writable({ write(chunk, _encoding, done) { chunks.push(chunk.toString()); done(); } });
const app = express();
app.use(privateHttpLogger(pino({ base: null }, sink)));
app.use(express.json());
app.all('*', (req, res) => {
  res.setHeader('set-cookie', `session=${canary}`);
  if (req.method === 'POST') res.err = new Error(canary);
  res.status(req.method === 'POST' ? 503 : 200).send({ ok: true });
});
(async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    for (const method of ['GET', 'POST']) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/${canary}?token=${canary}`, {
        method, headers: { authorization: `Bearer ${canary}`, cookie: `private=${canary}`, 'x-request-id': canary, 'content-type': 'application/json' },
        ...(method === 'POST' ? { body: JSON.stringify({ email: `${canary}@example.invalid`, password: canary }) } : {}),
      });
      assert.match(response.headers.get('x-request-id'), /^[0-9a-f-]{36}$/);
      await response.text();
    }
    await new Promise(resolve => setImmediate(resolve));
    const output = chunks.join('');
    assert.equal(output.includes(canary), false, 'Private request/response data reached HTTP logs');
    const rows = output.trim().split('\n').map(JSON.parse);
    assert.equal(rows.length, 2);
    assert.ok(rows.every(row => Object.keys(row.req).sort().join(',') === 'id,method'));
    assert.ok(rows.every(row => Object.keys(row.res).join(',') === 'statusCode'));
    assert.ok(rows.some(row => row.res.statusCode === 503));
    assert.ok(rows.some(row => row.err?.type === 'HttpRequestError'));
    console.log('Private HTTP log canaries absent for success and failure responses.');
  } finally { await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
