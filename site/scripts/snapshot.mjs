/* Refreshes the bundled fallback (src/data/snapshot.json) from the app's public, read-only API. The site uses it only if the API is down. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), API = process.env.TARA_API || 'https://app.tararomblon.com/api';
const post = async action => { const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) }); const j = await r.json(); if (!j.ok) throw new Error(action + ': ' + j.error); return j; };
const cat = (await post('getCatalog')).catalog, av = await post('availability');
const keep = { businesses: cat.businesses.map(({ id, name, type, town, active, hidden, adminStatus, docHold, platformFee }) => ({ id, name, type, town, active, hidden, adminStatus, docHold })), stays: cat.stays, tours: cat.tours, rentals: cat.rentals, foods: cat.foods, business: cat.business, settings: { staysLive: cat.settings.staysLive, toursLive: cat.settings.toursLive, legal: cat.settings.legal } };
fs.writeFileSync(path.resolve(here, '..', 'src', 'data', 'snapshot.json'), JSON.stringify({ at: new Date().toISOString(), catalog: keep, busy: av.busy }));
console.log('snapshot saved:', keep.stays.length, 'stays,', keep.rentals.units.length, 'vehicles,', keep.foods.length, 'food places,', keep.tours.length, 'activities');
