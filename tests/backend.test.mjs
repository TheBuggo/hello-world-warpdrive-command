import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAppServer } from '../apps/backend/server.mjs';

test('health endpoint reports the API is available', async () => {
  await withTestServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/healthz`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.service, 'warpdrive-command-hello-world-api');
  });
});

test('hello endpoint returns a request id and the requested audience', async () => {
  await withTestServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/hello?name=WarpDrive`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.audience, 'WarpDrive');
    assert.match(body.message, /WarpDrive command backend/);
    assert.equal(typeof body.requestId, 'string');
  });
});

test('echo endpoint returns submitted JSON with metadata', async () => {
  await withTestServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/echo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ message: 'test payload' })
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.received, { message: 'test payload' });
    assert.equal(typeof body.byteLength, 'number');
    assert.equal(typeof body.requestId, 'string');
  });
});

test('openapi endpoint exposes swagger-compatible paths', async () => {
  await withTestServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/openapi.json`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.openapi, '3.1.0');
    assert.ok(body.paths['/api/hello']);
    assert.ok(body.paths['/api/echo']);
  });
});

async function withTestServer(callback) {
  const server = createAppServer();

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
}
