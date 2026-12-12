import type { Person } from '../data/types';

/** Role groups for "People in this entry" (PLAN.md 20.3), in display order. */
export const ROLE_GROUPS: { title: string; roles: string[] }[] = [
  { title: 'Rulers', roles: ['ruler', 'co-ruler', 'usurper', 'heir', 'client-king'] },
  { title: 'Generals and admirals', roles: ['general', 'admiral', 'soldier'] },
  { title: 'Senators and magistrates', roles: ['consul', 'dictator', 'censor', 'praetor', 'tribune', 'senator', 'diplomat', 'reformer'] },
  { title: 'Governors and officials', roles: ['governor', 'prefect', 'local-lord'] },
  { title: 'Foreign figures', roles: ['foreign-ruler', 'foreign-general'] },
  { title: 'Writers and thinkers', roles: ['writer', 'historian', 'poet', 'philosopher', 'scientist', 'physician', 'jurist', 'architect'] },
  { title: 'Religious figures', roles: ['religious-leader', 'priest', 'saint', 'martyr', 'heretic'] },
  { title: 'Women of influence', roles: ['empress-queen', 'noblewoman'] },
];

export function groupPeople(people: Person[], familyOf?: Person): { title: string; people: Person[] }[] {
  const family = new Set<string>();
  if (familyOf?.family) {
    const f = familyOf.family;
    for (const id of [f.father, f.mother, f.adoptiveFather, ...(f.spouses ?? []), ...(f.children ?? []), ...(f.siblings ?? []), ...(f.adoptedChildren ?? [])])
      if (id) family.add(id);
  }
  const out: { title: string; people: Person[] }[] = [];
  const placed = new Set<string>();
  if (family.size) {
    const fam = people.filter((p) => family.has(p.id));
    if (fam.length) {
      out.push({ title: 'Family', people: fam });
      fam.forEach((p) => placed.add(p.id));
    }
  }
  for (const g of ROLE_GROUPS) {
    const list = people.filter((p) => !placed.has(p.id) && p.roles.some((r) => g.roles.includes(r)));
    if (list.length) {
      out.push({ title: g.title, people: list });
      list.forEach((p) => placed.add(p.id));
    }
  }
  const rest = people.filter((p) => !placed.has(p.id));
  if (rest.length) out.push({ title: 'Others', people: rest });
  return out;
}
