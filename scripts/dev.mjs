import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import electronPath from 'electron';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({
  root,
  server: { host: '127.0.0.1', port: 5183 },
});
await server.listen();

const localUrl = server.resolvedUrls?.local?.[0];
if (!localUrl) {
  console.error('Could not determine the Vite dev server URL.');
  await server.close();
  process.exit(1);
}

const env = { ...process.env, VITE_DEV_SERVER_URL: localUrl };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, ['.'], {
  cwd: root,
  env,
  stdio: 'inherit',
});

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!child.killed) child.kill('SIGTERM');
  await server.close().catch(() => {});
  process.exit(code);
}

child.on('close', (code) => {
  shutdown(code ?? 0);
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
