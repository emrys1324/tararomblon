import { f as createComponent, k as renderComponent, r as renderTemplate } from '../chunks/astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { $ as $$Help$1 } from '../chunks/Help_CBYMGPzl.mjs';
export { renderers } from '../renderers.mjs';

const $$Help = createComponent(($$result, $$props, $$slots) => {
  return renderTemplate`${renderComponent($$result, "V", $$Help$1, { "lang": "en" })}`;
}, "/home/user/tararomblon/site/src/pages/help.astro", void 0);

const $$file = "/home/user/tararomblon/site/src/pages/help.astro";
const $$url = "/help";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	default: $$Help,
	file: $$file,
	url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
