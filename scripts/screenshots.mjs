// SPDX-FileCopyrightText: (c) 2026 Rafal Zajac
// SPDX-License-Identifier: MIT

// Takes the screenshots of the theme from the sample vault:
//
//   npm run screenshots
//
// It copies sample-vault/ and the theme to a temp folder and starts
// Obsidian there with a settings folder of its own, so it never sees the
// vaults you use. Each shot in SHOTS sets up the window through Obsidian's
// app object, and the script saves it as screenshots/<name>.png. The first
// shot is also saved as screenshot.png, the 512x288 picture for the theme
// store. Set OBSIDIAN_BIN when Obsidian is not in a usual place, and
// SHOW=1 to watch the window instead of running without one.

import { spawn } from "node:child_process";
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const WIDTH = 1280;
const HEIGHT = 720;
const STORE_WIDTH = 512;

// Where Obsidian is installed when OBSIDIAN_BIN is not set.
const KNOWN = [
    "/opt/Obsidian/obsidian",
    "/usr/bin/obsidian",
    "/Applications/Obsidian.app/Contents/MacOS/Obsidian",
];

// The shots, in README order. setup runs inside Obsidian with the helpers
// below (h.app is Obsidian's app object); wait is the time to let it
// draw, in ms.
const SHOTS = [
    {
        name: "overview",
        about: "Headings, links, and lists, with the outline",
        setup: async (h) => {
            h.expand("Projects", "Reading");
            await h.open("Welcome.md");
            await h.right("outline");
        },
    },
    {
        name: "editing",
        about: "Markdown source next to its reading view",
        setup: async (h) => {
            const app = h.app;
            app.workspace.leftSplit.collapse();
            await h.open("Projects/Log parser.md", "source");
            const side = app.workspace.getLeaf("split", "vertical");
            await h.open("Projects/Log parser.md", "preview", side);
        },
    },
    {
        name: "callouts",
        about: "Tasks, a table, and callouts, with the backlinks",
        setup: async (h) => {
            h.expand("Projects");
            const leaf = await h.open("Projects/Weather station.md");
            await h.sleep(500);
            leaf.view.previewMode.applyScroll(9);
            await h.right("backlink");
        },
    },
    {
        name: "graph",
        about: "The graph view",
        setup: async (h) => {
            h.expand("Projects", "Reading", "Ideas");
            await h.app.workspace.getLeaf(false).setViewState({
                type: "graph",
                active: true,
            });
        },
        wait: 4000,
    },
    {
        name: "palette",
        about: "The command palette over live preview",
        setup: async (h) => {
            h.expand("Daily");
            await h.open("Daily/2026-12-07.md", "live");
            h.app.commands.executeCommandById("command-palette:open");
            await h.sleep(300);
            const input = document.querySelector(".prompt-input");
            input.value = "fold";
            input.dispatchEvent(new Event("input"));
        },
    },
];

// Runs inside Obsidian: the helpers the shots use.
function helpers(app) {
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    return {
        app,
        sleep,
        async reset() {
            for (const close of document.querySelectorAll(
                ".modal-close-button",
            )) {
                close.click();
            }
            const leaves = [];
            app.workspace.iterateRootLeaves((leaf) => leaves.push(leaf));
            for (const leaf of leaves) leaf.detach();
            app.workspace.leftSplit.expand();
            app.workspace.rightSplit.collapse();
            const explorer = app.workspace.getLeavesOfType("file-explorer")[0];
            if (explorer) await app.workspace.revealLeaf(explorer);
            for (const item of Object.values(explorer?.view.fileItems ?? {})) {
                item.setCollapsed?.(true);
            }
            await sleep(200);
        },
        // mode is preview (reading view), live (live preview), or source.
        async open(path, mode = "preview", leaf) {
            const file = app.vault.getAbstractFileByPath(path);
            if (!file) throw new Error("no note " + path);
            const state =
                mode === "preview"
                    ? { mode }
                    : { mode: "source", source: mode === "source" };
            const into = leaf ?? app.workspace.getLeaf(false);
            await into.openFile(file, { state, active: true });
            return into;
        },
        expand(...folders) {
            const view = app.workspace.getLeavesOfType("file-explorer")[0]
                ?.view;
            for (const folder of folders) {
                view?.fileItems[folder]?.setCollapsed(false);
            }
        },
        async right(type) {
            app.workspace.rightSplit.expand();
            let leaf = app.workspace.getLeavesOfType(type)[0];
            if (!leaf) {
                leaf = app.workspace.getRightLeaf(false);
                await leaf.setViewState({ type });
            }
            await app.workspace.revealLeaf(leaf);
        },
    };
}

function findObsidian() {
    const given = process.env.OBSIDIAN_BIN;
    const places = given ? [given] : KNOWN;
    const found = places.find((place) => existsSync(place));
    if (!found) {
        console.error(
            "no Obsidian at " +
                places.join(", ") +
                "; set OBSIDIAN_BIN to the Obsidian program",
        );
    }
    return found;
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Waits until check returns a value other than undefined, or fails after
// ms with the message what.
async function until(check, what, ms = 30000) {
    const end = Date.now() + ms;
    for (;;) {
        const value = await check().catch(() => undefined);
        if (value !== undefined) return value;
        if (Date.now() > end) throw new Error("timed out waiting for " + what);
        await sleep(250);
    }
}

// A client for the Chrome DevTools Protocol of one page.
async function connect(url) {
    const ws = new WebSocket(url);
    await new Promise((ok, fail) => {
        ws.onopen = ok;
        ws.onerror = () => fail(new Error("cannot connect to " + url));
    });
    let last = 0;
    const waiting = new Map();
    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        const call = waiting.get(msg.id);
        if (!call) return;
        waiting.delete(msg.id);
        if (msg.error) call.fail(new Error(msg.error.message));
        else call.ok(msg.result);
    };
    const send = (method, params = {}) =>
        new Promise((ok, fail) => {
            last += 1;
            waiting.set(last, { ok, fail });
            ws.send(JSON.stringify({ id: last, method, params }));
        });
    // Runs code in the page and gives back its value.
    const run = async (code) => {
        const r = await send("Runtime.evaluate", {
            expression: code,
            awaitPromise: true,
            returnByValue: true,
        });
        if (r.exceptionDetails) {
            const e = r.exceptionDetails;
            throw new Error(e.exception?.description ?? e.text);
        }
        return r.result.value;
    };
    return { send, run, close: () => ws.close() };
}

// Copies the sample vault and the theme to work and writes Obsidian
// settings that open that vault; returns the settings folder.
function prepare(work, theme) {
    const vault = join(work, "ctx42 sample");
    cpSync(join(root, "sample-vault"), vault, { recursive: true });
    const themeDir = join(vault, ".obsidian", "themes", theme);
    mkdirSync(themeDir, { recursive: true });
    for (const file of ["theme.css", "manifest.json"]) {
        cpSync(join(root, file), join(themeDir, file));
    }
    const settings = join(work, "settings");
    mkdirSync(settings);
    const vaults = { "0000c7a42ba5e000": { path: vault, ts: 0, open: true } };
    writeFileSync(
        join(settings, "obsidian.json"),
        JSON.stringify({ updateDisabled: true, vaults }),
    );
    return settings;
}

async function shoot(page, theme) {
    await until(
        () =>
            page.run(
                "(typeof app === 'object' && app.workspace.layoutReady" +
                    " && app.customCss.theme === " +
                    JSON.stringify(theme) +
                    " && document.body.classList.contains('theme-dark'))" +
                    " || undefined",
            ),
        "the sample vault to open in the theme",
    );
    await page.send("Emulation.setDeviceMetricsOverride", {
        width: WIDTH,
        height: HEIGHT,
        deviceScaleFactor: 1,
        mobile: false,
    });
    const dir = join(root, "screenshots");
    mkdirSync(dir, { recursive: true });
    for (const [i, shot] of SHOTS.entries()) {
        await page.run(
            "(async () => { const h = (" +
                helpers.toString() +
                ")(app); await h.reset(); await (" +
                shot.setup.toString() +
                ")(h); })()",
        );
        await sleep(shot.wait ?? 1500);
        const png = await page.send("Page.captureScreenshot", {
            format: "png",
        });
        const out = join(dir, shot.name + ".png");
        writeFileSync(out, Buffer.from(png.data, "base64"));
        console.log("wrote " + out + ": " + shot.about);
        if (i === 0) {
            const small = await page.send("Page.captureScreenshot", {
                format: "png",
                clip: {
                    x: 0,
                    y: 0,
                    width: WIDTH,
                    height: HEIGHT,
                    scale: STORE_WIDTH / WIDTH,
                },
            });
            const store = join(root, "screenshot.png");
            writeFileSync(store, Buffer.from(small.data, "base64"));
            console.log("wrote " + store + ": the theme store picture");
        }
    }
}

async function main() {
    const bin = findObsidian();
    if (!bin) return 1;
    const manifest = JSON.parse(
        readFileSync(join(root, "manifest.json"), "utf8"),
    );
    const work = mkdtempSync(join(tmpdir(), "ctx42-screenshots-"));
    const settings = prepare(work, manifest.name);
    const args = ["--user-data-dir=" + settings, "--remote-debugging-port=0"];
    if (!process.env.SHOW && process.platform === "linux") {
        args.push("--ozone-platform=headless");
    }
    let log = "";
    const app = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    app.stdout.on("data", (b) => (log += b));
    app.stderr.on("data", (b) => (log += b));
    const exited = new Promise((ok) => app.on("exit", ok));
    let page;
    try {
        const port = await until(async () => {
            const file = join(settings, "DevToolsActivePort");
            return readFileSync(file, "utf8").split("\n")[0] || undefined;
        }, "Obsidian to start");
        const target = await until(async () => {
            const res = await fetch("http://127.0.0.1:" + port + "/json/list");
            const list = await res.json();
            return list.find(
                (t) => t.type === "page" && t.url.includes("index.html"),
            );
        }, "the Obsidian window");
        page = await connect(target.webSocketDebuggerUrl);
        await shoot(page, manifest.name);
        return 0;
    } catch (err) {
        console.error("screenshots: " + err.message);
        console.error(log.trim().split("\n").slice(-10).join("\n"));
        return 1;
    } finally {
        page?.close();
        app.kill();
        await Promise.race([exited, sleep(5000)]);
        rmSync(work, { recursive: true, force: true });
    }
}

process.exitCode = await main();
