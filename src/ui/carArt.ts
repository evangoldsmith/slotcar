// Side-view drawings of the cars for the menus, as SVG markup: each model's
// body, windows, trim and lights, painted in the player's colors with their
// race number on the door. Drawn in a 160 x 64 box.

import type { CarDefinition, CarPaint } from '../sim/carStats';

interface CarShape {
  body: string;
  windows: string;
  /** Black details: bumpers, sills, wing. */
  trim: string;
  /** The stripe painted in the accent color. */
  accent: string;
  headlight: string;
  taillight: string;
  /** Centers of the front and rear wheels, x. */
  wheels: [number, number];
}

const CIVIC: CarShape = {
  body: 'M6 44 L8 36 Q10 33 16 32 L44 29 L60 17 Q63 15 68 15 L112 15 Q117 15 121 19 L134 29 L148 31 Q152 32 152 36 L153 44 Q153 47 150 47 L140 47 A13 13 0 0 0 112 47 L52 47 A13 13 0 0 0 24 47 L9 47 Q6 47 6 44 Z',
  windows: 'M64 19 L86 19 L86 29 L51 29 Z M90 19 L111 19 Q115 19 118 22 L124 29 L90 29 Z',
  trim: 'M4 45 L20 45 L20 47 L5 47 Z M134 15 L156 14 L157 18 L135 19 Z M140 19 L143 19 L142 30 L139 30 Z M150 18 L153 18 L152 31 L149 31 Z M58 41 L108 41 L108 44 L58 44 Z',
  accent: 'M10 39 L150 39 L150 41 L10 41 Z',
  headlight: 'M8 35 L20 33 L20 36 L8 37 Z',
  taillight: 'M146 32 L152 32 L152 36 L147 36 Z',
  wheels: [38, 126],
};

const M2: CarShape = {
  body: 'M5 43 L7 35 Q9 32 16 31 L50 28 L66 17 Q69 15 74 15 L104 15 Q109 15 113 18 L124 27 L148 28 Q153 29 154 33 L155 43 Q155 47 151 47 L136 47 A13 13 0 0 0 108 47 L50 47 A13 13 0 0 0 22 47 L8 47 Q5 47 5 43 Z',
  windows: 'M70 19 L88 19 L88 28 L56 28 Z M92 19 L103 19 Q107 19 110 22 L116 28 L92 28 Z',
  trim: 'M5 38 L11 37 L11 42 L5 43 Z M3 44 L22 44 L22 47 L4 47 Z M134 44 L156 44 L156 47 L136 47 Z M58 41 L104 41 L104 44 L58 44 Z M146 27 L154 27 L154 29 L146 29 Z',
  accent: 'M14 34 L50 31 L50 33 L14 36 Z',
  headlight: 'M7 34 L20 32 L20 35 L7 36 Z',
  taillight: 'M148 30 L154 31 L154 35 L149 35 Z',
  wheels: [36, 122],
};

const PORSCHE_911: CarShape = {
  body: 'M6 43 L8 37 Q10 33 18 32 L46 29 L62 18 Q68 14 78 14 L98 14 Q112 14 124 22 Q138 30 150 32 Q154 33 154 37 L154 43 Q154 47 150 47 L134 47 A13 13 0 0 0 106 47 L50 47 A13 13 0 0 0 22 47 L9 47 Q6 47 6 43 Z',
  windows: 'M68 18 L86 18 L86 28 L52 28 Z M90 18 L100 18 Q110 18 120 25 L124 28 L90 28 Z',
  trim: 'M146 30 L156 29 L156 33 L148 34 Z M56 41 L104 41 L104 44 L56 44 Z M4 44 L20 44 L20 47 L5 47 Z',
  accent: 'M10 38 L152 38 L152 40 L10 40 Z',
  headlight: 'M10 33 Q16 29 22 32 L20 35 L11 36 Z',
  taillight: 'M144 33 L153 34 L153 37 L145 37 Z',
  wheels: [36, 120],
};

const SHAPES: Record<string, CarShape> = { civic: CIVIC, m2: M2, '911': PORSCHE_911 };

function wheel(x: number): string {
  const spokes = `M${x} 42V54M${x - 6} 48H${x + 6}M${x - 4.2} 43.8L${x + 4.2} 52.2M${x - 4.2} 52.2L${x + 4.2} 43.8`;
  return (
    `<circle cx="${x}" cy="48" r="11" fill="#1d2433"/>` +
    `<circle cx="${x}" cy="48" r="6.5" fill="#c8ccd4" stroke="#1d2433" stroke-width="1.2"/>` +
    `<path d="${spokes}" stroke="#8a94a3" stroke-width="1.3"/>` +
    `<circle cx="${x}" cy="48" r="2" fill="#1d2433"/>`
  );
}

/** SVG markup of the car from the side, in this paint. */
export function carArt(car: CarDefinition, paint: CarPaint): string {
  const shape = SHAPES[car.model] ?? CIVIC;
  return (
    '<svg viewBox="0 0 160 64" aria-hidden="true">' +
    '<ellipse cx="80" cy="58" rx="74" ry="3.5" fill="#1d2433" opacity="0.18"/>' +
    `<path d="${shape.body}" fill="${paint.body}" stroke="#1d2433" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="${shape.accent}" fill="${paint.accent}"/>` +
    `<path d="${shape.windows}" fill="#a9dcf2" stroke="#1d2433" stroke-width="1.6" stroke-linejoin="round"/>` +
    '<path d="M70 21 L76 21 L66 27 L60 27 Z" fill="#fffdf7" opacity="0.6"/>' +
    `<path d="${shape.trim}" fill="#1d2433"/>` +
    `<path d="${shape.headlight}" fill="#fff4b8" stroke="#1d2433"/>` +
    `<path d="${shape.taillight}" fill="#ff4d4d" stroke="#1d2433"/>` +
    '<circle cx="98" cy="35" r="5.5" fill="#fffdf7" stroke="#1d2433"/>' +
    `<text x="98" y="37.6" font-size="7" font-weight="700" text-anchor="middle" fill="#1d2433">${paint.number}</text>` +
    wheel(shape.wheels[0]) +
    wheel(shape.wheels[1]) +
    '</svg>'
  );
}
