## Context

nginx drops inherited `add_header` directives in a location that declares its own, and loads every `conf.d/*.conf` at `http` level. Vite writes `VITE_*` values into the bundle at build time.

## Goals / Non-Goals

**Goals:** one list of headers for the container; a policy that follows the build's API address.

**Non-Goals:** configuring the policy at container start; changing `vercel.json`.

## Decisions

- One `security-headers.conf` snippet, included at `server` level and in every location with its own `add_header`. Rejected: repeating the lines, and a `map` for `Cache-Control`, which hides the cache rules.
- A build script writes the API origin into the snippet. Rejected: `envsubst` at start, which could differ from the address compiled into the bundle.
- The snippet lives outside `conf.d`.
- HSTS without `includeSubDomains` or `preload`: the container's domain is unknown.
- The address rule applies in every mode, so CI, the browser tests and the local image keep working with `localhost`.

## Risks / Trade-offs

- [The policy blocks the portal's own code or calls] → run the image and sign in with a real browser.
