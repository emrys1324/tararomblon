import { T as TOWNS, s as searchLink } from '../chunks/catalog_Cucswyv8.mjs';
export { renderers } from '../renderers.mjs';

const prerender = false;
const D = /^\d{4}-\d{2}-\d{2}$/;
const GET = ({ url }) => {
  const q = url.searchParams, cat = ["stays", "rentals", "food", "tours"].includes(q.get("cat") || "") ? q.get("cat") : "stays";
  const town = TOWNS.includes(q.get("town") || "") ? q.get("town") : "all", from = D.test(q.get("from") || "") ? q.get("from") : "", to = D.test(q.get("to") || "") && (q.get("to") || "") > from ? q.get("to") : "";
  const g = Math.min(12, Math.max(1, Math.floor(+(q.get("guests") || 2)) || 2));
  return new Response(null, { status: 302, headers: { Location: searchLink({ cat, town, from, to, guests: g }), "Cache-Control": "no-store" } });
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
