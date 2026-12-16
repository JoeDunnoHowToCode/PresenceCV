// @vitest-environment node
import { spawnSync } from 'child_process';
import { describe, it, expect } from 'vitest';

// Every package the api/ functions import.
const API_PACKAGES = [
  'firebase-admin/app',
  'firebase-admin/auth',
  'firebase-admin/firestore',
  '@google/genai',
  '@upstash/redis',
];

describe('api/ functions on Vercel', () => {
  // Vercel starts functions with require(ESM) turned off; plain Node 22 has it on, so a package that
  // require()s an ESM-only dependency works locally and crashes every request once deployed.
  it.each(API_PACKAGES)('%s loads without require(ESM)', (name) => {
    const { stderr } = spawnSync(
      process.execPath,
      ['--no-experimental-require-module', '--input-type=module', '-e', `await import('${name}')`],
      { encoding: 'utf8' },
    );

    expect(stderr).not.toMatch(/Error/);
  });
});
