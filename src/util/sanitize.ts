/**
 * All rendered HTML (entry bodies, glossary definitions) passes through DOMPurify before it
 * reaches the page (PLAN.md 4). The build already escapes raw HTML in Markdown; this is the
 * second line of defence. Only the attributes our link syntax produces are kept.
 */
import DOMPurify from 'dompurify';

const CONFIG = {
  ALLOWED_TAGS: ['p', 'a', 'em', 'strong', 'i', 'b', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3', 'h4', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'br', 'hr', 'code', 'sup', 'sub', 'span'],
  ALLOWED_ATTR: ['href', 'class', 'data-person', 'data-entry', 'data-term', 'target', 'rel', 'title'],
  ALLOWED_URI_REGEXP: /^(?:https?:|#)/i,
};

const cache = new Map<string, string>();

export function safeHtml(html: string | null | undefined): string {
  if (!html) return '';
  let out = cache.get(html);
  if (out === undefined) {
    out = DOMPurify.sanitize(html, CONFIG) as string;
    if (cache.size > 2000) cache.clear();
    cache.set(html, out);
  }
  return out;
}
