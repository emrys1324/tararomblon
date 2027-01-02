import { e as createAstro, f as createComponent, k as renderComponent, r as renderTemplate, m as maybeRenderHead, h as addAttribute } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { $ as $$Base, c as copy } from './Base_BWxeXTNl.mjs';
import { c as appPage } from './catalog_Cucswyv8.mjs';

const $$Astro = createAstro("https://tararomblon.com");
const $$Legal = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$Legal;
  const { lang, page } = Astro2.props;
  const t = copy(lang), P = t.pages.legal, h1 = page === "privacy" ? P.privacyH1 : P.termsH1;
  const others = [["privacy", t.footer.privacy], ["terms", t.footer.terms], ["cookies", t.footer.cookies], ["refunds", t.footer.refunds]].filter(([k]) => k !== page);
  return renderTemplate`${renderComponent($$result, "Base", $$Base, { "lang": lang, "title": page === "privacy" ? t.meta.privacyTitle : t.meta.termsTitle, "desc": P.lead }, { "default": ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="wrap py-14 max-w-3xl"><h1>${h1}</h1><p class="lead mt-3">${P.lead}</p> <a class="btn btn-primary mt-6"${addAttribute(appPage(page, "legal_" + page), "href")}>${P.open}: ${h1}</a> <h2 class="text-xl mt-10 font-sans font-bold">${P.also}</h2> <ul class="mt-2 grid gap-1">${others.map(([k, l]) => renderTemplate`<li><a class="min-h-11 inline-flex items-center"${addAttribute(appPage(k, "legal_" + page), "href")}>${l}</a></li>`)}</ul></div> ` })}`;
}, "/home/user/tararomblon/site/src/views/Legal.astro", void 0);

export { $$Legal as $ };
