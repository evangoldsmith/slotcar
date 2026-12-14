// Guards the rule that src/sim/ is pure: no three.js, no DOM, no audio, no
// Math.random and no clocks. ESLint enforces the same rules while editing.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SIM_DIR = join(__dirname, '..', 'src', 'sim');

const FORBIDDEN: [string, RegExp][] = [
  ['imports three', /from\s+['"]three(\/[^'"]*)?['"]|import\(\s*['"]three/],
  ['imports render, ui or audio code', /from\s+['"][^'"]*\/(render|ui|audio)\//],
  ['uses document', /\bdocument\b/],
  ['uses window', /\bwindow\b/],
  ['uses Math.random', /Math\s*\.\s*random/],
  ['uses Date', /\bDate\b/],
  ['uses performance', /\bperformance\b/],
  ['uses requestAnimationFrame', /\brequestAnimationFrame\b/],
  ['uses AudioContext', /\bAudioContext\b/],
];

/** Removes comments so prose like "no Math.random" in a header doesn't count. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const files = readdirSync(SIM_DIR, { recursive: true, encoding: 'utf8' }).filter((f) =>
  f.endsWith('.ts'),
);

describe('src/sim/ is pure', () => {
  it('has source files to check', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  for (const file of files) {
    it(`${file} has no three.js, DOM, randomness or clocks`, () => {
      const code = stripComments(readFileSync(join(SIM_DIR, file), 'utf8'));
      const problems = FORBIDDEN.filter(([, pattern]) => pattern.test(code)).map(([name]) => name);
      expect(problems).toEqual([]);
    });
  }
});
