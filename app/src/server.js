/**
 * Minimal HTTP server — demonstrates reading secrets from /run/secrets/*
 * rather than from environment variables.
 *
 * In production the values at /run/secrets/* are mounted by Docker
 * from named secrets; they never appear in `docker inspect` output.
 */
'use strict';

const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT = parseInt(process.env.APP_PORT || '8080', 10);
const SECRETS_DIR = process.env.SECRETS_DIR || '/run/secrets';

/**
 * Read a secret file and return its trimmed contents, or null if absent.
 * Absence is intentional in dev when named secrets aren't mounted.
 */
function readSecret(name) {
  const p = path.join(SECRETS_DIR, name);
  try {
    return fs.readFileSync(p, 'utf8').trim();
  } catch {
    return null;
  }
}

const dbPassword = readSecret('db_password');
const apiKey     = readSecret('api_key');

const server = http.createServer((req, res) => {
  if (req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  if (req.url === '/config') {
    // Report WHICH secrets are loaded, never WHAT they contain.
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      dbPasswordLoaded: dbPassword !== null,
      apiKeyLoaded:     apiKey     !== null,
      dbHost:           process.env.DB_HOST   || '(unset)',
      appLogLevel:      process.env.APP_LOG_LEVEL || '(unset)',
    }));
    return;
  }

  res.writeHead(404);
  res.end('not found');
});

server.listen(PORT, () => {
  process.stdout.write(`listening on :${PORT}\n`);
});

// Graceful shutdown on SIGTERM so Docker can stop the container cleanly
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
