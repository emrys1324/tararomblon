import { e as createAstro, f as createComponent, m as maybeRenderHead, h as addAttribute, k as renderComponent, r as renderTemplate } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { c as copy, a as $$Icon } from './Base_BWxeXTNl.mjs';

const $$Astro = createAstro("https://tararomblon.com");
const $$Steps = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$Steps;
  const { lang, items, title } = Astro2.props;
  const t = copy(lang).steps, L = items || t.items, IC = ["search", "cal", "card", "go"];
  return renderTemplate`${maybeRenderHead()}<section class="section" aria-labelledby="stH"><div class="wrap"> <h2 id="stH">${title || t.title}</h2> <ol class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mt-6 list-none p-0"> ${L.map((x, i) => renderTemplate`<li class="card p-5 reveal"${addAttribute(`transition-delay:${i * 90}ms`, "style")}><div class="flex items-center gap-3"><span class="w-10 h-10 rounded-full bg-sunset-500 text-ink font-bold grid place-items-center num" aria-hidden="true">${i + 1}</span><span class="text-navy-700">${renderComponent($$result, "Icon", $$Icon, { "name": IC[i % 4] })}</span></div> <h3 class="mt-3"><span class="sr-only">Step ${i + 1}: </span>${x.h}</h3><p class="mt-1 text-muted">${x.p}</p></li>`)} </ol></div></section>`;
}, "/home/user/tararomblon/site/src/components/Steps.astro", void 0);

export { $$Steps as $ };
