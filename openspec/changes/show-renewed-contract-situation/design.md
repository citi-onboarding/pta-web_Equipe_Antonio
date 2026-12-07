## Context

See `proposal.md`. The portal validates `GET /api/v1/contracts` in `src/features/contracts/types/contracts.ts` and maps each accepted situation to `StatusChip` in `components/situation-chip.tsx`. The backend adds one enum value without changing the response shape.

## Goals / Non-Goals

**Goals:** Keep the manager's current contracts page compatible with the new enum and show a readable status in both themes.

**Non-Goals:** No local inference of renewal, new route, new screen, or new color token.

## Decisions

- Extend the existing Zod enum and label mapping. Alternative: coerce unknown situations to a fallback label; rejected because that would hide future API contract mismatches.
- Use the existing `StatusChip` neutral tone and its `surface-alt`/`ink` tokens with the explicit new label. Alternative: add a fifth global status color; rejected because this compatibility change does not establish a new semantic color and the existing text plus glyph is accessible.
- Add a fifth, fictional sample representing an auto-renewing contract after its recorded end. The current Playwright build fixes `VITE_CONTRACTS_SOURCE=example`, so this allows the existing browser/axe matrix to render all five situations. Keep the four original examples and their RN-11 invariants. Alternative: create a second API-mode Playwright build and intercept its contract response; rejected because it broadens test-server configuration for a small compatibility change.

## Risks / Trade-offs

- A backend rollout before this portal rollout would make the old portal reject the new enum. Deploy the compatible portal first; retain strict rejection of any other unknown value.
- The new status shares a neutral tone with `expired`. The label remains distinct, and the sample-mode E2E tests render all five statuses in both themes and phone/desktop widths.

## Migration Plan

Deploy the portal compatibility change before enabling the new backend response. Rollback by restoring the prior portal only after the backend stops returning the fifth enum value.
