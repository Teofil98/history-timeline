/** Shared horizontal mapping for the bottom strip and the lanes drawer. */
import { app } from '../state/app.svelte';
import { tToU, uToT, U_MAX, U_MIN } from './scale';

/** Both the strip and the drawer reserve these gutters, so their tracks line up exactly. */
export const GUTTER_LEFT = 200;
export const GUTTER_RIGHT = 16;

/** Narrowest window: about a decade. */
export const MIN_SPAN_U = 8;
export const MAX_SPAN_U = U_MAX - U_MIN;

export function uToX(u: number, width: number): number {
  return ((u - app.viewU0) / (app.viewU1 - app.viewU0)) * width;
}

export function xToU(x: number, width: number): number {
  return app.viewU0 + (x / width) * (app.viewU1 - app.viewU0);
}

export function tToX(t: number, width: number): number {
  return uToX(tToU(t), width);
}

export function xToT(x: number, width: number): number {
  return uToT(xToU(x, width));
}

export function setView(u0: number, u1: number): void {
  let span = Math.min(MAX_SPAN_U, Math.max(MIN_SPAN_U, u1 - u0));
  let a = (u0 + u1) / 2 - span / 2;
  if (a < U_MIN) a = U_MIN;
  if (a + span > U_MAX) a = U_MAX - span;
  if (a < U_MIN) {
    a = U_MIN;
    span = U_MAX - U_MIN;
  }
  app.viewU0 = a;
  app.viewU1 = a + span;
}

export function zoomAround(u: number, factor: number): void {
  const a = app.viewU0;
  const b = app.viewU1;
  setView(u - (u - a) * factor, u + (b - u) * factor);
}

export function panBy(du: number): void {
  setView(app.viewU0 + du, app.viewU1 + du);
}

/** Keep t inside the visible window (used while playing). */
export function ensureVisible(t: number): void {
  const u = tToU(t);
  const span = app.viewU1 - app.viewU0;
  if (u < app.viewU0 + span * 0.02) setView(u - span * 0.1, u + span * 0.9);
  else if (u > app.viewU1 - span * 0.05) setView(u - span * 0.8, u + span * 0.2);
}

/** Visible span in years (for level of detail). */
export function visibleYears(): number {
  return uToT(app.viewU1) - uToT(app.viewU0);
}
