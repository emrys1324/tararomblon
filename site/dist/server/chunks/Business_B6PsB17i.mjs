import { e as createAstro, f as createComponent, k as renderComponent, r as renderTemplate, m as maybeRenderHead, h as addAttribute } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { f as fmt, $ as $$Base, c as copy, a as $$Icon } from './Base_BWxeXTNl.mjs';
import { $ as $$PayoutCalculator } from './PayoutCalculator_C06sthKk.mjs';
import { $ as $$Steps } from './Steps_CfK01xAU.mjs';
import { $ as $$FAQ } from './FAQ_Bv39IHDk.mjs';
import { g as getData, m as merchantSignup } from './catalog_Cucswyv8.mjs';

const $$Astro = createAstro("https://tararomblon.com");
const $$Business = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$Business;
  const { lang } = Astro2.props;
  const t = copy(lang), P = t.pages.business, data = await getData();
  const faq = t.faq.items.slice(0, 4).map((x) => ({ q: x.q, a: fmt(x.a, { email: data.legal.email || "[PLACEHOLDER: email]" }) }));
  const ld = [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) }];
  return renderTemplate`${renderComponent($$result, "Base", $$Base, { "lang": lang, "title": t.meta.businessTitle, "desc": t.meta.businessDesc, "jsonld": ld }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<section class="bg-navy-900 text-white on-dark"><div class="wrap py-14 grid gap-8 lg:grid-cols-2 items-center"> <div><h1 class="!text-white">${P.h1.replace("Tara Romblon", "")}<em class="accent !text-sunset-500">Tara Romblon</em></h1> <p class="mt-4 text-lg text-white/85">${P.lead}</p> <ul class="mt-5 grid gap-2">${t.biz.points.map((x) => renderTemplate`<li class="flex gap-2"><span class="text-sunset-500 shrink-0">${renderComponent($$result2, "Icon", $$Icon, { "name": "check" })}</span>${x}</li>`)}</ul> <a${addAttribute(merchantSignup("business_hero"), "href")} class="btn btn-primary mt-6" data-ev="apply_business_click" data-ev-where="business_hero">${t.biz.apply}${renderComponent($$result2, "Icon", $$Icon, { "name": "go", "size": 18 })}</a></div> <div class="text-ink">${renderComponent($$result2, "PayoutCalculator", $$PayoutCalculator, { "lang": lang, "level": 2 })}</div> </div></section> <section class="section"><div class="wrap"><h2>${P.whatTitle}</h2> <ul class="grid gap-3 sm:grid-cols-2 mt-6">${P.what.map((x, i) => renderTemplate`<li class="card p-5 flex gap-3"><span class="text-navy-700">${renderComponent($$result2, "Icon", $$Icon, { "name": ["bed", "scooter", "cup", "boat"][i], "size": 26 })}</span>${x}</li>`)}</ul></div></section> ${renderComponent($$result2, "Steps", $$Steps, { "lang": lang, "title": P.stepsTitle, "items": P.steps })} <section class="section bg-card border-y border-line"><div class="wrap max-w-3xl"><h2>${P.docsTitle}</h2> <div class="grid gap-3 mt-5"><p class="card p-5"><b class="block text-navy-700">1.</b>${P.docsNow}</p><p class="card p-5"><b class="block text-navy-700">2.</b>${P.docsLater}</p></div> <a${addAttribute(merchantSignup("business_docs"), "href")} class="btn btn-primary mt-6" data-ev="apply_business_click" data-ev-where="business_docs">${t.biz.apply}</a></div></section> ${renderComponent($$result2, "FAQ", $$FAQ, { "items": faq, "title": t.faq.title })} ` })}`;
}, "/home/user/tararomblon/site/src/views/Business.astro", void 0);

export { $$Business as $ };
