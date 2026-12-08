## Context

See `proposal.md`. The portal validates `GET /api/v1/contracts` in `src/features/contracts/types/contracts.ts`, maps each accepted situation to `StatusChip` in `src/features/contracts/components/situation-chip.tsx`, and renders per-situation count cards above the table in `src/features/contracts/components/contracts-summary.tsx`. The backend adds one enum value without changing the response shape.

## Goals / Non-Goals

**Goals:** Keep the manager's current contracts page compatible with the new enum, show a readable status with its own icon in both themes, and count renewed contracts in the summary above the table whenever they are present.

**Non-Goals:** No local inference of renewal, new route, new screen, or new color token.

## Decisions

- Extend the existing Zod enum and label mapping. Alternative: coerce unknown situations to a fallback label; rejected because that would hide future API contract mismatches.
- Use the existing `StatusChip` neutral tone (`bg-azul-bg`, `text-ink`, `ring-azul/60`) with the explicit label `Renovado automaticamente` and the existing `sync` icon from `src/shared/ui/icon.tsx` (distinct from `check`, `clock`, `alert`, and `cross`). Alternative: add a fifth global status color; rejected because this compatibility change does not establish a new semantic color and the text plus distinct `sync` glyph keeps every situation distinguishable without relying on color alone.
- Add `renewed_automatically` to `ContractsSummary` (`cards`) right after `expired` with `alwaysShown: false`, `tone: "neutral"`, and `icon: "sync"`, while preserving the existing `@3xl:grid-cols-4` layout without arbitrary Tailwind values. When no contract is renewed automatically, the four permanent cards remain unchanged; when at least one is present, the fifth card appears so the sum of cards always matches the table total. Alternative: show the fifth card permanently even at zero; rejected to avoid cluttering the summary when no contract is in that state.
- Add a fifth, fictional sample representing an auto-renewing contract after its recorded end. The current Playwright build fixes `VITE_CONTRACTS_SOURCE=example`, so this allows the existing browser/axe matrix to render all five situations and all five summary cards. Keep the four original examples and their RN-11 invariants. Alternative: create a second API-mode Playwright build and intercept its contract response; rejected because it broadens test-server configuration for a small compatibility change.

## Risks / Trade-offs

- A backend rollout before this portal rollout would make the old portal reject the new enum. Deploy the compatible portal first; retain strict rejection of any other unknown value.
- The new status shares the neutral tone (`azul-bg`, `ink`, `azul/60`) with `expired`. Both the label (`Renovado automaticamente` vs `Vencido`) and the icon (`sync` vs `cross`) remain distinct, and the sample-mode E2E tests render all five statuses in both themes and at phone/desktop widths.

## Migration Plan

Deploy the portal compatibility change before enabling the new backend response. Rollback by restoring the prior portal only after the backend stops returning the fifth enum value.
