import { describe, expect, it } from 'vitest';
import { followWindow } from '../src/timeline/follow';
import { pickKeyframe, type KeyframeRef } from '../src/map/keyframes';
import { toAstro } from '../src/util/years';

describe('timeline follows the current time', () => {
  it('leaves the window alone while the time is inside it', () => {
    expect(followWindow(50, 0, 100, false)).toBeNull();
    expect(followWindow(50, 0, 100, true)).toBeNull();
  });

  it('centres the window on a time that jumped out of view, keeping the zoom', () => {
    expect(followWindow(500, 0, 100, false)).toEqual([450, 550]);
    expect(followWindow(-300, 0, 100, false)).toEqual([-350, -250]);
    // At the very edge the cursor would be half hidden: centre too.
    expect(followWindow(99.5, 0, 100, false)).toEqual([49.5, 149.5]);
  });

  it('while playing, keeps the time near the left so what is coming is visible', () => {
    expect(followWindow(98, 0, 100, true)).toEqual([78, 178]);
  });
});

describe('keyframe in force', () => {
  const t = (y: number) => toAstro(y) + 0.5;
  const frames: KeyframeRef[] = [
    { lane: 'm', year: -4400, file: '' },
    { lane: 'm', year: -2900, file: '' },
    { lane: 'm', year: -2025, file: '', until: -2000 },
    { lane: 'r', year: -753, file: '' },
  ];

  it('uses the snapshots before the first keyframe', () => {
    expect(pickKeyframe(frames, 'm', t(-5000))).toBeNull();
  });

  it('picks the latest keyframe not after the time, whatever the file order', () => {
    expect(pickKeyframe([...frames].reverse(), 'm', t(-3000))).toBe(-4400);
    expect(pickKeyframe(frames, 'm', t(-2900))).toBe(-2900);
  });

  it('stops at `until`, so the snapshots show again', () => {
    expect(pickKeyframe(frames, 'm', t(-2001))).toBe(-2025);
    expect(pickKeyframe(frames, 'm', t(-2000))).toBeNull();
    expect(pickKeyframe(frames, 'm', t(-1000))).toBeNull();
  });

  it('stops at the end of the lane', () => {
    expect(pickKeyframe(frames, 'r', t(50), 50)).toBe(-753);
    expect(pickKeyframe(frames, 'r', t(51), 50)).toBeNull();
  });
});
