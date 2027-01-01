// The version numbers of releases, and the text of a problem report.

import { describe, expect, it } from 'vitest';
import { reportText } from '../src/ui/reportProblem';
import { nextVersion, releasedAs } from '../tools/nextVersion';

describe('release versions', () => {
  it("starts a series at package.json's version", () => {
    expect(nextVersion('0.9.0', [])).toBe('0.9.0');
    expect(nextVersion('1.0.0', ['v0.9.0', 'v0.9.14'])).toBe('1.0.0');
  });

  it('adds one for each release in the series, counting past 9', () => {
    expect(nextVersion('0.9.0', ['v0.9.0'])).toBe('0.9.1');
    expect(nextVersion('0.9.0', ['v0.9.10', 'v0.9.9', 'v0.8.30'])).toBe('0.9.11');
  });

  it('ignores tags that are not versions', () => {
    expect(nextVersion('1.0.0', ['demo', 'v1.0.0-test', '1.0.4'])).toBe('1.0.0');
    expect(releasedAs(['demo'])).toBeUndefined();
  });

  it('keeps the version a commit already has', () => {
    expect(releasedAs(['demo', 'v1.0.3'])).toBe('1.0.3');
  });

  it('refuses a version it cannot count from', () => {
    expect(() => nextVersion('1.0', [])).toThrow(/1\.2\.3/);
  });
});

describe('problem report', () => {
  it('carries the details, and the errors only when there are some', () => {
    const text = reportText('1.0.3', 'Some browser', '390 × 844', []);
    expect(text).toContain('Version: 1.0.3');
    expect(text).not.toContain('Errors');
    expect(reportText('1.0.3', 'b', 'w', ['Error: oops'])).toContain('Error: oops');
  });
});
