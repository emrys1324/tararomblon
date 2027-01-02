import { f as createComponent, k as renderComponent, r as renderTemplate } from '../../chunks/astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { $ as $$Legal } from '../../chunks/Legal_BNtoH_y9.mjs';
export { renderers } from '../../renderers.mjs';

const $$Privacy = createComponent(($$result, $$props, $$slots) => {
  return renderTemplate`${renderComponent($$result, "V", $$Legal, { "lang": "fil", "page": "privacy" })}`;
}, "/home/user/tararomblon/site/src/pages/fil/privacy.astro", void 0);

const $$file = "/home/user/tararomblon/site/src/pages/fil/privacy.astro";
const $$url = "/fil/privacy";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	default: $$Privacy,
	file: $$file,
	url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
