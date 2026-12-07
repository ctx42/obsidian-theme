# AGENTS.md

The ctx42 theme for Obsidian: `theme.css` plus the scripts that keep its
colors in step with `ctx42-theme.yaml`. See README.md for the color flow.

## Commands

```sh
npm test                    # node --test: scripts/theme.test.mjs
npm run lint                # stylelint with stylelint-config-obsidianmd
npm run colors -- --check   # palette and ctx42-theme.yaml up to date
npm run screenshots         # retake screenshots/ and screenshot.png
```

Run the first three before calling work done; CI runs them too. Run
`npm run screenshots` after a change that shows in the pictures, and look
at them; it needs Obsidian, so CI does not run it.

## Rules

- Never write a hex color into `theme.css`; use `var(--ctx42-<role>)`, or
  `var(--ctx42-<role>-rgb)` where Obsidian takes `r, g, b` (callouts,
  `--color-*-rgb`). For a see-through color use
  `color-mix(in srgb, var(--ctx42-<role>) 25%, transparent)`.
- Never edit the palette block or `ctx42-theme.yaml` here by hand; change
  the latest `ctx42-theme.yaml` (installed at
  `~/.config/ctx42/ctx42-theme.yaml`) and run `npm run colors`.
- Style dark mode only (`body.theme-dark`, `.theme-dark`).
- Every color must keep the rules in the `ctx42-theme.yaml` header (muted,
  no neon).
- Scripts are plain Node ESM with no build step; each carries the SPDX
  header.
- Versions and release tags are made by `npm version` (see README.md).
- `sample-vault/` holds only made-up notes; never copy a real vault into it.
