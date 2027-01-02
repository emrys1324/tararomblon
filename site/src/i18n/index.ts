import { en, type Copy } from './en';
import { fil } from './fil';
export type Lang = 'en' | 'fil';
const merge = (a: any, b: any): any => { if (Array.isArray(a) || typeof a !== 'object' || a == null) return b === undefined ? a : b; const o: any = { ...a }; Object.keys(b || {}).forEach(k => { o[k] = merge(a[k], b[k]); }); return o; };
const FIL: Copy = merge(en, fil);
export const copy = (lang: Lang): Copy => (lang === 'fil' ? FIL : en);
export const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
/* the same page in the other language */
export const otherPath = (path: string, lang: Lang) => lang === 'fil' ? path.replace(/^\/fil(\/|$)/, '/') : '/fil' + (path === '/' ? '/' : path);
export const base = (lang: Lang) => (lang === 'fil' ? '/fil' : '');
