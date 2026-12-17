<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { select } from 'd3-selection';
  import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
  import { interpolateZoom } from 'd3-interpolate';
  import { app, type MapMode } from '../state/app.svelte';
  import { data, spanOf } from '../data/store.svelte';
  import { openPerson } from '../state/nav.svelte';
  import { realmForFeature } from '../data/realms';
  import { liveLanesKey, snapshotAt } from './laneYears';
  import { WORLD_H, WORLD_W } from './projection';
  import {
    diffTerritory,
    keyframeFor,
    isLoose,
    labelFor,
    lanesWithKeyframes,
    loadBase,
    loadKeyframe,
    loadPalaeo,
    loadShelf,
    loadIce,
    iceStep,
    seaLevelAt,
    shelfStep,
    loadSnapshot,
    projection,
    snapshotFor,
    type BaseLayers,
    type LabelGeom,
    type MapFeature,
  } from './geo';
  import { MARKER_ICONS } from '../ui/icons';
  import { formatDate, formatYear, fromAstro, toAstro } from '../util/years';
  import { formatRange } from '../util/format';
  import type { Marker } from '../data/types';
  import Icon from '../ui/Icon.svelte';
  import { yearsPerUnit } from '../timeline/scale';

  let container: HTMLDivElement;
  let baseCanvas: HTMLCanvasElement;
  let overlayCanvas: HTMLCanvasElement;
  let W = $state(1);
  let H = $state(1);
  let dpr = 1;
  let fitK = 1;
  let transform: ZoomTransform = zoomIdentity;
  let zoomBehavior: ZoomBehavior<HTMLCanvasElement, unknown>;

  let base: BaseLayers | null = null;
  let snapshotYear = $state<number | null>(null);
  /** Ice Age sea level (m relative to today) and the exposed-shelf outline drawn for it. */
  let seaLevel = $state<number | null>(null);
  let shelf: { depth: number; path: Path2D } | null = null;
  let ice = $state<{ age: number; path: Path2D } | null>(null);
  /** The snapshot as loaded, and as drawn at the current date (lane territory only in the lane's years). */
  let snapshotRaw: MapFeature[] = [];
  let snapshot: MapFeature[] = [];
  /** lane → { year, features } for lanes with hand-made keyframes in force. */
  let keyframes = new Map<string, { year: number; features: MapFeature[] }>();
  let keyframeInfo = $state<{ lane: string; year: number; confidence?: string }[]>([]);
  let labels: LabelGeom[] = [];
  /** Point markers drawn in the last overlay frame, for hit-testing. */
  let drawnMarkers: { m: Marker; s: [number, number] }[] = [];
  let flash: { gained: Path2D | null; lost: Path2D | null; start: number } | null = null;

  const tiles = new Map<string, HTMLImageElement | 'loading' | 'error'>();
  let baseDirty = true;
  let overlayDirty = true;
  const hitCtx = document.createElement('canvas').getContext('2d')!;

  interface Hover {
    x: number;
    y: number;
    feature?: MapFeature;
    marker?: Marker;
  }
  let hover = $state<Hover | null>(null);

  // ---------- reactive inputs ----------

  const storyLane = $derived(app.storyId ? (data.storyById.get(app.storyId)?.lane ?? null) : null);
  const focusLane = $derived(
    storyLane ?? (app.entryId ? (data.entryById.get(app.entryId)?.lane ?? 'rome') : 'rome'),
  );
  const emphasized = $derived.by(() => {
    const e = app.entryId ? data.entryById.get(app.entryId) : null;
    return new Set(e?.markers ?? []);
  });

  $effect(() => {
    const y = snapshotFor(app.t);
    if (y === snapshotYear) return;
    const target = y;
    if (target === null) {
      snapshotRaw = [];
      snapshotYear = null;
      applySnapshot();
      return;
    }
    loadSnapshot(target).then((fs) => {
      if (snapshotFor(app.t) !== target) return;
      snapshotRaw = fs;
      snapshotYear = target;
      applySnapshot();
    });
  });

  /** Changes only when some lane begins or ends, not on every frame of playback. */
  const liveLanes = $derived(liveLanesKey(data.lanes, app.t));
  $effect(() => {
    void liveLanes;
    untrack(applySnapshot);
  });

  function applySnapshot() {
    snapshot = snapshotAt(snapshotRaw, (id) => data.laneById.get(id), app.t);
    rebuildLabels();
    baseDirty = true;
  }

  $effect(() => {
    const t = app.t;
    loadPalaeo().then((p) => {
      if (!p || app.t !== t) return;
      const age = p.ice ? iceStep(p.ice, t) : null;
      if (age !== (ice?.age ?? null)) {
        if (age === null) {
          ice = null;
          baseDirty = true;
        } else
          loadIce(p.ice!, age).then((path) => {
            if (p.ice && iceStep(p.ice, app.t) !== age) return;
            ice = { age, path };
            baseDirty = true;
          });
      }
      const level = seaLevelAt(p.curve, t);
      seaLevel = level === null ? null : Math.round(level);
      const depth = level === null ? null : shelfStep(p.index, level);
      if (depth === (shelf?.depth ?? null)) return;
      if (depth === null) {
        shelf = null;
        baseDirty = true;
        return;
      }
      loadShelf(p.index, depth).then((path) => {
        shelf = { depth, path };
        baseDirty = true;
      });
    });
  });

  $effect(() => {
    const t = app.t;
    for (const lane of lanesWithKeyframes()) {
      const y = keyframeFor(lane, t);
      const cur = keyframes.get(lane);
      if (y === (cur?.year ?? null)) continue;
      if (y === null) {
        keyframes.delete(lane);
        updateKeyframeInfo();
        rebuildLabels();
        continue;
      }
      loadKeyframe(lane, y).then((fs) => {
        if (keyframeFor(lane, app.t) !== y) return;
        const before = keyframes.get(lane);
        keyframes.set(lane, { year: y, features: fs });
        if (before) {
          const d = diffTerritory(before.features, fs);
          flash = { ...d, start: performance.now() };
        }
        updateKeyframeInfo();
        rebuildLabels();
      });
    }
  });

  $effect(() => {
    void app.mapMode;
    void focusLane;
    void app.mode;
    // Physical names avoid the panels, so re-place them when panels open, close or resize.
    void app.entryId;
    void app.panelCollapsed;
    void app.panelWidth;
    void app.outlinerOpen;
    baseDirty = true;
  });

  $effect(() => {
    void app.t;
    void emphasized;
    void app.filters.markerWindow;
    void app.filters.tags.length;
    void app.mode;
    void app.placePin;
    overlayDirty = true;
  });

  $effect(() => {
    const f = app.flyTo;
    if (f) flyTo(f.center, f.zoom);
  });

  function updateKeyframeInfo() {
    keyframeInfo = [...keyframes.entries()].map(([lane, k]) => ({
      lane,
      year: k.year,
      confidence: k.features.find((f) => f.status === 'core')?.confidence ?? k.features[0]?.confidence,
    }));
  }

  // ---------- labels ----------

  function rebuildLabels() {
    const out: LabelGeom[] = [];
    const overridden = new Set(keyframes.keys());
    for (const [lane, k] of keyframes) {
      // Keyframe features carry long descriptive labels (for tooltips); the map shows their short
      // name, or else the lane's name, laid out over everything under that name (allies included),
      // as painted maps do. A name with no solid territory (only allies or clients) is not written.
      const laneName = data.laneById.get(lane)?.name ?? lane;
      const groups = new Map<string, MapFeature[]>();
      for (const f of k.features) {
        const n = f.mapName ?? laneName;
        groups.set(n, [...(groups.get(n) ?? []), f]);
      }
      const made: LabelGeom[] = [];
      for (const [name, fs] of groups) {
        if (!fs.some((f) => !isLoose(f))) continue;
        const l = labelFor(name, fs, true, lane);
        if (l) made.push(l);
      }
      // The largest named state also carries the lane's name (Sumer → Mesopotamia), as for snapshots.
      const host = made.filter((l) => !l.text.toLowerCase().includes(laneName.toLowerCase())).sort((a, b) => b.size - a.size)[0];
      if (host && !made.some((l) => l.text === laneName)) host.caption = laneName;
      out.push(...made);
    }
    const byName = new Map<string, MapFeature[]>();
    for (const f of snapshot) {
      if (f.lane && overridden.has(f.lane)) continue;
      if (!f.name) continue;
      const list = byName.get(f.name) ?? [];
      list.push(f);
      byName.set(f.name, list);
    }
    // Each lane's main state (the first of its names in geo/lane-mapping.yaml that is on the map) also
    // carries the lane's name, so that a lane made of several states (Mesopotamia: Assyria, Babylonia,
    // Elam) is named on the map.
    const captionHost = new Map<string, string>();
    for (const [lane, names] of data.polygonsOfLane) {
      if (overridden.has(lane)) continue;
      const host = names.find((n) => byName.get(n)?.some((f) => f.lane === lane));
      const laneName = data.laneById.get(lane)?.name;
      if (host && laneName && !laneName.toLowerCase().includes(host.toLowerCase())) captionHost.set(host, laneName);
    }
    for (const [name, fs] of byName) {
      const l = labelFor(name, fs, Boolean(fs[0]!.lane), fs[0]!.lane);
      if (!l) continue;
      const cap = captionHost.get(name);
      if (cap) l.caption = cap;
      out.push(l);
    }
    // States of a lane are labelled before unmapped peoples, then larger before smaller.
    labels = out.sort((a, b) => Number(b.mapped) - Number(a.mapped) || b.size - a.size);
    baseDirty = true;
  }

  // ---------- view helpers ----------

  function padding() {
    return {
      left: app.panelCollapsed ? 40 : app.panelWidth + 20,
      right: app.outlinerOpen ? 280 : 20,
      top: 60,
      bottom: (app.drawerOpen ? app.drawerHeight : 0) + 70,
    };
  }

  function visibleCenterScreen(): [number, number] {
    const p = padding();
    return [(p.left + W - p.right) / 2, (p.top + H - p.bottom) / 2];
  }

  /** A fly-to requested before the map was ready (e.g. from a deep link); applied after init. */
  let pendingFly: { center: [number, number]; zoom: number } | null = null;

  function flyTo(center: [number, number], zoom: number) {
    if (!zoomBehavior || !W) {
      pendingFly = { center, zoom };
      return;
    }
    const target = projection(center);
    if (!target) return;
    const [scx, scy] = visibleCenterScreen();
    const p = padding();
    const vw = Math.max(200, W - p.left - p.right);
    const k0 = transform.k;
    const from: [number, number, number] = [(scx - transform.x) / k0, (scy - transform.y) / k0, vw / k0];
    const k1 = Math.min(fitK * 64, fitK * zoom);
    const to: [number, number, number] = [target[0], target[1], vw / k1];
    const interp = interpolateZoom(from, to);
    const duration = Math.min(2200, Math.max(600, interp.duration * 0.7));
    const start = performance.now();
    const sel = select(overlayCanvas);
    const step = (now: number) => {
      const u = Math.min(1, (now - start) / duration);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      const [cx, cy, w] = interp(e);
      const k = vw / w;
      zoomBehavior.transform(sel, zoomIdentity.translate(scx - cx * k, scy - cy * k).scale(k));
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    W = container.clientWidth;
    H = container.clientHeight;
    for (const c of [baseCanvas, overlayCanvas]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    fitK = Math.min(W / WORLD_W, H / WORLD_H);
    zoomBehavior?.scaleExtent([fitK * 0.8, fitK * 64]);
    baseDirty = overlayDirty = true;
  }

  // ---------- drawing ----------

  const RELIEF_FILTER: Record<MapMode, string> = {
    political: 'saturate(0.55) sepia(0.3) brightness(0.8) contrast(1.05)',
    terrain: 'saturate(0.95) brightness(0.95)',
    story: 'saturate(0.3) sepia(0.35) brightness(0.72)',
    markers: 'saturate(0.45) sepia(0.3) brightness(0.75)',
    people: 'saturate(0.4) sepia(0.3) brightness(0.74)',
  };

  function viewBox() {
    const k = transform.k;
    return { x0: -transform.x / k, y0: -transform.y / k, x1: (W - transform.x) / k, y1: (H - transform.y) / k };
  }

  function drawRelief(ctx: CanvasRenderingContext2D) {
    const relief = data.relief;
    if (!relief) return;
    const need = transform.k * dpr;
    let target = 0;
    for (const lv of relief.levels) {
      target = lv.level;
      if (lv.width / WORLD_W >= need * 0.85) break;
    }
    const vb = viewBox();
    ctx.save();
    ctx.filter = RELIEF_FILTER[app.mapMode];
    // Detail levels cover only some regions: load a coarser tile wherever the finer level has a gap.
    const availability = new Map(relief.levels.map((lv) => [lv.level, new Set(lv.tiles)]));
    const coveredBelow = (level: number, c: number, r: number): boolean => {
      const finer = availability.get(level + 1);
      if (!finer || level >= target) return false;
      return [0, 1].every((dy) => [0, 1].every((dx) => finer.has(`${2 * c + dx}_${2 * r + dy}`)));
    };
    for (const lv of relief.levels) {
      if (lv.level > target) break;
      const unit = WORLD_W / lv.width; // world units per tile pixel
      const span = relief.tile * unit;
      const available = availability.get(lv.level)!;
      const c0 = Math.max(0, Math.floor(vb.x0 / span));
      const c1 = Math.min(lv.cols - 1, Math.floor(vb.x1 / span));
      const r0 = Math.max(0, Math.floor(vb.y0 / span));
      const r1 = Math.min(lv.rows - 1, Math.floor(vb.y1 / span));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const name = `${c}_${r}`;
          if (!available.has(name)) continue;
          const key = `${lv.level}/${name}`;
          const img = tiles.get(key);
          if (img instanceof HTMLImageElement) {
            ctx.drawImage(img, c * span, r * span, span + unit * 0.5, span + unit * 0.5);
          } else if (!img && (lv.level === target || lv.level === 0 || !coveredBelow(lv.level, c, r))) {
            const im = new Image();
            tiles.set(key, 'loading');
            im.onload = () => {
              tiles.set(key, im);
              baseDirty = true;
            };
            im.onerror = () => tiles.set(key, 'error');
            im.src = `${import.meta.env.BASE_URL}data/geo/relief/${key}.webp`;
          }
        }
      }
    }
    ctx.restore();
  }

  function hexA(hex: string, a: number): string {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function featureStyle(f: MapFeature, fromKeyframe: boolean): { fill: string; stroke: string; glow: string | null } | null {
    const mode = app.mapMode;
    if (mode === 'terrain') return null;
    const color = f.lane ? data.laneColor(f.lane) : '#b9a78a';
    let alpha = f.lane ? 0.42 : 0.14;
    if (fromKeyframe && isLoose(f)) alpha = 0.2;
    if (mode === 'markers') alpha *= 0.5;
    if (mode === 'story' || mode === 'people') {
      if (f.lane !== focusLane) return { fill: 'rgba(120,112,100,0.10)', stroke: 'rgba(30,25,20,0.35)', glow: null };
    }
    return {
      fill: hexA(color, alpha),
      stroke: f.lane ? 'rgba(25,18,12,0.75)' : 'rgba(40,34,26,0.45)',
      glow: f.lane ? hexA(color, 0.55) : null,
    };
  }

  function drawTerritories(ctx: CanvasRenderingContext2D) {
    const k = transform.k;
    const vb = viewBox();
    const overridden = new Set(keyframes.keys());
    const visible = (f: MapFeature) => f.box.x1 >= vb.x0 && f.box.x0 <= vb.x1 && f.box.y1 >= vb.y0 && f.box.y0 <= vb.y1;
    const draw = (f: MapFeature, fromKeyframe: boolean) => {
      if (!visible(f)) return;
      const s = featureStyle(f, fromKeyframe);
      if (!s) return;
      ctx.fillStyle = s.fill;
      ctx.fill(f.path);
      if (s.glow) {
        ctx.strokeStyle = s.glow;
        ctx.lineWidth = 3 / k;
        ctx.stroke(f.path);
      }
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = (f.lane ? 0.9 : 0.5) / k;
      if (fromKeyframe && isLoose(f)) ctx.setLineDash([4 / k, 3 / k]);
      ctx.stroke(f.path);
      ctx.setLineDash([]);
    };
    // A hand-made keyframe is more precise than the snapshot borders, so other snapshot states are
    // clipped out of the area it covers (e.g. the 300 BC snapshot's peoples inside Roman Italy).
    ctx.save();
    if (keyframes.size) {
      const outside = new Path2D();
      outside.rect(vb.x0 - 1, vb.y0 - 1, vb.x1 - vb.x0 + 2, vb.y1 - vb.y0 + 2);
      for (const [, kf] of keyframes) for (const f of kf.features) outside.addPath(f.path);
      ctx.clip(outside, 'evenodd');
    }
    for (const f of snapshot) if (!(f.lane && overridden.has(f.lane))) draw(f, false);
    ctx.restore();
    for (const [, kf] of keyframes) for (const f of kf.features) draw(f, true);

    if (app.mapMode === 'people') {
      const govs = governedProvinces();
      for (const [, kf] of keyframes)
        for (const f of kf.features) {
          if (f.province && govs.has(f.province)) {
            ctx.strokeStyle = '#f0c75e';
            ctx.lineWidth = 2.5 / k;
            ctx.stroke(f.path);
          }
        }
    }
  }

  function governedProvinces(): Map<string, string[]> {
    const out = new Map<string, string[]>();
    const t = app.t;
    for (const p of data.people)
      for (const o of p.offices ?? []) {
        if (!o.province) continue;
        if (toAstro(o.start) <= t && t < toAstro(o.end ?? o.start) + 1) out.set(o.province, [...(out.get(o.province) ?? []), p.id]);
      }
    return out;
  }

  /** Sea floor that was dry land when the sea stood lower (Ice Age coastlines). */
  function drawShelf(ctx: CanvasRenderingContext2D) {
    const k = transform.k;
    if (shelf) {
      ctx.fillStyle = 'rgba(178, 172, 128, 0.94)';
      ctx.fill(shelf.path);
      ctx.strokeStyle = 'rgba(20, 16, 12, 0.55)';
      ctx.lineWidth = 0.8 / k;
      ctx.stroke(shelf.path);
    }
  }

  /** Ice sheets, drawn over lakes and rivers that lay under the ice. */
  function drawIce(ctx: CanvasRenderingContext2D) {
    if (!ice) return;
    ctx.fillStyle = 'rgba(238, 243, 247, 0.93)';
    ctx.fill(ice.path, 'evenodd');
    ctx.strokeStyle = 'rgba(120, 150, 175, 0.9)';
    ctx.lineWidth = 1 / transform.k;
    ctx.stroke(ice.path);
  }

  function drawWater(ctx: CanvasRenderingContext2D) {
    if (!base) return;
    const k = transform.k;
    const z = k / fitK;
    ctx.fillStyle = 'rgba(60, 86, 104, 0.85)';
    ctx.fill(base.lakes);
    // Rivers keep their sizes relative to each other: every width grows with the zoom by the
    // same factor, and smaller rivers (higher Natural Earth rank) appear as the map zooms in.
    const vb = viewBox();
    const maxRank = riverMaxRank(z);
    const grow = riverGrow(z);
    ctx.strokeStyle = 'rgba(64, 100, 126, 0.88)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of base.rivers) {
      if (r.rank > maxRank) continue;
      if (r.box.x1 < vb.x0 || r.box.x0 > vb.x1 || r.box.y1 < vb.y0 || r.box.y0 > vb.y1) continue;
      ctx.lineWidth = (RIVER_W[Math.min(r.rank, RIVER_W.length - 1)]! * grow) / k;
      ctx.stroke(r.path);
    }
    // With an Ice Age coastline drawn, today's coastline is a faint dashed guide.
    ctx.strokeStyle = shelf ? 'rgba(40, 60, 80, 0.5)' : 'rgba(20, 16, 12, 0.55)';
    ctx.lineWidth = 0.8 / k;
    if (shelf) ctx.setLineDash([3 / k, 3 / k]);
    ctx.stroke(z > 8 && base.landDetail ? base.landDetail : base.land);
    ctx.setLineDash([]);
  }

  // ---------- rivers, mountains and peaks ----------

  /** Screen width (px) of a river of each Natural Earth rank at the world view. */
  const RIVER_W = [2, 2, 1.7, 1.45, 1.2, 1.0, 0.85, 0.7, 0.6];
  const riverMaxRank = (z: number) => (z < 1.6 ? 2 : z < 2.5 ? 3 : z < 4 ? 4 : z < 6 ? 5 : z < 10 ? 6 : z < 18 ? 7 : 8);
  /** Common growth factor of river widths with zoom (so proportions between rivers stay fixed). */
  const riverGrow = (z: number) => Math.min(3.5, z ** 0.45);
  /** Approximate web-map zoom of the current view (the world fits at about 2.5), to use Natural Earth's label zooms. */
  const webZoom = (z: number) => 2.5 + Math.log2(z);

  const overlaps = (placed: Placed, b: Placed[number]) => placed.some((p) => p.x0 < b.x1 && p.x1 > b.x0 && p.y0 < b.y1 && p.y1 > b.y0);

  /** Text along a screen polyline, centred, upright; returns its box or null if it does not fit. */
  function textAlong(ctx: CanvasRenderingContext2D, raw: [number, number][], text: string, gap: number, offset: number, placed: Placed, draw: () => void): boolean {
    const pts = smoothLine(raw, 5, 6);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const L = cum[cum.length - 1]!;
    const widths = [...text].map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
    if (total + 12 > L) return false;
    const at = (d: number): [number, number] => {
      d = Math.max(0, Math.min(L, d));
      let j = 1;
      while (j < cum.length - 1 && cum[j]! < d) j++;
      const seg = cum[j]! - cum[j - 1]!;
      const f = seg ? (d - cum[j - 1]!) / seg : 0;
      return [pts[j - 1]![0] + (pts[j]![0] - pts[j - 1]![0]) * f, pts[j - 1]![1] + (pts[j]![1] - pts[j - 1]![1]) * f];
    };
    const h = parseFloat(ctx.font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? '12');
    const span = Math.max(10, total / 6);
    // Try the middle first, then positions further along either way.
    let glyphs: { ch: string; x: number; y: number; a: number }[] | null = null;
    let box: Placed[number] | null = null;
    // Candidate starts every 40 px along the line, nearest the middle first.
    const free = L - total;
    const starts: number[] = [];
    for (let o = 0; o <= free / 2; o += 40) starts.push(free / 2 - o, free / 2 + o);
    for (const start of starts.slice(0, 24)) {
      const g: { ch: string; x: number; y: number; a: number }[] = [];
      let s = start;
      // Only fairly straight stretches: the chord must be at least 80% of the text's length.
      const [sx, sy] = at(s);
      const [ex, ey] = at(s + total);
      if (Math.hypot(ex - sx, ey - sy) < total * 0.8) continue;
      // Read left to right; a nearly vertical label reads upwards.
      let dir = Math.atan2(ey - sy, ex - sx);
      if (dir > Math.PI / 2 + 0.2 || dir < -Math.PI / 2 - 0.2) continue;
      if (dir > Math.PI / 2) dir = Math.PI / 2;
      let ok = true;
      for (let i = 0; i < text.length && ok; i++) {
        const mid = s + widths[i]! / 2;
        const [ax, ay] = at(mid - span);
        const [bx, by] = at(mid + span);
        let a = Math.atan2(by - ay, bx - ax);
        // Each letter may turn at most 60° away from the label's overall direction.
        let d = a - dir;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        if (Math.abs(d) > Math.PI / 3) ok = false;
        a = dir + d;
        const [x, y] = at(mid);
        g.push({ ch: text[i]!, x: x + Math.sin(a) * offset, y: y - Math.cos(a) * offset, a });
        s += widths[i]! + gap;
      }
      if (!ok) continue;
      const b = {
        x0: Math.min(...g.map((q) => q.x)) - h / 2,
        x1: Math.max(...g.map((q) => q.x)) + h / 2,
        y0: Math.min(...g.map((q) => q.y)) - h / 2,
        y1: Math.max(...g.map((q) => q.y)) + h / 2,
      };
      if (overlaps(placed, b)) continue;
      glyphs = g;
      box = b;
      break;
    }
    if (!glyphs || !box) return false;
    placed.push(box);
    draw();
    for (const g of glyphs) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.a);
      ctx.strokeText(g.ch, 0, 0);
      ctx.fillText(g.ch, 0, 0);
      ctx.restore();
    }
    return true;
  }

  /** Screen boxes of the interface panels over the map (all drawn as .frame), so names are not hidden under them. */
  function panelBoxes(): Placed {
    const host = baseCanvas.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>('.frame')].map((el) => {
      const r = el.getBoundingClientRect();
      return { x0: r.left - host.left, x1: r.right - host.left, y0: r.top - host.top, y1: r.bottom - host.top };
    });
  }

  /** Screen boxes of the visible markers and, for cities, their names (approximate). */
  function markerBoxes(): Placed {
    const out: Placed = [];
    const z = transform.k / fitK;
    for (const m of data.markers) {
      if (m.type === 'route' || !markerVisible(m)) continue;
      const pos = markerScreen(m);
      if (!pos) continue;
      const [x, y] = pos;
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      out.push({ x0: x - 15, x1: x + 15, y0: y - 15, y1: y + 15 });
      if ((m.type === 'city' && z >= 3) || z >= 4) out.push({ x0: x + 8, x1: x + 14 + m.title.length * 6.5, y0: y - 8, y1: y + 8 });
    }
    return out;
  }

  /** Mountain ranges, peaks and river names, placed after the state names and never over them. */
  function drawPhysicalLabels(ctx: CanvasRenderingContext2D, placed: Placed) {
    if (!base || app.mapMode === 'people') return;
    const k = transform.k;
    const z = k / fitK;
    const wz = webZoom(z);
    const terrain = app.mapMode === 'terrain';
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const toScreen = (x: number, y: number): [number, number] => [transform.x + x * k, transform.y + y * k];
    const onScreen = (x: number, y: number, m = 0) => x >= -m && x <= W + m && y >= -m && y <= H + m;

    // Mountain ranges: spaced capitals along the range.
    for (const r of [...base.ranges].sort((a, b) => a.rank - b.rank)) {
      if (wz < r.minLabel - (terrain ? 1.6 : 1.1)) continue;
      const [mx, my] = toScreen(...bezierPoint(r.label, 0.5));
      if (!onScreen(mx, my, 40)) continue;
      const size = Math.max(10, Math.min(15, 16 - r.rank));
      ctx.font = `italic 600 ${size}px Cinzel, serif`;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 24; i++) pts.push(toScreen(...bezierPoint(r.label, i / 24)));
      // Extend a short range's curve so its name can still be written across it.
      const text = r.name.toUpperCase();
      const need = [...text].reduce((a, ch) => a + ctx.measureText(ch).width, 0) + size * 0.3 * text.length + 80;
      const len = Math.hypot(pts[24]![0] - pts[0]![0], pts[24]![1] - pts[0]![1]);
      if (len < need) {
        const ext = (need - len) / 2 / Math.max(1, len);
        const [ax, ay] = pts[0]!, [bx, by] = pts[24]!;
        pts.unshift([ax - (bx - ax) * ext, ay - (by - ay) * ext]);
        pts.push([bx + (bx - ax) * ext, by + (by - ay) * ext]);
      }
      if (pts[pts.length - 1]![0] < pts[0]![0]) pts.reverse();
      textAlong(ctx, pts, text, size * 0.3, 0, placed, () => {
        ctx.fillStyle = 'rgba(88, 58, 28, 0.85)';
        ctx.strokeStyle = 'rgba(240, 230, 205, 0.55)';
        ctx.lineWidth = 2.5;
      });
    }

    // Peaks: a small triangle with the name and height.
    for (const p of [...base.peaks].sort((a, b) => a.rank - b.rank || b.elevation - a.elevation)) {
      if (wz < p.minZoom - (terrain ? 1 : 0.4)) continue;
      const [x, y] = toScreen(p.x, p.y);
      if (!onScreen(x, y)) continue;
      const label = p.elevation > 0 ? `${p.name} ${p.elevation.toLocaleString('en')} m` : p.name;
      ctx.font = `italic 500 11.5px 'EB Garamond', Georgia, serif`;
      const w = ctx.measureText(label).width;
      const box = { x0: x - 5, x1: x + 8 + w, y0: y - 8, y1: y + 7 };
      if (overlaps(placed, box)) continue;
      placed.push(box);
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 4.5, y + 3.5);
      ctx.lineTo(x - 4.5, y + 3.5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(88, 58, 28, 0.9)';
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(240, 230, 205, 0.6)';
      ctx.strokeText(label, x + 7, y);
      ctx.fillStyle = 'rgba(60, 40, 20, 0.9)';
      ctx.fillText(label, x + 7, y);
      ctx.textAlign = 'center';
    }

    // Rivers: the name along the longest visible stretch of each river.
    const maxRank = riverMaxRank(z);
    // All visible stretches of each named river; the longest are tried first.
    const runs = new Map<string, { run: [number, number][]; len: number; rank: number }[]>();
    for (const r of base.rivers) {
      if (!r.name || r.rank > maxRank || wz < r.minLabel - (terrain ? 1.5 : 1.0)) continue;
      for (const line of r.lines) {
        let run: [number, number][] = [];
        const flush = () => {
          if (run.length > 1) {
            let len = 0;
            for (let i = 1; i < run.length; i++) len += Math.hypot(run[i]![0] - run[i - 1]![0], run[i]![1] - run[i - 1]![1]);
            const list = runs.get(r.name) ?? [];
            list.push({ run, len, rank: r.rank });
            runs.set(r.name, list);
          }
          run = [];
        };
        for (const [wx, wy] of line) {
          const sp = toScreen(wx, wy);
          if (onScreen(sp[0], sp[1], -20)) run.push(sp);
          else flush();
        }
        flush();
      }
    }
    const ordered = [...runs.entries()]
      .map(([name, list]) => ({ name, list: list.sort((a, c) => c.len - a.len).slice(0, 8), rank: Math.min(...list.map((x) => x.rank)) }))
      .sort((a, c) => a.rank - c.rank);
    for (const { name, list, rank } of ordered) {
      const size = rank <= 3 ? 13.5 : rank <= 6 ? 12.5 : 11.5;
      ctx.font = `italic 600 ${size}px 'EB Garamond', Georgia, serif`;
      const offset = (RIVER_W[Math.min(rank, RIVER_W.length - 1)]! * riverGrow(z)) / 2 + size * 0.55;
      for (const b of list) {
        const run = [...b.run];
        const dx = run[run.length - 1]![0] - run[0]![0], dy = run[run.length - 1]![1] - run[0]![1];
        if (dx < 0 || (Math.abs(dx) < Math.abs(dy) * 0.25 && dy > 0)) run.reverse();
        const style = () => {
          ctx.fillStyle = 'rgba(38, 74, 104, 0.95)';
          ctx.strokeStyle = 'rgba(236, 230, 212, 0.65)';
          ctx.lineWidth = 2.5;
        };
        // Above the river first, then below it.
        if (textAlong(ctx, run, name, 0.6, offset, placed, style) || textAlong(ctx, run, name, 0.6, -offset, placed, style)) break;
      }
    }
    ctx.restore();
  }

  /** Resample a polyline every `step` px and smooth it with a short moving average. */
  function smoothLine(pts: [number, number][], step: number, w: number): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]!, [bx, by] = pts[i]!;
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let j = 0; j < n; j++) out.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
    }
    out.push(pts[pts.length - 1]!);
    return out.map((_, i) => {
      let x = 0, y = 0, c = 0;
      for (let j = Math.max(0, i - w); j <= Math.min(out.length - 1, i + w); j++) {
        x += out[j]![0];
        y += out[j]![1];
        c++;
      }
      return [x / c, y / c];
    });
  }

  function bezierPoint(l: LabelGeom, u: number): [number, number] {
    const [x, y] = bezier(l, u);
    return [x, y];
  }

  function bezier(l: LabelGeom, u: number): [number, number, number] {
    const a = 1 - u;
    const x = a * a * l.p0[0] + 2 * a * u * l.c[0] + u * u * l.p1[0];
    const y = a * a * l.p0[1] + 2 * a * u * l.c[1] + u * u * l.p1[1];
    const dx = 2 * a * (l.c[0] - l.p0[0]) + 2 * u * (l.p1[0] - l.c[0]);
    const dy = 2 * a * (l.c[1] - l.p0[1]) + 2 * u * (l.p1[1] - l.c[1]);
    return [x, y, Math.atan2(dy, dx)];
  }

  type Placed = { x0: number; y0: number; x1: number; y1: number }[];

  /** Draws state names; returns the boxes of their letters (for the physical names to avoid). */
  function drawLabels(ctx: CanvasRenderingContext2D): Placed {
    const placed: Placed = [];
    const glyphBoxes: Placed = [];
    if (app.mapMode === 'terrain') return glyphBoxes;
    const k = transform.k;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const l of labels) {
      let size = l.size * k;
      if (size < (l.mapped ? 9 : 11)) continue;
      size = Math.min(size, l.mapped ? 64 : 30);
      if ((app.mapMode === 'story' || app.mapMode === 'people') && l.lane !== focusLane) continue;
      const text = l.text.toUpperCase();
      // Arc length of the curve in screen pixels.
      const N = 48;
      const pts: [number, number, number][] = [];
      const cum: number[] = [0];
      for (let i = 0; i <= N; i++) {
        const [x, y, a] = bezier(l, i / N);
        pts.push([transform.x + x * k, transform.y + y * k, a]);
        if (i) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
      }
      const arc = cum[N]!;
      ctx.font = `700 ${size}px Cinzel, serif`;
      const widths = [...text].map((ch) => ctx.measureText(ch).width);
      const gap = size * 0.32;
      let total = widths.reduce((s, w) => s + w, 0) + gap * (text.length - 1);
      if (total > arc) {
        const f = arc / total;
        size *= f;
        if (size < 8) continue;
        ctx.font = `700 ${size}px Cinzel, serif`;
        for (let i = 0; i < widths.length; i++) widths[i] = widths[i]! * f;
        total = arc;
      }
      const g = (total - widths.reduce((s, w) => s + w, 0)) / Math.max(1, text.length - 1);
      // Bounding box for collision checks.
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const capSize = l.caption ? Math.max(11, Math.min(16, size * 0.42)) : 0;
      const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) - size / 2, y1: Math.max(...ys) + size / 2 + capSize * 1.3 };
      if (placed.some((b) => b.x0 < box.x1 && b.x1 > box.x0 && b.y0 < box.y1 && b.y1 > box.y0)) continue;
      placed.push(box);
      let s = (arc - total) / 2;
      ctx.fillStyle = l.mapped ? 'rgba(24, 18, 12, 0.82)' : 'rgba(40, 32, 22, 0.6)';
      ctx.strokeStyle = 'rgba(236, 224, 196, 0.28)';
      ctx.lineWidth = Math.max(1, size * 0.08);
      for (let i = 0; i < text.length; i++) {
        const w = widths[i]!;
        const mid = s + w / 2;
        let j = 1;
        while (j < N && cum[j]! < mid) j++;
        const seg = cum[j]! - cum[j - 1]!;
        const f = seg ? (mid - cum[j - 1]!) / seg : 0;
        const p = pts[j - 1]!;
        const q = pts[j]!;
        const x = p[0] + (q[0] - p[0]) * f;
        const y = p[1] + (q[1] - p[1]) * f;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p[2]);
        ctx.strokeText(text[i]!, 0, 0);
        ctx.fillText(text[i]!, 0, 0);
        ctx.restore();
        glyphBoxes.push({ x0: x - size * 0.45, x1: x + size * 0.45, y0: y - size * 0.45, y1: y + size * 0.45 });
        s += w + g;
      }
      if (l.caption) {
        const [mx, my, a] = bezier(l, 0.5);
        const off = size * 0.55 + capSize * 0.6;
        ctx.save();
        ctx.translate(transform.x + mx * k - Math.sin(a) * off, transform.y + my * k + Math.cos(a) * off);
        ctx.rotate(a);
        ctx.font = `italic 600 ${capSize}px 'EB Garamond', Georgia, serif`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(236, 224, 196, 0.55)';
        ctx.strokeText(l.caption, 0, 0);
        ctx.fillStyle = 'rgba(24, 18, 12, 0.85)';
        ctx.fillText(l.caption, 0, 0);
        ctx.restore();
        const cx = transform.x + mx * k - Math.sin(a) * off, cy = transform.y + my * k + Math.cos(a) * off;
        const cw = ctx.measureText(l.caption).width / 2 + 2;
        glyphBoxes.push({ x0: cx - cw, x1: cx + cw, y0: cy - capSize * 0.6, y1: cy + capSize * 0.6 });
      }
    }
    ctx.restore();
    return glyphBoxes;
  }

  function drawBase() {
    const ctx = baseCanvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1b2a35';
    ctx.fillRect(0, 0, baseCanvas.width, baseCanvas.height);
    ctx.setTransform(dpr * transform.k, 0, 0, dpr * transform.k, dpr * transform.x, dpr * transform.y);
    drawRelief(ctx);
    drawShelf(ctx);
    drawWater(ctx);
    drawIce(ctx);
    drawTerritories(ctx);
    // Physical names avoid each other, the letters of the state names and the markers (drawn above).
    drawPhysicalLabels(ctx, [...drawLabels(ctx), ...markerBoxes(), ...panelBoxes()]);
  }

  // ---------- markers ----------

  function markerVisible(m: Marker): boolean {
    if (emphasized.has(m.id)) return true;
    const t = app.t;
    // The window is in years on the linear part of the scale and widens with it in deep time.
    const w = app.filters.markerWindow * yearsPerUnit(t);
    if (app.filters.tags.length && !m.tags.some((x) => app.filters.tags.includes(x))) return false;
    if (m.type === 'city' || m.type === 'monument') {
      const s = m.start ?? m.date;
      if (s && t < toAstro(s.year)) return false;
      if (m.end && t >= toAstro(m.end.year) + 1) return false;
      return true;
    }
    if (m.type === 'site') {
      // Archaeological sites show while they were in use (start–end), or around their date.
      const s = m.start ?? m.date;
      const e = m.end ?? m.date ?? m.start;
      if (!s || !e) return false;
      return t >= toAstro(s.year) - w && t < toAstro(e.year) + 1 + w;
    }
    let a: number, b: number;
    if (m.type === 'route' && m.waypoints) {
      const ys = m.waypoints.filter((p) => p.date).map((p) => toAstro(p.date!.year));
      if (!ys.length) return false;
      a = Math.min(...ys);
      b = Math.max(...ys) + 1;
    } else {
      [a, b] = spanOf(m);
    }
    if (Number.isNaN(a)) return false;
    return t >= a - w && t < b + w;
  }

  function markerScreen(m: Marker): [number, number] | null {
    if (!m.location) return null;
    const p = projection([m.location.lon, m.location.lat]);
    if (!p) return null;
    return [transform.x + p[0] * transform.k, transform.y + p[1] * transform.k];
  }

  function isCapital(m: Marker): boolean {
    const t = app.t;
    return (m.capitalOf ?? []).some((c) => toAstro(c.start) <= t && (c.end === undefined || t < toAstro(c.end) + 1));
  }

  const markerPaths = Object.fromEntries(Object.entries(MARKER_ICONS).map(([k, d]) => [k, new Path2D(d)]));

  function drawOverlay(now: number) {
    const ctx = overlayCanvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    const k = transform.k;
    const z = k / fitK;
    let animating = false;

    // Territory change flash (gained green-gold, lost red), fading out over 2.6 s.
    if (flash) {
      const age = (now - flash.start) / 2600;
      if (age >= 1) flash = null;
      else {
        animating = true;
        const a = 0.75 * (1 - age) ** 1.5;
        ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * transform.x, dpr * transform.y);
        if (flash.gained) {
          ctx.fillStyle = `rgba(150, 220, 110, ${a})`;
          ctx.fill(flash.gained);
        }
        if (flash.lost) {
          ctx.fillStyle = `rgba(230, 80, 60, ${a})`;
          ctx.fill(flash.lost);
        }
      }
    }

    // Hovered territory outline.
    if (hover?.feature) {
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * transform.x, dpr * transform.y);
      ctx.strokeStyle = 'rgba(255, 236, 180, 0.9)';
      ctx.lineWidth = 2 / k;
      ctx.stroke(hover.feature.path);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const storyMode = app.mode === 'story';
    const markersMode = app.mapMode === 'markers';

    // Routes.
    for (const m of data.markers) {
      if (m.type !== 'route' || !m.waypoints || !markerVisible(m)) continue;
      const pts = m.waypoints.map((w) => projection(w.coord)).filter((p): p is [number, number] => !!p);
      if (pts.length < 2) continue;
      const emph = emphasized.has(m.id);
      ctx.beginPath();
      pts.forEach((p, i) => {
        const x = transform.x + p[0] * k;
        const y = transform.y + p[1] * k;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.strokeStyle = storyMode && !emph ? 'rgba(220,200,160,0.35)' : 'rgba(240, 200, 110, 0.95)';
      ctx.lineWidth = emph || markersMode ? 3 : 2;
      ctx.setLineDash([9, 6]);
      ctx.lineDashOffset = -now / 60;
      ctx.stroke();
      ctx.setLineDash([]);
      animating = true;
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(transform.x + p[0] * k, transform.y + p[1] * k, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(240, 200, 110, 0.95)';
        ctx.fill();
      }
    }

    // Point markers. Draw in priority order and declutter: a symbol that would sit on top of one
    // already drawn is folded into it (shown as "+n"), and a label that would overlap another is skipped.
    // Zooming in separates them again.
    type Placed = { m: Marker; s: [number, number]; r: number; extra: number };
    const placed: Placed[] = [];
    const boxes: [number, number, number, number][] = [];
    // Capitals anchor their area; then the current entry's markers; then battles, cities, monuments.
    const prio = (m: Marker) => (isCapital(m) ? 0 : emphasized.has(m.id) ? 1 : m.type === 'battle' || m.type === 'siege' ? 2 : m.type === 'city' ? 3 : 4);
    const candidates = data.markers
      .filter((m) => m.type !== 'route' && markerVisible(m))
      .map((m) => ({ m, s: markerScreen(m) }))
      .filter((c): c is { m: Marker; s: [number, number] } => !!c.s && c.s[0] >= -20 && c.s[1] >= -20 && c.s[0] <= W + 20 && c.s[1] <= H + 20)
      .filter((c) => c.m.type !== 'city' || isCapital(c.m) || z >= 2.2 || emphasized.has(c.m.id))
      .sort((a, b) => prio(a.m) - prio(b.m));
    const folded = new Map<Placed, { m: Marker; s: [number, number] }[]>();
    for (const { m, s } of candidates) {
      const r = m.type === 'city' ? (isCapital(m) ? 7.5 : 4) : 12 * (emphasized.has(m.id) || markersMode ? 1.25 : 1);
      const hit = placed.find((p) => Math.hypot(p.s[0] - s[0], p.s[1] - s[1]) < p.r + r - 4);
      if (hit) {
        hit.extra++;
        folded.set(hit, [...(folded.get(hit) ?? []), { m, s }]);
        continue;
      }
      placed.push({ m, s, r, extra: 0 });
    }
    // Zoomed in, fan the folded markers out on a ring round their anchor, with a leader line to the
    // true position, instead of hiding them (e.g. the monuments of the city of Rome).
    if (z >= 20) {
      for (const [anchor, list] of folded) {
        const ring = anchor.r + 26;
        list.forEach(({ m, s }, i) => {
          // Start at the top and go round anticlockwise, keeping the right side (where labels go) free.
          const a = -Math.PI / 2 - (i * 2 * Math.PI) / Math.max(list.length + 2, 6);
          const pos: [number, number] = [anchor.s[0] + ring * Math.cos(a), anchor.s[1] + ring * Math.sin(a)];
          ctx.beginPath();
          ctx.moveTo(s[0], s[1]);
          ctx.lineTo(pos[0], pos[1]);
          ctx.strokeStyle = 'rgba(240, 225, 190, 0.7)';
          ctx.lineWidth = 1;
          ctx.stroke();
          placed.push({ m, s: pos, r: m.type === 'city' ? 4 : 10, extra: 0 });
        });
        anchor.extra = 0;
      }
    }
    drawnMarkers = placed.map((p) => ({ m: p.m, s: p.s }));
    const label = (text: string, x: number, y: number, size: number, own: number, force = false) => {
      ctx.font = `600 ${size}px "EB Garamond", serif`;
      const w = ctx.measureText(text).width;
      const box: [number, number, number, number] = [x - 2, y - size / 2 - 2, x + w + 2, y + size / 2 + 2];
      if (!force && boxes.some((b, i) => i !== own && b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) return;
      boxes.push(box);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20,16,12,0.85)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = '#f1e7d0';
      ctx.fillText(text, x, y);
    };
    // Symbols reserve their space before any label is placed.
    for (const p of placed) boxes.push([p.s[0] - p.r, p.s[1] - p.r, p.s[0] + p.r, p.s[1] + p.r]);
    placed.forEach(({ m, s, r, extra }, own) => {
      const emph = emphasized.has(m.id);
      const dim = storyMode && !emph && m.type !== 'city';
      ctx.globalAlpha = dim ? 0.4 : 1;
      const more = extra ? ` +${extra}` : '';
      if (m.type === 'city') {
        const cap = isCapital(m);
        ctx.beginPath();
        ctx.arc(s[0], s[1], cap ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = cap ? '#f3d98a' : '#efe6d2';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#1a140e';
        ctx.stroke();
        if (cap) {
          ctx.beginPath();
          ctx.arc(s[0], s[1], 7.5, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(243, 217, 138, 0.8)';
          ctx.stroke();
        }
        // Capitals are always labelled; they are drawn first, so others give way to them.
        if (z >= 3 || emph || cap) label(m.title + more, s[0] + r + 4, s[1], cap ? 14 : 12, own, cap);
      } else {
        const scale = emph || markersMode ? 1.25 : 1;
        ctx.save();
        ctx.translate(s[0], s[1]);
        ctx.beginPath();
        ctx.arc(0, 0, 12 * scale, 0, Math.PI * 2);
        ctx.fillStyle = m.type === 'battle' ? 'rgba(120, 28, 20, 0.88)' : m.type === 'siege' ? 'rgba(90, 60, 25, 0.9)' : m.type === 'site' ? 'rgba(78, 84, 46, 0.9)' : 'rgba(40, 60, 80, 0.88)';
        ctx.fill();
        ctx.lineWidth = emph ? 2.5 : 1.5;
        ctx.strokeStyle = emph ? '#ffd877' : '#e9d6a6';
        ctx.stroke();
        const icon = markerPaths[m.type];
        if (icon) {
          ctx.scale(scale, scale);
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#f6ead0';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke(icon);
        }
        ctx.restore();
        if (emph || z >= 4) label(m.title + more, s[0] + r + 4, s[1], 12, own);
        else if (extra) label(`+${extra}`, s[0] + r + 2, s[1] - 10, 11, own);
      }
      ctx.globalAlpha = 1;
    });
    // A place shown from a text link: pulsing pin with its name.
    const pin = app.placePin ? data.placeById.get(app.placePin) : null;
    if (pin?.location) {
      const p = projection([pin.location.lon, pin.location.lat]);
      if (p) {
        const x = transform.x + p[0] * k;
        const y = transform.y + p[1] * k;
        const pulse = (now / 1200) % 1;
        ctx.beginPath();
        ctx.arc(x, y, 8 + pulse * 22, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 216, 119, ${0.9 * (1 - pulse)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y - 22, 9, Math.PI * 0.72, Math.PI * 0.28);
        ctx.closePath();
        ctx.fillStyle = '#c0392b';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#2a120c';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y - 22, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#f6ead0';
        ctx.fill();
        ctx.font = '600 14px "EB Garamond", serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(20,16,12,0.9)';
        ctx.strokeText(pin.name, x + 13, y - 24);
        ctx.fillStyle = '#ffe9b0';
        ctx.fillText(pin.name, x + 13, y - 24);
        animating = true;
      }
    }
    if (!animating) overlayDirty = false;
    return animating;
  }

  // ---------- interaction ----------

  function hitTest(sx: number, sy: number): Hover {
    // Markers first (screen distance), then territories (topmost first).
    let best: Marker | undefined;
    let bestD = 14;
    for (const m of data.markers) {
      if (m.type !== 'route' || !m.waypoints || !markerVisible(m)) continue;
      for (const w of m.waypoints) {
        const p = projection(w.coord);
        if (!p) continue;
        const d = Math.hypot(transform.x + p[0] * transform.k - sx, transform.y + p[1] * transform.k - sy);
        if (d < bestD) {
          bestD = d;
          best = m;
        }
      }
    }
    // Point markers: only those actually drawn (decluttering folds some into their neighbours).
    for (const { m, s } of drawnMarkers) {
      const d = Math.hypot(s[0] - sx, s[1] - sy);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (best) return { x: sx, y: sy, marker: best };
    const wx = (sx - transform.x) / transform.k;
    const wy = (sy - transform.y) / transform.k;
    const inside = (f: MapFeature) =>
      wx >= f.box.x0 && wx <= f.box.x1 && wy >= f.box.y0 && wy <= f.box.y1 && hitCtx.isPointInPath(f.path, wx, wy);
    for (const [, kf] of keyframes) for (const f of [...kf.features].reverse()) if (inside(f)) return { x: sx, y: sy, feature: f };
    const overridden = new Set(keyframes.keys());
    for (let i = snapshot.length - 1; i >= 0; i--) {
      const f = snapshot[i]!;
      if (f.lane && overridden.has(f.lane)) continue;
      if (inside(f)) return { x: sx, y: sy, feature: f };
    }
    return { x: sx, y: sy };
  }

  let moveRaf = 0;
  function onMove(ev: PointerEvent) {
    if (ev.buttons) return;
    const r = overlayCanvas.getBoundingClientRect();
    const sx = ev.clientX - r.left;
    const sy = ev.clientY - r.top;
    cancelAnimationFrame(moveRaf);
    moveRaf = requestAnimationFrame(() => {
      const h = hitTest(sx, sy);
      const changed = h.feature !== hover?.feature || h.marker !== hover?.marker;
      hover = h.feature || h.marker ? h : null;
      if (changed) overlayDirty = true;
      overlayCanvas.style.cursor = h.marker || h.feature?.lane ? 'pointer' : 'grab';
    });
  }

  function onClick(ev: MouseEvent) {
    app.placePin = null;
    const r = overlayCanvas.getBoundingClientRect();
    const h = hitTest(ev.clientX - r.left, ev.clientY - r.top);
    if (h.marker) {
      // A marker on the map is there at the current date, so its entry opens without moving the time.
      if (h.marker.entry && data.entryById.has(h.marker.entry) && data.entryById.get(h.marker.entry)!.type !== 'overview') app.openEntry(h.marker.entry);
      else app.markerCard = h.marker.id;
      return;
    }
    const f = h.feature;
    if (!f) return;
    // Clicking a territory opens its country window at the current date and never moves the time
    // (owner, 2026-12-16).
    const realm = realmForFeature(data.realms, f, app.t);
    const near = { x: ev.clientX, y: ev.clientY };
    if (realm) app.openCountry({ realm: realm.id }, near);
    else if (f.lane) app.openCountry({ lane: f.lane, name: f.mapName ?? (f.key.startsWith('s') ? f.name : undefined) }, near);
    else if (f.province) {
      const g = governedProvinces().get(f.province);
      if (g?.[0]) openPerson(g[0], ev);
    }
  }

  const hoverInfo = $derived.by(() => {
    if (!hover) return null;
    if (hover.marker) {
      const m = hover.marker;
      return {
        kicker: m.type + (m.date ? ` · ${formatDate(m.date)}` : m.start ? ` · ${formatRange(m.start, m.end)}` : ''),
        title: m.title,
        lines: [m.sides?.join(' vs. '), m.outcome, m.location && m.location.confidence !== 'high' ? `Location: ${m.location.confidence} confidence${m.location.note ? ` (${m.location.note})` : ''}` : undefined].filter(Boolean) as string[],
      };
    }
    const f = hover.feature!;
    const lane = f.lane ? data.laneById.get(f.lane) : null;
    const realm = realmForFeature(data.realms, f, app.t);
    const lines: string[] = [];
    if (realm && !lane) lines.push('Click for details');
    if (lane) {
      const own = realm ? data.realmRulersAt(realm, app.t) : [];
      const rulers = own.length ? own : realm ? [] : data.rulersAt(lane.id, app.t);
      if (rulers.length) lines.push(`${formatYear(app.year)}: ${rulers.map((r) => r.title).join(', ')}`);
      const STATUS: Record<string, string> = {
        province: 'Province',
        client: 'Client state',
        ally: 'Allied territory',
        sphere: 'Outpost or sphere of influence, not ruled from the centre',
        breakaway: 'Breakaway state',
      };
      if (f.status && STATUS[f.status]) {
        const of = f.of ? data.realmById.get(f.of)?.name : undefined;
        lines.push(STATUS[f.status]! + (of ? ` of ${of}` : ''));
      }
      lines.push('Click for details');
    }
    if (f.province) {
      const g = governedProvinces().get(f.province);
      if (g) lines.push(`Governor: ${g.map((id) => data.personById.get(id)?.displayName ?? data.personById.get(id)?.name).join(', ')}`);
    }
    return { kicker: lane ? lane.name : 'Territory', title: (realm && f.key.startsWith('s') ? realm.name : f.name) || lane?.name || '', lines };
  });

  // ---------- lifecycle ----------

  onMount(() => {
    resize();
    zoomBehavior = d3zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([fitK * 0.8, fitK * 64])
      .on('zoom', (e: { transform: ZoomTransform }) => {
        transform = e.transform;
        baseDirty = overlayDirty = true;
      });
    const sel = select(overlayCanvas);
    sel.call(zoomBehavior).on('dblclick.zoom', null);
    // Initial view: the Mediterranean.
    const c = projection([16, 39])!;
    const k = fitK * 4.2;
    const [scx, scy] = visibleCenterScreen();
    zoomBehavior.transform(sel, zoomIdentity.translate(scx - c[0] * k, scy - c[1] * k).scale(k));
    if (pendingFly) {
      const f = pendingFly;
      pendingFly = null;
      flyTo(f.center, f.zoom);
    }

    loadBase().then((b) => {
      base = b;
      baseDirty = true;
    });
    // Fonts affect label metrics.
    document.fonts?.ready.then(() => (baseDirty = true));

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    let raf = 0;
    const frame = (now: number) => {
      if (baseDirty) {
        baseDirty = false;
        drawBase();
        overlayDirty = true;
      }
      if (overlayDirty || flash) drawOverlay(now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  });

  const MODES: { id: MapMode; label: string; key: string }[] = [
    { id: 'political', label: 'Political', key: 'Q' },
    { id: 'terrain', label: 'Terrain', key: 'W' },
    { id: 'story', label: 'Story', key: 'E' },
    { id: 'markers', label: 'Markers', key: 'R' },
    { id: 'people', label: 'People', key: 'T' },
  ];
</script>

<div class="map" bind:this={container}>
  <canvas class="layer" bind:this={baseCanvas} aria-hidden="true"></canvas>
  <canvas
    class="layer interactive"
    bind:this={overlayCanvas}
    aria-label="World map. Drag to pan, scroll to zoom, click a territory or marker to open it."
    onpointermove={onMove}
    onpointerleave={() => {
      hover = null;
      overlayDirty = true;
    }}
    onclick={onClick}
  ></canvas>

  {#if hover && hoverInfo}
    <div class="hovercard frame" style="left:{Math.min(hover.x + 16, W - 300)}px; top:{Math.min(hover.y + 16, H - 140)}px">
      <div class="kicker">{hoverInfo.kicker}</div>
      <div class="title">{hoverInfo.title}</div>
      {#each hoverInfo.lines as line, i (i)}<div class="line">{line}</div>{/each}
    </div>
  {/if}

  <!-- Beside the reading panel; with the panel collapsed, below its tab (which sits top left). -->
  <div
    class="bordernote frame"
    style="left:{app.panelCollapsed || !app.entryId ? 16 : app.panelWidth + 24}px; top:{app.panelCollapsed && app.entryId ? 112 : 62}px"
  >
    {#if snapshotYear !== null}
      Borders: snapshot of {formatYear(snapshotYear)} (nearest available)
    {/if}
    {#if seaLevel !== null && seaLevel <= -5}
      <div title="Coastline from today's sea floor at this sea level (no correction for the land rising or sinking under the ice); dashed line: today's coast">
        Sea level: about {-seaLevel} m lower than today
      </div>
    {/if}
    {#if ice}
      <div title="Ice sheets: PaleoMIST 1.0 (Gowan et al. 2021), CC BY 4.0; mountain glaciers not shown">
        Ice sheets: reconstruction for {formatYear(Math.round(fromAstro(1950 - ice.age) / 50) * 50, { approx: true })}
      </div>
    {/if}
    {#each keyframeInfo as k (k.lane)}
      <div>{data.laneById.get(k.lane)?.name}: hand-made map of {formatYear(k.year)}{k.confidence ? `, ${k.confidence} confidence` : ''}</div>
    {/each}
  </div>

  <div class="modes frame" style="right:{app.outlinerOpen ? 290 : 14}px; bottom:{(app.drawerOpen ? app.drawerHeight : 0) + 66}px" role="toolbar" aria-label="Map modes">
    <Icon name="map" size={16} />
    {#each MODES as m (m.id)}
      <button class:active={app.mapMode === m.id} onclick={() => (app.mapMode = m.id)} title="{m.label} map mode ({m.key})">
        {m.label}
      </button>
    {/each}
  </div>
</div>

<style>
  .map {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  .layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .interactive {
    cursor: grab;
  }
  .hovercard {
    position: absolute;
    pointer-events: none;
    padding: 0.4rem 0.7rem;
    max-width: 290px;
    font-size: 0.9rem;
    z-index: 5;
  }
  .kicker {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--accent);
  }
  .title {
    font-weight: 600;
  }
  .line {
    color: var(--text-dim);
    font-size: 0.85rem;
  }
  .bordernote {
    position: absolute;
    padding: 0.2rem 0.6rem;
    font-size: 0.78rem;
    color: var(--text-dim);
    z-index: 4;
    pointer-events: none;
  }
  .modes {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem 0.4rem;
    z-index: 4;
    color: var(--accent);
  }
  .modes button {
    background: transparent;
    border: 1px solid transparent;
    color: var(--text-dim);
    font-size: 0.8rem;
    padding: 0.1rem 0.45rem;
    border-radius: 2px;
    cursor: pointer;
  }
  .modes button:hover {
    color: var(--text);
  }
  .modes button.active {
    color: var(--text);
    border-color: var(--frame-border-light);
    background: rgba(201, 166, 90, 0.18);
  }
</style>
