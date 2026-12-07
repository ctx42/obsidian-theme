// SPDX-FileCopyrightText: (c) 2026 Rafal Zajac
// SPDX-License-Identifier: MIT

// Copies the theme into a vault, to try it before a release:
//
//   npm run deploy -- ~/notes
//
// It writes theme.css and manifest.json to .obsidian/themes/<name>/; pick
// the theme in Settings, Appearance, Themes. Obsidian reloads it on change.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function main(args) {
    if (args.length !== 1) {
        console.error("usage: npm run deploy -- <vault folder>");
        return 1;
    }
    const config = join(args[0], ".obsidian");
    if (!existsSync(config)) {
        console.error(args[0] + " is not an Obsidian vault: no .obsidian");
        return 1;
    }
    const { name } = JSON.parse(readFileSync("manifest.json", "utf8"));
    const dir = join(config, "themes", name);
    mkdirSync(dir, { recursive: true });
    for (const file of ["theme.css", "manifest.json"]) {
        copyFileSync(file, join(dir, file));
    }
    console.log("copied " + name + " to " + dir);
    return 0;
}

process.exitCode = main(process.argv.slice(2));
