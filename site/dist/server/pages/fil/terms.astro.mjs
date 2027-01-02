import { f as createComponent, k as renderComponent, r as renderTemplate } from '../../chunks/astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { $ as $$Legal } from '../../chunks/Legal_BNtoH_y9.mjs';
export { renderers } from '../../renderers.mjs';

const $$Terms = createComponent(($$result, $$props, $$slots) => {
  return renderTemplate`${renderComponent($$result, "V", $$Legal, { "lang": "fil", "page": "terms" })}`;
}, "/home/user/tararomblon/site/src/pages/fil/terms.astro", void 0);

const $$file = "/home/user/tararomblon/site/src/pages/fil/terms.astro";
const $$url = "/fil/terms";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	default: $$Terms,
	file: $$file,
	url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
