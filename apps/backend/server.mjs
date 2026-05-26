import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PORT = 3000;
const MAX_BODY_BYTES = 1024 * 1024;
const serviceStartedAt = Date.now();

const previewCards = [
  {
    title: 'Frontend preview',
    value: 'Live status, data cards, and API calls from the browser',
    tone: 'green'
  },
  {
    title: 'Backend API',
    value: 'Hello, status, preview data, echo, health, and docs routes',
    tone: 'amber'
  },
  {
    title: 'OpenAPI ready',
    value: 'Swagger-compatible spec exposed at /openapi.json',
    tone: 'violet'
  }
];

export function createAppServer() {
  return createServer(async (request, response) => {
    try {
      await routeRequest(request, response);
    } catch (error) {
      sendJson(response, 500, {
        error: 'Internal Server Error',
        message: error instanceof Error ? error.message : 'Unexpected server error',
        requestId: randomUUID()
      });
    }
  });
}

async function routeRequest(request, response) {
  setCorsHeaders(response);

  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }

  const requestUrl = new URL(request.url ?? '/', getOrigin(request));
  const path = requestUrl.pathname;

  if (request.method === 'GET' && path === '/healthz') {
    sendJson(response, 200, {
      ok: true,
      service: 'warpdrive-command-hello-world-api',
      timestamp: new Date().toISOString()
    });
    return;
  }

  if (request.method === 'GET' && path === '/api/hello') {
    sendJson(response, 200, {
      message: 'Hello from the WarpDrive command backend.',
      audience: requestUrl.searchParams.get('name') || 'WarpDrive tester',
      requestId: randomUUID(),
      timestamp: new Date().toISOString()
    });
    return;
  }

  if (request.method === 'GET' && path === '/api/status') {
    sendJson(response, 200, getStatusPayload(request));
    return;
  }

  if (request.method === 'GET' && path === '/api/preview-cards') {
    sendJson(response, 200, {
      cards: previewCards,
      generatedAt: new Date().toISOString()
    });
    return;
  }

  if (request.method === 'POST' && path === '/api/echo') {
    await handleEcho(request, response);
    return;
  }

  if (request.method === 'GET' && path === '/openapi.json') {
    await sendOpenApiSpec(request, response);
    return;
  }

  if (request.method === 'GET' && (path === '/docs' || path === '/swagger')) {
    sendHtml(response, 200, getDocsHtml(getOrigin(request)));
    return;
  }

  if (request.method === 'GET' && path === '/') {
    sendHtml(response, 200, getLandingHtml(getOrigin(request)));
    return;
  }

  sendJson(response, 404, {
    error: 'Not Found',
    message: `${request.method} ${path} is not available.`,
    docs: `${getOrigin(request)}/docs`
  });
}

function getStatusPayload(request) {
  const origin = getOrigin(request);

  return {
    service: 'warpdrive-command-hello-world-api',
    version: '0.1.0',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Number(((Date.now() - serviceStartedAt) / 1000).toFixed(2)),
    features: [
      'CORS-enabled JSON API',
      'Swagger-compatible OpenAPI document',
      'Interactive docs page',
      'Frontend preview data',
      'JSON echo route'
    ],
    links: {
      health: `${origin}/healthz`,
      hello: `${origin}/api/hello?name=WarpDrive`,
      cards: `${origin}/api/preview-cards`,
      echo: `${origin}/api/echo`,
      openapi: `${origin}/openapi.json`,
      docs: `${origin}/docs`
    }
  };
}

async function handleEcho(request, response) {
  const rawBody = await readRequestBody(request);

  if (!rawBody.trim()) {
    sendJson(response, 400, {
      error: 'Bad Request',
      message: 'Expected a JSON request body.'
    });
    return;
  }

  try {
    sendJson(response, 200, {
      received: JSON.parse(rawBody),
      byteLength: Buffer.byteLength(rawBody),
      serverTime: new Date().toISOString(),
      requestId: randomUUID()
    });
  } catch {
    sendJson(response, 400, {
      error: 'Bad Request',
      message: 'Request body must be valid JSON.'
    });
  }
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    let body = '';

    request.setEncoding('utf8');
    request.on('data', chunk => {
      totalBytes += Buffer.byteLength(chunk);

      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('Request body is too large.'));
        request.destroy();
        return;
      }

      body += chunk;
    });
    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

async function sendOpenApiSpec(request, response) {
  const specPath = join(__dirname, 'openapi.json');
  const spec = JSON.parse(await readFile(specPath, 'utf8'));
  spec.servers = [
    {
      url: getOrigin(request),
      description: 'Current API origin'
    },
    ...spec.servers.filter(server => server.url !== getOrigin(request))
  ];

  sendJson(response, 200, spec);
}

function sendJson(response, statusCode, payload) {
  const body = `${JSON.stringify(payload, null, 2)}\n`;

  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  response.end(body);
}

function sendHtml(response, statusCode, html) {
  response.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html),
    'Cache-Control': 'no-store'
  });
  response.end(html);
}

function setCorsHeaders(response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
}

function getOrigin(request) {
  const protocol = request.headers['x-forwarded-proto'] || 'http';
  const host = request.headers['x-forwarded-host'] || request.headers.host || `localhost:${DEFAULT_PORT}`;
  return `${protocol}://${host}`;
}

function getLandingHtml(apiBaseUrl) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>WarpDrive Command API</title>
  <style>
    body { margin: 0; font: 16px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #172026; background: #f7faf8; }
    main { width: min(760px, calc(100% - 32px)); margin: 12vh auto; }
    h1 { font-size: clamp(2rem, 7vw, 4.5rem); line-height: 1; margin: 0 0 20px; letter-spacing: 0; }
    p { color: #4d5d64; font-size: 1.1rem; }
    a { color: #057a73; font-weight: 700; }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
    .button { border: 1px solid #c7d8d4; border-radius: 8px; padding: 12px 16px; text-decoration: none; background: white; }
  </style>
</head>
<body>
  <main>
    <h1>WarpDrive Command API</h1>
    <p>The backend is running. API docs, OpenAPI JSON, and health checks are available from this service.</p>
    <div class="actions">
      <a class="button" href="${apiBaseUrl}/docs">API Docs</a>
      <a class="button" href="${apiBaseUrl}/openapi.json">OpenAPI JSON</a>
      <a class="button" href="${apiBaseUrl}/healthz">Health</a>
    </div>
  </main>
</body>
</html>`;
}

function getDocsHtml(apiBaseUrl) {
  const endpoints = [
    { method: 'GET', path: '/healthz', label: 'Health' },
    { method: 'GET', path: '/api/hello?name=WarpDrive', label: 'Hello' },
    { method: 'GET', path: '/api/status', label: 'Status' },
    { method: 'GET', path: '/api/preview-cards', label: 'Preview cards' },
    { method: 'POST', path: '/api/echo', label: 'Echo JSON' }
  ];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>WarpDrive API Docs</title>
  <style>
    :root { color-scheme: light; --ink: #162126; --muted: #64737b; --line: #d7e2df; --panel: #ffffff; --green: #057a73; --amber: #b45f06; --violet: #6741d9; --rose: #bd2f5f; }
    * { box-sizing: border-box; letter-spacing: 0; }
    body { margin: 0; font: 15px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: var(--ink); background: #f8fbfa; }
    header, main { width: min(1100px, calc(100% - 32px)); margin: 0 auto; }
    header { padding: 36px 0 22px; display: flex; align-items: end; justify-content: space-between; gap: 24px; border-bottom: 1px solid var(--line); }
    h1 { margin: 0; font-size: clamp(2rem, 5vw, 3.75rem); line-height: 1; letter-spacing: 0; }
    p { margin: 10px 0 0; color: var(--muted); max-width: 720px; }
    a { color: var(--green); font-weight: 700; }
    main { padding: 24px 0 56px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 360px); gap: 20px; align-items: start; }
    .endpoint-list, .result-panel { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; }
    .endpoint { display: grid; grid-template-columns: 84px 1fr auto; gap: 12px; align-items: center; padding: 14px; border-top: 1px solid var(--line); }
    .endpoint:first-child { border-top: 0; }
    code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .method { min-height: 32px; display: inline-grid; place-items: center; border-radius: 6px; font-size: 0.78rem; font-weight: 800; color: white; background: var(--green); }
    .post { background: var(--violet); }
    button, .button { min-height: 36px; border: 1px solid #bdd2cd; border-radius: 8px; background: #fff; color: var(--ink); font-weight: 750; cursor: pointer; padding: 8px 12px; text-decoration: none; }
    button:hover, .button:hover { border-color: var(--green); }
    textarea { width: 100%; min-height: 130px; resize: vertical; border: 1px solid var(--line); border-radius: 8px; padding: 12px; font: 0.9rem/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .result-panel { padding: 16px; position: sticky; top: 16px; }
    .result-panel h2 { margin: 0 0 12px; font-size: 1.1rem; }
    pre { overflow: auto; min-height: 280px; max-height: 60vh; margin: 12px 0 0; padding: 12px; border-radius: 8px; background: #11191c; color: #e9fff7; }
    .doc-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    @media (max-width: 780px) {
      header { display: block; }
      main { grid-template-columns: 1fr; }
      .endpoint { grid-template-columns: 70px 1fr; }
      .endpoint button { grid-column: 1 / -1; }
      .result-panel { position: static; }
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>API Docs</h1>
      <p>Swagger-compatible OpenAPI is published at <a href="${apiBaseUrl}/openapi.json">/openapi.json</a>.</p>
    </div>
    <div class="doc-actions">
      <a class="button" href="${apiBaseUrl}/openapi.json">Open JSON</a>
      <a class="button" href="${apiBaseUrl}/healthz">Health</a>
    </div>
  </header>
  <main>
    <section class="endpoint-list" aria-label="API endpoints">
      ${endpoints
        .map(
          endpoint => `<div class="endpoint">
        <span class="method ${endpoint.method === 'POST' ? 'post' : ''}">${endpoint.method}</span>
        <div>
          <strong>${endpoint.label}</strong><br>
          <code>${endpoint.path}</code>
        </div>
        <button type="button" data-method="${endpoint.method}" data-path="${endpoint.path}">Try</button>
      </div>`
        )
        .join('')}
    </section>
    <aside class="result-panel">
      <h2>Response</h2>
      <textarea id="bodyInput" aria-label="POST body">{
  "message": "Hello WarpDrive",
  "mode": "preview"
}</textarea>
      <pre id="result">Select an endpoint.</pre>
    </aside>
  </main>
  <script>
    const apiBaseUrl = ${JSON.stringify(apiBaseUrl)};
    const bodyInput = document.querySelector('#bodyInput');
    const result = document.querySelector('#result');

    document.querySelectorAll('button[data-path]').forEach(button => {
      button.addEventListener('click', async () => {
        const method = button.dataset.method;
        const path = button.dataset.path;
        const options = { method, headers: { 'Content-Type': 'application/json' } };

        if (method === 'POST') {
          options.body = bodyInput.value;
        }

        result.textContent = 'Loading...';

        try {
          const response = await fetch(apiBaseUrl + path, options);
          const text = await response.text();
          result.textContent = text || response.statusText;
        } catch (error) {
          result.textContent = error instanceof Error ? error.message : String(error);
        }
      });
    });
  </script>
</body>
</html>`;
}

export function startServer() {
  const port = Number(process.env.API_PORT || process.env.PORT || DEFAULT_PORT);
  const host = process.env.HOST || '0.0.0.0';
  const server = createAppServer();

  server.listen(port, host, () => {
    const displayHost = host === '0.0.0.0' ? 'localhost' : host;
    console.log(`API running at http://${displayHost}:${port}`);
    console.log(`Docs available at http://${displayHost}:${port}/docs`);
  });

  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer();
}
