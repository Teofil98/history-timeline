import { describe, expect, it } from 'vitest';
import {
  capitalAt,
  realmForFeature,
  relationsCovered,
  relationsOf,
  type Realm,
  type Relation,
} from '../src/data/realms';
import { toAstro } from '../src/util/years';

const R = (id: string, start: number, end?: number, extra: Partial<Realm> = {}): Realm => ({
  id,
  name: id[0]!.toUpperCase() + id.slice(1),
  kind: 'kingdom',
  start: { year: start },
  ...(end !== undefined ? { end: { year: end } } : {}),
  summary: 'test realm',
  ...extra,
});
const rel = (
  id: string,
  type: Relation['type'],
  parties: string[],
  start: number,
  end: number,
): Relation => ({
  id,
  type,
  parties,
  start: { year: start },
  end: { year: end },
  title: id,
  summary: 'test relation',
  confidence: 'medium',
  references: [{ ref: 'x' }],
});
const at = (year: number) => toAstro(year) + 0.5;

const realms = [
  R('ur', -2900, -2113, { lane: 'mesopotamia', mapNames: ['Ur'] }),
  R('ur-iii', -2112, -2004, {
    lane: 'mesopotamia',
    mapNames: ['Ur'],
    capitals: [{ marker: 'city-ur', start: -2112 }],
  }),
  R('mari', -2900, -1761, { lane: 'mesopotamia' }),
  R('lagash', -2500, -2100),
  R('umma', -2500, -2100),
  R('sumer', -2900, -2350, { kind: 'group', members: ['lagash', 'umma'] }),
  R('elam', -2600, -640, { lane: 'mesopotamia', mapNames: ['Elam'] }),
  R('elam-snapshot', -2600, -640, { lane: 'persia', mapNames: ['Elam'] }),
];

describe('realmForFeature', () => {
  it('uses the feature’s own realm first', () => {
    expect(realmForFeature(realms, { realm: 'mari', name: 'Ur' }, at(-2050))?.id).toBe('mari');
  });
  it('matches snapshot names by date', () => {
    expect(realmForFeature(realms, { name: 'Ur' }, at(-2500))?.id).toBe('ur');
    expect(realmForFeature(realms, { name: 'Ur' }, at(-2050))?.id).toBe('ur-iii');
    expect(realmForFeature(realms, { name: 'Ur' }, at(-1900))).toBeNull();
  });
  it('prefers a realm of the feature’s lane', () => {
    expect(realmForFeature(realms, { name: 'Elam', lane: 'persia' }, at(-1000))?.id).toBe(
      'elam-snapshot',
    );
    expect(realmForFeature(realms, { name: 'Elam', lane: 'mesopotamia' }, at(-1000))?.id).toBe(
      'elam',
    );
  });
  it('returns null for unknown names', () => {
    expect(realmForFeature(realms, { name: 'Semites' }, at(-2000))).toBeNull();
  });
});

describe('relationsOf', () => {
  const relations = [
    rel('ur-mari-marriage', 'marriage', ['ur-iii', 'mari'], -2090, -2030),
    rel('ur-rules-elam', 'subject', ['ur-iii', 'elam'], -2090, -2030),
    rel('lagash-umma-war', 'war', ['lagash', 'umma'], -2450, -2420),
    rel('lagash-uruk-treaty', 'treaty', ['lagash', 'uruk'], -2400, -2400),
  ];
  it('groups an overlord’s and a subject’s side differently', () => {
    const ur = relationsOf(relations, realms[1]!, at(-2050));
    expect(ur.map((l) => [l.group, l.others])).toEqual([
      ['Subjects', ['elam']],
      ['Marriages', ['mari']],
    ]);
    const elam = relationsOf(relations, realms[6]!, at(-2050));
    expect(elam.map((l) => [l.group, l.others, l.active])).toEqual([
      ['Overlord', ['ur-iii'], true],
    ]);
  });
  it('keeps relations that ended recently, marked inactive, and drops older ones', () => {
    expect(relationsOf(relations, realms[2]!, at(-2010)).map((l) => l.active)).toEqual([false]);
    expect(relationsOf(relations, realms[2]!, at(-1990))).toEqual([]);
  });
  it('treats an end year as lasting to the end of that year', () => {
    expect(relationsOf(relations, realms[2]!, at(-2030))[0]!.active).toBe(true);
    expect(relationsOf(relations, realms[2]!, at(-2029))[0]!.active).toBe(false);
  });
  it('shows a group’s members’ relations, including wars among them', () => {
    const sumer = relationsOf(relations, realms[5]!, at(-2430));
    expect(sumer.map((l) => [l.group, l.others])).toEqual([['Wars', ['lagash', 'umma']]]);
    const later = relationsOf(relations, realms[5]!, at(-2400));
    expect(later.map((l) => [l.group, l.others, l.active])).toEqual([
      ['Wars', ['lagash', 'umma'], false],
      ['Treaties', ['uruk'], true],
    ]);
  });
  it('reads a war of more than two parties as the first against all the others', () => {
    const war = [rel('ur-war', 'war', ['ur-iii', 'mari', 'elam'], -2050, -2050)];
    const first = relationsOf(war, realms[1]!, at(-2050))[0]!;
    expect([first.others, first.with]).toEqual([['mari', 'elam'], []]);
    const other = relationsOf(war, realms[6]!, at(-2050))[0]!;
    expect([other.others, other.with]).toEqual([['ur-iii'], ['mari']]);
  });
});

describe('relationsCovered and capitalAt', () => {
  const covers = [{ lane: 'mesopotamia', from: -4400, to: -2000 }];
  it('knows which lane-years have relations written', () => {
    expect(relationsCovered(covers, 'mesopotamia', at(-2000))).toBe(true);
    expect(relationsCovered(covers, 'mesopotamia', at(-1999))).toBe(false);
    expect(relationsCovered(covers, 'rome', at(-2000))).toBe(false);
    expect(relationsCovered(covers, undefined, at(-2000))).toBe(false);
  });
  it('finds the capital in force', () => {
    expect(capitalAt(realms[1]!, at(-2050))).toBe('city-ur');
    expect(capitalAt(realms[1]!, at(-2113))).toBeUndefined();
  });
});
