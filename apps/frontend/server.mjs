import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, relative } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = __dirname;
const DEFAULT_PORT = 4200;

const mimeTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml; charset=utf-8']
]);

export function createFrontendServer() {
  return createServer(async (request, response) => {
    try {
      await routeStaticRequest(request, response);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected frontend server error';
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(message);
    }
  });
}

async function routeStaticRequest(request, response) {
  const requestUrl = new URL(request.url ?? '/', 'http://localhost');
  const pathname = requestUrl.pathname === '/' ? '/index.html' : requestUrl.pathname;
  const filePath = getSafeFilePath(pathname);
  const fallbackPath = join(rootDir, 'index.html');
  const content = await readTextFile(filePath, fallbackPath);
  const body = filePath.endsWith('index.html')
    ? content.replaceAll('%API_BASE_URL%', process.env.API_BASE_URL || 'http://localhost:3000')
    : content;

  response.writeHead(200, {
    'Content-Type': mimeTypes.get(extname(filePath)) || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  response.end(body);
}

function getSafeFilePath(pathname) {
  const decodedPath = decodeURIComponent(pathname);
  const filePath = normalize(join(rootDir, decodedPath));
  const relativePath = relative(rootDir, filePath);

  if (relativePath.startsWith('..')) {
    return join(rootDir, 'index.html');
  }

  return filePath;
}

async function readTextFile(filePath, fallbackPath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return readFile(fallbackPath, 'utf8');
    }

    throw error;
  }
}

export function startServer() {
  const port = Number(process.env.WEB_PORT || process.env.PORT || DEFAULT_PORT);
  const host = process.env.HOST || '0.0.0.0';
  const server = createFrontendServer();

  server.listen(port, host, () => {
    const displayHost = host === '0.0.0.0' ? 'localhost' : host;
    console.log(`Frontend running at http://${displayHost}:${port}`);
  });

  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer();
}
