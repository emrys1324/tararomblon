/* Analytics events (cookie-light). Sends to Plausible if its script is on the page; otherwise does nothing.
   Events: hero_search, map_town_open, category_carousel_click, trip_builder_complete, calculator_used, open_app_click, apply_business_click, apply_rider_click */
declare global { interface Window { plausible?: (e: string, o?: { props?: Record<string, string | number> }) => void; taraTrack: typeof track } }
export function track(event: string, props: Record<string, string | number> = {}) { try { window.plausible && window.plausible(event, { props }); } catch (e) { /* analytics never break the page */ } }
window.taraTrack = track;
/* any link or button with data-ev="event" (and data-ev-* props) is tracked on click */
document.addEventListener('click', e => { const el = (e.target as HTMLElement).closest && (e.target as HTMLElement).closest('[data-ev]') as HTMLElement | null; if (!el) return;
  const props: Record<string, string> = {}; Object.keys(el.dataset).forEach(k => { if (k.startsWith('ev') && k !== 'ev') props[k.slice(2).toLowerCase()] = el.dataset[k] as string; }); track(el.dataset.ev as string, props); }, { capture: true });
