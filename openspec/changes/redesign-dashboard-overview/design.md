## Context

`/painel` (managers and finance) shows the same figures in three tabs: the selected week with week arrows (S1-16, S2-22), the overdue list, and the monthly evolution (S2-29). The approved prototype (captures 01–05, 08–13, 15, 19–20, 53–54 and 64 of the plan's reference folder) arranges them in one page. The API is unchanged: `weekly-revenue` answers one week with its previous total and its seller and state breakdowns, refuses a week before the loaded history with `400 not_covered`, and is limited, with every other route, to 100 requests per minute per address, shared by the whole office. See proposal.md for the scope.

## Goals / Non-Goals

**Goals:** reproduce the prototype's dashboard with real figures only, from the routes both roles may call, and keep every behavior the tabs had: older weeks, overdue receivables, seller filter, monthly detail, sample labelling and session isolation.

**Non-Goals:** risk figures, agenda items, the weekly summary and menu counters (B2 and B3); any new API route or field; a toast (nothing on this page confirms an action).

## Decisions

1. **One page, data first.** The tabs, the week navigation, the weekly cards and the breakdown cards go away. The page arranges, top to bottom: date and greeting, sample notice, chart, indicators, `Detalhes da semana` and `Evolução mensal`. The monthly series is requested when the page opens instead of when its tab was chosen. Loading it only when the section scrolls into view was rejected: it adds an observer that jsdom lacks, and the person would meet a loading state at the end of the page; one more request per visit is cheap.
2. **Thirteen bars from seven requests.** Each answer carries a week and its previous total, so the chart asks for its newest week and the weeks 2, 4, …, 12 before it, and reads the odd weeks from previous totals. Each request reuses the existing weekly query options and key, so the even weeks are shared with the selected-week figures and a retry policy already exists (one retry, none for `not_covered`). Asking for thirteen weeks one by one was rejected: thirteen requests per visit, and per window move, would spend the shared rate limit twice as fast.
3. **Never a zero for a missing week.** The API answers a previous total of zero for a week before its history. So a `not_covered` request removes its own week, the week before it and the odd week after it, which was read from a previous total and may be a missing week; a request that fails removes its week and the week read from it. A pure function turns the seven answers into thirteen slots, each either a total or nothing, and the chart draws only totals. The cost is losing a real week at the edge of the history; showing an invented zero is worse.
4. **The band is a pure function.** First and third quartiles of the twelve weeks before the newest, inclusive linear interpolation (the same result as a spreadsheet's `QUARTIL.INC`, easy to check by hand), rounded to whole cents. It is computed once per window and does not move with the selection. With a missing week among the twelve the band is hidden rather than computed from fewer weeks, because "the middle half of the last twelve weeks" would no longer be true.
5. **Windows of thirteen weeks.** `Semanas anteriores` moves the window thirteen weeks back, so no week is skipped or repeated, and selects the newest week of the new window. The window is an offset from the latest closed week, so a week that closes while the page is open moves every window with it. The arrow is enabled only when the current window answered every request with figures: a `not_covered` or a failure means the history or the connection stops there.
6. **The selected week keeps its own request.** The indicators and `Análise de vendas` read the selected week's own answer (totals and breakdowns). An even week is already cached; an odd week costs one request when selected. The newest week of the first window uses the request without `weekStart`, as before.
7. **Filters highlight, never cross.** The API returns sellers and states as separate cuts. Choosing a seller cannot filter the states, and showing a seller's figure per state would be invented. The filters only mark a row, and the window says so.
8. **A shared modal on the native dialog.** `src/shared/ui/modal.tsx` wraps `<dialog>` with `showModal()`, which already makes the page behind inert, closes on Escape and needs no focus trap. The grow-and-return movement uses the Web Animations API, because it starts from the card's position, known only at run time; a CSS keyframe cannot reach it without inline styles, which the CSP forbids. It runs only when `(prefers-reduced-motion: no-preference)` matches and the browser offers `animate`. On close the focus goes back to the control that opened it. Unit tests add `showModal` and `close` to jsdom's dialog in the test setup (a browser API jsdom lacks); the real behavior is covered by Playwright.
9. **Greeting without a name.** The session holds only id, e-mail and role (plan decision D2), so the heading is `Bom dia`, `Boa tarde` or `Boa noite`. Recife has a fixed UTC−03:00 offset, the same rule as the business calendar, so the hour does not depend on the browser's zone. The greeting is refreshed every minute with the existing Recife clock subscription.
10. **Tokens and shared pieces.** New tokens in `globals.css`, light and dark: `barra-abaixo` (#b3c2d9 / #2c4c85), `barra-faixa` (#5c8fe8 / `azul`), `barra-acima` (#0b4fd6 / `energia`), `barra-escolhida` (#08245a / #ffffff), `barra-raio` (the bolt on the selected bar), `barra-venda` (sales analysis fill: `azul` / `energia`), `faixa-normal` (band fill) and `brilho-barra` (glow, none in light). The overdue bars use `bad`. Shared pieces: `PageHeading` and `Eyebrow`, `Card` (now with a heading level), `SectionHeading`, `StatusChip` (`warn`, `neutral`, `ok` for below, within and above), `Button`, `SampleNotice`, `Icon` (new `bolt` and `close`) and the new `Modal`. Sizes outside the spacing scale become classes in `globals.css`; no component uses `style=""` in HTML, only React's `style` prop for bar heights and widths.
11. **Where the prototype and the design skill disagree, the prototype wins** (plan, section 1): the `Ver tudo` pills are filled blue, so a screen has more than one filled blue button; bars glow in the dark theme outside the logo; cards keep their soft shadow in the light theme. Contrast AA, visible focus and reduced motion do not yield.

## Risks / Trade-offs

- [Seven requests per window plus overdue and monthly] → nine per visit and seven per window move, below the 100 per minute limit even for a few people sharing an address; retries stay at one.
- [A real week at the edge of the history can lose its bar] → accepted (decision 3); the tooltip-free names never claim a zero.
- [The modal animation reads layout at run time] → it only animates `transform` and `opacity`, is skipped with reduced motion, and the dialog works the same without it.
- [Thirteen bars do not fit 390 px with readable labels] → the bars scroll inside their own area, starting at the newest week, like the monthly chart; the page itself never scrolls sideways.
- [Removing the tabs rewrites many tests] → the tests change their selectors, not what they check; every scenario of the old tabs has a counterpart in the new requirements or in this change's REMOVED notes.

## Migration Plan

Deploy and roll back with the normal web build. No data, configuration or API change. The sample data grows from four to fourteen weeks; nothing stored in the browser.

## Open Questions

None for this part. Product decisions that the plan already fixed are listed in the proposal's out-of-scope items.
