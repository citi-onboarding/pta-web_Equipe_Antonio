## Context

The dashboard already has an injected API client, sample and API sources, TanStack Query, shared tab and result states, and role-based routing. S2-28 supplies authoritative monthly totals, comparison amounts, and breakdowns. The offline prototype informs the layout.

## Goals / Non-Goals

- Goals: show monthly comparisons, disclose incomplete coverage, and make detail available by pointer and keyboard.
- Non-goals: compute revenue, change access rules, modify the API, export reports, or redesign existing views.

## Decisions

1. Validate the two relative endpoint responses using Zod, including series order and the detail response's requested month. Keep the series and detail query keys separate and scoped by source kind, with month included in the detail key. Keep only the selected month in page state. The monthly series is enabled on the monthly tab. A detail request additionally requires an eligible selection. Handle a 400 with `reason: not_covered` without automatic retry.
2. Use a native SVG with a shared signed scale and labeled series. Native buttons sit outside the image and use roving focus. The hidden table supplies equivalent figures and statuses. Chart-local overflow preserves readable month columns on phones. This avoids an extra dependency. An interactive SVG was rejected because assistive technology treats its image role as a single object.
3. Reuse Tabs, TabPanel, Card, and QueryResult. Use DistriLux `prata-forte` for the current bars, `line-forte` for comparison outlines, `prata` and a `prata-forte` dashed edge for partial months, and `ink` for selection. Use `azul` for focus, Saira for headings, Barlow with tabular figures for money, and token spacing and radii.
4. Reuse `formatCents`, `formatCivilDate`, and the Recife civil clock. Add a fixed Portuguese year-month formatter. Display totals and list order as returned. The example source generates independent fictitious figures with the same contract and the existing source notice.

### S2-28 response contract

| Request path (relative to the API origin)        | Required response fields                                                                                                                                                                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/v1/sales-dashboard/monthly-revenue`         | `currentMonth` (YYYY-MM), `currentMonthPartial` (boolean), `coverageStart` (YYYY-MM-DD), `historyPending` (nonnegative integer or null), `months` (items with `month`, nullable integer `totalCents`, and nullable integer `previousYearCents`). |
| `api/v1/sales-dashboard/monthly-revenue/{month}` | `month` (YYYY-MM), integer `totalCents`, `bySeller` (items with `seller` and integer `totalCents`), and `byCategory` (items with `category` and integer `totalCents`, or null).                                                                  |

Both paths require a manager or finance session. The series is chronological and ends at `currentMonth`. The detail repeats the requested month. Integer amounts can be signed. Null monthly amounts indicate unavailable coverage, and a null pending count indicates the history load has never completed.

## Risks / Trade-offs

- Missing values and zero have distinct meanings. The chart, buttons, and table preserve this distinction, and a missing month cannot trigger a request.
- Signed values share a zero baseline. Detail bars use the largest positive entry, and negative entries remain readable as amounts.
- Out-of-order responses can arrive after another selection. The selected query key determines the displayed detail.
- API failures can carry sensitive content. Only fixed user-facing messages are shown. Existing session handling applies on 401.
- Chart contrast, keyboard behavior, and responsive overflow need browser evidence in both themes.

## Migration Plan

No data migration. The existing source setting controls rollout. Reverting the change removes the tab and its requests. Changing a deployed build to API mode is an operational step outside this task.
