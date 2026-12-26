import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

function run(cmd, args, opts = {}) {
  return spawn(cmd, args, {
    stdio: 'inherit',
    shell: isWin,
    ...opts,
  });
}

function waitForUrl(url, timeoutMs = 20000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`Timeout waiting for ${url}`));
          return;
        }
        setTimeout(attempt, 250);
      });
    };
    attempt();
  });
}

// 1. Build electron main/preload first
const buildProc = run(npmCmd, ['run', 'build:electron']);
await new Promise((resolve, reject) => {
  buildProc.on('exit', (code) =>
    code === 0 ? resolve() : reject(new Error(`build:electron exited with ${code}`)),
  );
});

// 2. Start Vite dev server
const viteProc = run(npmCmd, ['run', 'dev:vite']);

await waitForUrl('http://localhost:5173');

// 3. Launch Electron pointing to Vite
const electronEnv = {
  ...process.env,
  VITE_DEV_SERVER_URL: 'http://localhost:5173',
};
const electronProc = run(npxCmd, ['electron', path.resolve('.')], {
  env: electronEnv,
});

const cleanup = () => {
  try {
    viteProc.kill();
  } catch {}
  try {
    electronProc.kill();
  } catch {}
};

electronProc.on('exit', (code) => {
  cleanup();
  process.exit(code ?? 0);
});

process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});
