---
title: ADR-0001
status: accepted
date: 2026-11-25
owners: [bruno-rodrigues0, AntonioNetoG]
tags: [design-system, agent-skills, tooling]
supersedes: null
superseded_by: null
---

# 0001: Build interfaces through the citi-distrilux-design agent skill

## Context

The team proposed a visual identity for DistriLux (v2, "luz"), pending the
client's approval of the logo: electric blue on a dark stage, the D-with-bolt
logo, Saira and Barlow, light and dark themes, status
colors kept apart from the brand color, and a CITi co-brand. The identity lives
in the team's brand manual and in the DistriLux design system tokens, outside
this repository.

Most interface code here is written with AI agents. Without the identity in the
repository, each agent invents colors, fonts and copy per screen, and the
web portal (React, Vite, Tailwind CSS 4) drifts from the mobile app. Generic
interface quality (contrast, focus, type rendering, motion) also depended on
skills installed on individual machines, so two developers could get different
reviews of the same screen.

## Decision

- Add the `citi-distrilux-design` skill to `.agents/skills/`. It holds the
  DistriLux tokens, logo path data and SVG assets, the brand rules, and one
  reference per platform. It is the entry point for any user-visible change, as
  `AGENTS.md` ("Interface and visual identity") states.
- Vendor the third-party skills it routes to — `better-accessibility`,
  `better-colors`, `better-typography`, `better-layout`, `better-ui`,
  `better-motion`, `better-writing`, `better-interface` and `build-design`,
  from `jakubkrehel/skills` at commit `672ae44`, MIT — byte-identical to
  upstream, each with its `LICENSE`, listed in `.agents/skills/VENDORED.md`.
- Mirror every skill in `.agents/skills/` except `openspec-*` into
  `.claude/skills/`, so Claude Code and Codex see the same set. The mirror stays
  generated and git-ignored; `pnpm skills:check` guards it.
- This decision ships the skill and the agent instructions only. Moving the
  application to the v2 tokens in `src/shared/styles/globals.css` is a separate OpenSpec change.

## Consequences

### Positive

- Every agent and every developer gets the same brand rules and the same
  interface-quality checks, versioned with the code they apply to.
- Reviews can point to one source for "why is this color wrong".
- The web portal and the mobile app share one skill, so they stay visually
  consistent.

### Negative

- About 210 KB of third-party Markdown lives in the repository and must be
  updated by hand when upstream changes (procedure in `VENDORED.md`).
- The skill and its assets are duplicated between the web and mobile
  repositories; a brand change must be applied to both.
- Until the token migration lands, the skill describes a target the current
  code does not meet yet.
- The logo and the v2 palette are a team proposal. If the client supplies her
  own logo, `assets/` and `references/brand.md` change.

## Alternatives considered

### Keep the skills installed per machine

Each developer installs the `better-*` skills globally. Rejected: results vary
per machine, new team members miss them, and CI or review agents cannot rely on
them.

### Copy the generic rules into the DistriLux skill

One self-contained skill. Rejected: it would fork well-maintained upstream
rules, and `AGENTS.md` already prefers citing a source over copying it.

### Mirror only `citi-*` and commit the vendored mirror

Keep the sync script as it was and commit copies under `.claude/skills/`.
Rejected: two committed copies drift, which is the problem the generated
mirror already solves for the CITi skills.

## References

- `.agents/skills/citi-distrilux-design/SKILL.md`
- `.agents/skills/VENDORED.md`
- Upstream: https://github.com/jakubkrehel/skills (MIT)
- `scripts/check-agent-skills.mjs`
