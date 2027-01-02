import { e as createAstro, f as createComponent, k as renderComponent, r as renderTemplate, m as maybeRenderHead, h as addAttribute } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { $ as $$Base, c as copy, a as $$Icon } from './Base_BWxeXTNl.mjs';
import { $ as $$Steps } from './Steps_CfK01xAU.mjs';
import { r as riderSignup } from './catalog_Cucswyv8.mjs';

const $$Astro = createAstro("https://tararomblon.com");
const $$Riders = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$Riders;
  const { lang } = Astro2.props;
  const t = copy(lang), P = t.pages.riders;
  return renderTemplate`${renderComponent($$result, "Base", $$Base, { "lang": lang, "title": t.meta.ridersTitle, "desc": t.meta.ridersDesc }, { "default": ($$result2) => renderTemplate` ${maybeRenderHead()}<section class="waves"><div class="wrap py-14 max-w-3xl"> <h1>${P.h1}</h1><p class="lead mt-4">${P.lead}</p> <ul class="mt-4 grid gap-1 text-muted"><li>${t.rider.earn}</li><li>${t.rider.settle}</li></ul> <a${addAttribute(riderSignup("riders_hero"), "href")} class="btn btn-navy mt-6" data-ev="apply_rider_click" data-ev-where="riders_hero">${renderComponent($$result2, "Icon", $$Icon, { "name": "bike" })}${t.rider.apply}</a> </div></section> ${renderComponent($$result2, "Steps", $$Steps, { "lang": lang, "title": P.how, "items": P.steps })} <div class="wrap pb-10"><a${addAttribute(riderSignup("riders_steps"), "href")} class="btn btn-navy" data-ev="apply_rider_click" data-ev-where="riders_steps">${t.rider.apply}</a></div> ` })}`;
}, "/home/user/tararomblon/site/src/views/Riders.astro", void 0);

export { $$Riders as $ };
