# Changelog

## 0.1.3 (2026-12-29)

- Fix: fewer false alarms about "dead" buttons. A tap that plays a sound, copies, switches the theme, changes a color or a number, or moves a carousel now counts as working.
- Fix: buttons on a page that moves by itself (clocks, live counters) are listed as not judged when there's no other sign they work.
- Fix: a dead button further down the page could pass as working because the page scrolled to reach it.
- Fix: a button that opens a new tab with `noopener` could stop the whole test (0.1.2). It now counts as working.
- Fix: analytics that fail to load are no longer blamed on a button.

## 0.1.2 (2026-12-29)

- Fix: anything a tapped button tries to send is now blocked in the browser. Before, a button outside a form (like "Add to cart") could send a request, although the README said it never would. If you ran 0.1.0 or 0.1.1 on a live site, check it for test records.
- New: counts every button and taps all the ones it safely can, instead of up to 5 per page. The report says "34 of 40 buttons" and why the rest weren't tapped. Screens are measured first, so a page full of buttons never costs a screen.
- New: taps "Buy", "Pay", "Checkout" and "Sign up" to see whether they respond, without buying or creating anything. A dead one is reported first.
- Fix: buttons that open a new tab, a dialog or another site are no longer reported as doing nothing.

## 0.1.1 (2026-12-20)

- Docs: use it from Claude (the UserB Crash Lab connector), with no install.
- Fix: the README, CLI help, Action and package description said 12 screens; the engine opens 11 viewports.
- CLI: one line at the end of the report asking for a star (hidden with `--quiet` and in CI).
- README: demo GIF.

## 0.1.0 (2026-12-17)

- First release: CLI, library and GitHub Action.
