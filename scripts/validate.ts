/* npm run validate — schema + referential integrity checks. Exits 1 on any error. */
import { loadCorpus } from './lib/content';
import { printIssues, validateCorpus } from './lib/validate';

const corpus = loadCorpus();
const result = validateCorpus(corpus);
printIssues(result);
console.log(
  `\n${corpus.entries.length} entries, ${corpus.people.length} people, ${corpus.references.length} references, ` +
    `${corpus.fiction.length} fiction, ${corpus.markers.length} markers, ${corpus.stories.length} stories, ` +
    `${corpus.keyframes.length} keyframes`,
);
console.log(
  result.errors
    ? `✗ ${result.errors} error(s), ${result.warnings} warning(s)`
    : `✓ valid (${result.warnings} warning(s))`,
);
process.exit(result.errors ? 1 : 0);
