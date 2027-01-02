import { e as createAstro, f as createComponent, r as renderTemplate, l as renderScript, u as unescapeHTML, k as renderComponent, m as maybeRenderHead } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { c as copy } from './Base_BWxeXTNl.mjs';
import { p as peso } from './catalog_Cucswyv8.mjs';

const r2 = (n) => Math.round(n * 100) / 100;
function payout(total, downPct = 50, commissionPct = 10) {
  total = Math.max(0, +total || 0);
  downPct = Math.min(100, Math.max(0, +downPct || 0));
  commissionPct = Math.min(100, Math.max(0, +commissionPct || 0));
  const online = r2(total * downPct / 100), commission = r2(total * commissionPct / 100), net = r2(online - commission);
  return { total, online, commission, payout: Math.max(0, net), onTheDay: r2(total - online), owes: net < 0 ? -net : 0 };
}

var __freeze = Object.freeze;
var __defProp = Object.defineProperty;
var __template = (cooked, raw) => __freeze(__defProp(cooked, "raw", { value: __freeze(cooked.slice()) }));
var _a;
const $$Astro = createAstro("https://tararomblon.com");
const $$PayoutCalculator = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$PayoutCalculator;
  const { lang, level = 3 } = Astro2.props;
  const H = level === 2 ? "h2" : "h3";
  const t = copy(lang).biz, p = payout(5e3, 50, 10);
  const row = (id, label, v, strong = false) => `<div class="flex justify-between gap-3 py-2 ${strong ? "border-t-2 border-ink font-bold text-lg" : "border-b border-line"}"><dt>${label}</dt><dd class="num m-0" id="${id}">${v}</dd></div>`;
  return renderTemplate(_a || (_a = __template(["", '<form id="pc" class="card p-5 grid gap-4" aria-labelledby="pcH" onsubmit="return false"> ', ' <div class="grid gap-3 sm:grid-cols-3"> <div class="grid"><label for="pcT" class="text-sm font-semibold">', '</label><input id="pcT" type="number" min="0" step="50" value="5000" inputmode="decimal" class="min-h-12 px-3 rounded-sm border border-line bg-white num"></div> <div class="grid"><label for="pcD" class="text-sm font-semibold">', '</label><input id="pcD" type="number" min="0" max="100" step="5" value="50" inputmode="numeric" class="min-h-12 px-3 rounded-sm border border-line bg-white num"></div> <div class="grid"><label for="pcC" class="text-sm font-semibold">', '</label><input id="pcC" type="number" min="0" max="100" step="1" value="10" inputmode="numeric" class="min-h-12 px-3 rounded-sm border border-line bg-white num"></div> </div> <dl class="m-0" aria-live="polite">', '</dl> <p id="pcOwe" class="text-sm hidden"></p> <p class="text-sm text-muted">', '</p> <script type="application/json" id="pcCopy">', "<\/script> </form> ", ""])), maybeRenderHead(), renderComponent($$result, "H", H, { "id": "pcH", "class": "!text-xl sm:!text-2xl" }, { "default": ($$result2) => renderTemplate`${t.calcTitle}` }), t.total, t.down, t.comm, unescapeHTML(row("pcO", t.online, peso(p.online)) + row("pcM", t.commission, "\u2212" + peso(p.commission)) + row("pcP", t.sent, peso(p.payout), true) + row("pcB", t.onDay, peso(p.onTheDay))), t.example, unescapeHTML(JSON.stringify({ owes: t.owes })), renderScript($$result, "/home/user/tararomblon/site/src/components/PayoutCalculator.astro?astro&type=script&index=0&lang.ts"));
}, "/home/user/tararomblon/site/src/components/PayoutCalculator.astro", void 0);

export { $$PayoutCalculator as $ };
