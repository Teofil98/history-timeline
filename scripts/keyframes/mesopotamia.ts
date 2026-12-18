/*
 * Builds the hand-made territory keyframes of the Mesopotamia lane, c. 4400–2000 BC
 * (geo/keyframes/mesopotamia/<year>.geojson). Run: npx tsx scripts/keyframes/mesopotamia.ts
 *
 * Why: the historical-basemaps snapshots show a state "Ur" covering all Mesopotamia from 4000 BC and
 * put "Elam" in Fars without Susa. These keyframes replace them for the lane until 2000 BC.
 *
 * Method: each territory is drawn around the sites that attest it (coordinates as in content/places
 * and content/markers, from Pleiades), either as an outline of the alluvial plain or as a buffer of
 * some kilometres around a group of sites or along a river, and clipped to the modern coastline. The
 * lines are schematic: ancient states had no surveyed borders, and the Gulf coast and river courses
 * of the third millennium differed from today's. Dates follow the Middle Chronology, as the entries do.
 */
import fs from 'node:fs';
import path from 'node:path';
import { feature } from 'topojson-client';
import polygonClipping, { type MultiPolygon as PCMulti, type Polygon as PCPoly, type Ring } from 'polygon-clipping';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { GEO } from '../lib/paths';

type LL = [number, number];

// ---------- sites (lon, lat) ----------
const S = {
  nippur: [45.231, 32.127], isin: [45.269, 31.885], adab: [45.623, 31.951], shuruppak: [45.511, 31.777],
  umma: [45.887, 31.668], girsu: [46.178, 31.56], lagash: [46.41, 31.419], nigin: [46.495, 31.377],
  uruk: [45.639, 31.323], larsa: [45.852, 31.283], badtibira: [46.004, 31.383], ur: [46.105, 30.961],
  eridu: [45.992, 30.818], kish: [44.593, 32.546], sippar: [44.254, 33.06], eshnunna: [44.728, 33.484],
  tutub: [44.556, 33.356], mari: [40.889, 34.55], terqa: [40.568, 34.922], brak: [41.059, 36.667],
  leilan: [41.507, 36.957], hamoukar: [41.957, 36.812], assur: [43.261, 35.456], nineveh: [43.16, 36.361],
  gasur: [44.26, 35.37], susa: [48.254, 32.19], chogamish: [48.556, 32.224], anshan: [52.41, 30.003],
  sialk: [51.404, 33.969], yahya: [56.867, 28.331], shahrisokhta: [61.327, 30.596], godin: [48.069, 34.519],
  beydar: [40.587, 36.738],
  habuba: [38.061, 36.15], aruda: [38.099, 36.235], sheikhhassan: [38.217, 35.989], hacinebi: [37.976, 37.06],
} satisfies Record<string, LL>;

// ---------- geometry helpers (lon/lat, with distances in km) ----------
const KM = 111.32;

function circle([lon, lat]: LL, km: number, n = 24): LL[] {
  const out: LL[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    out.push([lon + (km * Math.cos(a)) / (KM * Math.cos((lat * Math.PI) / 180)), lat + (km * Math.sin(a)) / KM]);
  }
  return out;
}

function hull(pts: LL[]): LL[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: LL, a: LL, b: LL) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: LL[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: LL[] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

const closed = (r: LL[]): Ring => [...r, r[0]!] as Ring;
const poly = (ring: LL[]): PCMulti => [[closed(ring)]];
/** The area within `km` of a group of sites (a buffered convex hull). */
const around = (pts: LL[], km: number): PCMulti => poly(hull(pts.flatMap((p) => circle(p, km))));
/** A strip `km` wide on each side of a line of sites (a river valley). */
const along = (pts: LL[], km: number): PCMulti => union(...pts.slice(1).map((p, i) => around([pts[i]!, p], km)));
const union = (...ms: PCMulti[]): PCMulti => polygonClipping.union(...(ms as [PCMulti, ...PCMulti[]]));
const minus = (a: PCMulti, ...b: PCMulti[]): PCMulti => polygonClipping.difference(a, ...b);

// The modern land, around the region, to clip the outlines to the coast.
const landTopo = JSON.parse(fs.readFileSync(path.join(GEO, 'base', 'land-10m.topo.json'), 'utf8')) as Topology;
const landFc = feature(landTopo, Object.values(landTopo.objects)[0] as GeometryCollection) as unknown as {
  features: Feature<Polygon | MultiPolygon>[];
};
const box = poly([[30, 20], [65, 20], [65, 42], [30, 42]]);
const land: PCMulti = (() => {
  const parts: PCPoly[] = [];
  for (const f of landFc.features) {
    const g = f.geometry;
    if (!g) continue;
    for (const p of (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as PCPoly[]) {
      const c = polygonClipping.intersection([p], box);
      parts.push(...(c as PCPoly[]));
    }
  }
  return parts as PCMulti;
})();
const onLand = (m: PCMulti): PCMulti => polygonClipping.intersection(m, land);

// ---------- the regions ----------

/** The southern alluvium, from Nippur and Abu Salabikh to Ur and Eridu, with Lagash towards the marshes. */
const SUMER = poly([
  [44.85, 31.95], [44.85, 32.35], [45.35, 32.4], [45.75, 32.25], [46.15, 32.0], [46.55, 31.75], [46.85, 31.45],
  [46.95, 31.1], [46.7, 30.75], [46.3, 30.55], [45.9, 30.6], [45.55, 30.95], [45.2, 31.3], [44.95, 31.7],
]);
/** The northern alluvium (Kish, Sippar, Borsippa, Marad) with the lower Diyala (Eshnunna, Tutub). */
const NORTH = poly([
  [43.75, 33.4], [44.3, 33.55], [44.55, 33.75], [45.05, 33.8], [45.3, 33.5], [45.55, 33.05], [45.8, 32.6],
  [45.75, 32.25], [45.35, 32.4], [44.85, 32.35], [44.85, 31.95], [44.45, 32.1], [44.15, 32.35], [43.95, 32.75],
  [43.75, 33.1],
]);
const ALLUVIUM = union(SUMER, NORTH);
/** The lower Diyala valley alone. */
const DIYALA = around([S.eshnunna, S.tutub, [44.95, 33.7]], 18);
/** The Susiana plain: Susa, Chogha Mish, the Dezful area. */
const SUSIANA = poly([[47.85, 32.55], [48.45, 32.65], [48.95, 32.4], [49.1, 32.0], [48.85, 31.6], [48.3, 31.55], [47.85, 31.85], [47.7, 32.2]]);
/** The Kur river basin in Fars around Anshan (Tal-i Malyan). */
const ANSHAN = around([S.anshan, [52.89, 29.93], [52.75, 30.25]], 28);
/** Mari's stretch of the middle Euphrates, from Terqa to below Mari. */
const MARI = along([[40.4, 35.1], S.terqa, S.mari, [41.15, 34.38]], 14);
/** Nagar's kingdom in the Khabur plains (Tell Brak, Tell Beydar/Nabada, Tell Leilan, Hamoukar). */
const NAGAR = around([S.brak, S.beydar, S.leilan, S.hamoukar, [40.75, 36.8]], 18);
/** The Tigris north of the alluvium: Assur, Gasur (Nuzi) and Nineveh. */
const UPPER_TIGRIS = union(along([[44.2, 33.9], [43.85, 34.6], S.assur, S.nineveh], 22), around([S.gasur], 22));
/** The Ur III periphery east of the Tigris, from the Diyala up to Assur and Urbilum (Erbil). */
const UR3_PERIPHERY = poly([
  [44.95, 33.85], [45.55, 34.25], [45.45, 34.95], [44.75, 35.7], [44.25, 36.45], [43.6, 36.05], [43.1, 35.55],
  [43.25, 35.2], [43.95, 34.55], [44.45, 34.05],
]);
const LAGASH_STATE = around([S.girsu, S.lagash, S.nigin, [46.6, 31.2]], 16);
const UR_RUMP = around([S.ur, S.eridu, S.uruk, S.larsa], 14);
const ISIN_CORE = around([S.isin, S.nippur], 18);
const ISIN_2004 = around([S.isin, S.nippur, S.adab, S.shuruppak], 18);

// ---------- sources ----------
const SRC = {
  method:
    'Outline drawn by this project around the sites named, from the site coordinates in the gazetteer (Pleiades), and clipped to the modern coastline; schematic, not a surveyed border',
  potts: 'D. T. Potts, The Archaeology of Elam (1999)',
  alvarez: 'J. Álvarez-Mon, G. P. Basello and Y. Wicks (eds), The Elamite World (2018)',
  algaze: 'G. Algaze, The Uruk World System (1993)',
  algaze89: 'G. Algaze, "The Uruk Expansion: Cross-cultural Exchange in Early Mesopotamian Civilization", Current Anthropology 30 (1989)',
  stein99: 'G. Stein, "Material Culture and Social Identity: The Evidence for a 4th Millennium BC Mesopotamian Uruk Colony at Hacinebi, Turkey", Paléorient 25 (1999)',
  stein: 'G. Stein, Rethinking World-Systems: Diasporas, Colonies, and Interaction in Uruk Mesopotamia (1999)',
  matthews: 'R. J. Matthews, Cities, Seals and Writing: Archaic Seal Impressions from Jemdet Nasr and Ur (1993)',
  postgate: 'J. N. Postgate, Early Mesopotamia (1992), ch. 1 ("The land and the life") and ch. 2 ("The political framework")',
  adams: 'R. McC. Adams, Heartland of Cities (1981) (settlement surveys of the alluvium)',
  pollock: 'S. Pollock, Ancient Mesopotamia (1999)',
  lk78: 'C. C. Lamberg-Karlovsky, "The Proto-Elamites on the Iranian Plateau", Antiquity 52 (1978)',
  petrie: 'C. A. Petrie (ed.), Ancient Iran and Its Neighbours (2013)',
  arcane: 'W. Sallaberger and I. Schrakamp (eds), History & Philology (ARCANE III, 2015)',
  rime1: 'D. Frayne, RIME 1: Presargonic Period (2008)',
  rime2: 'D. Frayne, RIME 2: Sargonic and Gutian Periods (1993)',
  rime31: 'D. O. Edzard, RIME 3/1: Gudea and His Dynasty (1997)',
  rime32: 'D. Frayne, RIME 3/2: Ur III Period (1997)',
  archibiga: 'A. Archi and M. G. Biga, "A Victory over Mari and the Fall of Ebla", JCS 55 (2003)',
  vdm: 'M. Van De Mieroop, A History of the Ancient Near East (2004)',
  st13: 'P. Steinkeller, "Puzur-Inšušinak at Susa: A Pivotal Episode of Early Elamite History Reconsidered", in K. De Graef and J. Tavernier (eds), Susa and Elam (2013)',
  st07: 'P. Steinkeller, "New Light on Šimaški and Its Rulers", ZA 97 (2007)',
  st87: 'P. Steinkeller, "The Administrative and Economic Organization of the Ur III State: The Core and the Periphery", in M. Gibson and R. D. Biggs (eds), The Organization of Power: Aspects of Bureaucracy in the Ancient Near East (SAOC 46, 1987), pp. 19–41; 2nd ed. 1991, open access from ISAC',
};

// ---------- the keyframes ----------
type Status = 'core' | 'province' | 'client' | 'ally' | 'sphere';
interface Def {
  name: string;
  label: string;
  status: Status;
  confidence: 'high' | 'medium' | 'low';
  sources: string[];
  notes: string;
  geom: PCMulti;
}
interface Frame {
  year: number;
  until?: number;
  features: Def[];
}

const susiana = (name: string, label: string, notes: string, status: Status = 'core', extra: string[] = []): Def => ({
  name, label, status, confidence: 'medium', sources: [SRC.potts, SRC.alvarez, ...extra, SRC.method], notes, geom: SUSIANA,
});
const mari = (label: string, notes: string, status: Status = 'core', extra: string[] = []): Def => ({
  name: 'Mari', label, status, confidence: 'low', sources: [SRC.arcane, ...extra, SRC.method], notes, geom: MARI,
});

/** Realm ids (content/realms/mesopotamia.yaml) of the names on the map. */
const REALM_OF_NAME: Record<string, string> = {
  'Ubaid culture': 'ubaid',
  'Uruk culture': 'uruk-culture',
  Susiana: 'susiana',
  'Proto-Elamite': 'proto-elamite',
  Sumer: 'sumer',
  Kish: 'kish',
  Mari: 'mari',
  Nagar: 'nagar',
  Elam: 'elam',
  Akkad: 'akkad',
  Lagash: 'lagash',
  Ur: 'ur-iii',
  Isin: 'isin',
  Eshnunna: 'eshnunna',
};

/**
 * The realm a feature belongs to and, for a realm drawn as another's client, ally or province, its
 * overlord. In 2350 BC 'Sumer' is Lugalzagesi's kingdom of Uruk; Akkad's and Ur's own provinces
 * carry their names and belong to them.
 */
function realmOf(year: number, d: Def): { realm: string; of?: string } {
  const realm = year === -2350 && d.name === 'Sumer' ? 'uruk' : REALM_OF_NAME[d.name];
  if (!realm) throw new Error(`No realm for map name "${d.name}" (${year})`);
  if (d.status === 'core' || d.status === 'sphere') return { realm };
  const power = year >= -2334 && year <= -2154 ? 'akkad' : year >= -2112 && year <= -2004 ? 'ur-iii' : undefined;
  // A province drawn under its own name is its realm's own (Elam's hold on the Diyala in 2110 BC),
  // except Mari, which was governed for the Akkadian kings in 2240 BC.
  if (d.status === 'province' && realm !== 'mari') return { realm };
  return power && power !== realm ? { realm, of: power } : { realm };
}

const FRAMES: Frame[] = [
  {
    year: -4400,
    features: [
      {
        name: 'Ubaid culture', label: 'The late Ubaid culture of the Mesopotamian alluvium (not a state)', status: 'core', confidence: 'low',
        sources: [SRC.adams, SRC.pollock, SRC.postgate, SRC.method],
        notes: 'Farming towns and temple centres such as Eridu, Ur, Tell al-Ubaid and Tell Uqair, sharing one way of life and one style of painted pottery. No state yet: the shading marks a culture, not a government.',
        geom: ALLUVIUM,
      },
      susiana('Susiana', 'The Susiana plain in the late Ubaid period (not a state)', 'Farming villages, with Chogha Mish as the largest centre of the plain until it declined around the time Susa was founded (c. 4200 BC); Susa\'s High Terrace was raised soon after.'),
    ],
  },
  {
    year: -4000,
    features: [
      {
        name: 'Uruk culture', label: 'The Early Uruk culture of the alluvium (not one state)', status: 'core', confidence: 'low',
        sources: [SRC.adams, SRC.algaze, SRC.pollock, SRC.method],
        notes: 'Early Uruk, c. 4000–3700 BC: the plain filled with settlements, densest at first in the north around Nippur, and Uruk began its rise to become the largest of them. They shared the Uruk material culture but were not one state.',
        geom: ALLUVIUM,
      },
      susiana('Susiana', 'Susa and the Susiana plain (Susa I)', 'Susa I, c. 4200–3800 BC: the High Terrace and its cemetery. From about 3800 BC (Susa II) the plain took up the Uruk way of life.'),
    ],
  },
  {
    year: -3700,
    features: [
      {
        name: 'Uruk culture', label: 'The Uruk world: the cities of the alluvium (not one state)', status: 'core', confidence: 'low',
        sources: [SRC.algaze, SRC.algaze89, SRC.adams, SRC.method],
        notes: 'Middle and Late Uruk, c. 3700–3100 BC: by about 3200 BC Uruk covered some 250 hectares, several times more than any other town of the south. Whether the expansion was driven by one city, several, or by refugees and traders is debated (see the Uruk expansion entry).',
        geom: ALLUVIUM,
      },
      susiana('Susiana', 'Susiana in the Uruk world (Susa II)', 'Susa and Chogha Mish used Uruk-style pottery, seals, clay envelopes and numerical tablets. Algaze counts Susiana as a colonised part of the Uruk core; others see a local society that adopted Uruk ways.', 'core', [SRC.algaze]),
      {
        name: 'Uruk culture', label: 'Uruk colonies on the Syrian Euphrates: Habuba Kabira, Jebel Aruda, Tell Sheikh Hassan', status: 'sphere', confidence: 'medium',
        sources: [SRC.algaze, SRC.algaze89, SRC.method],
        notes: 'Settlements built entirely in southern style: Tell Sheikh Hassan, walled, from the Middle Uruk phase; the planned walled town of Habuba Kabira and the hilltop temples of Jebel Aruda only in the Late Uruk phase (Habuba lasted perhaps 120–150 years). All were abandoned around 3100 BC.',
        geom: around([S.habuba, S.aruda, S.sheikhhassan], 12),
      },
      {
        name: 'Uruk culture', label: 'Hacınebi: an Uruk enclave inside a local Anatolian town', status: 'sphere', confidence: 'medium',
        sources: [SRC.stein99, SRC.stein, SRC.method],
        notes: 'From about 3700 BC a small quarter of southerners lived inside a local town, keeping their own pottery, seals and food. Stein sees a trading enclave living by the consent of its hosts, without political control (his "distance-parity" model).',
        geom: around([S.hacinebi], 8),
      },
      {
        name: 'Uruk culture', label: 'Northern towns with Uruk outposts or quarters: Tell Brak and Nineveh', status: 'sphere', confidence: 'low',
        sources: [SRC.algaze, SRC.method],
        notes: 'Large local towns where Late Uruk material appears in quantity; how far southerners settled or ruled there is debated.',
        geom: union(around([S.brak], 12), around([S.nineveh], 12)),
      },
      {
        name: 'Uruk culture', label: 'Godin Tepe: a walled compound with Uruk-style tablets in the Zagros', status: 'sphere', confidence: 'low',
        sources: [SRC.algaze, SRC.potts, SRC.method],
        notes: 'Godin V (Late Uruk): a walled oval compound inside a local settlement in the Kangavar valley, on the main road through the Zagros, with bevelled-rim bowls, southern-style seals and numerical tablets. The excavators saw a station of lowland traders, perhaps from Susa; others a local elite using lowland tools.',
        geom: around([S.godin], 10),
      },
    ],
  },
  {
    year: -3100,
    features: [
      {
        name: 'Sumer', label: 'The cities of the alluvium in the Jemdet Nasr period (independent cities, not one state)', status: 'core', confidence: 'low',
        sources: [SRC.postgate, SRC.adams, SRC.matthews, SRC.method],
        notes: 'Jemdet Nasr period, c. 3100–2900 BC. The colonies in Syria had been abandoned. "City seals" impressed on tablets from Jemdet Nasr and on later ones from Ur combine the signs of several cities, perhaps a league of cities; one view links it to offerings for Inanna of Uruk. How formal it was is unknown.',
        geom: ALLUVIUM,
      },
      {
        name: 'Proto-Elamite', label: 'The proto-Elamite heartland: Susa and Anshan', status: 'core', confidence: 'low',
        sources: [SRC.potts, SRC.alvarez, SRC.lk78, SRC.petrie, SRC.method],
        notes: 'Susa and Anshan (Tal-i Malyan) shared the proto-Elamite script and administration, c. 3100–2900 BC (some date the start to c. 3300 BC). Which of them led, and whether they were one state, is unknown.',
        geom: union(SUSIANA, ANSHAN),
      },
      {
        name: 'Proto-Elamite', label: 'Proto-Elamite tablets on the plateau: Tepe Sialk, Tepe Yahya, Shahr-i Sokhta', status: 'sphere', confidence: 'low',
        sources: [SRC.lk78, SRC.potts, SRC.petrie, SRC.method],
        notes: 'Sites with proto-Elamite tablets and seals far from Susa: outposts on trade routes or local centres that used the script. They were not necessarily ruled from Susa or Anshan.',
        geom: union(around([S.sialk], 20), around([S.yahya], 20), around([S.shahrisokhta], 20)),
      },
    ],
  },
  {
    year: -2900,
    features: [
      {
        name: 'Sumer', label: 'Sumer: the city-states of the southern alluvium (Ur, Uruk, Lagash, Umma, Nippur…)', status: 'core', confidence: 'medium',
        sources: [SRC.arcane, SRC.rime1, SRC.postgate, SRC.method],
        notes: 'Early Dynastic period, c. 2900–2350 BC: a dozen or so independent city-states, each with its own ruler (en, ensi or lugal) and territory of fields and canals. The shading marks a land of many states, not one.',
        geom: SUMER,
      },
      {
        name: 'Kish', label: 'The northern alluvium: Kish and its neighbours, with the Diyala cities', status: 'core', confidence: 'low',
        sources: [SRC.arcane, SRC.rime1, SRC.postgate, SRC.method],
        notes: 'Semitic speakers were many here. Kish became the leading city, and the title "king of Kish" later came to mean overlordship of the north or of the whole land. Eshnunna and Tutub in the Diyala were independent cities. One shading for a land of several states.',
        geom: NORTH,
      },
      susiana('Susiana', 'Susa and the Susiana plain after the proto-Elamite collapse', 'From about 2900 BC Susa followed Mesopotamian fashions in pottery, seals and offerings; the highlands are almost unknown for several centuries.'),
      mari('Mari, a new city on the middle Euphrates', 'Mari was founded around 2900 BC on new ground as a planned city with a flood dyke and a canal to the Euphrates (City I). Its excavator Jean-Claude Margueron reconstructed it as a perfect circle; that is disputed.'),
    ],
  },
  {
    year: -2500,
    features: [
      {
        name: 'Sumer', label: 'Sumer: the city-states of the southern alluvium in the Early Dynastic III period', status: 'core', confidence: 'medium',
        sources: [SRC.arcane, SRC.rime1, SRC.method],
        notes: 'ED IIIb, c. 2500–2350 BC: the time of the First Dynasty of Ur (Mesannepada), of Ur-Nanshe, Eannatum and Enmetena of Lagash and their border war with Umma. Independent city-states, at times under the hegemony of one of them.',
        geom: SUMER,
      },
      {
        name: 'Kish', label: 'The northern alluvium: Kish and its neighbours, with the Diyala cities', status: 'core', confidence: 'low',
        sources: [SRC.arcane, SRC.rime1, SRC.method],
        notes: 'Kish had been the leading city of the north: in the 26th century BC its king Mesilim fixed the border between Lagash and Umma. In this period southern rulers claimed the title "king of Kish" and boasted of victories over it (Eannatum of Lagash, Enshakushana of Uruk). Several states under one shading.',
        geom: NORTH,
      },
      susiana('Elam', 'Elam: Susa and its plain, with highland Awan of unknown extent', 'Mesopotamian inscriptions name Elam as a land of raids and booty (Eannatum claims victories over it). The highland kingdom of Awan, whose site is unknown, is not drawn.', 'core', [SRC.rime1]),
      mari('Mari: the kingdom of the middle Euphrates', 'Mari City II, built about 2550 BC or a little later, with its palace and temples. In the Ebla archives (c. 2350–2300 BC) Mari is the great power of the middle Euphrates, to which Ebla paid silver and gold, until Ebla defeated it near Terqa a few years before Ebla\'s palace burned (c. 2300 BC).', 'core', [SRC.archibiga]),
      {
        name: 'Nagar', label: 'Nagar (Tell Brak): the leading kingdom of the Khabur plains', status: 'core', confidence: 'low',
        sources: [SRC.arcane, SRC.archibiga, SRC.method],
        notes: 'Known from the Ebla archives (c. 2350–2300 BC) as a kingdom allied with Ebla and joined to it by a royal marriage; tablets from Tell Beydar (ancient Nabada) show that town run as a provincial centre of Nagar. Its full territory is not known; the shading covers the plains around Brak, Beydar, Leilan and Hamoukar.',
        geom: NAGAR,
      },
    ],
  },
  {
    year: -2350,
    features: [
      {
        name: 'Sumer', label: 'Sumer under Lugalzagesi, king of Uruk: Uruk, Ur, Larsa, Umma and their neighbours', status: 'core', confidence: 'medium',
        sources: [SRC.rime1, SRC.arcane, SRC.method],
        notes: 'Lugalzagesi of Umma sacked the temples of Lagash around 2350 BC and, as king of Uruk, became overlord of the southern cities; his vase inscription from Nippur names Uruk, Ur, Larsa, Umma, Zabalam and Ki-an. Lagash is not among them, and Uruinimgina (Urukagina) may have held on there. He claimed rule "from the Lower Sea to the Upper Sea", a boast rather than a border. Sargon defeated him, c. 2334 BC or later. Several states under one shading.',
        geom: SUMER,
      },
      {
        name: 'Kish', label: 'Kish and the northern alluvium, where Sargon rose to power', status: 'core', confidence: 'low',
        sources: [SRC.arcane, SRC.rime2, SRC.method],
        notes: 'Sargon was, in later tradition, cupbearer to Ur-Zababa of Kish before founding his own capital at Agade, somewhere in the north (its site is unknown).',
        geom: NORTH,
      },
      susiana('Elam', 'Elam: Susa and its plain', 'Highland Awan, whose site is unknown, is not drawn.'),
      mari('Mari: the kingdom of the middle Euphrates', 'Defeated by Ebla near Terqa a few years before Ebla\'s palace burned, about 2300 BC; Archi and Biga (2003) argue that Mari then took its revenge and destroyed Ebla.', 'core', [SRC.archibiga]),
      {
        name: 'Nagar', label: 'Nagar (Tell Brak): the leading kingdom of the Khabur plains', status: 'core', confidence: 'low',
        sources: [SRC.arcane, SRC.archibiga, SRC.method],
        notes: 'Ebla\'s ally against Mari. Territory unknown; the shading covers the plains around Brak, Beydar, Leilan and Hamoukar.',
        geom: NAGAR,
      },
    ],
  },
  {
    year: -2300,
    features: [
      {
        name: 'Akkad', label: 'The Akkadian Empire under Sargon: Akkad and Sumer', status: 'core', confidence: 'medium',
        sources: [SRC.rime2, SRC.arcane, SRC.vdm, SRC.method],
        notes: 'Sargon (c. 2334–2279 BC) defeated Lugalzagesi and ruled the cities of the alluvium through governors, often Akkadians, from his new capital Agade (site unknown).',
        geom: union(ALLUVIUM, DIYALA),
      },
      susiana('Elam', 'Elam, defeated by Sargon', 'Sargon\'s inscriptions name among the defeated Luh-ishan, "king of Elam" (a king of Awan in the later Susa king list), and Sanam-Shimut, governor of Elam. His son Rimush fought Elam and Marhashi again. An Akkadian governor of Susa is first attested under Manishtushu (Eshpum); how firmly Sargon himself held it is unclear.', 'client', [SRC.rime2]),
      mari('Mari, submitted to Sargon', 'Sargon says that the god Dagan gave him "the Upper Land: Mari, Yarmuti and Ebla". Mari\'s second city was burned about this time, by Sargon or by Naram-Sin; control before that was probably loose.', 'client', [SRC.rime2]),
      {
        name: 'Nagar', label: 'Nagar (Tell Brak) and the Khabur plains', status: 'core', confidence: 'low',
        sources: [SRC.arcane, SRC.method],
        notes: 'Its status under Sargon and his sons is not known; it may still have had its own kings. By Naram-Sin\'s reign it was an Akkadian stronghold.',
        geom: NAGAR,
      },
    ],
  },
  {
    year: -2240,
    features: [
      {
        name: 'Akkad', label: 'The Akkadian Empire under Naram-Sin: Akkad and Sumer', status: 'core', confidence: 'medium',
        sources: [SRC.rime2, SRC.arcane, SRC.vdm, SRC.method],
        notes: 'Naram-Sin (c. 2254–2218 BC) put down the Great Revolt led by Kish and Uruk and called himself "king of the four quarters". Under his son Shar-kali-sharri (c. 2217–2193 BC) the empire shrank under pressure from the Gutians and Amorites.',
        geom: union(ALLUVIUM, DIYALA),
      },
      susiana('Akkad', 'Elam: Susa under Akkadian governors', 'Epirmupi governed Susa and Elam for Naram-Sin or his son. Naram-Sin\'s treaty with a ruler of Elam (probably Hita of Awan; the name is lost) binds him as an ally, "the enemy of Naram-Sin is my enemy"; whether as a vassal or a partner is debated. Awan\'s site is unknown and is not drawn.', 'province', [SRC.rime2]),
      {
        name: 'Akkad', label: 'The Tigris north of the alluvium: Assur, Gasur (Nuzi) and Nineveh', status: 'province', confidence: 'low',
        sources: [SRC.rime2, SRC.arcane, SRC.method],
        notes: 'Old Akkadian administrative tablets from Gasur (later Nuzi), Akkadian-period levels at Assur and Naram-Sin\'s inscribed copper statue base from Bassetki, north of Mosul, point to Akkadian rule along the Tigris. Shamshi-Adad I of Assyria later said that Manishtushu had built the temple of Ishtar at Nineveh, a claim some scholars doubt.',
        geom: minus(UPPER_TIGRIS, ALLUVIUM, DIYALA),
      },
      {
        name: 'Akkad', label: 'The Khabur plains: Naram-Sin\'s fortress at Tell Brak', status: 'province', confidence: 'medium',
        sources: [SRC.rime2, SRC.arcane, SRC.method],
        notes: 'Naram-Sin built a great fortified storehouse at Tell Brak (Nagar), its bricks stamped with his name.',
        geom: NAGAR,
      },
      mari('Mari under the Akkadian kings', 'Mari was rebuilt under Akkadian control and ruled by military governors (shakkanakku); the line probably began under Akkadian rule, perhaps in Naram-Sin\'s reign.', 'province'),
    ],
  },
  {
    year: -2190,
    features: [
      {
        name: 'Akkad', label: 'The last kings of Akkad: a small kingdom around Agade', status: 'core', confidence: 'low',
        sources: [SRC.rime2, SRC.arcane, SRC.method],
        notes: 'After Shar-kali-sharri (d. c. 2193 BC) the Sumerian King List counts four kings in three years and asks "Who was king? Who was the king?" (ETCSL 2.1.1); Dudu and Shu-Durul ruled only a small state in the north until c. 2154 BC. Umma, inside the shading of Sumer, still recognised Akkad\'s king in the years of anarchy: a letter from Umma says "Akkad is king!" and has men of Akkad sent to Irgigi, probably the first of the four kings (Sallaberger and Schrakamp, ARCANE §8.4.2).',
        geom: minus(around([S.kish, S.sippar, [44.8, 33.0]], 30), SUMER),
      },
      {
        name: 'Sumer', label: 'The cities of Sumer after Akkad (Uruk, Ur, Lagash…), most of them independent', status: 'core', confidence: 'low',
        sources: [SRC.rime2, SRC.rime31, SRC.arcane, SRC.method],
        notes: 'The southern cities became independent again under their own rulers: Uruk had broken away and fought Akkad before Shar-kali-sharri died, and Lagash had its own king. Umma, though, still recognised the king of Akkad in the years of anarchy, and Dudu of Akkad later fought both Umma and Girsu (ARCANE §8.4). Gutian kings held parts of the land, but where is unclear. Several states under one shading.',
        geom: SUMER,
      },
      susiana('Elam', 'Elam: Susa and its plain, independent again', 'Akkad\'s governors in Elam made themselves independent; later, around 2110 BC, Puzur-Inshushinak would build a large Elamite state.'),
      mari('Mari under its governors (shakkanakku)', 'The shakkanakku governors outlived Akkad and ruled Mari as an independent dynasty into the early second millennium BC.'),
    ],
  },
  {
    year: -2150,
    features: [
      {
        name: 'Lagash', label: 'Lagash under its Second Dynasty (Ur-Baba, Gudea)', status: 'core', confidence: 'medium',
        sources: [SRC.rime31, SRC.arcane, SRC.vdm, SRC.method],
        notes: 'The rulers (ensi) of Lagash, with Girsu as their capital, ruled a wealthy independent state; Gudea (c. 2144–2124 BC here; the dates are debated) rebuilt the Eninnu temple of Ningirsu. Ur-Baba made his daughter Enanepada high priestess of the moon god at Ur, which suggests that Lagash held sway over Ur for a time; Ur is not drawn as Lagash\'s.',
        geom: LAGASH_STATE,
      },
      {
        name: 'Sumer', label: 'The other cities of Sumer in the Gutian period (Uruk, Ur, Umma…)', status: 'core', confidence: 'low',
        sources: [SRC.rime2, SRC.arcane, SRC.method],
        notes: 'Independent cities; the Gutians, from the Zagros, dominated parts of the north (around Akkad and the Diyala) and some southern cities: an inscription of Lugal-annatum, ruler of Umma, is dated by Si\'um, king of Gutium. Utu-hegal of Uruk defeated the last Gutian king, Tirigan, a few years before 2112 BC. The north is left blank because who ruled it is unknown.',
        geom: minus(SUMER, LAGASH_STATE),
      },
      susiana('Elam', 'Elam: Susa and its plain', 'The highland kingdom of Awan, whose site is unknown, is not drawn.'),
      mari('Mari under its governors (shakkanakku)', 'An independent dynasty of shakkanakku governors.'),
    ],
  },
  {
    year: -2110,
    features: [
      {
        name: 'Ur', label: 'Ur-Nammu\'s kingdom: Sumer under the Third Dynasty of Ur', status: 'core', confidence: 'medium',
        sources: [SRC.rime32, SRC.arcane, SRC.method],
        notes: 'Ur-Nammu, Utu-hegal\'s military governor at Ur, became king c. 2112 BC and united the south. He brought Lagash under Ur: the prologue of his laws names Nammahani, its ruler, but the verb is broken, read either as "killed" or, by Wilcke and in ARCANE, as "had him follow in the governorship of Lagash". He then turned north against Puzur-Inshushinak.',
        geom: SUMER,
      },
      susiana('Elam', 'Puzur-Inshushinak\'s Elam: Susa and its plain', 'Puzur-Inshushinak, governor of Susa and then king of Awan, built the first great Elamite state; his victories in the Zagros cannot be mapped.', 'core', [SRC.st13]),
      {
        name: 'Elam', label: 'The Diyala and northern Babylonia, held for a time by Puzur-Inshushinak', status: 'province', confidence: 'low',
        sources: [SRC.st13, SRC.rime32, SRC.method],
        notes: 'An inscription of Ur-Nammu names Awal, Kismar, Mashkan-sharrum, the land of Eshnunna, Tutub, Simudar and Akkad in connection with Puzur-Inshushinak, apparently as lands Ur-Nammu took back from him (the text is damaged; Steinkeller 2013). The places named lie in the Diyala and northern Babylonia; the shading is schematic.',
        geom: NORTH,
      },
      mari('Mari under its governors (shakkanakku)', 'Independent. Its ruler Apil-kin called himself king; his daughter Taram-Uram married into Ur-Nammu\'s family (her seal calls her his daughter-in-law), probably as the wife of Shulgi.'),
    ],
  },
  {
    year: -2095,
    features: [
      {
        name: 'Ur', label: 'Ur under Ur-Nammu and the young Shulgi: king of Sumer and Akkad', status: 'core', confidence: 'medium',
        sources: [SRC.rime32, SRC.st13, SRC.arcane, SRC.method],
        notes: 'By his death (c. 2095 BC) Ur-Nammu had taken back the north from Puzur-Inshushinak and called himself "king of Sumer and Akkad". His son Shulgi (c. 2094–2047 BC) spent his first two decades mostly on temples and festivals; the provinces and the bala tax were organised from about his 20th year.',
        geom: union(ALLUVIUM, DIYALA),
      },
      susiana('Ur', 'Susa and the Susiana plain, passing under Ur', 'After Puzur-Inshushinak\'s defeat Susa came under the kings of Ur; when exactly is not known. Shulgi later rebuilt the temple of Inshushinak there.', 'province', [SRC.rime32, SRC.st13]),
      mari('Mari, allied to Ur by marriage', 'Independent under its shakkanakku governors. Taram-Uram, daughter of Apil-kin of Mari, married into Ur-Nammu\'s family (her seal calls her his daughter-in-law), probably as the wife of Shulgi.', 'ally'),
    ],
  },
  {
    year: -2045,
    features: [
      {
        name: 'Ur', label: 'The Third Dynasty of Ur: the core provinces of Sumer and Akkad', status: 'core', confidence: 'medium',
        sources: [SRC.rime32, SRC.st87, SRC.arcane, SRC.method],
        notes: 'Under Shulgi (c. 2094–2047 BC) and Amar-Sin (c. 2046–2038 BC) the old city-states were provinces with a civil governor (ensi) and a military governor, paying the rotating bala tax.',
        geom: union(ALLUVIUM, DIYALA),
      },
      {
        name: 'Ur', label: 'The Ur III periphery east of the Tigris, up to Assur and Urbilum', status: 'province', confidence: 'low',
        sources: [SRC.st87, SRC.rime32, SRC.method],
        notes: 'Lands east of the Tigris held by military colonies that paid a tax in livestock (Steinkeller\'s "periphery"). Shulgi named his 45th year (c. 2050 BC) after the destruction of Urbilum (Erbil), and Amar-Sin his second after the same; Zariqum, governor of Assur, dedicated an inscription for the life of Amar-Sin. The outer edge is schematic.',
        geom: minus(UR3_PERIPHERY, ALLUVIUM, DIYALA),
      },
      susiana('Ur', 'Susa and the Susiana plain, a province of Ur', 'Shulgi rebuilt the temple of Inshushinak at Susa; the lowlands had governors appointed by the king, while the highland states (Anshan, Marhashi, Shimashki) were handled by marriage and war.', 'province', [SRC.rime32]),
      mari('Mari under its governors (shakkanakku)', 'Independent under its shakkanakku governors. Taram-Uram, daughter of Apil-kin of Mari, had married into the royal house of Ur a generation earlier, probably as Shulgi\'s wife; men of Mari still appear in Ur\'s accounts. No source says whether the tie still amounted to an alliance, so Mari is drawn as independent.'),
    ],
  },
  {
    year: -2017,
    features: [
      {
        name: 'Ur', label: 'Ibbi-Sin\'s shrinking kingdom: Ur and its neighbours', status: 'core', confidence: 'low',
        sources: [SRC.rime32, SRC.vdm, SRC.method],
        notes: 'Ibbi-Sin (c. 2028–2004 BC) lost his provinces one after another: the archives of the livestock centre at Puzrish-Dagan end in his second or third year, those of Umma and Girsu soon after, and Ur suffered famine. How far his rule still reached is uncertain.',
        geom: UR_RUMP,
      },
      {
        name: 'Isin', label: 'Ishbi-Erra\'s kingdom of Isin', status: 'core', confidence: 'low',
        sources: [SRC.vdm, SRC.arcane, SRC.method],
        notes: 'By about 2017 BC Ishbi-Erra, a man of Mari sent by Ibbi-Sin to buy grain, ruled at Isin as an independent king; he gradually took over the cities of the centre and north. His early extent is not known; the shading covers Isin and Nippur.',
        geom: ISIN_CORE,
      },
      {
        name: 'Eshnunna', label: 'Eshnunna, independent of Ur', status: 'core', confidence: 'medium',
        sources: [SRC.vdm, SRC.arcane, SRC.method],
        notes: 'Eshnunna stopped dating by Ur\'s year names in Ibbi-Sin\'s first years and became the centre of an independent kingdom in the Diyala under its own ruler, Shu-iliya.',
        geom: DIYALA,
      },
      {
        name: 'Elam', label: 'Elam under the kings of Shimashki: Susa and Anshan', status: 'core', confidence: 'low',
        sources: [SRC.st07, SRC.potts, SRC.method],
        notes: 'Ur seems to have lost Susa early in Ibbi-Sin\'s reign. Under Ebarat and his son Kindattu the highland confederation of Shimashki took Anshan and then Susa; the dates are uncertain, and Ibbi-Sin claimed to have overwhelmed Susa, Adamdun and Awan in his 14th year (c. 2015 BC). Shimashki\'s own lands, somewhere north and east of Anshan, are not drawn.',
        geom: union(SUSIANA, ANSHAN),
      },
      mari('Mari under its governors (shakkanakku)', 'Independent.'),
    ],
  },
  {
    year: -2004,
    until: -2000,
    features: [
      {
        name: 'Elam', label: 'Elam under Kindattu of Shimashki: Susa, Anshan, and an Elamite garrison in Ur', status: 'core', confidence: 'low',
        sources: [SRC.st07, SRC.potts, SRC.rime32, SRC.method],
        notes: 'In 2004 BC an army of Shimashki and Susa sacked Ur and led Ibbi-Sin captive to Elam (a later omen says Anshan); an Elamite garrison held Ur until Ishbi-Erra of Isin drove it out some years later.',
        geom: union(SUSIANA, ANSHAN, around([S.ur], 14)),
      },
      {
        name: 'Isin', label: 'The kingdom of Isin under Ishbi-Erra', status: 'core', confidence: 'low',
        sources: [SRC.vdm, SRC.arcane, SRC.method],
        notes: 'The kings of Isin claimed to be the heirs of Ur. Its extent in these years is not known in detail.',
        geom: ISIN_2004,
      },
      {
        name: 'Eshnunna', label: 'The kingdom of Eshnunna', status: 'core', confidence: 'medium',
        sources: [SRC.vdm, SRC.arcane, SRC.method],
        notes: 'Independent in the Diyala valley.',
        geom: DIYALA,
      },
      mari('Mari under its governors (shakkanakku)', 'Independent.'),
    ],
  },
];

// ---------- write ----------
const round = (m: PCMulti): number[][][][] => m.map((p) => p.map((r) => r.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000])));
const outDir = path.join(GEO, 'keyframes', 'mesopotamia');
fs.mkdirSync(outDir, { recursive: true });
for (const fr of FRAMES) {
  const features = fr.features.map((d) => {
    const g = round(onLand(d.geom));
    if (!g.length) throw new Error(`${fr.year} ${d.label}: empty after clipping to land`);
    return {
      type: 'Feature',
      geometry: { type: 'MultiPolygon', coordinates: g },
      properties: { lane: 'mesopotamia', year: fr.year, label: d.label, name: d.name, ...realmOf(fr.year, d), status: d.status, confidence: d.confidence, sources: d.sources, notes: d.notes },
    };
  });
  const fc = { type: 'FeatureCollection', ...(fr.until !== undefined ? { until: fr.until } : {}), features };
  fs.writeFileSync(path.join(outDir, `${fr.year}.geojson`), JSON.stringify(fc) + '\n');
  console.log(`${fr.year}: ${features.length} features`);
}
