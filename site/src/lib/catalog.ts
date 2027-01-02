/* Live data from the Tara Romblon app (public, read-only actions: getCatalog and availability).
   Cached for 10 minutes in the server; if the app is down, the bundled snapshot (src/data/snapshot.json) is used.
   Visibility and prices use the app's own rules (src/lib/vendor/pricing.js is copied from the app), so nothing here differs from the app. */
import Pricing from './vendor/pricing.js';
import ISLANDS from './vendor/islands.json';
import snapshot from '../data/snapshot.json';
import { appLink } from './links';

export type Kind = 'stay' | 'rental' | 'food' | 'tour';
export interface Listing {
  kind: Kind; id: string; name: string; town: string; island: string; bizId: string; bizName: string;
  price: number | null; was: number | null; unit: string; promo: number; photo: string | null; alt: string;
  sub: string; badge: { text: string; tone: 'ok' | 'busy' | 'info' } | null; href: string;
}
export interface Data {
  listings: Listing[]; counts: Record<string, Record<Kind, number>>; towns: string[]; islands: typeof ISLANDS;
  source: 'live' | 'snapshot'; at: string; legal: { entity?: string; email?: string; site?: string; phone?: string; address?: string; regNo?: string; regType?: string };
}
const API = (import.meta.env.TARA_API as string) || 'https://app.tararomblon.com/api';
const TTL = 10 * 60 * 1000;
let cache: { at: number; data: Data } | null = null;

export const TOWNS: string[] = ISLANDS.flatMap(i => i.towns).sort();
export const islandOf = (t: string) => (ISLANDS.find(i => i.towns.includes(t)) || { name: '' }).name;
export const townSlug = (t: string) => t.toLowerCase().replace(/\s+/g, '-');
const townOf = (x: any) => (x && x.town) || 'San Agustin';   /* the app's default town */
const phDay = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
const phNow16 = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16);

async function post(action: string) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
  try { const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }), signal: ctl.signal });
    const j = await r.json(); if (!j.ok) throw new Error(j.error || action + ' failed'); return j; } finally { clearTimeout(t); }
}

function build(cat: any, busy: any[], source: Data['source'], at: string): Data {
  const S = cat.settings || {}, biz = (id: string) => (cat.businesses || []).find((z: any) => z.id === id) || {};
  const held = (id: string) => Pricing.held(cat, id);
  const td = phDay(), now16 = phNow16();
  const busyNow = (type: string, id: string) => busy.filter(x => x.type === type && x.itemId === id).some(x => type === 'stay' ? x.start <= td && td < x.end : x.start.length > 10 ? x.start <= now16 && now16 < x.end : x.start.slice(0, 10) <= td && td < x.end.slice(0, 10));
  const L: Listing[] = [];
  /* stays: active, and stays are open to customers (Settings → Open to customers) */
  if (S.staysLive) (cat.stays || []).filter((s: any) => s.active && !held(s.bizId)).forEach((s: any) => { const pr = Pricing.promo(s), t = townOf(s);
    L.push({ kind: 'stay', id: s.id, name: s.name, town: t, island: islandOf(t), bizId: s.bizId, bizName: biz(s.bizId).name || s.name, price: Pricing.off(+s.rate, pr), was: pr ? +s.rate : null, unit: '/ night', promo: pr,
      photo: (s.photos || [])[0] || s.photo || null, alt: s.name + ', ' + t, sub: (s.propertyType || 'Stay') + (s.maxGuests ? ' · up to ' + s.maxGuests + ' guests' : ''),
      badge: busyNow('stay', s.id) ? { text: 'Booked tonight', tone: 'busy' } : { text: 'Free tonight', tone: 'ok' }, href: appLink('stays', { town: t, open: s.id }, 'carousel') }); });
  /* vehicles: every active unit (vans with a driver are priced per trip, like the app) */
  (((cat.rentals || {}).units) || []).filter((u: any) => u.active && !held(u.bizId)).forEach((u: any) => { const van = Pricing.withDriver(u), pr = van ? 0 : Pricing.promo(u), t = townOf(u);
    const price = van ? Pricing.vanFrom(u) : Pricing.off(+u.dailyRate, pr);
    L.push({ kind: 'rental', id: u.id, name: u.name, town: t, island: islandOf(t), bizId: u.bizId, bizName: biz(u.bizId).name || '', price: price || null, was: pr ? +u.dailyRate : null, unit: van ? 'per trip, from' : '/ 24 hrs', promo: pr,
      photo: u.photo || (u.photos || [])[0] || null, alt: u.name + ' for rent in ' + t, sub: [u.vtype, u.transmission, van ? 'with driver' : ''].filter(Boolean).join(' · '),
      badge: busyNow('rental', u.id) ? { text: 'Out now', tone: 'busy' } : { text: 'Free now', tone: 'ok' }, href: appLink('rentals', { town: t, open: u.id }, 'carousel') }); });
  /* food places: every store the app lists; open or closed now by the app's own hours rules */
  (Pricing.stores(cat) || []).filter((f: any) => !held(f.bizId) && !biz(f.bizId).hidden && biz(f.bizId).active !== false).forEach((f: any) => { const t = townOf(f), items = (f.items || []).filter((i: any) => i.available !== false);
    const from = items.length ? Math.min(...items.map((i: any) => Pricing.basePrice(i)).filter((x: number) => x > 0)) : 0, sn = Pricing.storeNow(cat, f);
    L.push({ kind: 'food', id: f.bizId, name: f.storeName, town: t, island: islandOf(t), bizId: f.bizId, bizName: f.storeName, price: isFinite(from) && from > 0 ? from : null, was: null, unit: 'menu from', promo: 0,
      photo: f.photo || null, alt: f.storeName + ', ' + t, sub: [f.deliveryEnabled ? 'Delivery' : '', f.pickupEnabled !== false ? 'Pick-up' : ''].filter(Boolean).join(' · '),
      badge: sn.open ? { text: 'Open now', tone: 'ok' } : { text: 'Closed now', tone: 'busy' }, href: appLink('food', { town: t, store: f.bizId }, 'carousel') }); });
  /* things to do: active, and tours are open to customers */
  if (S.toursLive) (cat.tours || []).filter((x: any) => x.active && !held(x.bizId)).forEach((x: any) => { const t = townOf(x), pr = Pricing.promo(x), from = Pricing.tourFrom(x);
    L.push({ kind: 'tour', id: x.id, name: x.name, town: t, island: islandOf(t), bizId: x.bizId, bizName: biz(x.bizId).name || '', price: from && from.rate ? Pricing.off(+from.rate, pr) : null, was: pr && from ? +from.rate : null, unit: 'per person, from', promo: pr,
      photo: (x.photos || [])[0] || null, alt: x.name + ', ' + t, sub: x.duration ? String(x.duration) : '', badge: null, href: appLink('tours', { town: t, open: x.id }, 'carousel') }); });
  const counts: Data['counts'] = {}; TOWNS.forEach(t => { counts[t] = { stay: 0, rental: 0, food: 0, tour: 0 }; }); L.forEach(l => { if (counts[l.town]) counts[l.town][l.kind]++; });
  return { listings: L, counts, towns: TOWNS, islands: ISLANDS, source, at, legal: S.legal || {} };
}

export async function getData(): Promise<Data> {
  if (cache && Date.now() - cache.at < TTL) return cache.data;
  try { const [c, a] = await Promise.all([post('getCatalog'), post('availability')]); const data = build(c.catalog, a.busy || [], 'live', new Date().toISOString()); cache = { at: Date.now(), data }; return data; }
  catch (e) { const s: any = snapshot; const data = build(s.catalog, s.busy || [], 'snapshot', s.at); cache = { at: Date.now() - TTL + 60_000, data }; return data; }   /* retry the API in a minute */
}
/* listing photos: on Vercel through its image optimizer (AVIF/WebP, resized); locally the original */
const OPT = !!import.meta.env.TARA_VERCEL_IMAGES;
export const imgSrc = (u: string, w: number) => OPT && /^https:\/\/sqsyugsvfykapycxmlzj\.supabase\.co\//.test(u) ? `/_vercel/image?url=${encodeURIComponent(u)}&w=${w}&q=70` : u;
export const imgSet = (u: string) => OPT && /^https:\/\/sqsyugsvfykapycxmlzj\.supabase\.co\//.test(u) ? [320, 640, 960].map(w => imgSrc(u, w) + ' ' + w + 'w').join(', ') : undefined;
export const peso = (n: number) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
