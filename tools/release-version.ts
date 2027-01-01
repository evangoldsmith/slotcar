// Prints the version this commit is released as: the one it already has, or the
// next one. The deploy workflow runs it; it needs the repo's tags.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { nextVersion, releasedAs } from './nextVersion';

const gitTags = (...options: string[]) =>
  execFileSync('git', ['tag', ...options], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
console.log(releasedAs(gitTags('--points-at', 'HEAD')) ?? nextVersion(version, gitTags()));
