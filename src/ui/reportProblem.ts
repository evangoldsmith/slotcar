// "Report a problem": a link to a new report with the details that help find a
// bug already filled in: the version, the browser, the window and the last
// errors. Nothing is sent until the player sends it, and they can read it first.

import { VERSION } from '../version';

/** Where reports go. Players need to be able to open it, so change it before the repo goes private. */
const REPORTS_URL = 'https://github.com/evangoldsmith/slotcar/issues/new';
/** How many errors to keep, and how long each may be, characters. */
const ERRORS_KEPT = 3;
const ERROR_LENGTH = 300;

const recentErrors: string[] = [];

function keep(error: unknown): void {
  const text = error instanceof Error ? (error.stack ?? error.message) : String(error);
  recentErrors.push(text.slice(0, ERROR_LENGTH));
  if (recentErrors.length > ERRORS_KEPT) recentErrors.shift();
}

/** Remembers errors from now on, for the report. */
export function watchForErrors(): void {
  addEventListener('error', (event) => keep(event.error ?? event.message));
  addEventListener('unhandledrejection', (event) => keep(event.reason));
}

/** The report's text, ready for the player to add to. */
export function reportText(
  version: string,
  browser: string,
  windowSize: string,
  errors: readonly string[],
): string {
  return [
    'What happened?',
    '',
    '',
    'What were you doing at the time?',
    '',
    '',
    '---',
    `Version: ${version}`,
    `Browser: ${browser}`,
    `Window: ${windowSize}`,
    ...(errors.length ? ['Errors:', ...errors] : []),
  ].join('\n');
}

export function reportLink(): string {
  const size = `${innerWidth} × ${innerHeight} at ${devicePixelRatio}×`;
  const body = reportText(VERSION, navigator.userAgent, size, recentErrors);
  return `${REPORTS_URL}?${new URLSearchParams({ title: 'Problem: ', body })}`;
}
