import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';

const dir = mkdtempSync(join(tmpdir(), 'ybar-e2e-'));
const env = {
  ...process.env, NODE_ENV: 'test', YBAR_DEMO: '1', JWT_SECRET: randomBytes(32).toString('hex'),
  DATABASE_PATH: join(dir, 'test.db'), UPLOADS_DIR: join(dir, 'uploads'), HOST: '127.0.0.1', PORT: '3001',
};
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
for (const script of ['dist/db/migrate.js', 'dist/db/seed.js']) {
  execFileSync(process.execPath, [script], { env, stdio: 'inherit' });
}
const server = spawn(process.execPath, ['dist/index.js'], { env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('exit', code => process.exit(code ?? 0));
