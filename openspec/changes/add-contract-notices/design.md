## Context

See `proposal.md` for motivation and `specs/contracts/spec.md` plus `specs/portal-navigation/spec.md` for observable behavior. Existing contracts and customer pages select sample or API sources independently; the notices source must be matched to each page's source mode. The notices endpoint contains a heterogeneous `kind` field and server-authored `detail` text, while its link is untrusted input at the browser boundary.

## Goals / Non-Goals

**Goals:** Validate the notices envelope, share a role-aware notices source between the page strip and manager navigation count, keep server ordering and text, and ensure a failed request is isolated from existing page queries.

**Non-Goals:** Interpret detail text, compute or sort urgency, add backend behavior, or change the contracts/customer source implementations.

## Decisions

- Keep the notices capability inside `contracts`, using the injected `ApiClient`, Zod boundary validation, and TanStack Query options keyed under `contracts`. This lets `['contracts']` invalidation refresh both the page and navigation while keeping the feature dependency direction intact. A separate feature was considered but would split one endpoint's contract notices from the existing contracts capability.
- Keep `kind` as a string in the transport schema, then select only the two contract kinds. Rejecting future kinds at the schema boundary could hide otherwise valid contract warnings when the server adds another notice kind.
- Preserve `detail` verbatim rather than parsing the contract number or company name. The endpoint has no dedicated identifier fields, so the portal cannot reliably reconstruct structured copy from presentation text.
- Allow only role-valid same-origin portal paths as links; render disallowed links as plain text. External URL parsing or trusting arbitrary server paths were rejected because the destination must remain inside this portal.
- Use a separate query and source-mode equality check. API failure never falls back to samples, and a page does not mix real data with sample warnings. The count is API-only and MANAGER-only, and it also needs the contracts page on the API, as the strip does.
- Follow the existing `StatusChip`, `SampleNotice`, and contract situation tone mapping. New UI uses the repository's available semantic utilities (`warn`, `bad`, `line-forte`, `ink`, `text-caption`) and existing spacing/radius conventions; no new color, font, or radius value is introduced. The notice heading and list use Barlow body text; the existing StatusChip carries its status icon and label.

## Risks / Trade-offs

- [The heterogeneous endpoint may add notice kinds] → Keep the schema kind open-ended and select only known contract kinds.
- [A server link may be malformed or point outside the portal] → Apply a role-aware path allow-list and fall back to plain text.
- [Independent page and count queries could duplicate requests] → Share the same stable query key and source instance through the query cache.
- [A future API rollout may expose finance notices to managers] → Filter to contract kinds before either strip or count.

## Migration Plan

Ship with `VITE_NOTICES_SOURCE=example`. Switch it to `api` only after the S3-09 backend change is merged and deployed and both `VITE_CONTRACTS_SOURCE` and the seller customer source resolve to `api`. Roll back by restoring `example`; no persisted data or API migration is involved.

## Open Questions

None. The backend owns notice eligibility, deadlines, seller portfolio filtering, and order; the UI decisions are fixed by the task.
