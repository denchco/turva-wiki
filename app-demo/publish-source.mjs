// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
assert.equal(args.length, 3, "Usage: publish-source.mjs upstream-directory frontend-build-directory output-directory");
const [upstream, frontend, output] = args.map(value => path.resolve(value));
const overlay = path.dirname(fileURLToPath(import.meta.url));
const json = filename => JSON.parse(readFileSync(filename, "utf8"));
const inventoryFile = path.join(output, "vite-licenses.json");
const inventory = json(inventoryFile);
assert(inventory.some(item => item.name === "react-dom") && inventory.some(item => item.name === "@mantine/core"),
  "Expected the bundled React and Mantine modules in the Vite inventory.");
const packages = json(path.join(frontend, "package-lock.json")).packages;
const fonts = ["atkinson-hyperlegible-next", "cormorant-garamond", "finlandica"];
for (const font of fonts) {
  const name = "@fontsource-variable/" + font;
  if (!inventory.some(item => item.name === name)) inventory.push({ name, version: packages["node_modules/" + name].version });
}
const attribution = readFileSync(path.join(overlay, "NOTICE.txt"), "utf8").trim();
const sections = [attribution];
const sources = [];
const sourceUrls = json(path.join(overlay, "dependency-sources.json"));
for (const item of inventory.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))) {
  const suffix = "node_modules/" + item.name;
  const match = Object.entries(packages).find(([location, info]) =>
    (location === suffix || location.endsWith("/" + suffix)) && info.version === item.version);
  assert(match, `Bundled package ${item.name}@${item.version} is absent from the frozen lockfile`);
  const [location, locked] = match;
  const directory = path.join(frontend, location);
  const pkg = json(path.join(directory, "package.json"));
  const records = readdirSync(directory, { withFileTypes: true })
    .filter(file => file.isFile() && /^(?:licen[cs]e|copying|notice)(?:$|[._-])/i.test(file.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const texts = records.map(({ name }) => readFileSync(path.join(directory, name), "utf8").trim());
  if (item.text && !texts.includes(item.text)) texts.push(item.text);
  assert(texts.length, `Missing full copyright/licence text for ${item.name}@${item.version}`);
  assert(locked.resolved && locked.integrity, "Expected a locked distribution for " + item.name);
  const preferredSource = sourceUrls[item.name + "@" + item.version];
  assert(preferredSource, "Review the tagged source for " + item.name + "@" + item.version);
  const source = { name: item.name, version: item.version, license: item.identifier || pkg.license,
    distribution: locked.resolved, integrity: locked.integrity, preferredSource };
  sources.push(source);
  sections.push(`${item.name} ${item.version} — ${source.license}\n${preferredSource}\n${source.distribution}\n\n${texts.join("\n\n")}`);
}

const licenses = sections.join("\n\n============================================================\n\n") + "\n";
writeFileSync(path.join(output, "THIRD-PARTY-NOTICES.txt"), licenses);
const upstreamLicense = path.join(upstream, "LICENSE");
copyFileSync(existsSync(upstreamLicense) ? upstreamLicense : path.join(upstream, "LICENSE.txt"), path.join(output, "LICENSE.txt"));

const archive = mkdtempSync(path.join(tmpdir(), "turva-app-source-"));
try {
  // The archive holds the actual edited TypeScript, CSS and local fixture
  // modules used in this build, together with the dependency lock and recipe.
  const buildSource = path.join(archive, "frontend");
  mkdirSync(buildSource);
  for (const name of ["src", "favicon.svg", "package.json", "package-lock.json", "postcss.config.cjs",
    "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json", "tsconfig.e2e.json"]) {
    cpSync(path.join(frontend, name), path.join(buildSource, name), { recursive: true });
  }
  mkdirSync(path.join(buildSource, "public"));
  copyFileSync(path.join(frontend, "public", "favicon.svg"), path.join(buildSource, "public", "favicon.svg"));
  for (const name of ["app.html", "fixture.ts", "main.tsx", "preview.css", "vite.config.mjs"]) {
    copyFileSync(path.join(frontend, name), path.join(buildSource, name));
    copyFileSync(path.join(frontend, name), path.join(archive, name));
  }
  for (const name of ["NOTICE.txt", "publish-source.mjs", "dependency-sources.json", "build.mjs", "README.md"]) {
    copyFileSync(path.join(overlay, name), path.join(archive, name));
  }
  writeFileSync(path.join(archive, "BUILD.txt"), [
    "Rebuilding the Turva browser preview", "",
    "Use Node.js 26 and npm. The frontend directory contains the editable inputs,",
    "including the pinned upstream components, local demonstration and dependency lock.",
    "Run these commands from the root of the unpacked source download:", "",
    "  cd frontend", "  npm ci", "  npm exec -- vite build --config vite.config.mjs",
    "  cd ..", "  node publish-source.mjs . frontend frontend/dist",
    "  python3 -m http.server --directory frontend/dist", "",
    "Open /app.html on the local server to try the interface. The link back to the",
    "wiki exercise resolves when this directory is mounted at assets/turva-app/.",
    "DEPENDENCY-INVENTORY.json identifies the original, version-matched sources and",
    "integrity-pinned package downloads for the packages included in the application.", "",
  ].join("\n"));
  copyFileSync(path.join(output, "LICENSE.txt"), path.join(archive, "LICENSE.txt"));
  copyFileSync(path.join(output, "THIRD-PARTY-NOTICES.txt"), path.join(archive, "THIRD-PARTY-NOTICES.txt"));
  writeFileSync(path.join(archive, "DEPENDENCY-INVENTORY.json"), JSON.stringify(sources, null, 2) + "\n");
  // Write fixed ZIP entry times so the download does not depend on checkout timestamps.
  execFileSync("python3", ["-c", `
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import sys
root = Path(sys.argv[1])
with ZipFile(sys.argv[2], "w", compression=ZIP_DEFLATED) as archive:
    for entry in sorted(root.rglob("*")):
        if entry.is_file():
            info = ZipInfo(entry.relative_to(root).as_posix())
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, entry.read_bytes())
`, archive, path.join(output, "source.zip")]);
} finally {
  rmSync(archive, { recursive: true, force: true });
}
rmSync(inventoryFile);
console.log(`Published Turva's editable source, AGPLv3 text and notices for ${sources.length} bundled packages.`);
