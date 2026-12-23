// Drawings and icons for the menus, as SVG markup: the title's mode tiles
// (crossed checkered flags, a cup with a star, a stopwatch with medals, the garage) and the
// small line icons (back, settings, sound, lock).

const INK = '#1d2433';

/** Two crossed checkered flags, for Quick race. */
export const FLAGS_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true"><g><path d="M124 128L70 18" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><g transform="translate(70 20) rotate(-26) scale(-1 1) rotate(0)"><path d="M0 0L3.9 1.5L7.8 2.8L11.6 3.7L15.5 4L19.4 3.7L23.2 2.8L27.1 1.5L31 0L34.9 -1.5L38.8 -2.8L42.6 -3.7L46.5 -4L50.4 -3.7L54.2 -2.8L58.1 -1.5L62 -0L62 50L58.1 48.5L54.2 47.2L50.4 46.3L46.5 46L42.6 46.3L38.8 47.2L34.9 48.5L31 50L27.1 51.5L23.2 52.8L19.4 53.7L15.5 54L11.6 53.7L7.8 52.8L3.9 51.5L0 50Z" fill="#fffdf7"/><path d="M0 16.7L4.1 18.3L8.3 19.6L12.4 20.5L16.5 20.6L20.7 20.1L20.7 36.8L16.5 37.3L12.4 37.1L8.3 36.3L4.1 35L0 33.3ZM20.7 3.5L24.8 2.4L28.9 0.8L33.1 -0.8L37.2 -2.4L41.3 -3.5L41.3 13.2L37.2 14.3L33.1 15.8L28.9 17.5L24.8 19L20.7 20.1ZM20.7 36.8L24.8 35.7L28.9 34.2L33.1 32.5L37.2 31L41.3 29.9L41.3 46.5L37.2 47.6L33.1 49.2L28.9 50.8L24.8 52.4L20.7 53.5ZM41.3 13.2L45.5 12.7L49.6 12.9L53.7 13.7L57.9 15L62 16.7L62 33.3L57.9 31.7L53.7 30.4L49.6 29.5L45.5 29.4L41.3 29.9Z" fill="#1d2433"/><path d="M0 0L3.9 1.5L7.8 2.8L11.6 3.7L15.5 4L19.4 3.7L23.2 2.8L27.1 1.5L31 0L34.9 -1.5L38.8 -2.8L42.6 -3.7L46.5 -4L50.4 -3.7L54.2 -2.8L58.1 -1.5L62 -0L62 50L58.1 48.5L54.2 47.2L50.4 46.3L46.5 46L42.6 46.3L38.8 47.2L34.9 48.5L31 50L27.1 51.5L23.2 52.8L19.4 53.7L15.5 54L11.6 53.7L7.8 52.8L3.9 51.5L0 50Z" fill="none" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></g></g><g transform="translate(200 0) scale(-1 1)"><path d="M124 128L70 18" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><g transform="translate(70 20) rotate(-26) scale(-1 1) rotate(0)"><path d="M0 0L3.9 1.5L7.8 2.8L11.6 3.7L15.5 4L19.4 3.7L23.2 2.8L27.1 1.5L31 0L34.9 -1.5L38.8 -2.8L42.6 -3.7L46.5 -4L50.4 -3.7L54.2 -2.8L58.1 -1.5L62 -0L62 50L58.1 48.5L54.2 47.2L50.4 46.3L46.5 46L42.6 46.3L38.8 47.2L34.9 48.5L31 50L27.1 51.5L23.2 52.8L19.4 53.7L15.5 54L11.6 53.7L7.8 52.8L3.9 51.5L0 50Z" fill="#fffdf7"/><path d="M0 16.7L4.1 18.3L8.3 19.6L12.4 20.5L16.5 20.6L20.7 20.1L20.7 36.8L16.5 37.3L12.4 37.1L8.3 36.3L4.1 35L0 33.3ZM20.7 3.5L24.8 2.4L28.9 0.8L33.1 -0.8L37.2 -2.4L41.3 -3.5L41.3 13.2L37.2 14.3L33.1 15.8L28.9 17.5L24.8 19L20.7 20.1ZM20.7 36.8L24.8 35.7L28.9 34.2L33.1 32.5L37.2 31L41.3 29.9L41.3 46.5L37.2 47.6L33.1 49.2L28.9 50.8L24.8 52.4L20.7 53.5ZM41.3 13.2L45.5 12.7L49.6 12.9L53.7 13.7L57.9 15L62 16.7L62 33.3L57.9 31.7L53.7 30.4L49.6 29.5L45.5 29.4L41.3 29.9Z" fill="#1d2433"/><path d="M0 0L3.9 1.5L7.8 2.8L11.6 3.7L15.5 4L19.4 3.7L23.2 2.8L27.1 1.5L31 0L34.9 -1.5L38.8 -2.8L42.6 -3.7L46.5 -4L50.4 -3.7L54.2 -2.8L58.1 -1.5L62 -0L62 50L58.1 48.5L54.2 47.2L50.4 46.3L46.5 46L42.6 46.3L38.8 47.2L34.9 48.5L31 50L27.1 51.5L23.2 52.8L19.4 53.7L15.5 54L11.6 53.7L7.8 52.8L3.9 51.5L0 50Z" fill="none" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></g></g></svg>';

/** A gold cup with a star, for Cups. */
export const CUP_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true"><g transform="translate(0 0)"><path d="M66 28H52C46 28 44 34 46 42C49 54 58 60 70 62" fill="none" stroke="#1d2433" stroke-width="19" stroke-linecap="round"/><path d="M134 28H148C154 28 156 34 154 42C151 54 142 60 130 62" fill="none" stroke="#1d2433" stroke-width="19" stroke-linecap="round"/><path d="M66 28H52C46 28 44 34 46 42C49 54 58 60 70 62" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/><path d="M134 28H148C154 28 156 34 154 42C151 54 142 60 130 62" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/><path d="M91 84H109V108H91Z" fill="#ffc93c" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M64 14H136V48A36 36 0 0 1 64 48Z" fill="#ffc93c" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M100 29L104.4 39.9L116.2 40.7L107.1 48.3L110 59.8L100 53.5L90 59.8L92.9 48.3L83.8 40.7L95.6 39.9Z" fill="#fffdf7" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/><rect x="68" y="106" width="64" height="20" rx="6" fill="#fffdf7" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></g></svg>';

/** A stopwatch beside gold, silver and bronze medals, for Time trial. */
export const STOPWATCH_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true">' +
  `<g transform="translate(34 14) scale(4.6)" fill="#fffdf7" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">` +
  '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9" stroke-width="2"/><path d="M9.5 2.5h5" fill="none"/><path d="M18.5 6.5l1.5-1.5" fill="none"/></g>' +
  `<circle cx="160" cy="34" r="15" fill="#ffc93c" stroke="${INK}" stroke-width="3.5"/>` +
  `<circle cx="160" cy="70" r="15" fill="#d7dde6" stroke="${INK}" stroke-width="3.5"/>` +
  `<circle cx="160" cy="106" r="15" fill="#e0a06a" stroke="${INK}" stroke-width="3.5"/></svg>`;

/** A garage with its door half up and a car inside. */
export const GARAGE_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true"><g transform="translate(20 0)"><path d="M28 126V52L80 16L132 52V126Z" fill="#fffdf7" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><rect x="44" y="60" width="72" height="66" fill="#3a4560" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><rect x="44" y="60" width="72" height="20" fill="#fffdf7" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M46 70H114" stroke="#1d2433" stroke-width="3.5"/><rect x="52" y="108" width="14" height="18" rx="4" fill="#1d2433"/><rect x="94" y="108" width="14" height="18" rx="4" fill="#1d2433"/><path d="M60 100L65 88H95L100 100Z" fill="#a9dcf2" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/><rect x="51" y="98" width="58" height="20" rx="7" fill="#ff5a4e" stroke="#1d2433" stroke-width="3.5"/><circle cx="61.5" cy="108" r="4.5" fill="#fff4b8"/><circle cx="98.5" cy="108" r="4.5" fill="#fff4b8"/><path d="M16 60L80 15L144 60" fill="none" stroke="#1d2433" stroke-width="19" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 60L80 15L144 60" fill="none" stroke="#ff5a4e" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 126H146" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></g></svg>';

function icon(paths: string, strokeWidth = 2.2): string {
  return (
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
  );
}

export const BACK_ICON = icon('<path d="M15 5l-7 7 7 7"/>', 2.8);
export const FORWARD_ICON = icon('<path d="M9 5l7 7-7 7"/>', 2.8);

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
