// Pictures of the race tracks for the menus: a low trackside shot of each
// track for the big preview, a line about it, and a simple outline of its layout for the
// track list, traced from the track's own centerline.

import { worldCenterline } from '../sim/pathTrack';
import type { TrackDefinition } from '../sim/track';
import desertCanyonRun from './images/desert-canyon-run.jpg';
import harborStreetCircuit from './images/harbor-street-circuit.jpg';
import pinewoodPark from './images/pinewood-park.jpg';
import summitHillClimb from './images/summit-hill-climb.jpg';
import theLivingRoom from './images/the-living-room.jpg';
import themePark from './images/theme-park.jpg';

const PREVIEWS: Record<string, string> = {
  'pinewood-park': pinewoodPark,
  'summit-hill-climb': summitHillClimb,
  'harbor-street-circuit': harborStreetCircuit,
  'desert-canyon-run': desertCanyonRun,
  'the-living-room': theLivingRoom,
  'theme-park': themePark,
};

/** One line about each track, under its name in the preview. */
const BLURBS: Record<string, string> = {
  'pinewood-park': 'Figure eight through the woods, over a bridge',
  'summit-hill-climb': 'Mountain road with crests, dips and hairpins',
  'harbor-street-circuit': 'Town streets, barriers and a tunnel by the sea',
  'desert-canyon-run': 'Canyon sweepers, a rock tunnel and blind crests',
  'the-living-room': 'Twisty track on the rug, over a ramp of books',
  'theme-park': 'A long loop round the carousel, under the coaster',
};

/** One line about the track ('' if it has none). */
export function trackBlurb(track: TrackDefinition): string {
  return BLURBS[track.id] ?? '';
}

/** Points kept from the centerline for the outline. */
const OUTLINE_POINTS = 80;
/** The outline fills a 100 x 100 box. */
const OUTLINE_SIZE = 100;

/** The preview picture's URL, or null for a track without one. */
export function trackPreview(track: TrackDefinition): string | null {
  return PREVIEWS[track.id] ?? null;
}

const outlines = new Map<string, string>();

/** SVG path data for the track's layout in a 100 x 100 box ('' for a track with no JSON). */
export function trackOutlinePath(track: TrackDefinition): string {
  if (track.kind !== 'path') return '';
  const cached = outlines.get(track.id);
  if (cached) return cached;
  const points = worldCenterline(track.data);
  const step = Math.max(1, Math.floor(points.length / OUTLINE_POINTS));
  const kept = points.filter((_, i) => i % step === 0);
  const xs = kept.map((p) => p.x);
  const zs = kept.map((p) => p.z);
  const minX = Math.min(...xs);
  const minZ = Math.min(...zs);
  const width = Math.max(...xs) - minX;
  const depth = Math.max(...zs) - minZ;
  const scale = OUTLINE_SIZE / Math.max(width, depth);
  const offsetX = (OUTLINE_SIZE - width * scale) / 2;
  const offsetZ = (OUTLINE_SIZE - depth * scale) / 2;
  const path =
    'M' +
    kept
      .map(
        (p) =>
          `${((p.x - minX) * scale + offsetX).toFixed(1)} ${((p.z - minZ) * scale + offsetZ).toFixed(1)}`,
      )
      .join('L') +
    'Z';
  outlines.set(track.id, path);
  return path;
}

/** SVG markup of the track's outline. */
export function trackOutline(track: TrackDefinition): string {
  return (
    '<svg viewBox="-8 -8 116 116" aria-hidden="true">' +
    `<path d="${trackOutlinePath(track)}" fill="none" stroke="#4b5160" stroke-width="10" stroke-linejoin="round"/>` +
    '</svg>'
  );
}
