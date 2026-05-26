import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

const DEFAULT_API_PORT = 3000;
const DEFAULT_WEB_PORT = 4200;

const apiPort = await findAvailablePort(Number(process.env.API_PORT || DEFAULT_API_PORT));
const webPort = await findAvailablePort(Number(process.env.WEB_PORT || DEFAULT_WEB_PORT));

const processes = [
  {
    name: 'api',
    command: process.execPath,
    args: ['apps/backend/server.mjs'],
    env: {
      API_PORT: String(apiPort)
    }
  },
  {
    name: 'web',
    command: process.execPath,
    args: ['apps/frontend/server.mjs'],
    env: {
      WEB_PORT: String(webPort),
      API_BASE_URL: process.env.API_BASE_URL || `http://localhost:${apiPort}`
    }
  }
];

const children = processes.map(startProcess);

if (apiPort !== Number(process.env.API_PORT || DEFAULT_API_PORT)) {
  console.log(`[dev] API port busy; using ${apiPort}`);
}

if (webPort !== Number(process.env.WEB_PORT || DEFAULT_WEB_PORT)) {
  console.log(`[dev] Web port busy; using ${webPort}`);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

function startProcess(config) {
  const child = spawn(config.command, config.args, {
    env: {
      ...process.env,
      ...config.env
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.on('data', chunk => writeOutput(config.name, chunk));
  child.stderr.on('data', chunk => writeOutput(config.name, chunk));
  child.on('exit', code => {
    if (code && code !== 0) {
      console.error(`[${config.name}] exited with code ${code}`);
      shutdown();
    }
  });

  return child;
}

function writeOutput(name, chunk) {
  const lines = chunk
    .toString('utf8')
    .split(/\r?\n/)
    .filter(Boolean);

  lines.forEach(line => console.log(`[${name}] ${line}`));
}

async function findAvailablePort(preferredPort) {
  for (let port = preferredPort; port < preferredPort + 50; port += 1) {
    if (await canListen(port)) {
      return port;
    }
  }

  throw new Error(`No available port found from ${preferredPort} to ${preferredPort + 49}.`);
}

function canListen(port) {
  return new Promise(resolve => {
    const server = createServer();

    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });
    server.listen(port, process.env.HOST || '0.0.0.0');
  });
}

function shutdown() {
  children.forEach(child => {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  });
}
