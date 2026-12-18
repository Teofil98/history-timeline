import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadCorpus } from '../scripts/lib/content';
import { REQUIRED_SECTIONS, validateCorpus } from '../scripts/lib/validate';
import { createRenderer, splitSections } from '../scripts/lib/markdown';
import { formatDate } from '../src/util/years';

const tmpDirs: string[] = [];
afterEach(() => {
  for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

const rulerBody = REQUIRED_SECTIONS.ruler!.map((h) =>
  h === 'Overview'
    ? `## ${h}\n\nFounded by [[p:test-p-founder|the founder]], according to tradition. See [[e:test-overview]].`
    : `## ${h}\n\nLittle is known, because the sources are late.`,
).join('\n\n');

type Files = Record<string, string>;

function baseFiles(): Files {
  return {
    'content/lanes.yaml': `groups:\n  - { id: g, name: G, order: 1 }\nlanes:\n  - { id: test, name: Test, group: g, color: "#112233", order: 1, start: { year: -753 }, end: { year: 476 }, depth: [{ from: -753, to: -509, level: full }] }\nslices:\n  - { id: s1, name: Kings, start: -753, end: -509 }\n  - { id: s2, name: Rest, start: -509 }\n`,
    'content/tags.yaml': `- { id: politics, label: Politics, description: "x" }\n`,
    'content/roles.yaml': `- { id: ruler, label: Ruler, description: "x" }\n- { id: consul, label: Consul, description: "x" }\n`,
    'content/offices/test.yaml': `lane: test\noffices:\n  - { id: consul, name: Consul, description: "x", completeness: planned }\n`,
    'content/entries/test/overview.md': `---\nid: test-overview\nlane: test\ntype: overview\ntitle: Test\nstart: { year: -753 }\nend: { year: 476 }\nimportance: 5\ntags: [politics]\ncompleteness: planned\nconfidence: high\n---\n`,
    'content/entries/test/founder.md': `---\nid: test-founder\nlane: test\ntype: ruler\ntitle: Founder\nperson: test-p-founder\nparent: test-overview\nstart: { year: -753, dating: traditional }\nend: { year: -716 }\nimportance: 5\ntags: [politics]\nreferences:\n  - { ref: book-a, passage: "1.1" }\nfiction:\n  - { ref: novel-a }\ncompleteness: full\nconfidence: legendary\n---\n${rulerBody}\n`,
    'content/people/test/founder.md': `---\nid: test-p-founder\nlane: test\ntier: A\nentry: test-founder\nimportance: 5\nname: Founder\ngender: male\nroles: [ruler]\ncompleteness: planned\nconfidence: legendary\n---\n`,
    'content/people/test/index-consuls.yaml': `records:\n  - { id: test-p-consul, lane: test, tier: D, importance: 1, name: "Gaius Testius", gender: male, roles: [consul], offices: [{ office: consul, lane: test, start: -500 }], summary: "Consul in the early Republic.", confidence: medium }\n`,
    'content/references/books/a.yaml': `id: book-a\nkind: book\ncategory: ancient\ntitle: A\nauthors: [Livy]\nyear: -27\nnote: "A real ancient source."\nverified: { date: "2026-12-12", method: "test" }\nlanguage: en\n`,
    'content/fiction/novels/a.yaml': `id: novel-a\nkind: novel\ntitle: N\nyear: 1990\nauthors: [Someone]\naccuracy: mixed\naccuracyNote: "Real setting, invented hero."\ncontent: { pornographic: false, checkedWith: "publisher page" }\nnote: "A novel for testing."\nverified: { date: "2026-12-12", method: "test" }\nlanguage: en\n`,
    'content/markers/m.yaml': `- { id: city-x, type: city, title: X, location: { lon: 12.5, lat: 41.9, confidence: high }, source: "test", tags: [politics] }\n`,
    'content/stories/test.yaml': `id: test\ntitle: T\nlane: test\nchapters:\n  - entry: test-overview\n  - entry: test-founder\n`,
  };
}

function run(files: Files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ht-validate-'));
  tmpDirs.push(dir);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  const corpus = loadCorpus(path.join(dir, 'content'), path.join(dir, 'geo'));
  return validateCorpus(corpus, { root: dir });
}

const errorsOf = (files: Files) =>
  run(files)
    .issues.filter((i) => i.level === 'error')
    .map((i) => i.message);

describe('validateCorpus', () => {
  it('accepts valid content', () => {
    expect(errorsOf(baseFiles())).toEqual([]);
  });

  it('rejects fiction listed under references', () => {
    const f = baseFiles();
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      '{ ref: book-a, passage: "1.1" }',
      '{ ref: novel-a }',
    );
    expect(errorsOf(f).join('\n')).toMatch(/"novel-a" is a FICTION item/);
  });

  it('rejects a reference listed under fiction', () => {
    const f = baseFiles();
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      '- { ref: novel-a }',
      '- { ref: book-a }',
    );
    expect(errorsOf(f).join('\n')).toMatch(/"book-a" is a REFERENCE item/);
  });

  it('rejects pornographic fiction', () => {
    const f = baseFiles();
    f['content/fiction/novels/a.yaml'] = f['content/fiction/novels/a.yaml']!.replace(
      'pornographic: false',
      'pornographic: true',
    );
    expect(errorsOf(f).length).toBeGreaterThan(0);
  });

  it('rejects unresolved person and entry links', () => {
    const f = baseFiles();
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      '[[p:test-p-founder|the founder]]',
      '[[p:nobody]] and [[e:nothing]]',
    );
    const errs = errorsOf(f).join('\n');
    expect(errs).toMatch(/\[\[p:nobody\]\] does not resolve/);
    expect(errs).toMatch(/\[\[e:nothing\]\] does not resolve/);
  });

  it('requires every ruler section for full entries', () => {
    const f = baseFiles();
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      '## Religion',
      '## Gods',
    );
    expect(errorsOf(f).join('\n')).toMatch(/Missing required sections: "## Religion"/);
  });

  it('rejects year 0', () => {
    const f = baseFiles();
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      'end: { year: -716 }',
      'end: { year: 0 }',
    );
    expect(errorsOf(f).length).toBeGreaterThan(0);
  });

  it('rejects start after end', () => {
    const f = baseFiles();
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      'end: { year: -716 }',
      'end: { year: -800 }',
    );
    expect(errorsOf(f).join('\n')).toMatch(/start is after end/);
  });

  it('rejects unknown tags and roles', () => {
    const f = baseFiles();
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      'tags: [politics]',
      'tags: [astrology]',
    );
    f['content/people/test/founder.md'] = f['content/people/test/founder.md']!.replace(
      'roles: [ruler]',
      'roles: [wizard]',
    );
    const errs = errorsOf(f).join('\n');
    expect(errs).toMatch(/Unknown tag "astrology"/);
    expect(errs).toMatch(/Unknown role "wizard"/);
  });

  it('rejects body text in a planned entry and placeholder text anywhere', () => {
    const f = baseFiles();
    f['content/entries/test/overview.md'] += 'Some text.\n';
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      'Little is known, because',
      'TODO because',
    );
    const errs = errorsOf(f).join('\n');
    expect(errs).toMatch(/completeness is "planned" but the file has body text/);
    expect(errs).toMatch(/Placeholder text found \(TODO\)/);
  });

  it('checks depth ranges and that entries match the depth their lane claims', () => {
    const f = baseFiles();
    const issues = (g: typeof f) =>
      run(g)
        .issues.map((i) => i.message)
        .join('\n');
    f['content/lanes.yaml'] = f['content/lanes.yaml']!.replace(
      'level: full }]',
      'level: full }, { from: -600, to: -500, level: brief }]',
    );
    expect(issues(f)).toMatch(/depth ranges overlap or are out of order at -600/);
    f['content/lanes.yaml'] = f['content/lanes.yaml']!.replace(
      '{ from: -600, to: -500, level: brief }',
      '{ from: -509, to: -400, level: brief }',
    );
    expect(issues(f)).not.toMatch(/overlap/);
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      'completeness: full',
      'completeness: partial',
    );
    expect(issues(f)).toMatch(
      /lane "test" is marked full for -753…-509, but this entry is partial/,
    );
  });

  it('rejects duplicate ids and undefined offices', () => {
    const f = baseFiles();
    f['content/people/test/index-consuls.yaml'] = f[
      'content/people/test/index-consuls.yaml'
    ]!.replace('office: consul', 'office: quaestor');
    f['content/people/test/dup.md'] = f['content/people/test/founder.md']!;
    const errs = errorsOf(f).join('\n');
    expect(errs).toMatch(/Duplicate person id "test-p-founder"/);
    expect(errs).toMatch(/office "quaestor" is not defined/);
  });

  it('rejects broken story chapters and keyframe references', () => {
    const f = baseFiles();
    f['content/stories/test.yaml'] += '  - entry: test-missing\n';
    f['content/entries/test/founder.md'] = f['content/entries/test/founder.md']!.replace(
      'importance: 5',
      'importance: 5\nkeyframe: -509',
    );
    const errs = errorsOf(f).join('\n');
    expect(errs).toMatch(/chapter entry "test-missing" not found/);
    expect(errs).toMatch(/keyframe -509 not found/);
  });
});

describe('markdown', () => {
  const md = createRenderer((kind, id) =>
    kind === 'p' && id === 'rome-p-agrippa' ? 'Agrippa' : undefined,
  );

  it('renders person links with the display name or custom text', () => {
    expect(md.renderInline('[[p:rome-p-agrippa]] won')).toBe(
      '<a href="#person=rome-p-agrippa" class="person-link" data-person="rome-p-agrippa">Agrippa</a> won',
    );
    expect(md.renderInline('[[p:rome-p-agrippa|Marcus Agrippa]]')).toContain('>Marcus Agrippa</a>');
    expect(md.renderInline('[[e:rome-battle-actium|Actium]]')).toContain(
      'data-entry="rome-battle-actium"',
    );
  });

  it('renders date links with data-date and a formatted label', () => {
    const md2 = createRenderer(() => undefined, formatDate);
    const html = md2.renderInline('on [[d:-716-07-07]] and [[d:-509|that year]]');
    expect(html).toContain('class="date-link" data-date="-716/7/7">7 July 716 BC</a>');
    expect(html).toContain('href="#year=-509" class="date-link" data-date="-509">that year</a>');
  });

  it('keeps links with custom text whole inside table cells', () => {
    const html = md.render(
      '| King | Reign |\n|---|---|\n| [[p:rome-p-agrippa|Marcus Agrippa]] | [[d:-27|27 BC]] |\n',
    );
    expect(html).toContain(
      '<td><a href="#person=rome-p-agrippa" class="person-link" data-person="rome-p-agrippa">Marcus Agrippa</a></td>',
    );
    expect(html).toContain('>27 BC</a></td>');
  });

  it('escapes raw HTML', () => {
    expect(md.render('<script>alert(1)</script>')).not.toContain('<script>');
  });

  it('splits bodies into sections', () => {
    const s = splitSections('Intro text\n\n## Overview\n\nA\n\n## Death and legacy\n\nB\n');
    expect(s.map((x) => [x.id, x.title, x.markdown])).toEqual([
      ['intro', '', 'Intro text'],
      ['overview', 'Overview', 'A'],
      ['death-and-legacy', 'Death and legacy', 'B'],
    ]);
  });
});
