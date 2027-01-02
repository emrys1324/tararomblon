/* Copies the app's own pricing rules and town list into the site, so prices, promos and "open now" match the app exactly.
   Run after the app's pricing changes: npm run sync (it also refreshes the fallback snapshot). */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), app = path.resolve(here, '..', '..', 'source', 'src');
const pricing = fs.readFileSync(path.join(app, 'pricing.js'), 'utf8');
fs.writeFileSync(path.resolve(here, '..', 'src', 'lib', 'vendor', 'pricing.js'), '/* COPIED from the app (source/src/pricing.js) by scripts/sync-app.mjs. Do not edit here. */\n// @ts-nocheck\n' + pricing + '\nexport default Pricing;\n');
const head = fs.readFileSync(path.join(app, 'common_head.js'), 'utf8'), m = head.match(/const ISLANDS = (\[[\s\S]*?\]);/);
fs.writeFileSync(path.resolve(here, '..', 'src', 'lib', 'vendor', 'islands.json'), JSON.stringify(Function('return ' + m[1])(), null, 1));
console.log('synced pricing.js and islands.json from the app');
