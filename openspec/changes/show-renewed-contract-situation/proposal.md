## Why

The S3-04 API will return a fifth contract situation for an auto-renewing contract whose recorded term ended. The portal must recognize and label it so the existing contracts page continues to load.

## What Changes

- Accept `renewed_automatically` in the contracts response boundary.
- Show it as `Renovado automaticamente` with a text label, a distinct icon, and the existing neutral status chip tone.
- Show a fifth conditional count card (`Renovado automaticamente`, after `Vencido`) in the summary above the contracts table whenever at least one returned contract has `renewed_automatically`.
- Keep the original four situations, ordering, attention marking and retry behavior intact; add a fifth fictitious sample so all five labels and summary cards can be reviewed in the normal sample-mode browser tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contracts`: Accept and display the new server-computed situation.

## Impact

- Business: the manager sees the auto-renewal status instead of a broken list.
- Security: no new browser authority, credential or backend logic; the API remains the only source of the situation.
- API contract: the response validator gains one enum value, matching the S3-04 back OpenAPI change. The portal still rejects unknown values.
- Scope: no proposal screen (S3-07), notice alerts (S3-09), or contract edits.
