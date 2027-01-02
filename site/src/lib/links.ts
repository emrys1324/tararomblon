/* Every link into the apps carries UTM tags (in the query, where analytics read them) and the search state (in the hash, where the app reads it).
   The app understands: #stays?in=&out=&g=  #rentals?from=&to=  #food?store=  and, on any view, town= and open=<listing id>. */
export const APP = 'https://app.tararomblon.com/';
export const MERCHANT_SIGNUP = 'https://merchant.tararomblon.com/';
export const RIDER_SIGNUP = 'https://rider.tararomblon.com/rider';
const slug = (t: string) => t.toLowerCase().replace(/\s+/g, '-');
const utm = (content: string, campaign = 'website') => `?utm_source=tararomblon.com&utm_medium=website&utm_campaign=${encodeURIComponent(campaign)}&utm_content=${encodeURIComponent(content)}`;
export type View = 'home' | 'stays' | 'rentals' | 'food' | 'tours' | 'account';
export function appLink(view: View, p: Record<string, string | number | undefined | null> = {}, content = 'link'): string {
  const q = new URLSearchParams(); Object.entries(p).forEach(([k, v]) => { if (v == null || v === '') return; q.set(k, k === 'town' ? slug(String(v)) : String(v)); });
  const qs = q.toString();
  return APP + utm(content) + '#' + view + (qs ? '?' + qs : '');
}
export const merchantSignup = (content = 'link') => MERCHANT_SIGNUP + utm(content, 'merchant') + '#signup';
export const riderSignup = (content = 'link') => RIDER_SIGNUP + utm(content, 'rider') + '#signup';
export const appPage = (hash: string, content = 'footer') => APP + utm(content) + '#' + hash;
/* the hero search → the app, with the filters: category, town, dates, guests */
export function searchLink(s: { cat: string; town?: string; from?: string; to?: string; guests?: number | string }): string {
  const town = s.town && s.town !== 'all' ? s.town : '';
  if (s.cat === 'stays') return appLink('stays', { town, in: s.from, out: s.to, g: s.guests }, 'hero_search');
  if (s.cat === 'rentals') return appLink('rentals', { town, from: s.from ? s.from + 'T09:00' : '', to: s.to ? s.to + 'T09:00' : '' }, 'hero_search');
  if (s.cat === 'food') return appLink('food', { town }, 'hero_search');
  return appLink('tours', { town }, 'hero_search');
}
