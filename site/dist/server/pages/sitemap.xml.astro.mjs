export { renderers } from '../renderers.mjs';

const P = ["/", "/business", "/riders", "/help", "/privacy", "/terms"], S = "https://tararomblon.com";
const GET = () => new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + P.flatMap((p) => [[p, "/fil" + (p === "/" ? "/" : p)], ["/fil" + (p === "/" ? "/" : p), p]]).map(([u, alt]) => `<url><loc>${S}${u}</loc><xhtml:link rel="alternate" hreflang="${u.startsWith("/fil") ? "en" : "fil"}" href="${S}${alt}"/><changefreq>daily</changefreq></url>`).join("\n") + "\n</urlset>\n", { headers: { "content-type": "application/xml" } });

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
