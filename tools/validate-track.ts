// Checks every track file in data/tracks/ against the track rules (lane
// balance, corner radius, crossover, clearances, props) and exits with an
// error if any fails. Run with `npm run validate-tracks`.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkTrack } from '../src/sim/trackChecks';
import { parseTrackData } from '../src/sim/trackData';

const TRACKS_DIR = join(import.meta.dirname, '..', 'data', 'tracks');

let failed = 0;
const files = readdirSync(TRACKS_DIR).filter((f) => f.endsWith('.json'));
for (const file of files) {
  console.log(`\n${file}`);
  let results;
  try {
    results = checkTrack(parseTrackData(JSON.parse(readFileSync(join(TRACKS_DIR, file), 'utf8'))));
  } catch (error) {
    console.log(`  ✗ File: ${(error as Error).message}`);
    failed++;
    continue;
  }
  for (const { name, ok, detail } of results) {
    console.log(`  ${ok ? '✓' : '✗'} ${name}: ${detail}`);
    if (!ok) failed++;
  }
}
if (files.length === 0) {
  console.log('No track files found in data/tracks/');
  failed++;
}
console.log(failed ? `\n${failed} check(s) failed` : `\nAll ${files.length} track(s) pass`);
process.exit(failed ? 1 : 0);
