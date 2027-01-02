/* Trip builder: a simple day-by-day plan from listings that exist in the app (never invented places).
   Input: the arrival island, days (1–7), interests. Output: days with items (each a real listing, with its app link) and the estimated total. */
export interface TL { kind: 'stay' | 'rental' | 'food' | 'tour'; id: string; name: string; town: string; island: string; price: number | null; href: string; tags: string }
export interface Plan { island: string; days: { n: number; items: { text: string; l?: TL }[] }[]; stay?: TL; ride?: TL; food: TL[]; tours: TL[]; total: number; lines: { label: string; amount: number }[]; nights: number; empty: boolean }
const KW: Record<string, RegExp> = { beach: /beach|island|hopping|snorkel|sandbar|swim/i, diving: /div|snorkel|reef|underwater/i, hiking: /trek|hik|falls|mount|trail|peak|waterfall/i, food: /food|culture|heritage|market|cook/i };
const cheapest = (L: TL[]) => L.filter(l => l.price != null).sort((a, b) => (a.price as number) - (b.price as number))[0] || L[0];
export function plan(all: TL[], island: string, days: number, likes: string[]): Plan {
  days = Math.min(7, Math.max(1, Math.round(days) || 1)); const on = all.filter(l => l.island === island), nights = Math.max(1, days - 1);
  const stay = cheapest(on.filter(l => l.kind === 'stay')), ride = cheapest(on.filter(l => l.kind === 'rental'));
  const food = on.filter(l => l.kind === 'food'), tours = on.filter(l => l.kind === 'tour' && (!likes.length || likes.some(k => KW[k] && KW[k].test(l.tags))));
  const D: Plan['days'] = [];
  for (let d = 1; d <= days; d++) { const items: Plan['days'][0]['items'] = [];
    if (d === 1) { items.push({ text: 'arrive' }); if (ride) items.push({ text: 'ride', l: ride }); if (stay) items.push({ text: 'stay', l: stay }); }
    const tour = tours.length && d > 1 && (d < days || days === 2) ? tours[(d - 2) % tours.length] : null;
    if (tour) items.push({ text: 'tour', l: tour }); else if (d > 1 && d < days) items.push({ text: 'free' });
    if (food.length && (likes.includes('food') || d === 1 || food.length > 1)) items.push({ text: 'eat', l: food[(d - 1) % food.length] });
    if (d === days && days > 1) items.push({ text: 'last' });
    D.push({ n: d, items }); }
  const lines: Plan['lines'] = []; if (stay && stay.price) lines.push({ label: stay.name + ' × ' + nights + (nights === 1 ? ' night' : ' nights'), amount: stay.price * nights });
  if (ride && ride.price) lines.push({ label: ride.name + ' × ' + days + (days === 1 ? ' day' : ' days'), amount: ride.price * days });
  const used = new Set<string>(); D.forEach(d => d.items.forEach(i => { if (i.text === 'tour' && i.l && i.l.price && !used.has(i.l.id)) { used.add(i.l.id); lines.push({ label: i.l.name + ' (1 person)', amount: i.l.price }); } }));
  return { island, days: D, stay, ride, food, tours, total: Math.round(lines.reduce((t, x) => t + x.amount, 0) * 100) / 100, lines, nights, empty: !stay && !ride && !food.length && !tours.length };
}
