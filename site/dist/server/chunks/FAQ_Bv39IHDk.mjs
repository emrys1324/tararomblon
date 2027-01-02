import { e as createAstro, f as createComponent, m as maybeRenderHead, h as addAttribute, k as renderComponent, r as renderTemplate } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { a as $$Icon } from './Base_BWxeXTNl.mjs';

const $$Astro = createAstro("https://tararomblon.com");
const $$FAQ = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$FAQ;
  const { items, title, id = "faq", more } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<section class="section"${addAttribute(id, "id")}${addAttribute(id + "H", "aria-labelledby")}><div class="wrap max-w-3xl"> <h2${addAttribute(id + "H", "id")}>${title}</h2> <div class="mt-6 grid gap-2"> ${items.map((x) => renderTemplate`<details class="card px-5 group"><summary class="cursor-pointer list-none flex items-center justify-between gap-3 min-h-14 font-semibold text-navy-700">${x.q}<span class="shrink-0 group-open:rotate-45 transition-transform">${renderComponent($$result, "Icon", $$Icon, { "name": "plus" })}</span></summary><p class="pb-4 -mt-1">${x.a}</p></details>`)} </div> ${more && renderTemplate`<p class="mt-4"><a${addAttribute(more.href, "href")}>${more.label}</a></p>`} </div></section>`;
}, "/home/user/tararomblon/site/src/components/FAQ.astro", void 0);

export { $$FAQ as $ };
