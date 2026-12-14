// Tests for the closed Catmull-Rom spline and its even resampling.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { demoTrack } from '../src/sim/tracks/demoTrack';
import { evenlySpacedPoints, pointOnClosedSpline } from '../src/sim/spline';
import { buildTrack } from '../src/sim/track';
import type { Vec2 } from '../src/sim/vec';

const gaps = (points: readonly Vec2[]) =>
  points.map((p, i) => {
    const next = points[(i + 1) % points.length];
    return Math.hypot(next.x - p.x, next.z - p.z);
  });

describe('closed centripetal Catmull-Rom spline', () => {
  const controls = demoTrack.controlPoints;

  it('passes through every control point', () => {
    controls.forEach((c, i) => {
      const p = pointOnClosedSpline(controls, i / controls.length);
      expect(p.x).toBeCloseTo(c.x, 9);
      expect(p.z).toBeCloseTo(c.z, 9);
    });
  });

  it('closes: t = 1 lands back on t = 0', () => {
    const start = pointOnClosedSpline(controls, 0);
    const end = pointOnClosedSpline(controls, 1);
    expect(end.x).toBeCloseTo(start.x, 9);
    expect(end.z).toBeCloseTo(start.z, 9);
  });

  it('matches three.js CatmullRomCurve3 + getSpacedPoints exactly at its 200-piece arc table', () => {
    const curve = new THREE.CatmullRomCurve3(
      controls.map((p) => new THREE.Vector3(p.x, 0, p.z)),
      true,
      'centripetal',
    );
    const theirs = curve.getSpacedPoints(400);
    theirs.pop();
    const ours = evenlySpacedPoints(controls, 400, 200);
    ours.forEach((p, i) => {
      expect(p.x).toBe(theirs[i].x);
      expect(p.z).toBe(theirs[i].z);
    });
  });
});

describe('even arc-length sampling of the demo track', () => {
  const { centerline } = buildTrack(demoTrack);

  it('has the requested number of points, with no repeated end point', () => {
    expect(centerline).toHaveLength(demoTrack.sampleCount);
    const first = centerline[0];
    const last = centerline[centerline.length - 1];
    expect(Math.hypot(first.x - last.x, first.z - last.z)).toBeGreaterThan(0.1);
  });

  it('starts at the first control point', () => {
    expect(centerline[0].x).toBeCloseTo(demoTrack.controlPoints[0].x, 9);
    expect(centerline[0].z).toBeCloseTo(demoTrack.controlPoints[0].z, 9);
  });

  it('spaces points evenly, within 1%, including across the seam', () => {
    const d = gaps(centerline);
    const mean = d.reduce((a, b) => a + b) / d.length;
    for (const gap of d) expect(Math.abs(gap / mean - 1)).toBeLessThan(0.01);
  });

  it('is stable: the same input always gives the same points', () => {
    expect(buildTrack(demoTrack).centerline).toEqual(centerline);
  });
});
