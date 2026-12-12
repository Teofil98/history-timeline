import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/** All files under dir (recursive), sorted, forward-slash independent. Skips dotfiles. */
export function walk(dir: string, filter: (p: string) => boolean = () => true): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p, filter));
    else if (filter(p)) out.push(p);
  }
  return out.sort();
}

/** Stable hash of the contents (and relative paths) of the given files and directories. */
export function hashPaths(root: string, paths: string[]): string {
  const h = crypto.createHash('sha256');
  for (const p of paths) {
    const abs = path.join(root, p);
    if (!fs.existsSync(abs)) {
      h.update(`missing:${p}\n`);
      continue;
    }
    const files = fs.statSync(abs).isDirectory() ? walk(abs) : [abs];
    for (const f of files) {
      h.update(path.relative(root, f).split(path.sep).join('/'));
      h.update('\0');
      h.update(fs.readFileSync(f));
      h.update('\0');
    }
  }
  return h.digest('hex');
}

export function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
}
