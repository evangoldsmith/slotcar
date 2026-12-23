// Drawings and icons for the menus, as SVG markup: the title's mode tiles
// (a flag with start lights, a cup with stars, a stopwatch with medals, the garage) and the
// small line icons (back, settings, sound, lock).

const INK = '#1d2433';

/** A checkered flag beside start lights, for Quick race. */
export const FLAGS_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true"><path d="M34 18V128" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M34 24L39.5 25.9L45 27.5L50.5 28.6L56 29L61.5 28.6L67 27.5L72.5 25.9L78 24L83.5 22.1L89 20.5L94.5 19.4L100 19L105.5 19.4L111 20.5L116.5 22.1L122 24L122 82L116.5 80.1L111 78.5L105.5 77.4L100 77L94.5 77.4L89 78.5L83.5 80.1L78 82L72.5 83.9L67 85.5L61.5 86.6L56 87L50.5 86.6L45 85.5L39.5 83.9L34 82Z" fill="#fffdf7"/><path d="M34 43.3L38.4 44.9L42.8 46.3L47.2 47.4L51.6 48.1L56 48.3L56 67.7L51.6 67.4L47.2 66.7L42.8 65.6L38.4 64.2L34 62.7ZM56 29L60.4 28.8L64.8 28L69.2 26.9L73.6 25.5L78 24L78 43.3L73.6 44.9L69.2 46.3L64.8 47.4L60.4 48.1L56 48.3ZM56 67.7L60.4 67.4L64.8 66.7L69.2 65.6L73.6 64.2L78 62.7L78 82L73.6 83.5L69.2 84.9L64.8 86L60.4 86.8L56 87ZM78 43.3L82.4 41.8L86.8 40.4L91.2 39.3L95.6 38.6L100 38.3L100 57.7L95.6 57.9L91.2 58.6L86.8 59.7L82.4 61.1L78 62.7ZM100 19L104.4 19.2L108.8 20L113.2 21.1L117.6 22.5L122 24L122 43.3L117.6 41.8L113.2 40.4L108.8 39.3L104.4 38.6L100 38.3ZM100 57.7L104.4 57.9L108.8 58.6L113.2 59.7L117.6 61.1L122 62.7L122 82L117.6 80.5L113.2 79.1L108.8 78L104.4 77.2L100 77Z" fill="#1d2433"/><path d="M34 24L39.5 25.9L45 27.5L50.5 28.6L56 29L61.5 28.6L67 27.5L72.5 25.9L78 24L83.5 22.1L89 20.5L94.5 19.4L100 19L105.5 19.4L111 20.5L116.5 22.1L122 24L122 82L116.5 80.1L111 78.5L105.5 77.4L100 77L94.5 77.4L89 78.5L83.5 80.1L78 82L72.5 83.9L67 85.5L61.5 86.6L56 87L50.5 86.6L45 85.5L39.5 83.9L34 82Z" fill="none" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><rect x="141" y="12" width="38" height="116" rx="19" fill="#1d2433"/><circle cx="160" cy="34" r="12.5" fill="#ff5a4e"/><circle cx="160" cy="70" r="12.5" fill="#ffc93c"/><circle cx="160" cy="106" r="12.5" fill="#7bd389"/></svg>';

/** A gold cup beside three stars, one per race, for Cups. */
export const CUP_ART =
  '<svg viewBox="0 0 200 140" aria-hidden="true"><g transform="translate(-26 0)"><path d="M66 28H52C46 28 44 34 46 42C49 54 58 60 70 62" fill="none" stroke="#1d2433" stroke-width="19" stroke-linecap="round"/><path d="M134 28H148C154 28 156 34 154 42C151 54 142 60 130 62" fill="none" stroke="#1d2433" stroke-width="19" stroke-linecap="round"/><path d="M66 28H52C46 28 44 34 46 42C49 54 58 60 70 62" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/><path d="M134 28H148C154 28 156 34 154 42C151 54 142 60 130 62" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/><path d="M91 84H109V108H91Z" fill="#ffc93c" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M64 14H136V48A36 36 0 0 1 64 48Z" fill="#ffc93c" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M100 29L104.4 39.9L116.2 40.7L107.1 48.3L110 59.8L100 53.5L90 59.8L92.9 48.3L83.8 40.7L95.6 39.9Z" fill="#fffdf7" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/><rect x="68" y="106" width="64" height="20" rx="6" fill="#fffdf7" stroke="#1d2433" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M166 17L170.4 27.9L182.2 28.7L173.1 36.3L176 47.8L166 41.5L156 47.8L158.9 36.3L149.8 28.7L161.6 27.9Z" fill="#fffdf7" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/><path d="M166 53L170.4 63.9L182.2 64.7L173.1 72.3L176 83.8L166 77.5L156 83.8L158.9 72.3L149.8 64.7L161.6 63.9Z" fill="#fffdf7" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/><path d="M166 89L170.4 99.9L182.2 100.7L173.1 108.3L176 119.8L166 113.5L156 119.8L158.9 108.3L149.8 100.7L161.6 99.9Z" fill="#fffdf7" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/></svg>';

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
