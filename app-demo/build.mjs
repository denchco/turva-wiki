// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const revision = "a314727316de8b1452cde85a9658c6b1a43b0e0c";
const adapter = path.dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({ options: {
  upstream: { type: "string" }, modules: { type: "string" }, output: { type: "string" },
} });
assert.equal(process.versions.node.split(".")[0], "26", "Use Node 26 to build the Turva frontend");
const archived = !values.upstream && existsSync(path.join(adapter, "frontend", "package-lock.json"));
assert(archived || values.upstream, "Pass --upstream /path/to/turva or run from an extracted source.zip");
const output = path.resolve(values.output ?? path.join(adapter, archived ? "public-demo" : "../docs/assets/turva-app"));
if (existsSync(output) && readdirSync(output).length) {
  const page = path.join(output, "app.html");
  assert(existsSync(page) && readFileSync(page, "utf8").includes("Turva product preview"),
    "The output directory contains another project");
}

const temporary = mkdtempSync(path.join(tmpdir(), "turva-product-build-"));
mkdirSync(path.dirname(output), { recursive: true });
const publish = mkdtempSync(path.join(path.dirname(output), ".turva-product-publish-"));
const upstream = path.join(temporary, "upstream");
const frontend = path.join(upstream, "frontend");
try {
  if (archived) {
    mkdirSync(upstream);
    cpSync(path.join(adapter, "frontend"), frontend, { recursive: true });
    cpSync(path.join(adapter, "LICENSE.txt"), path.join(upstream, "LICENSE"));
  } else {
    const tar = path.join(temporary, "upstream.tar");
    execFileSync("git", ["-C", path.resolve(values.upstream), "archive", "--format=tar", "--prefix=upstream/",
      "--output=" + tar, revision, "frontend", "LICENSE"]);
    execFileSync("tar", ["-xf", tar, "-C", temporary]);
    for (const file of ["app.html", "main.tsx", "fixture.ts", "preview.css", "vite.config.mjs"]) {
      cpSync(path.join(adapter, file), path.join(frontend, file));
    }
    cpSync(path.join(frontend, "public", "favicon.svg"), path.join(frontend, "favicon.svg"));
  }
  if (values.modules) {
    const modules = path.resolve(values.modules);
    const installed = JSON.parse(readFileSync(path.join(modules, ".package-lock.json"), "utf8")).packages;
    const locked = JSON.parse(readFileSync(path.join(frontend, "package-lock.json"), "utf8")).packages;
    for (const [name, info] of Object.entries(installed)) {
      assert(locked[name] && info.version === locked[name].version && info.integrity === locked[name].integrity,
        "Installed dependency differs from Turva's lock: " + name);
    }
    symlinkSync(modules, path.join(frontend, "node_modules"), "dir");
  } else {
    execFileSync("npm", ["ci", "--no-audit", "--no-fund"], { cwd: frontend, stdio: "inherit" });
  }
  execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--config", "vite.config.mjs"],
    { cwd: frontend, stdio: "inherit" });
  cpSync(path.join(frontend, "dist"), publish, { recursive: true });
  execFileSync(process.execPath, [path.join(adapter, "publish-source.mjs"), upstream, frontend, publish],
    { stdio: "inherit" });

  // Keep the last published output until all compilation and packaging steps pass.
  const old = path.join(publish, "..", path.basename(publish) + "-old");
  if (existsSync(output)) renameSync(output, old);
  try {
    renameSync(publish, output);
  } catch (error) {
    if (existsSync(old)) renameSync(old, output);
    throw error;
  }
  rmSync(old, { recursive: true, force: true });
  console.log("Built the standalone Turva preview in " + output);
} finally {
  rmSync(temporary, { recursive: true, force: true });
  rmSync(publish, { recursive: true, force: true });
}
