import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { checkZensicalRuntime } from "./check-zensical-runtime.mjs";
import { publishLlms } from "./publish-llms.mjs";
import { prepareWikiAppearance } from "./prepare-wiki-appearance.mjs";

const root = process.cwd();
if (!process.env.PAGES_BASE_URL) throw new Error("Set PAGES_BASE_URL to the public HTTPS wiki root.");
const base = new URL(process.env.PAGES_BASE_URL);
assert(base.protocol === "https:" && !base.search && !base.hash && !base.username && !base.password,
  "PAGES_BASE_URL must be an HTTPS wiki root without credentials, query or fragment.");
if (!base.pathname.endsWith("/")) base.pathname += "/";
const env = { ...process.env, PYTHONPATH: path.join(root, "scripts"), PYTHONDONTWRITEBYTECODE: "1" };
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, env, stdio: "inherit" });

run("npm", ["run", "graph:update"]);
run("npm", ["run", "check:graphify"]);
run("npm", ["run", "check:runtime"]);

// Keep the public canonical, renderer cache and generated HTML separate from
// the running loopback wiki. Stage a fresh copy of the reader's inputs.
const output = path.join(root, "output");
mkdirSync(output, { recursive: true });
const stage = mkdtempSync(path.join(output, "pages-build-"));
try {
  for (const dir of ["docs", "overrides", "config"]) cpSync(path.join(root, dir), path.join(stage, dir), { recursive: true });
  const config = readFileSync(path.join(root, "zensical.toml"), "utf8");
  const canonical = /^site_url\s*=.*$/gm;
  assert.equal(config.match(canonical)?.length, 1, "Expected one configured wiki root.");
  writeFileSync(path.join(stage, "zensical.toml"), config.replace(canonical, () => "site_url = " + JSON.stringify(base.href)));
  prepareWikiAppearance(stage);
  run("uv", ["run", "--project", root, "--no-sync", "zensical", "build", "--clean", "--strict", "-f", "zensical.appearance.toml"], stage);
  const site = path.join(stage, "site");
  const renderer = checkZensicalRuntime(site);
  const discovery = publishLlms(stage);
  assert.equal(discovery.baseUrl, base.href);
  run("uv", ["run", "--no-sync", "python", "scripts/check_rendered_source_citations.py", "--site", site]);
  run("uv", ["run", "--no-sync", "python", "scripts/check_pages_links.py", site, base.href]);
  const publication = path.join(output, "pages");
  rmSync(publication, { recursive: true, force: true });
  renameSync(site, publication);
  console.log(`Built ${renderer.pages} HTML pages and ${discovery.pages.length} Markdown alternates for ${base.href} in output/pages.`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
