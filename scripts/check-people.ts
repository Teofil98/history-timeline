/*
 * npm run check:people — reports likely unlinked person names in entry and person text (PLAN.md 20.5).
 * Every person must be linked with [[p:id]] on first mention in each section. A report, not a gate.
 */
import { loadCorpus } from './lib/content';
import { LINK_RE, splitSections } from './lib/markdown';

const corpus = loadCorpus();

// Known names → person ids. Names under 4 letters are too ambiguous to scan for.
const names = new Map<string, Set<string>>();
for (const p of corpus.people) {
  const d = p.data;
  for (const n of [d.name, d.displayName, ...(d.altNames ?? [])]) {
    if (!n || n.length < 4) continue;
    names.set(n, (names.get(n) ?? new Set()).add(d.id));
  }
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const known = [...names.keys()].sort((a, b) => b.length - a.length);

// Roman names that are not in the index yet: a praenomen followed by capitalized name parts.
const PRAENOMINA =
  'Appius|Aulus|Decimus|Gaius|Gnaeus|Kaeso|Lucius|Mamercus|Manius|Marcus|Numerius|Publius|Quintus|Servius|Sextus|Spurius|Tiberius|Titus';
const ROMAN_NAME = new RegExp(`\\b(?:${PRAENOMINA})(?:\\s+[A-Z][a-z]+){1,3}`, 'g');

let reports = 0;
const sources = [
  ...corpus.entries.map((e) => ({ file: e.file, body: e.body ?? '', self: e.data.person })),
  ...corpus.people.filter((p) => p.body).map((p) => ({ file: p.file, body: p.body ?? '', self: p.data.id })),
];
for (const src of sources) {
  const found: string[] = [];
  for (const sec of splitSections(src.body)) {
    const linkedIds = new Set(
      [...sec.markdown.matchAll(LINK_RE)].filter((m) => m[1] === 'p').map((m) => m[2]!),
    );
    // Titles of works are italic (*Life of Romulus*, Corneille's *Horace*): not mentions of people.
    const plain = sec.markdown.replace(LINK_RE, ' ').replace(/(?<!\*)\*[^*\n]+\*(?!\*)/g, ' ');
    const label = sec.title || '(intro)';
    // A person's own card or entry need not link to itself; report each person once per section.
    const done = new Set<string>(src.self ? [src.self] : []);
    for (const n of known) {
      const ids = [...names.get(n)!];
      if (ids.some((id) => linkedIds.has(id) || done.has(id))) continue;
      if (new RegExp(`\\b${escape(n)}\\b`).test(plain)) {
        found.push(`  [${label}] "${n}" is not linked (→ ${ids.join(' or ')})`);
        ids.forEach((id) => done.add(id));
      }
    }
    for (const m of plain.matchAll(ROMAN_NAME)) {
      if (!names.has(m[0]))
        found.push(`  [${label}] "${m[0]}" looks like a person with no record yet`);
    }
  }
  if (found.length) {
    reports += found.length;
    console.log(src.file);
    console.log([...new Set(found)].join('\n'));
  }
}
console.log(reports ? `\n${reports} possible unlinked name(s).` : 'No unlinked names found.');
