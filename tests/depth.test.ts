import { describe, expect, it } from 'vitest';
import { depthOver, laneLevel, laneSliceDepth, depthAt, type Slice } from '../src/util/depth';
import { toAstro } from '../src/util/years';

const egypt = {
  start: { year: -4000 },
  depth: [
    { from: -4000, to: -2000, level: 'full' as const },
    { from: -2000, to: -1550, level: 'brief' as const },
  ],
};
const s1: Slice = { id: 's1', name: 'First cities', start: -3500, end: -2000 };
const s2: Slice = { id: 's2', name: 'Bronze Age', start: -2000, end: -1200 };

describe('lane depth', () => {
  it('is full for a slice wholly inside a full range, and partial where it runs out', () => {
    expect(laneSliceDepth(egypt, s1)?.level).toBe('full');
    expect(laneSliceDepth(egypt, s2)?.level).toBe('brief');
  });

  it('is null for a slice before the lane starts', () => {
    const rome = {
      start: { year: -753 },
      end: { year: 476 },
      depth: [{ from: -753, to: -264, level: 'full' as const }],
    };
    expect(laneSliceDepth(rome, s1)).toBeNull();
    expect(laneSliceDepth(rome, { id: 'c', name: 'Classical', start: -500, end: 200 })?.level).toBe(
      'partial',
    );
    expect(laneLevel(rome)).toBe('partial');
  });

  it('treats unlisted years as planned', () => {
    expect(laneLevel({ start: { year: -3000 } })).toBe('planned');
    const d = depthOver(
      [{ from: -4000, to: -3000, level: 'brief' }],
      toAstro(-4000),
      toAstro(-2000),
    );
    expect(d.level).toBe('brief');
    expect(d.share.brief).toBeCloseTo(0.5, 5);
    expect(d.share.planned).toBeCloseTo(0.5, 5);
  });

  it('reads the depth at an instant', () => {
    expect(depthAt(egypt.depth, toAstro(-2500))).toBe('full');
    expect(depthAt(egypt.depth, toAstro(-1800))).toBe('brief');
    expect(depthAt(egypt.depth, toAstro(-1000))).toBe('planned');
  });
});
