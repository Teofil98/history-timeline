import { describe, expect, it } from 'vitest';
import { laneLiveAt, liveLanesKey, snapshotAt, snapshotStanding } from '../src/map/laneYears';
import { toAstro } from '../src/util/years';

const at = (year: number) => toAstro(year) + 0.5;
const lanes = [
  { id: 'greece', start: { year: -3200 } },
  { id: 'mesopotamia', start: { year: -4400 }, end: { year: -539 } },
  { id: 'rome', start: { year: -753 }, end: { year: 476 } },
  { id: 'italy', start: { year: 476 } },
];
const byId = (id: string) => lanes.find((l) => l.id === id);

describe('laneLiveAt', () => {
  it('runs from the start year to the end of the end year', () => {
    expect(laneLiveAt(byId('mesopotamia'), at(-4401))).toBe(false);
    expect(laneLiveAt(byId('mesopotamia'), at(-4400))).toBe(true);
    expect(laneLiveAt(byId('mesopotamia'), at(-539))).toBe(true);
    expect(laneLiveAt(byId('mesopotamia'), at(-538))).toBe(false);
    expect(laneLiveAt(byId('greece'), at(2000))).toBe(true);
    expect(laneLiveAt(undefined, at(1))).toBe(false);
  });
});

describe('snapshotStanding', () => {
  it('colours a lane polygon only in the lane’s years', () => {
    expect(snapshotStanding('greece', byId('greece'), at(-3000))).toBe('lane');
    expect(snapshotStanding('greece', byId('greece'), at(-3700))).toBe('plain');
    expect(snapshotStanding('greece', byId('greece'), at(-3700), true)).toBe('hidden');
    expect(snapshotStanding('greece', byId('greece'), at(-3000), true)).toBe('lane');
  });
  it('leaves unmapped polygons plain', () => {
    expect(snapshotStanding(undefined, undefined, at(1), true)).toBe('plain');
  });
});

describe('snapshotAt', () => {
  const minoan = { name: 'Minoan', lane: 'greece', hideOutsideLane: true };
  const franks = { name: 'Franks', lane: 'italy' };
  const semites = { name: 'Semites' };
  it('drops the lane or the polygon outside the lane’s years', () => {
    const fs = snapshotAt([minoan, franks, semites], byId, at(300));
    expect(fs).toEqual([minoan, { name: 'Franks', lane: undefined }, semites]);
    expect(fs[0]).toBe(minoan);
    expect(fs[2]).toBe(semites);
    expect(snapshotAt([minoan], byId, at(-3700))).toEqual([]);
    expect(snapshotAt([franks], byId, at(500))).toEqual([franks]);
  });
});

describe('liveLanesKey', () => {
  it('changes only when a lane begins or ends', () => {
    expect(liveLanesKey(lanes, at(-600))).toBe(liveLanesKey(lanes, at(-700)));
    expect(liveLanesKey(lanes, at(-539))).not.toBe(liveLanesKey(lanes, at(-538)));
    expect(liveLanesKey(lanes, at(476))).toBe('greece,rome,italy');
  });
});
