# Accessibility checklist (WCAG 2.2 AA)

Checked with axe-core 4 (wcag2a/aa, 21aa, 22aa, best-practice) on /, /business, /riders, /help, /privacy, /terms and /fil/, at 390 px: **0 violations** (`npm test`). Lighthouse Accessibility: 100.

- [x] Contrast of 4.5:1 or more for text. The CTA is sunset-500 with ink text (never white). Muted text is #5D6675 on sand/card.
- [x] Links inside text are underlined.
- [x] Targets are at least 44 px (buttons, inputs, selects, summary, town links).
- [x] Keyboard:
  - skip link;
  - visible focus (3 px navy, white on navy);
  - map towns are links in the tab order, each showing its counts on focus;
  - category tabs work with arrow keys;
  - carousels scroll with Tab and arrow keys, plus Previous/Next buttons.
- [x] The map has a full town list (17 links) as its fallback, and without JavaScript.
- [x] Screen readers:
  - one h1 per page, ordered headings;
  - the map towns' names say their counts ("San Agustin: 1 stays, 5 rentals…");
  - the calculator, trip plan and map panel update politely (aria-live);
  - icons are aria-hidden.
- [x] Reduced motion: reveals, transitions and smooth scrolling are off with prefers-reduced-motion.
- [x] Works without JavaScript: search (through /go), map list, every carousel, calculator example, FAQ (native details).
- [x] The language is set (`lang="en"` / `lang="fil"`), with hreflang alternates.
- [x] No sideways scrolling at 360–390 px.
- [ ] Manual check with TalkBack (Android) and VoiceOver (iOS) before launch.
- [ ] Alt text for the real photos when they are supplied.
