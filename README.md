# ctx42 for Obsidian

ctx42 is a muted dark theme for [Obsidian](https://obsidian.md). It has
gray chrome on a near-black page and a few soft colors. Headings and code
are colored the way a code editor colors Markdown.

- Dark mode only: ctx42 has no light colors yet.
- No bright, saturated colors on large areas.
- Things are told apart by lightness and by blue against warm sand, never
  by red against green alone.
- Links are blue, folders in the file list are blue, and the accent is a
  muted magenta.

![Reading view with the file list and the outline](screenshots/overview.png)

![Markdown source next to its reading view](screenshots/editing.png)

![Tasks, a table, and callouts, with the backlinks](screenshots/callouts.png)

![The graph view](screenshots/graph.png)

![The command palette over live preview](screenshots/palette.png)

## Install

From Obsidian: open Settings, Appearance, Themes, Manage, search for
"ctx42", and select Install and use.

By hand: copy `theme.css` and `manifest.json` from the latest
[release](https://github.com/ctx42/obsidian-theme/releases) to
`<vault>/.obsidian/themes/ctx42/`, then pick ctx42 in Settings,
Appearance, Themes.

## How the colors work

All ctx42 colors live in one file, `ctx42-theme.yaml`. Each color has a role
name, such as `page`, `body`, or `blue`, and a comment that says what
it is for. The same file gives the colors to the other ctx42 ports (the
terminal, the file manager, the editor), so they all look the same.

The file has a version number, `ctx42.version`. This repo keeps a copy.
The latest version lives with the author's dotfiles, which install it at
`~/.config/ctx42/ctx42-theme.yaml`. When the copy here has a lower version,
the theme is behind.

`theme.css` never holds a color of its own. Near its top is a palette
block, between `/* ctx42 palette: start */` and
`/* ctx42 palette: end */`. The block sets one CSS variable per role,
such as `--ctx42-blue`, and one with its red, green and blue parts, such
as `--ctx42-blue-rgb`. The rest of the theme uses only these variables.
A script writes the block; do not edit it by hand.

## Development

You need Node.js 22 or later.

```sh
npm install
npm run colors              # take the latest colors, rewrite the palette
npm run colors -- --check   # fail when the colors are out of date
npm run deploy -- ~/notes   # copy the theme into a vault to try it
npm run screenshots         # take the screenshots again
npm run lint                # check theme.css with the Obsidian CSS rules
npm test                    # test the scripts
```

`npm run colors` reads the latest `ctx42-theme.yaml` from
`$CTX42_THEME_YAML`, or from `~/.config/ctx42/ctx42-theme.yaml` when that
is not set. When it is newer, the script copies it here. Without a latest
file it uses the copy here as it is.

To change a color, change the latest `ctx42-theme.yaml`, raise its version, and
run `npm run colors` here. To change how the theme uses colors, edit
`theme.css` outside the palette block.

## Screenshots

The pictures in `screenshots/` and the theme store picture
`screenshot.png` (512x288) come from the vault in `sample-vault/`.
Take them again after a change to the theme or the notes:

```sh
npm run screenshots
```

The script copies the sample vault and the theme to a temp folder. It starts
Obsidian there with a settings folder of its own, so it never opens your
vaults or changes your Obsidian settings. On Linux it runs without a window;
set `SHOW=1` to watch it. It needs Obsidian installed; set `OBSIDIAN_BIN` to
the Obsidian program when it is not in a usual place.

- To change what a picture shows, edit the notes in `sample-vault/`.
- To add, remove, or rearrange a picture, edit the `SHOTS` list at the top
  of `scripts/screenshots.mjs`. Each shot opens notes and panels through
  Obsidian's `app` object, the same one plugins use. Then add the picture
  to this README.
- The graph view places its dots at random, so `graph.png` changes a little
  on every run.

## Release

1. Run `npm version patch` (or `minor`, `major`). It checks the palette
   first, then sets the version in `manifest.json` and `versions.json`,
   commits, and tags.
2. Push the commit and the tag: `git push --follow-tags`.
3. The release workflow makes a draft release with `manifest.json` and
   `theme.css`. Check it on GitHub and publish it.

The tag must equal the version in `manifest.json`, with no `v` in front.
`.npmrc` makes `npm version` tag that way.

## License

MIT; see [LICENSE](LICENSE).
