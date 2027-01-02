import { renderers } from './renderers.mjs';
import { c as createExports, s as serverEntrypointModule } from './chunks/_@astrojs-ssr-adapter_BftjZqHF.mjs';
import { manifest } from './manifest_xqTJnrQy.mjs';

const serverIslandMap = new Map();;

const _page0 = () => import('./pages/_image.astro.mjs');
const _page1 = () => import('./pages/business.astro.mjs');
const _page2 = () => import('./pages/fil/business.astro.mjs');
const _page3 = () => import('./pages/fil/help.astro.mjs');
const _page4 = () => import('./pages/fil/privacy.astro.mjs');
const _page5 = () => import('./pages/fil/riders.astro.mjs');
const _page6 = () => import('./pages/fil/terms.astro.mjs');
const _page7 = () => import('./pages/fil.astro.mjs');
const _page8 = () => import('./pages/go.astro.mjs');
const _page9 = () => import('./pages/help.astro.mjs');
const _page10 = () => import('./pages/privacy.astro.mjs');
const _page11 = () => import('./pages/riders.astro.mjs');
const _page12 = () => import('./pages/robots.txt.astro.mjs');
const _page13 = () => import('./pages/sitemap.xml.astro.mjs');
const _page14 = () => import('./pages/terms.astro.mjs');
const _page15 = () => import('./pages/index.astro.mjs');
const pageMap = new Map([
    ["node_modules/astro/dist/assets/endpoint/node.js", _page0],
    ["src/pages/business.astro", _page1],
    ["src/pages/fil/business.astro", _page2],
    ["src/pages/fil/help.astro", _page3],
    ["src/pages/fil/privacy.astro", _page4],
    ["src/pages/fil/riders.astro", _page5],
    ["src/pages/fil/terms.astro", _page6],
    ["src/pages/fil/index.astro", _page7],
    ["src/pages/go.ts", _page8],
    ["src/pages/help.astro", _page9],
    ["src/pages/privacy.astro", _page10],
    ["src/pages/riders.astro", _page11],
    ["src/pages/robots.txt.ts", _page12],
    ["src/pages/sitemap.xml.ts", _page13],
    ["src/pages/terms.astro", _page14],
    ["src/pages/index.astro", _page15]
]);

const _manifest = Object.assign(manifest, {
    pageMap,
    serverIslandMap,
    renderers,
    actions: () => import('./noop-entrypoint.mjs'),
    middleware: () => import('./_noop-middleware.mjs')
});
const _args = {
    "mode": "standalone",
    "client": "file:///home/user/tararomblon/site/dist/client/",
    "server": "file:///home/user/tararomblon/site/dist/server/",
    "host": false,
    "port": 4321,
    "assets": "_astro",
    "experimentalStaticHeaders": false
};
const _exports = createExports(_manifest, _args);
const handler = _exports['handler'];
const startServer = _exports['startServer'];
const options = _exports['options'];
const _start = 'start';
if (Object.prototype.hasOwnProperty.call(serverEntrypointModule, _start)) {
	serverEntrypointModule[_start](_manifest, _args);
}

export { handler, options, pageMap, startServer };
