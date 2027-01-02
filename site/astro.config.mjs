import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

/* Pages are rendered on the server and cached: on Vercel with incremental static regeneration every 10 minutes, so live listing counts,
   prices and carousels stay fresh. SITE_ADAPTER=node builds a local server for testing. */
const local = process.env.SITE_ADAPTER === 'node';
export default defineConfig({
  site: 'https://tararomblon.com',
  output: 'server',
  adapter: local ? node({ mode: 'standalone' }) : vercel({ isr: { expiration: 600, exclude: [/^\/go/] }, imagesConfig: { sizes: [320, 640, 960], domains: ['sqsyugsvfykapycxmlzj.supabase.co'], formats: ['image/avif', 'image/webp'] } }),
  build: { inlineStylesheets: 'always' },
  compressHTML: true,
  vite: { plugins: [tailwindcss()], define: { 'import.meta.env.TARA_VERCEL_IMAGES': JSON.stringify(!local) } },
});
