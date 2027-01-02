/* The hero search without JavaScript: /go?cat=rentals&town=Looc&from=2027-02-01&to=2027-02-03&guests=2 → the app, with the filters. */
import type { APIRoute } from 'astro';
import { searchLink } from '../lib/links';
import { TOWNS } from '../lib/catalog';
export const prerender = false;
const D = /^\d{4}-\d{2}-\d{2}$/;
export const GET: APIRoute = ({ url }) => {
  const q = url.searchParams, cat = ['stays', 'rentals', 'food', 'tours'].includes(q.get('cat') || '') ? q.get('cat')! : 'stays';
  const town = TOWNS.includes(q.get('town') || '') ? q.get('town')! : 'all', from = D.test(q.get('from') || '') ? q.get('from')! : '', to = D.test(q.get('to') || '') && (q.get('to') || '') > from ? q.get('to')! : '';
  const g = Math.min(12, Math.max(1, Math.floor(+(q.get('guests') || 2)) || 2));
  return new Response(null, { status: 302, headers: { Location: searchLink({ cat, town, from, to, guests: g }), 'Cache-Control': 'no-store' } });
};
