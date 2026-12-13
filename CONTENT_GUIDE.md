# Content guide

How to write and add content. This is a short version of `PLAN.md` §10–12 and §20. Where the two differ, `PLAN.md` wins.

After any change, run `npm run validate`. It fails on errors and lists warnings. `npm start` refuses to build content that has errors.

## Where things go

| What | Where | Format |
|---|---|---|
| Lanes and lane groups | `content/lanes.yaml` | YAML |
| Topic tags | `content/tags.yaml` | YAML (controlled list) |
| Person roles | `content/roles.yaml` | YAML (controlled list) |
| Offices (consul, censor…) | `content/offices/<lane>.yaml` | YAML |
| Entries (rulers, wars, battles, eras…) | `content/entries/<lane>/<name>.md` | Markdown + YAML frontmatter |
| People, Tier A/B/C | `content/people/<lane>/<name>.md` | Markdown + YAML frontmatter |
| People, Tier D | `content/people/<lane>/index-<group>.yaml` | YAML, `records:` list |
| Non-fiction (books, documentaries, videos) | `content/references/{books,documentaries,videos}/<id>.yaml` | YAML |
| Fiction (novels, films and TV, games) | `content/fiction/{novels,films,games}/<id>.yaml` | YAML |
| Map markers | `content/markers/<group>.yaml` | YAML list |
| Places (gazetteer for place links) | `content/places/<group>.yaml` | YAML list |
| Stories | `content/stories/<id>.yaml` | YAML |
| Territory keyframes | `geo/keyframes/<lane>/<year>.geojson` | GeoJSON |

The JSON Schemas in `schemas/` define every field.

## Ids

Lowercase kebab-case, unique within their catalog:
- **entries:** `<lane>-<name>`, e.g. `rome-trajan`, `rome-battle-cannae`;
- **people:** `<lane>-p-<name>`, e.g. `rome-p-agrippa`. Disambiguate repeated Roman names, e.g. `rome-p-scipio-africanus` and `rome-p-scipio-aemilianus`;
- **references and fiction:** author and short title, e.g. `cornell-beginnings-of-rome`;
- **markers:** `<type>-<name>[-<year>]`, e.g. `battle-cannae-216bc`.

An id never changes once it is in use. Promoting a person from Tier D to C, B or A keeps the id.

## Years

Signed integers with **no year 0**: `-753` is 753 BC, `117` is AD 117. Dates are objects:

```yaml
start: { year: -27, month: 1, day: 16 }
end:   { year: 117, month: 8, approx: true }      # renders "c. August AD 117"
start: { year: -753, dating: traditional }        # renders "753 BC (traditional date)"
```

Prehistory uses BC too ("c. 10,000 BC").

## Completeness: always mark what is not finished

Every entry, person, lane and office has `completeness`:

| Value | Meaning | Body |
|---|---|---|
| `planned` | Belongs here, not written yet | **None.** Title, dates and lane only. The timeline shows a dashed bar. |
| `brief` | Short world-frame entry | `## Overview` + a few bullets, 150–400 words |
| `partial` | Some sections in depth, others short | All required headings |
| `full` | Meets the Rome-level spec | All required headings, length targets, reference coverage |

Use `completenessNote` to say what is missing ("Economy section still short").

## Required sections

Headings are `## ` level, spelled exactly as below. They are enforced for `partial` and `full` entries. If nothing is known, write "Little is known." and the reason; never leave a heading out.

- **Ruler:** Overview · Background and rise to power · Reign and domestic politics · Wars and foreign policy · Economy, finance and coinage · Law and administration · Building and culture · Religion · Family and succession · Death · Legacy and historiography · Sources and reliability
- **War:** Overview · Causes · Belligerents and leaders · Course of the war · Economy of the war · Outcome and treaty · Consequences · Sources and reliability
- **Battle:** Overview · Context · Forces · The battle · Aftermath · Sources and reliability. **Siege:** the same, with "The siege".
- **Period / dynasty / lane overview:** Overview · Political developments · Society and economy · Culture and religion · Key figures · End of the period · Sources and reliability
- **Tier B person:** Overview · Life and career · Role in events · Offices held · Death · Legacy · Sources and reliability

Length targets are in `PLAN.md` §11.3.

## Writing

- Accuracy first. Write for an intelligent general reader, follow the scholarly consensus, and lay out the positions where scholars disagree.
- Keep evidence apart from tradition. Use "according to tradition…" and "Livy reports…", and set `confidence: legendary` or `low` for the regal period and the early Republic.
- Name sources where it matters, and flag unreliable ones (e.g. the *Historia Augusta*).
- Give numbers (legions, taxes, coin weights and fineness, populations) with their source and uncertainty.
- **Economics is a first-class topic** for every ruler: taxation, coinage, spending, land, trade, crises.
- Write everything in your own words. Short attributed quotations from ancient sources are fine.
- No placeholder text: the validator rejects TODO, TBD, FIXME, XXX and lorem ipsum.

## Linking people and entries

```markdown
[[p:rome-p-agrippa]]                  → "Agrippa" (the person's displayName)
[[p:rome-p-scipio-africanus|Scipio]]  → custom text
[[e:rome-battle-actium|Actium]]       → a link to another entry
[[l:palatine|Palatine]]               → a place: tooltip, and a click shows it on the map
[[t:interrex]]                        → a glossary term (tooltip)
```

- Link **places** (hills, towns, rivers, regions) on first mention in each section, like people. Each place in `content/places/` has a kind, a location (Pleiades coordinates where possible; leave `location` out if the site is unknown) and a one- or two-sentence description.

- Link **every person on first mention in each section**. `npm run check:people` lists names that look unlinked.
- When an entry names someone new, add them in the same commit: at least a Tier C card (50–250 words), or a Tier D record with a 1–3 sentence `summary` wherever anything is known about them.
- Office holdings go on the person record (`offices:`), never in the office file.

## People tiers

| Tier | Who | What to write | Where |
|---|---|---|---|
| A | Rulers and the biggest figures | A full entry in `content/entries/`; the person record has `entry:` pointing to it | `people/<lane>/<name>.md` (frontmatter only) + the entry |
| B | Important non-rulers | 400–1,500 words with the Tier B sections | `people/<lane>/<name>.md` |
| C | Everyone named in the text | A 50–250 word card | `people/<lane>/<name>.md` |
| D | Office-holders from lists, other attested names | Data plus a 1–3 sentence `summary` where anything is known | `people/<lane>/index-*.yaml` |

## References and Fiction

Two separate catalogs that never mix. Use `references:` for non-fiction and `fiction:` for fiction. The validator fails the build if an item is in the wrong list.

```yaml
references:
  - { ref: livy-history-of-rome, passage: "Book 1.3–1.16" }   # ancient sources always need the passage
  - { ref: cornell-beginnings-of-rome }
fiction:
  - { ref: graves-i-claudius, note: "Narrated by Claudius" }
```

Hard rules (PLAN.md §12.3):
- **Never invent a work.** Check that it exists and check its key facts (author, title, year, publisher/broadcaster/developer) against an official page, Open Library, WorldCat, IMDb/TMDB or MobyGames. Record how in `verified: { date, method }`. If you can't verify it, leave it out.
- English only (originals, or published English translations, dubs or subtitles).
- Link only to legal, official pages. Never host covers, posters or thumbnails.
- Every fiction item needs `accuracy`, an `accuracyNote` and a `content` block with its official rating and `pornographic: false`. Pornographic works are excluded; mainstream mature works are fine.

`npm run check:references` reports coverage gaps against the targets in `PLAN.md` §12.4, and suggests catalog items whose `periodCovered` overlaps an entry. Attach a suggestion only if the item really covers the entry.

## Stories and subchapters

A story (`content/stories/<lane>.yaml`) is a list of chapters, each an entry. A chapter can have **subchapters**: the episodes of a reign or an event (a war, a famous story, a death). Story playback stops at each one when "Play stops at parts of chapters" is on.

```yaml
  - entry: rome-romulus
    subchapters:
      - title: "The Sabine women"
        section: reign-and-domestic-politics   # id of a "## " heading of the chapter's entry
        find: "The Sabine women."              # start of the paragraph or list item to highlight, as displayed
        place: circus-maximus                  # optional: content/places id to fly to and pin
        text: "One or two sentences of original prose for the story window."
      - title: "The disappearance of Romulus"
        date: { year: -716, month: 7, day: 7, dating: traditional }
        section: death
        text: "…"
```

- **Dates:** give `date` only when the entry (and its sources) gives one; never invent a year to space episodes out. Without a date, playback stops without moving time, and the window says "Date not recorded" (or shows `when`, a short label such as "Legend, before the founding"). Dated subchapters must lie inside the entry's span and be in time order.
- `section` and `find` must match the entry; the validator checks both. Write `find` as the reader sees it: link labels, no `**`.
- `text` repeats only what the entry says.

## Commands

| Command | What it does |
|---|---|
| `npm run validate` | Schema and integrity checks (fails on errors) |
| `npm run check:references` | Reference and fiction coverage report |
| `npm run check:people` | Report of unlinked names |
| `npm run build:content` | Rebuild `public/data/` |
| `npm start` | Rebuild what changed, serve, open the browser |
