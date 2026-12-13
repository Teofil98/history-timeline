/**
 * Nested, lockable tooltips (PLAN.md 6.0).
 *  - Hovering an anchor shows a tooltip after a short delay.
 *  - Keeping the cursor still for LOCK_MS (or pressing Shift) locks it: it stays open
 *    while the cursor is on it, and anchors inside it open nested tooltips.
 *  - A tooltip stays while its anchor or (if locked) the tooltip itself or any child is hovered.
 */
import { showDate, showPlace } from '../state/nav.svelte';
import type { HistDate } from '../util/years';

/** Parse a rendered date link's data-date ("-716/7/7"). */
export function parseDateAttr(v: string): HistDate | null {
  const [y, m, d] = v.split('/').map(Number);
  if (!Number.isInteger(y) || y === 0) return null;
  return { year: y!, ...(m ? { month: m } : {}), ...(d ? { day: d } : {}) };
}

export type TipContent =
  | { kind: 'person'; id: string }
  | { kind: 'entry'; id: string }
  | { kind: 'term'; id: string }
  | { kind: 'tag'; id: string }
  | { kind: 'role'; id: string }
  | { kind: 'office'; lane: string; id: string }
  | { kind: 'ref'; id: string }
  | { kind: 'marker'; id: string }
  | { kind: 'place'; id: string }
  | { kind: 'date'; date: HistDate }
  | { kind: 'lane'; id: string }
  | { kind: 'text'; title?: string; body: string };

export interface Tip {
  uid: number;
  content: TipContent;
  rect: { left: number; top: number; right: number; bottom: number };
  locked: boolean;
  lockStarted: number;
  anchorHover: boolean;
  tipHover: boolean;
}

export const SHOW_MS = 220;
export const LOCK_MS = 1000;
const HIDE_MS = 160;

function sameContent(a: TipContent, b: TipContent): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

class TooltipManager {
  stack = $state<Tip[]>([]);
  private uid = 1;
  private showTimer: ReturnType<typeof setTimeout> | null = null;
  private lockTimer: ReturnType<typeof setTimeout> | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private anchors = new Map<Element, number>(); // anchor element → level

  levelOf(el: Element): number {
    const host = el.closest('[data-tip-level]');
    return host ? Number(host.getAttribute('data-tip-level')) + 1 : 0;
  }

  enter(el: Element, content: TipContent): void {
    const level = this.levelOf(el);
    // Under a level that is not locked, nested anchors are inert.
    if (level > 0 && !this.stack[level - 1]?.locked) return;
    this.anchors.set(el, level);
    if (this.showTimer) clearTimeout(this.showTimer);
    const existing = this.stack[level];
    if (existing && sameContent(existing.content, content)) {
      existing.anchorHover = true;
      return;
    }
    const delay = this.stack.length > level ? 60 : SHOW_MS;
    this.showTimer = setTimeout(() => {
      if (!el.isConnected || !this.anchors.has(el)) return;
      const r = el.getBoundingClientRect();
      const tip: Tip = {
        uid: this.uid++,
        content,
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        locked: false,
        lockStarted: performance.now(),
        anchorHover: true,
        tipHover: false,
      };
      this.stack = [...this.stack.slice(0, level), tip];
      this.armLock(level);
    }, delay);
  }

  leave(el: Element): void {
    const level = this.anchors.get(el);
    this.anchors.delete(el);
    if (this.showTimer) clearTimeout(this.showTimer);
    if (level === undefined) return;
    const tip = this.stack[level];
    if (tip) tip.anchorHover = false;
    this.scheduleCheck();
  }

  tipEnter(level: number): void {
    const tip = this.stack[level];
    if (tip) tip.tipHover = true;
    if (this.hideTimer) clearTimeout(this.hideTimer);
  }

  tipLeave(level: number): void {
    const tip = this.stack[level];
    if (tip) tip.tipHover = false;
    this.scheduleCheck();
  }

  /** Shift locks the topmost tooltip immediately. */
  lockTop(): void {
    const top = this.stack[this.stack.length - 1];
    if (top && !top.locked) top.locked = true;
  }

  clear(): void {
    this.stack = [];
    this.anchors.clear();
  }

  private armLock(level: number): void {
    if (this.lockTimer) clearTimeout(this.lockTimer);
    this.lockTimer = setTimeout(() => {
      const tip = this.stack[level];
      if (tip && (tip.anchorHover || tip.tipHover)) tip.locked = true;
    }, LOCK_MS);
  }

  private scheduleCheck(): void {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.check(), HIDE_MS);
  }

  private check(): void {
    const keep: boolean[] = [];
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const t = this.stack[i]!;
      keep[i] = t.anchorHover || (t.locked && t.tipHover) || (keep[i + 1] ?? false);
    }
    const cut = keep.findIndex((k) => !k);
    if (cut >= 0) this.stack = this.stack.slice(0, cut);
  }
}

export const tooltips = new TooltipManager();

/** Svelte action: `use:tip={{ kind: 'person', id }}`. */
export function tip(node: HTMLElement, content: TipContent | null) {
  let current = content;
  const onEnter = () => current && tooltips.enter(node, current);
  const onLeave = () => tooltips.leave(node);
  node.addEventListener('mouseenter', onEnter);
  node.addEventListener('mouseleave', onLeave);
  node.addEventListener('focus', onEnter);
  node.addEventListener('blur', onLeave);
  return {
    update(c: TipContent | null) {
      current = c;
    },
    destroy() {
      node.removeEventListener('mouseenter', onEnter);
      node.removeEventListener('mouseleave', onLeave);
      node.removeEventListener('focus', onEnter);
      node.removeEventListener('blur', onLeave);
      tooltips.leave(node);
    },
  };
}

/**
 * Svelte action for rendered HTML (entry bodies, glossary definitions): links carrying
 * data-person / data-entry / data-term / data-place / data-date get tooltips, and clicks open them
 * (a date link moves the timeline to that date).
 */
export function richLinks(
  node: HTMLElement,
  handlers: { person: (id: string, ev: MouseEvent) => void; entry: (id: string) => void },
) {
  let h = handlers;
  const target = (ev: Event) => (ev.target as Element | null)?.closest?.('[data-person],[data-entry],[data-term],[data-place],[data-date]') as HTMLElement | null;
  const contentOf = (el: HTMLElement): TipContent | null => {
    if (el.dataset.person) return { kind: 'person', id: el.dataset.person };
    if (el.dataset.entry) return { kind: 'entry', id: el.dataset.entry };
    if (el.dataset.term) return { kind: 'term', id: el.dataset.term };
    if (el.dataset.place) return { kind: 'place', id: el.dataset.place };
    if (el.dataset.date) {
      const date = parseDateAttr(el.dataset.date);
      return date ? { kind: 'date', date } : null;
    }
    return null;
  };
  let current: HTMLElement | null = null;
  const over = (ev: Event) => {
    const el = target(ev);
    if (el === current) return;
    if (current) tooltips.leave(current);
    current = el;
    const c = el && contentOf(el);
    if (el && c) tooltips.enter(el, c);
  };
  const out = (ev: MouseEvent) => {
    if (!current) return;
    const to = ev.relatedTarget as Node | null;
    if (to && current.contains(to)) return;
    tooltips.leave(current);
    current = null;
  };
  const click = (ev: MouseEvent) => {
    const el = target(ev);
    if (!el) return;
    if (el.dataset.person) {
      ev.preventDefault();
      h.person(el.dataset.person, ev);
    } else if (el.dataset.entry) {
      ev.preventDefault();
      h.entry(el.dataset.entry);
    } else if (el.dataset.term) {
      ev.preventDefault();
    } else if (el.dataset.place) {
      ev.preventDefault();
      showPlace(el.dataset.place);
    } else if (el.dataset.date) {
      ev.preventDefault();
      const date = parseDateAttr(el.dataset.date);
      if (date) showDate(date);
    }
  };
  node.addEventListener('mouseover', over);
  node.addEventListener('mouseout', out);
  node.addEventListener('click', click);
  return {
    update(nh: typeof handlers) {
      h = nh;
    },
    destroy() {
      node.removeEventListener('mouseover', over);
      node.removeEventListener('mouseout', out);
      node.removeEventListener('click', click);
      if (current) tooltips.leave(current);
    },
  };
}
