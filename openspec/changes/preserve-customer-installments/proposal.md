## Why

A title number can be shared by several installments in a record; rendering them under the same React key raises a warning.

## What Changes

- Preserve installments with repeated numbers.

## Capabilities

### Modified Capabilities

- `customer-lookup`

## Impact

The customer record UI and its tests change. The API, storage schema and external integrations are unaffected.
