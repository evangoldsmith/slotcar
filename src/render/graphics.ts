// What each graphics mode draws. 'quality' is the full look. 'performance' is
// for phones: the scenery's shadows are drawn once instead of every frame, a
// soft spot under each car stands in for its shadow, and the resolution is
// capped and drops further while frames run slow. The debug menu can override
// single parts of a mode to see what each one costs.

/**
 * 'live' redraws every shadow each frame. 'once' draws the scenery's shadows
 * a single time per track, with a soft spot under each car. 'off' has only the spots.
 */
export type ShadowMode = 'live' | 'once' | 'off';

/** How finely the scenery is built: 'light' has thinner crowds and grass and smaller textures. */
export type Detail = 'full' | 'light';

export interface GraphicsProfile {
  /** Both modes use 'light' until the full scenery is known to run well. */
  detail: Detail;
  shadows: ShadowMode;
  /** Smooths jagged edges (multisampling). Fixed when the page loads. */
  antialias: boolean;
  /** Highest pixel ratio drawn; a screen with a lower one is drawn at its own. */
  maxPixelRatio: number;
  /** Lowers the resolution while frames run slow. */
  adaptiveResolution: boolean;
}

/**
 * 'quality' or 'performance', from Settings.
 */
export type GraphicsMode = 'quality' | 'performance';
export const GRAPHICS_MODES: readonly GraphicsMode[] = ['quality', 'performance'];

const QUALITY_PIXEL_RATIO = 2;
const PERFORMANCE_PIXEL_RATIO = 1.5;
/** Screens at least this sharp look fine without edge smoothing in performance mode. */
const SHARP_SCREEN_RATIO = 2;

/** The profile for a mode on a screen with this device pixel ratio, with any overrides applied. */
export function graphicsProfile(
  mode: GraphicsMode,
  screenPixelRatio: number,
  overrides: Partial<GraphicsProfile> = {},
): GraphicsProfile {
  const profile: GraphicsProfile =
    mode === 'quality'
      ? {
          detail: 'light',
          shadows: 'live',
          antialias: true,
          maxPixelRatio: QUALITY_PIXEL_RATIO,
          adaptiveResolution: false,
        }
      : {
          detail: 'light',
          shadows: 'once',
          antialias: screenPixelRatio < SHARP_SCREEN_RATIO,
          maxPixelRatio: PERFORMANCE_PIXEL_RATIO,
          adaptiveResolution: true,
        };
  return { ...profile, ...overrides };
}
