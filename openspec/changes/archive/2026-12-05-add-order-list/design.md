## Context

At Web base `7f69e6f`, the list is a placeholder and order detail reuses the editor response. S2-08 defines separate list and detail responses. See [proposal.md](proposal.md) for the business objective.

## Goals / Non-Goals

Keep the list and detail behind the portal session, exercise both API and example sources, and retain the S2-03 editing flow. Order submission and finance actions are outside this design.

## Decisions

- The URL owns validated filter state. Use server filtering and pagination because filtering a page in the browser would omit matches. Search for a customer's exact ERP code through the order source's matching customer lookup.
- Use an exact seller code input with suggestions accumulated from loaded results. The API has no seller directory. Exclude the seller parameter for sellers before issuing a request.
- Distinguish the write schema from the detail schema and retain history when a write updates the cache. Keep example drafts in the tab's query cache so a second source instance can list and read them.
- Reuse PageHeading, Button, Card, and StatusChip with DistriLux surface and ink tokens, semantic status tones, tabular figures, and keyboard focus styles. Format cents and Recife timestamps with the shared helpers.
- Synchronize the in-progress editor delta for route access, direct reads outside draft, the open editor's conflict behavior, and the read retry label. Synchronize the dashboard navigation delta by removing the orders placeholder row, preserving the role-dependent label and title scenarios, and updating the migration note.

## Risks / Trade-offs

- Seller suggestions cover loaded results. An exact code remains usable after a portfolio transfer, and older orders can still have the previous code.
- An order visible through a seller's portfolio can have been created by another seller. The server can reject its edits with 403.
- Detail credit is today's position. The history timestamp follows the shared Recife format.

## Migration Plan

Deploy the Web change with the S2-08 API available, or use the example source for demonstration. A Web rollback restores the previous routing and presentation. No data migration is needed.
