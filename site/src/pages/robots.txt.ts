import type { APIRoute } from 'astro';
export const GET: APIRoute = () => new Response('User-agent: *\nAllow: /\nDisallow: /go\n\nSitemap: https://tararomblon.com/sitemap.xml\n', { headers: { 'content-type': 'text/plain' } });
