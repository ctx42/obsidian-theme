// SPDX-FileCopyrightText: (c) 2026 Rafal Zajac
// SPDX-License-Identifier: MIT

// Tests for scripts/colors.mjs and scripts/deploy.mjs, run as the commands
// a user runs: each test builds a theme folder and a latest
// ctx42-theme.yaml in a temp folder.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const colors = join(here, "colors.mjs");
const deploy = join(here, "deploy.mjs");
const screenshots = join(here, "screenshots.mjs");

function spec(version, page) {
    return [
        "# The ctx42 colors.",
        "ctx42:",
        "  version: " + version,
        '  page: "' + page + '"  # main ground',
        '  blue: "#9aa5ce"',
        "  ansi:",
        "    - page",
        "",
    ].join("\n");
}

const head = "/* ctx42 */\n\n";
const tail = "\nbody.theme-dark {\n  --link-color: var(--ctx42-blue);\n}\n";
const oldBlock =
    "/* ctx42 palette: start */\nbody {\n  --ctx42-page: #000000;\n}\n" +
    "/* ctx42 palette: end */\n";

// A theme folder holding ctx42-theme.yaml (version 1) and theme.css with an old
// palette; latest is the text of the latest ctx42-theme.yaml, or null for none.
function setup(latest) {
    const dir = mkdtempSync(join(tmpdir(), "ctx42-theme-"));
    writeFileSync(join(dir, "ctx42-theme.yaml"), spec(1, "#141414"));
    writeFileSync(join(dir, "theme.css"), head + oldBlock + tail);
    const latestPath = join(dir, "latest", "ctx42-theme.yaml");
    if (latest !== null) {
        mkdirSync(dirname(latestPath));
        writeFileSync(latestPath, latest);
    }
    return { dir, latestPath };
}

function run(script, dir, latestPath, ...args) {
    const r = spawnSync(process.execPath, [script, ...args], {
        cwd: dir,
        env: { ...process.env, CTX42_THEME_YAML: latestPath },
        encoding: "utf8",
    });
    return { code: r.status, out: r.stdout + r.stderr };
}

const read = (dir, name) => readFileSync(join(dir, name), "utf8");

test("colors writes the palette from ctx42-theme.yaml between markers", () => {
    const { dir, latestPath } = setup(null);

    const have = run(colors, dir, latestPath);

    assert.equal(have.code, 0, have.out);
    const css = read(dir, "theme.css");
    assert.ok(css.startsWith(head), css);
    assert.ok(css.endsWith(tail), css);
    assert.match(css, /--ctx42-page: #141414;/);
    assert.match(css, /--ctx42-blue: #9aa5ce;/);
    assert.match(css, /--ctx42-blue-rgb: 154, 165, 206;/);
    assert.match(css, /ctx42-theme\.yaml\s+version 1;/);
    assert.doesNotMatch(css, /ansi/);
    assert.doesNotMatch(css, /#000000/);
});

test("colors writes colors as the CSS lint wants them", () => {
    const { dir, latestPath } = setup(
        spec(2, "#333333").replace("#9aa5ce", "#9AA5CE"),
    );

    run(colors, dir, latestPath);

    const css = read(dir, "theme.css");
    assert.match(css, /--ctx42-page: #333;/);
    assert.match(css, /--ctx42-blue: #9aa5ce;/);
    const rules = css.match(/body \{[^}]*\}/)?.[0] ?? "";
    assert.doesNotMatch(rules, /\n\n/, rules);
    assert.match(css, /\}\n\n\/\* ctx42 palette: end \*\//);
});

test("colors copies a newer latest ctx42-theme.yaml, uses its colors", () => {
    const { dir, latestPath } = setup(spec(2, "#202020"));

    const have = run(colors, dir, latestPath);

    assert.equal(have.code, 0, have.out);
    assert.equal(read(dir, "ctx42-theme.yaml"), spec(2, "#202020"));
    assert.match(read(dir, "theme.css"), /--ctx42-page: #202020;/);
    assert.match(have.out, /version 1 -> 2/);
});

test("colors maps a role with an underscore to a CSS name with a dash", () => {
    const { dir, latestPath } = setup(
        spec(2, "#141414").replace("  blue:", '  low_band: "#1c1c1c"\n  blue:'),
    );

    run(colors, dir, latestPath);

    assert.match(read(dir, "theme.css"), /--ctx42-low-band: #1c1c1c;/);
});

test("colors --check passes when the theme is up to date", () => {
    const { dir, latestPath } = setup(spec(1, "#141414"));
    run(colors, dir, latestPath);

    const have = run(colors, dir, latestPath, "--check");

    assert.equal(have.code, 0, have.out);
});

test("colors --check fails when the latest ctx42-theme.yaml is newer", () => {
    const { dir, latestPath } = setup(spec(1, "#141414"));
    run(colors, dir, latestPath);
    writeFileSync(latestPath, spec(2, "#202020"));

    const have = run(colors, dir, latestPath, "--check");

    assert.equal(have.code, 1, have.out);
    assert.match(have.out, /version 1, the latest is version 2/);
    assert.equal(read(dir, "ctx42-theme.yaml"), spec(1, "#141414"));
});

test("colors --check fails when the latest changed, same version", () => {
    const { dir, latestPath } = setup(spec(1, "#141414"));
    run(colors, dir, latestPath);
    writeFileSync(latestPath, spec(1, "#202020"));

    const have = run(colors, dir, latestPath, "--check");

    assert.equal(have.code, 1, have.out);
    assert.match(have.out, /differs from the latest/);
});

test("colors --check fails when the palette was edited by hand", () => {
    const { dir, latestPath } = setup(spec(1, "#141414"));
    run(colors, dir, latestPath);
    const css = read(dir, "theme.css");
    writeFileSync(join(dir, "theme.css"), css.replace("#141414", "#151515"));

    const have = run(colors, dir, latestPath, "--check");

    assert.equal(have.code, 1, have.out);
    assert.match(have.out, /palette does not match ctx42-theme\.yaml/);
});

test("colors --check without a latest copy checks the palette only", () => {
    const { dir, latestPath } = setup(null);
    run(colors, dir, latestPath);

    const have = run(colors, dir, latestPath, "--check");

    assert.equal(have.code, 0, have.out);
    assert.match(have.out, /no latest ctx42-theme\.yaml at /);
});

test("colors refuses a theme.css without the palette markers", () => {
    const { dir, latestPath } = setup(null);
    writeFileSync(join(dir, "theme.css"), head + tail);

    const have = run(colors, dir, latestPath);

    assert.equal(have.code, 1, have.out);
    assert.match(have.out, /palette markers/);
    assert.equal(read(dir, "theme.css"), head + tail);
});

test("colors refuses a ctx42-theme.yaml without a version", () => {
    const { dir, latestPath } = setup(null);
    writeFileSync(join(dir, "ctx42-theme.yaml"), 'ctx42:\n  page: "#141414"\n');

    const have = run(colors, dir, latestPath);

    assert.equal(have.code, 1, have.out);
    assert.match(have.out, /no ctx42\.version/);
});

test("deploy copies the theme into a vault", () => {
    const { dir } = setup(null);
    writeFileSync(join(dir, "manifest.json"), '{"name": "ctx42"}\n');
    const vault = join(dir, "vault");
    mkdirSync(join(vault, ".obsidian"), { recursive: true });

    const have = run(deploy, dir, "", vault);

    assert.equal(have.code, 0, have.out);
    const themeDir = join(vault, ".obsidian", "themes", "ctx42");
    assert.equal(read(themeDir, "theme.css"), read(dir, "theme.css"));
    assert.equal(read(themeDir, "manifest.json"), '{"name": "ctx42"}\n');
});

test("deploy refuses a folder that is not a vault", () => {
    const { dir } = setup(null);
    writeFileSync(join(dir, "manifest.json"), '{"name": "ctx42"}\n');
    const vault = join(dir, "notes");
    mkdirSync(vault);

    const have = run(deploy, dir, "", vault);

    assert.equal(have.code, 1, have.out);
    assert.match(have.out, /not an Obsidian vault/);
    assert.equal(existsSync(join(vault, ".obsidian")), false);
});

test("screenshots refuses when Obsidian is not found", () => {
    const { dir } = setup(null);
    const bin = join(dir, "no-obsidian");

    const r = spawnSync(process.execPath, [screenshots], {
        cwd: dir,
        env: { ...process.env, OBSIDIAN_BIN: bin },
        encoding: "utf8",
    });

    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /no Obsidian at .*no-obsidian; set OBSIDIAN_BIN/);
});
