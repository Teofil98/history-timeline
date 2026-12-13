import MarkdownIt from 'markdown-it';
import type { MarkdownIt as MarkdownItInstance, StateInline } from 'markdown-it';

/**
 * Link syntax inside content bodies:
 *   [[p:person-id]]            person, shown with the person's display name
 *   [[p:person-id|Scipio]]     person, custom text
 *   [[e:entry-id]] / [[e:entry-id|text]]   another entry
 *   [[t:term-id]] / [[t:term-id|text]]     a glossary term (content/glossary.yaml), shown as a tooltip
 *   [[l:place-id]] / [[l:place-id|text]]   a place (content/places/*.yaml): tooltip, click shows it on the map
 */
export const LINK_RE = /\[\[(p|e|t|l):([a-z0-9]+(?:-[a-z0-9]+)*)(?:\|([^\]\n]+))?\]\]/g;

export type LinkKind = 'p' | 'e' | 't' | 'l';

export interface LinkRef {
  kind: LinkKind;
  id: string;
  text?: string;
}

export function extractLinks(md: string): LinkRef[] {
  const out: LinkRef[] = [];
  for (const m of md.matchAll(LINK_RE)) {
    out.push({ kind: m[1] as LinkKind, id: m[2]!, text: m[3] });
  }
  return out;
}

export type NameResolver = (kind: LinkKind, id: string) => string | undefined;

export function createRenderer(resolve: NameResolver): MarkdownItInstance {
  // Raw HTML is disabled: content is Markdown only. The browser sanitizes again (DOMPurify).
  const md = new MarkdownIt({ html: false, linkify: false, typographer: true });

  md.inline.ruler.before('link', 'wiki_link', (state: StateInline, silent: boolean) => {
    const src = state.src.slice(state.pos);
    if (!src.startsWith('[[')) return false;
    const m = /^\[\[(p|e|t|l):([a-z0-9]+(?:-[a-z0-9]+)*)(?:\|([^\]\n]+))?\]\]/.exec(src);
    if (!m) return false;
    if (!silent) {
      const kind = m[1] as LinkKind;
      const id = m[2]!;
      const text = m[3] ?? resolve(kind, id) ?? id;
      const attr = ({ p: ['person', 'person-link'], e: ['entry', 'entry-link'], t: ['term', 'term-link'], l: ['place', 'place-link'] } as const)[kind];
      const open = state.push('link_open', 'a', 1);
      open.attrSet('href', `#${attr[0]}=${id}`);
      open.attrSet('class', attr[1]);
      open.attrSet(`data-${attr[0]}`, id);
      const t = state.push('text', '', 0);
      t.content = text;
      state.push('link_close', 'a', -1);
    }
    state.pos += m[0].length;
    return true;
  });

  // External links open in the normal browser.
  const defaultOpen =
    md.renderer.rules.link_open ??
    ((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));
  md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
    const href = String(tokens[idx]!.attrGet('href') ?? '');
    if (/^https?:/i.test(href)) {
      tokens[idx]!.attrSet('target', '_blank');
      tokens[idx]!.attrSet('rel', 'noopener noreferrer');
    }
    return defaultOpen(tokens, idx, opts, env, self);
  };
  return md;
}

export interface Section {
  id: string;
  title: string;
  markdown: string;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Split a body into its "## " sections. Text before the first heading becomes an untitled intro. */
export function splitSections(body: string): Section[] {
  const sections: Section[] = [];
  let current: Section | null = null;
  const intro: string[] = [];
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^(```|~~~)/.test(line)) inFence = !inFence;
    const h = !inFence ? /^##\s+(.+?)\s*#*\s*$/.exec(line) : null;
    if (h) {
      current = { id: slugify(h[1]!), title: h[1]!, markdown: '' };
      sections.push(current);
    } else if (current) {
      current.markdown += line + '\n';
    } else {
      intro.push(line);
    }
  }
  const introText = intro.join('\n').trim();
  if (introText) sections.unshift({ id: 'intro', title: '', markdown: introText });
  return sections.map((s) => ({ ...s, markdown: s.markdown.trim() }));
}

export function wordCount(md: string): number {
  const text = md
    .replace(LINK_RE, (_m, _k, id: string, t?: string) => t ?? id)
    .replace(/[#*_>`\-[\]()]/g, ' ');
  return text.split(/\s+/).filter(Boolean).length;
}
