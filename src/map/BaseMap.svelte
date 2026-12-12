<script lang="ts">
  import { onMount } from 'svelte';
  import { geoEqualEarth, geoPath, geoGraticule10 } from 'd3-geo';
  import { feature } from 'topojson-client';
  import type { Topology, GeometryCollection } from 'topojson-specification';
  import type { FeatureCollection } from 'geojson';
  import { loadJson } from '../data/load';

  let canvas: HTMLCanvasElement;
  let land: FeatureCollection | null = null;
  let error = $state<string | null>(null);

  function draw() {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const css = getComputedStyle(document.documentElement);
    ctx.fillStyle = css.getPropertyValue('--sea').trim();
    ctx.fillRect(0, 0, w, h);

    const projection = geoEqualEarth().fitExtent(
      [
        [20, 20],
        [w - 20, h - 20],
      ],
      { type: 'Sphere' },
    );
    const path = geoPath(projection, ctx);

    ctx.beginPath();
    path(geoGraticule10());
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    if (land) {
      ctx.beginPath();
      path(land);
      ctx.fillStyle = css.getPropertyValue('--land').trim();
      ctx.fill();
      ctx.strokeStyle = css.getPropertyValue('--land-edge').trim();
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }

  onMount(() => {
    loadJson<Topology>('geo/base/land-50m.topo.json')
      .then((topo) => {
        const key = Object.keys(topo.objects)[0]!;
        land = feature(topo, topo.objects[key] as GeometryCollection) as FeatureCollection;
        draw();
      })
      .catch((e: Error) => (error = e.message));
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    draw();
    return () => ro.disconnect();
  });
</script>

<canvas bind:this={canvas} class="map" aria-label="World map"></canvas>
{#if error}<p class="map-error frame">{error}</p>{/if}

<style>
  .map {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .map-error {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 1rem 1.5rem;
  }
</style>
