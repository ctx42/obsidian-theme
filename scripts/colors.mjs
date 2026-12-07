// SPDX-FileCopyrightText: (c) 2026 Rafal Zajac
// SPDX-License-Identifier: MIT

// Writes the ctx42 palette into theme.css, between its palette markers,
// from ctx42-theme.yaml: the versioned copy of the ctx42 color spec this
// theme is made from.
//
//   npm run colors              take the latest ctx42-theme.yaml, if
//                               newer, and write the palette
//   npm run colors -- --check   change nothing; fail when ctx42-theme.yaml
//                               is older than the latest, or the palette
//                               does not match it
//
// The latest ctx42-theme.yaml is read from $CTX42_THEME_YAML, by default
// ~/.config/ctx42/ctx42-theme.yaml. Without it, ctx42-theme.yaml in this
// repo is used as it is.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";

const SPEC = "ctx42-theme.yaml";
const THEME = "theme.css";
const BLOCK =
    /\/\* ctx42 palette: start[\s\S]*?\/\* ctx42 palette: end \*\/\n?/;
const HEX = /^#[0-9a-fA-F]{6}$/;

class Problem extends Error {}

// The version and the colors of a ctx42-theme.yaml text; name says which file.
function readSpec(text, name) {
    const spec = parse(text)?.ctx42;
    if (spec === undefined || spec === null) {
        throw new Problem(name + ": no ctx42 map");
    }
    if (!Number.isInteger(spec.version)) {
        throw new Problem(name + ": no ctx42.version number");
    }
    const roles = Object.entries(spec).filter(
        ([, value]) => typeof value === "string" && HEX.test(value),
    );
    return { version: spec.version, roles };
}

// A color the way the CSS lint wants it: lower case, short when it can be.
function short(hex) {
    const h = hex.toLowerCase();
    const pairs = h.slice(1).match(/../g);
    if (pairs.every((p) => p[0] === p[1])) {
        return "#" + pairs.map((p) => p[0]).join("");
    }
    return h;
}

function rgb(hex) {
    const n = (i) => Number.parseInt(hex.slice(i, i + 2), 16);
    return n(1) + ", " + n(3) + ", " + n(5);
}

// The palette block for a spec: each role as a color and as r, g, b.
function palette(spec) {
    const name = (role) => "--ctx42-" + role.replaceAll("_", "-");
    const lines = [
        "/* ctx42 palette: start. Made by npm run colors from ctx42-theme.yaml",
        "   version " + spec.version + "; change colors there, not here. */",
        "body {",
    ];
    for (const [role, hex] of spec.roles) {
        lines.push("  " + name(role) + ": " + short(hex) + ";");
    }
    for (const [role, hex] of spec.roles) {
        lines.push("  " + name(role) + "-rgb: " + rgb(hex) + ";");
    }
    lines.push("}", "", "/* ctx42 palette: end */", "");
    return lines.join("\n");
}

function withPalette(css, spec) {
    if (!BLOCK.test(css)) {
        throw new Problem(
            THEME + ": no palette markers (/* ctx42 palette: start ... end */)",
        );
    }
    return css.replace(BLOCK, () => palette(spec));
}

function latestPath() {
    return (
        process.env.CTX42_THEME_YAML ||
        join(homedir(), ".config", "ctx42", "ctx42-theme.yaml")
    );
}

function main(args) {
    const check = args.includes("--check");
    const unknown = args.filter((a) => a !== "--check");
    if (unknown.length > 0) {
        throw new Problem("unknown argument: " + unknown.join(" "));
    }
    let text = readFileSync(SPEC, "utf8");
    let spec = readSpec(text, SPEC);
    const problems = [];

    const path = latestPath();
    if (!existsSync(path)) {
        console.log("no latest " + SPEC + " at " + path + "; using " + SPEC);
    } else {
        const latestText = readFileSync(path, "utf8");
        const latest = readSpec(latestText, path);
        if (latest.version !== spec.version) {
            if (check) {
                problems.push(
                    SPEC + " is version " + spec.version +
                        ", the latest is version " + latest.version +
                        ": run npm run colors",
                );
            } else {
                console.log(
                    SPEC + ": version " + spec.version + " -> " +
                        latest.version,
                );
                writeFileSync(SPEC, latestText);
                text = latestText;
                spec = latest;
            }
        } else if (latestText !== text) {
            problems.push(
                SPEC + " differs from the latest at " + path +
                    ", which has the same version " + spec.version +
                    ": raise the version there",
            );
        }
    }

    const css = readFileSync(THEME, "utf8");
    const want = withPalette(css, spec);
    if (check) {
        if (want !== css) {
            problems.push(
                THEME + ": the palette does not match ctx42-theme.yaml: " +
                    "run npm run colors",
            );
        }
    } else if (want !== css) {
        writeFileSync(THEME, want);
        console.log(THEME + ": palette written from version " + spec.version);
    } else {
        console.log(THEME + ": palette up to date, version " + spec.version);
    }

    for (const p of problems) {
        console.error(p);
    }
    return problems.length === 0 ? 0 : 1;
}

try {
    process.exitCode = main(process.argv.slice(2));
} catch (err) {
    if (!(err instanceof Problem)) {
        throw err;
    }
    console.error(err.message);
    process.exitCode = 1;
}
