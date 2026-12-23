// Drawings and icons for the menus, as SVG markup: the title's mode tiles
// (crossed checkered flags, a cup on a plinth, a stopwatch with medals, the garage) and the
// small line icons (back, settings, sound, lock).

const INK = '#1d2433';

const FLAG =
  '<path d="M126 134 L80 18" stroke="#1d2433" stroke-width="6" stroke-linecap="round"/>' +
  '<path d="M80 18 C64 6 48 30 26 16 L42 64 C62 78 78 54 98 64 Z" fill="url(#menuChecker)" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/>' +
  '<circle cx="80" cy="16" r="5" fill="#ffd23f" stroke="#1d2433" stroke-width="2.5"/>';

/** Two crossed checkered flags, for Quick race. */
export const FLAGS_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true"><defs>' +
  '<pattern id="menuChecker" width="14" height="14" patternUnits="userSpaceOnUse">' +
  '<rect width="14" height="14" fill="#fffdf7"/><rect width="7" height="7" fill="#1d2433"/>' +
  '<rect x="7" y="7" width="7" height="7" fill="#1d2433"/></pattern></defs>' +
  `<g>${FLAG}</g><g transform="translate(200 0) scale(-1 1)">${FLAG}</g></svg>`;

/** A gold cup on a plinth with a star either side, for Cups. */
export const CUP_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true">' +
  `<g fill="#ffc93c" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">` +
  '<path d="M66 16h68v36a34 34 0 0 1-68 0z"/>' +
  '<path d="M66 26H46a18 18 0 0 0 24 26M134 26h20a18 18 0 0 1-24 26" fill="none"/>' +
  '<path d="M92 86h16l4 18H88z"/></g>' +
  `<rect x="70" y="104" width="60" height="18" rx="5" fill="#fffdf7" stroke="${INK}" stroke-width="4"/>` +
  '<path d="M80 26v24a20 20 0 0 0 9 17" fill="none" stroke="#fff3b0" stroke-width="5" stroke-linecap="round"/>' +
  `<g fill="#fffdf7" stroke="${INK}" stroke-width="3" stroke-linejoin="round">` +
  '<path d="M28 58l5 10 11 1-8 7 3 11-11-6-10 6 3-11-8-7 11-1z"/>' +
  '<path d="M172 58l5 10 11 1-8 7 3 11-11-6-10 6 3-11-8-7 11-1z"/></g></svg>';

/** A stopwatch beside gold, silver and bronze medals, for Time trial. */
export const STOPWATCH_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true">' +
  `<g transform="translate(34 14) scale(4.6)" fill="#fffdf7" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">` +
  '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9" stroke-width="2"/><path d="M9.5 2.5h5" fill="none"/><path d="M18.5 6.5l1.5-1.5" fill="none"/></g>' +
  `<circle cx="160" cy="34" r="15" fill="#ffc93c" stroke="${INK}" stroke-width="3.5"/>` +
  `<circle cx="160" cy="70" r="15" fill="#d7dde6" stroke="${INK}" stroke-width="3.5"/>` +
  `<circle cx="160" cy="106" r="15" fill="#e0a06a" stroke="${INK}" stroke-width="3.5"/></svg>`;

/** A garage with its door half up and a car inside, and a stack of tires. */
export const GARAGE_ART =
  '<svg viewBox="0 0 260 160" aria-hidden="true">' +
  '<rect x="0" y="138" width="260" height="22" fill="#1d2433"/>' +
  '<path d="M44 138 V58 L130 22 L216 58 V138 Z" fill="#fffdf7" stroke="#1d2433" stroke-width="4" stroke-linejoin="round"/>' +
  '<path d="M34 62 L130 18 L226 62" fill="none" stroke="#ff5a4e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M34 56 L130 12 L226 56" fill="none" stroke="#1d2433" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<rect x="104" y="40" width="52" height="16" rx="4" fill="#1d2433"/>' +
  '<text x="130" y="52" font-size="10" font-weight="700" letter-spacing="1.5" text-anchor="middle" fill="#ffd23f">GARAGE</text>' +
  '<rect x="66" y="66" width="128" height="72" fill="#2c3548" stroke="#1d2433" stroke-width="4"/>' +
  '<rect x="66" y="64" width="128" height="30" fill="#c8ccd4" stroke="#1d2433" stroke-width="4"/>' +
  '<path d="M68 71 H192 M68 78 H192 M68 85 H192" stroke="#8a94a3" stroke-width="2.5"/>' +
  '<path d="M92 112 L100 98 Q102 95 106 95 L154 95 Q158 95 160 98 L168 112 Z" fill="#a9dcf2" stroke="#1d2433" stroke-width="3" stroke-linejoin="round"/>' +
  '<rect x="82" y="110" width="96" height="24" rx="8" fill="#f4f1ea" stroke="#1d2433" stroke-width="3"/>' +
  '<rect x="82" y="124" width="96" height="4" fill="#ff4d4d"/>' +
  '<circle cx="96" cy="118" r="5" fill="#fff4b8" stroke="#1d2433" stroke-width="2"/>' +
  '<circle cx="164" cy="118" r="5" fill="#fff4b8" stroke="#1d2433" stroke-width="2"/>' +
  '<rect x="114" y="114" width="32" height="8" rx="2" fill="#1d2433"/>' +
  '<rect x="86" y="132" width="14" height="8" rx="2" fill="#1d2433"/><rect x="160" y="132" width="14" height="8" rx="2" fill="#1d2433"/>' +
  '<rect x="222" y="112" width="26" height="9" rx="4" fill="#1d2433"/><rect x="222" y="121" width="26" height="9" rx="4" fill="#1d2433"/>' +
  '<rect x="222" y="130" width="26" height="9" rx="4" fill="#1d2433"/>' +
  '<path d="M226 116 H244 M226 125 H244 M226 134 H244" stroke="#4a5571" stroke-width="2"/></svg>';

function icon(paths: string, strokeWidth = 2.2): string {
  return (
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
  );
}

export const BACK_ICON = icon('<path d="M15 5l-7 7 7 7"/>', 2.8);

export const SETTINGS_ICON = icon(
  '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  2,
);

export const DEBUG_ICON = icon(
  '<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M12 8v12M9.5 8a2.5 2.5 0 0 1 5 0M8.5 3.5l2 2.2M15.5 3.5l-2 2.2M7 13H3M21 13h-4M7.6 10 4.5 8M16.4 10l3.1-2M7.6 17l-3.1 2M16.4 17l3.1 2"/>',
  2,
);

const SPEAKER = '<path d="M4 10v4h4l5 4V6L8 10z"/>';
export const SOUND_ON_ICON = icon(SPEAKER + '<path d="M16.5 8.5a5 5 0 0 1 0 7"/>');
export const SOUND_OFF_ICON = icon(SPEAKER + '<path d="m17 9 5 6m0-6-5 6"/>');

export const LOCK_ICON = icon(
  '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  2.6,
);
