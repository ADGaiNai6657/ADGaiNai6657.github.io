import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));

export function read(path) {
  return readFileSync(path, 'utf8');
}

export function createFixtureWorkspace(t) {
  const workspace = mkdtempSync(join(tmpdir(), 'panhead-content-'));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));

  for (const path of ['src', 'public', 'astro.config.mjs', 'ec.config.mjs', 'tsconfig.json', 'package.json']) {
    cpSync(join(root, path), join(workspace, path), { recursive: true });
  }
  symlinkSync(join(root, 'node_modules'), join(workspace, 'node_modules'), 'junction');

  const content = join(workspace, 'src/content');
  rmSync(content, { recursive: true, force: true });
  for (const collection of ['blog', 'research', 'projects']) {
    mkdirSync(join(content, collection), { recursive: true });
  }
  return { workspace, content };
}

export function build(workspace, base = '/', environment = {}) {
  const result = spawnSync(process.execPath, [join(root, 'node_modules/astro/bin/astro.mjs'), 'build'], {
    cwd: workspace,
    env: {
      ...process.env,
      ASTRO_TELEMETRY_DISABLED: '1',
      NO_COLOR: '1',
      PAGES_SITE: 'https://example.invalid',
      PAGES_BASE: base,
      ...environment,
    },
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}
