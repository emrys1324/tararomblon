import { f as createComponent, k as renderComponent, r as renderTemplate } from '../chunks/astro/server_DbXw2pvi.mjs';
import 'piccolore';
import { $ as $$Home } from '../chunks/Home_BL-jgYQ-.mjs';
export { renderers } from '../renderers.mjs';

const $$Index = createComponent(($$result, $$props, $$slots) => {
  return renderTemplate`${renderComponent($$result, "Home", $$Home, { "lang": "fil" })}`;
}, "/home/user/tararomblon/site/src/pages/fil/index.astro", void 0);

const $$file = "/home/user/tararomblon/site/src/pages/fil/index.astro";
const $$url = "/fil";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	default: $$Index,
	file: $$file,
	url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
