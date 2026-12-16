// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Vercel runs functions with require() of ES modules switched off; plain Node 22 and CI have it on.
// A dependency that require()s an ESM-only package therefore works everywhere except in production,
// where the function crashes before the handler runs (FUNCTION_INVOCATION_FAILED).
const root = path.resolve(__dirname, '..');
const outDir = mkdtempSync(path.join(root, 'node_modules', '.vercel-load-'));

describe('Vercel functions load with require(esm) switched off', () => {
  beforeAll(async () => {
    // Compile the TypeScript only; packages stay external, so Node loads the installed ones.
    await build({
      root,
      configFile: false,
      logLevel: 'error',
      build: {
        ssr: true,
        outDir,
        rollupOptions: { input: ['api/parse-resume.ts', 'api/ai-quota.ts'], output: { entryFileNames: '[name].mjs' } },
      },
    });
  });
  afterAll(() => rmSync(outDir, { recursive: true, force: true }));

  it.each(['parse-resume', 'ai-quota'])('api/%s', (name) => {
    const script = `import(${JSON.stringify(path.join(outDir, `${name}.mjs`))})
      .then((m) => console.log(typeof m.default), (e) => console.log(e.code, e.message.split('\\n')[0]))`;
    const output = execFileSync(process.execPath, ['--no-experimental-require-module', '-e', script], { encoding: 'utf8' });
    expect(output.trim()).toBe('function');
  });
});
