export { renderers } from '../renderers.mjs';

const GET = () => new Response("User-agent: *\nAllow: /\nDisallow: /go\n\nSitemap: https://tararomblon.com/sitemap.xml\n", { headers: { "content-type": "text/plain" } });

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	GET
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
