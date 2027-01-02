import { e as createAstro, f as createComponent, k as renderComponent, r as renderTemplate, m as maybeRenderHead, h as addAttribute } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { f as fmt, $ as $$Base, c as copy, a as $$Icon } from './Base_BWxeXTNl.mjs';
import { $ as $$FAQ } from './FAQ_Bv39IHDk.mjs';
import { g as getData, a as appLink } from './catalog_Cucswyv8.mjs';

const $$Astro = createAstro("https://tararomblon.com");
const $$Help = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$Help;
  const { lang } = Astro2.props;
  const t = copy(lang), P = t.pages.help, data = await getData();
  const faq = t.faq.items.map((x) => ({ q: x.q, a: fmt(x.a, { email: data.legal.email || "[PLACEHOLDER: email]" }) }));
  const ld = [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) }];
  return renderTemplate`${renderComponent($$result, "Base", $$Base, { "lang": lang, "title": t.meta.helpTitle, "desc": t.meta.helpDesc, "jsonld": ld }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="wrap pt-12 max-w-3xl"><h1>${P.h1}</h1><p class="lead mt-3">${P.lead}</p></div> ${renderComponent($$result2, "FAQ", $$FAQ, { "items": faq, "title": t.faq.title, "id": "help" })} <section class="wrap max-w-3xl pb-12" aria-labelledby="ctH"><h2 id="ctH">${P.contactTitle}</h2> <ul class="card p-5 mt-4 grid gap-2"> ${data.legal.email ? renderTemplate`<li><a${addAttribute("mailto:" + data.legal.email, "href")} class="inline-flex items-center gap-2 min-h-11">${renderComponent($$result2, "Icon", $$Icon, { "name": "mail", "size": 18 })}${data.legal.email}</a></li>` : renderTemplate`<li>[PLACEHOLDER: email]</li>`} <li class="inline-flex items-center gap-2 min-h-11">${renderComponent($$result2, "Icon", $$Icon, { "name": "phone", "size": 18 })}${data.legal.phone || t.footer.phone}</li> <li class="inline-flex items-center gap-2 min-h-11">${renderComponent($$result2, "Icon", $$Icon, { "name": "fb", "size": 18 })}${t.footer.facebook}</li> </ul> <a${addAttribute(appLink("account", {}, "help"), "href")} class="btn btn-primary mt-5" data-ev="open_app_click" data-ev-where="help">${P.appHelp}</a></section> ` })}`;
}, "/home/user/tararomblon/site/src/views/Help.astro", void 0);

export { $$Help as $ };
