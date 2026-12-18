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
| Realms (states, leagues, peoples, cultures) | `content/realms/<lane>.yaml` | YAML list |
| Relations between realms | `content/relations/<lane>.yaml` | YAML (`covers:` + `relations:`) |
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

### Lanes: depth by period, not one label

A lane is not marked with a single `completeness`. It lists the year ranges written at each depth in `depth` (`content/lanes.yaml`); every part of its span not listed is planned:

```yaml
depth: [{ from: -4000, to: -2350, level: full }, { from: -2350, to: -2000, level: brief }]
```

- The timeline is written in **time slices** (`slices:` at the top of `content/lanes.yaml`). Each slice gets a brief pass over every lane, then a full-depth pass when the owner asks for it. A lane can be full for one slice and brief or planned for the next.
- **Update the ranges at the end of every pass**: raise a range to `full` only when every entry inside it is full. The validator warns when an entry lying wholly inside a range is below that range's level (overviews are exempt).
- The overall lane status, the Coverage view (key C: lanes × slices) and the story book's depth badges are all derived from these ranges.

## Required sections

Headings are `## ` level, spelled exactly as below. They are enforced for `partial` and `full` entries. If nothing is known, write "Little is known." and the reason; never leave a heading out.

- **Ruler:** Overview · Background and rise to power · Reign and domestic politics · Wars and foreign policy · Economy, finance and coinage · Law and administration · Building and culture · Religion · Family and succession · Death · Legacy and historiography · Sources and reliability
- **War:** Overview · Causes · Belligerents and leaders · Course of the war · Economy of the war · Outcome and treaty · Consequences · Sources and reliability
- **Battle:** Overview · Context · Forces · The battle · Aftermath · Sources and reliability. **Siege:** the same, with "The siege".
- **Period / dynasty / lane overview:** Overview · Political developments · Society and economy · Culture and religion · Key figures · End of the period · Sources and reliability
- **Tier B person:** Overview · Life and career · Role in events · Offices held · Death · Legacy · Sources and reliability

Prehistory (lane `prehistory`; no rulers or written sources):

- **Human species** (`species`): Overview · Discovery · Anatomy · Time and range · Way of life · Relations to other humans · Sources and reliability
- **Archaeological culture** (`culture`): Overview · Time and place · The evidence · Way of life and economy · Technology · Art and belief · End and legacy · Sources and reliability
- **Archaeological site** (`site`): Overview · Discovery and excavation · The finds · Dating · Interpretation · Sources and reliability
- **Prehistoric period / lane overview** (`period`, `overview` in the prehistory lane): Overview · Climate and environment · Humans and their world · Way of life and economy · Technology · Art and belief · Key sites · End of the period · Sources and reliability
- Events and concepts (`event`, `concept`: a migration, a technology, domestication) start with Overview, use headings that suit the subject and end with Sources and reliability.

Prehistoric dates: BC throughout ("c. 45,000 BC", "c. 3.3 million BC"). Convert "years ago"/"ka" from the literature to BC (subtract about 2,000 years only where it matters: 12,000 years ago ≈ 10,000 BC; at 300,000 years the difference is lost in the error). Radiocarbon dates are always calibrated ("cal BC"); say so once in Sources and reliability. Give the dating method and error where it matters ("315,000 ± 34,000 years ago by thermoluminescence").

References for prehistory: research articles (excavation reports, dating studies, genome papers; kind `article`) take the place of ancient sources. Coverage: at least one research article, one scholarly book or review article and one popular book; sites need a research article and a scholarly work.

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

**Dates** are links too, so the reader can see the world at that moment: `[[d:-716]]`, `[[d:-509-09-13]]` or `[[d:-716-07-07|7 July 716 BC]]` (historical year, BC negative; month and day optional; optional text). Clicking one moves the timeline to that date. Link the dates of events in the narrative sections, including dates implied by the text ("in the 37th year of his reign ([[d:-716|716 BC]])"), so that a chapter shows the flow of time; leave dates in "Sources and reliability" and "Legacy and historiography" (dates of writers and scholarship) unlinked. Never add a date the sources do not give.

## People tiers

| Tier | Who | What to write | Where |
|---|---|---|---|
| A | Rulers and the biggest figures | A full entry in `content/entries/`; the person record has `entry:` pointing to it | `people/<lane>/<name>.md` (frontmatter only) + the entry |
| B | Important non-rulers | 400–1,500 words with the Tier B sections | `people/<lane>/<name>.md` |
| C | Everyone named in the text | A 50–250 word card | `people/<lane>/<name>.md` |
| D | Office-holders from lists, other attested names | Data plus a 1–3 sentence `summary` where anything is known | `people/<lane>/index-*.yaml` |

## Realms and relations

Clicking a territory on the map opens its **country window** at the current date (it never moves the time): leaders, standing, capital, relations with other realms and recent battles.

- **Realms** (`content/realms/<lane>.yaml`) are the states, leagues, peoples and archaeological cultures a reader can click: `id`, `name`, `kind` (city-state, kingdom, empire, republic, league, people, group, culture), `start`/`end`, a one- or two-sentence `summary`, and optionally `lane`, `members` (for a `group` such as the city-states of Sumer), `capitals` (marker ids with years), `mapNames` (snapshot polygon NAMEs that stand for the realm while it exists), `leaderOffices` (offices of the lane whose holders lead it, e.g. consuls) and `entry`.
- **Map links.** Keyframe features name their realm with `realm`, and a province, client or ally of another realm with `of` (generators set both). Snapshot polygons are matched by `mapNames` and date.
- **Leaders.** A ruler entry names its realm with `realm:`. A person without a ruler entry lists `reigns: [{ realm, title, start, end }]`.
- **Relations** (`content/relations/<lane>.yaml`): `covers` lists the lanes and years the file records in full (elsewhere the window says relations are not written yet, rather than "none"); each relation has `id`, `type` (war, alliance, subject, treaty, marriage, trade), `parties` (realm ids; for `subject`, overlord first; a war of more than two parties lists one side first and then all its opponents, who fought together), `start`, `end` (for a treaty known only from its making, its own year), `title`, a plain-text `summary`, `confidence` and at least one reference from the catalog, plus optional `entry` and `people`. Never infer a relation the sources do not state; say "probably" in the summary and lower the confidence where scholars disagree.
- The validator checks every id, that parties exist at the time, and warns when a keyframe draws a realm as another's province, client or ally in a covered year with no relation between them.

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

## Commands

| Command | What it does |
|---|---|
| `npm run validate` | Schema and integrity checks (fails on errors) |
| `npm run check:references` | Reference and fiction coverage report |
| `npm run check:people` | Report of unlinked names |
| `npm run check:borders` | Report of suspicious map borders (jumps, anachronistic names, capitals outside their territory); `--lane=`, `--slice=` |
| `npm run check:ui` | Browser checks against a running preview: keyframes, story starts, the timeline following the current time |
| `npm run build:content` | Rebuild `public/data/` |
| `npm start` | Rebuild what changed, serve, open the browser |
