'use strict';

const { test } = require('node:test');
const assert   = require('node:assert/strict');
const http     = require('http');
const os       = require('os');
const fs       = require('fs');
const path     = require('path');

// Spawn the server with a temp secrets dir so tests are self-contained
function startServer(secretsDir, port) {
  return new Promise((resolve) => {
    const env = {
      ...process.env,
      APP_PORT:    String(port),
      SECRETS_DIR: secretsDir,
    };
    const { spawn } = require('child_process');
    const child = spawn(process.execPath, ['src/server.js'], {
      cwd:   path.join(__dirname, '..'),
      env,
      stdio: 'pipe',
    });
    // Wait until the server logs "listening"
    child.stdout.on('data', () => resolve(child));
    child.stderr.on('data', (d) => process.stderr.write(d));
  });
}

function get(port, path_) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path: path_ }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

test('/healthz returns 200 and {status:ok}', async () => {
  const dir   = fs.mkdtempSync(path.join(os.tmpdir(), 'srv-test-'));
  const child = await startServer(dir, 18080);
  try {
    const res = await get(18080, '/healthz');
    assert.equal(res.status, 200);
    const payload = JSON.parse(res.body);
    assert.equal(payload.status, 'ok');
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(dir, { recursive: true });
  }
});

test('/config reports secrets NOT loaded when dir is empty', async () => {
  const dir   = fs.mkdtempSync(path.join(os.tmpdir(), 'srv-test-'));
  const child = await startServer(dir, 18081);
  try {
    const res = await get(18081, '/config');
    assert.equal(res.status, 200);
    const payload = JSON.parse(res.body);
    assert.equal(payload.dbPasswordLoaded, false);
    assert.equal(payload.apiKeyLoaded,     false);
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(dir, { recursive: true });
  }
});

test('/config reports secrets loaded when files exist', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'srv-test-'));
  fs.writeFileSync(path.join(dir, 'db_password'), 'test-pw');
  fs.writeFileSync(path.join(dir, 'api_key'),     'test-key');
  const child = await startServer(dir, 18082);
  try {
    const res = await get(18082, '/config');
    assert.equal(res.status, 200);
    const payload = JSON.parse(res.body);
    assert.equal(payload.dbPasswordLoaded, true);
    assert.equal(payload.apiKeyLoaded,     true);
    // Secret values must NOT appear in the response
    assert.ok(!res.body.includes('test-pw'),  'db_password value leaked');
    assert.ok(!res.body.includes('test-key'), 'api_key value leaked');
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(dir, { recursive: true });
  }
});

test('unknown path returns 404', async () => {
  const dir   = fs.mkdtempSync(path.join(os.tmpdir(), 'srv-test-'));
  const child = await startServer(dir, 18083);
  try {
    const res = await get(18083, '/not-a-real-path');
    assert.equal(res.status, 404);
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(dir, { recursive: true });
  }
});
