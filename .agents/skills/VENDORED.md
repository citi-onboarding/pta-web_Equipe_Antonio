# Vendored agent skills

These skills are third-party and kept byte-identical to their upstream so they
can be updated by copying a newer release over them. Do not edit them here;
DistriLux-specific rules belong in `citi-distrilux-design`, which cites them.

| Skill                  | Upstream                                                    | Commit    | License |
| ---------------------- | ----------------------------------------------------------- | --------- | ------- |
| `better-accessibility` | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) | `672ae44` | MIT     |
| `better-colors`        | jakubkrehel/skills                                          | `672ae44` | MIT     |
| `better-interface`     | jakubkrehel/skills                                          | `672ae44` | MIT     |
| `better-layout`        | jakubkrehel/skills                                          | `672ae44` | MIT     |
| `better-motion`        | jakubkrehel/skills                                          | `672ae44` | MIT     |
| `better-typography`    | jakubkrehel/skills                                          | `672ae44` | MIT     |
| `better-ui`            | jakubkrehel/skills                                          | `672ae44` | MIT     |
| `better-writing`       | jakubkrehel/skills                                          | `672ae44` | MIT     |
| `build-design`         | jakubkrehel/skills                                          | `672ae44` | MIT     |

Full commit: `672ae44ace6aaed65b86cbb1e2fd6fbea0e79578`. Each skill folder
carries the upstream `LICENSE`.

To update: copy the new upstream folders over these, keep the `LICENSE` files,
update the commit above, then run `pnpm skills:sync` and `pnpm skills:check`.

The upstream collection also has `interface-review`, `variant` and `break`,
which `build-design` and `better-interface` mention as optional follow-ups.
They are not vendored here.
