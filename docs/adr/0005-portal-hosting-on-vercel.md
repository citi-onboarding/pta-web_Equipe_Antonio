---
title: ADR-0005
status: accepted
date: 2026-11-30
owners: [AntonioNetoG]
tags: [deployment, hosting, security]
supersedes: null
superseded_by: null
---

# 0005: Host the portal on Vercel with a strict content security policy

## Context

DistriLux needs the portal online for the client. `pta-back` ADR-0005 planned to serve the portal from Railway, built from this repository's Dockerfile. The manager chose Vercel for the portal instead and keeps the API on Railway.

- **Plan and repository.** The Vercel Hobby plan cannot import a private repository owned by a GitHub organization. The manager made this repository public on 2026-11-30. The API repository stays private.
- **Session token.** The portal keeps the session token in `sessionStorage` (ADR-0002). Any script running on the portal origin can read it.
- **Headers.** Vercel sends HSTS on its domains, but no other security header unless the project declares one.

## Decision

- **Hosting.** Vercel builds the portal from `main`.
  - Settings: framework preset Vite, Node.js 22.x, `pnpm install --frozen-lockfile`, `pnpm build`, and output `dist`. `ENABLE_EXPERIMENTAL_COREPACK=1` lets Vercel use the pinned pnpm version.
  - The Ignored Build Step is "Only build production". Other branches and pull requests create no deployment.
  - Public build values live in the Vercel project variables (`VITE_*`). The rule that every `VITE_*` value is public still applies.
- **Branches.** Pull requests target `develop`. `main` receives `develop` only through a release pull request. Both branches are protected:
  - changes enter only through a pull request;
  - the CI job "Format, verify, and build" must pass;
  - force pushes and deletion are blocked, for administrators too.
- **Headers.** `vercel.json` declares the response headers, and `tests/delivery/vercel.test.ts` enforces them (OpenSpec change `vercel-security-headers`):
  - a Content Security Policy that allows scripts, styles, fonts, and frames only from the portal origin, and no wildcard, `'unsafe-inline'`, or `'unsafe-eval'`;
  - `connect-src` with `'self'` and the exact `https://` origin of the API;
  - `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, and `Permissions-Policy`.
- **API go-live rule.** The release that sets `VITE_API_URL` in Vercel also adds that origin to `connect-src`.
- **Public repository safeguards.** These are turned on:
  - secret scanning with push protection;
  - Dependabot alerts and security updates;
  - private vulnerability reporting;
  - approval before CI runs for pull requests from outside contributors.

## Consequences

### Positive

- An injected script cannot load code from another origin or send the session token to an unknown host.
- Every pull request checks the header policy before Vercel builds `main`.
- Only `main` reaches users, and only through a reviewed release pull request.

### Negative

- **Terms.** The Hobby plan is limited to non-commercial use. A paid plan must be evaluated before production use by DistriLux.
- **Public code.** The full history, including the product documentation in `docs/` and `openspec/`, is public.
- **Two lists for one value.** The API origin lives in `VITE_API_URL` and in `connect-src`, and both must change together.
- **Releasing `main` takes a pull request,** even for administrators.
- **Container delivery.** The Dockerfile and `nginx.conf` remain, but they do not carry these headers.

## Alternatives considered

### Portal on Railway, from the Dockerfile (pta-back ADR-0005)

It works with a private repository and needs no code change. The manager chose Vercel for the portal.

### Vercel Pro

It deploys private organization repositories and allows commercial use. Every commit author must be a paid member. The cost was not approved.

### Deploying with the Vercel CLI from GitHub Actions

It keeps the repository private on the Hobby plan, but the non-commercial limit remains, and it adds a workflow and a token to maintain.

### CSP with `'unsafe-inline'` or a Railway wildcard in `connect-src`

Either would remove the main protection for a token stored in `sessionStorage`.

## References

- [OpenSpec change](../../openspec/changes/archive/2026-11-30-vercel-security-headers/proposal.md)
- [Change summary](../changes/vercel-security-headers.md)
- [ADR-0002: Keep the portal session token in the browser tab](0002-tab-scoped-portal-session.md)
- `pta-back` ADR-0005: Hosting on Railway and Supabase
- [Vercel project configuration: headers](https://vercel.com/docs/project-configuration#headers)
