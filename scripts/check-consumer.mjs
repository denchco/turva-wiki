import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { parse } from "yaml";
import { losslessExport } from "./okf-core.mjs";

const read = f => readFileSync(f, "utf8");
const manifest = parse(read(".wiki-standard.yaml"));
const release = JSON.parse(read("config/standard-release.json"));
const stack = release.stack;
assert.equal(stack.revision, manifest.standard.revision);
assert.equal(stack.tag, manifest.capabilities.standard_release_tag ?? manifest.standard.version);
assert.equal(stack.tag, stack.release.tag);
assert.equal(stack.release.immutable, true);
assert.equal(stack.release.draft, false);
assert.equal(stack.qualification.headSha, stack.revision);
assert.equal(stack.qualification.conclusion, "success");
assert.equal(stack.qualification.event, "push");
assert.equal(stack.qualification.headBranch, "main");
assert.equal(stack.qualification.workflowPath, ".github/workflows/verify.yml");
assert.equal(release.source, manifest.standard.source);
const packageName = JSON.parse(read("package.json")).name;
for (const filename of ["uv.lock", "package-lock.json", ".node-version", ".python-version"]) {
  const expected = stack.files.find(item => item.path === filename);
  let input = read(filename);
  if (filename === "uv.lock") input = input.replace('name = "' + packageName + '"', 'name = "denchco-knowledge-base-wiki-standard"');
  if (filename === "package-lock.json") {
    const lock = JSON.parse(input);
    lock.name = "denchco-knowledge-base-wiki-standard";
    const root = lock.packages[""];
    lock.packages[""] = { name: lock.name, version: root.version, license: "MIT", ...root };
    lock.packages[""].name = lock.name;
    input = JSON.stringify(lock, null, 2) + "\n";
  }
  assert.equal(createHash("sha256").update(input).digest("hex"), expected.sha256, filename);
}
for (const dest of Object.values(manifest.roles)) assert(existsSync(dest), "Missing role " + dest);
const { report, exportData } = losslessExport({ target: ".", strict: true });
assert(exportData, JSON.stringify(report.diagnostics));
const sources = new Map();
for (const line of read(manifest.roles.source_register).split("\n")) {
  if (!/^\| SRC-\d/.test(line)) continue;
  const cells = line.slice(1, -1).split("|").map(cell => cell.trim());
  const id = cells[0];
  const anchor = /^<span id="([^"]+)"><\/span>/.exec(cells[1]);
  assert.equal(anchor?.[1], id.toLowerCase(), "Missing source row anchor for " + id);
  const resource = /\[[^\]]+\]\(([^)]+)\)/.exec(cells[1])?.[1]
    ?? /HTTP observation of `(https:\/\/[^ `]+)`/.exec(cells[1])?.[1];
  assert(resource, "Missing source destination for " + id);
  assert(!sources.has(id), "Duplicate " + id);
  assert(cells.some(cell => /^\d{4}-\d{2}-\d{2}$/.test(cell)), "Missing retrieval date for " + id);
  if (!resource.startsWith("https://")) {
    assert(existsSync(path.resolve(path.dirname(manifest.roles.source_register), resource)), "Missing local evidence " + resource);
  }
  sources.set(id, resource);
}
assert(sources.size > 0);
for (const bundle of exportData.bundles) for (const file of bundle.files) {
  assert.equal(file.raw, read(path.join(bundle.root, file.path)));
  for (const reference of file.frontmatter?.sources ?? []) {
    if (reference.id?.startsWith("SRC-")) assert.equal(reference.resource, sources.get(reference.id), file.path + " " + reference.id);
  }
}
// Look up named columns so the register can add an evidence ID or split
// a long matrix into sections without changing the meaning of a row.
const fields = ["claim", "support", "state", "limitation"];
const evidenceIds = new Set();
let evidenceRows = 0;
let columns = null;
for (const line of read(manifest.roles.evidence_matrix).split("\n")) {
  if (!line.startsWith("|")) { columns = null; continue; }
  const cells = line.slice(1, -1).split(/(?<!\\)\|/u).map(cell => cell.trim());
  const headers = cells.map(cell => cell.toLowerCase());
  if (headers.includes("claim")) {
    columns = fields.map(field => headers.indexOf(field));
    assert(columns.every(column => column >= 0), "Evidence headers must include " + fields.join(", "));
    continue;
  }
  if (!columns || cells.every(cell => /^:?-+:?$/.test(cell))) continue;
  const [claim, support, state, limitation] = columns.map(index => cells[index]);
  for (const field of [claim, support, state, limitation]) assert(field, "Incomplete evidence row");
  const ids = support.match(/SRC-\d+/g) || [];
  assert(ids.length, claim);
  for (const id of ids) assert(sources.has(id), id);
  const evidenceId = /\bEV-\d+\b/.exec(cells[0])?.[0];
  if (evidenceId) {
    assert(!evidenceIds.has(evidenceId), "Duplicate " + evidenceId);
    evidenceIds.add(evidenceId);
  }
  evidenceRows++;
}
assert(evidenceRows > 0, "The evidence matrix needs a claim with source support.");
function checkLinks(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const f = path.join(directory, entry.name);
    if (entry.isDirectory() && f !== "docs/assets") checkLinks(f);
    if (!entry.isFile() || !f.endsWith(".md")) continue;
    const markdown = read(f).replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*/gm, "").replace(/`[^`\n]*`/g, "");
    for (const [, ref] of markdown.matchAll(/\[[^\]\n]*\]\(([^\s)]+)\)/g)) {
      const loc = ref.split(/[?#]/)[0];
      if (loc && !/^[a-z][\w+.-]*:/i.test(loc)) assert(existsSync(path.resolve(path.dirname(f), decodeURIComponent(loc))), f + " → " + loc);
    }
  }
}
checkLinks("docs");
checkLinks(manifest.roles.okf_bundle);
for (const [file, words] of [
  [manifest.roles.llm_wiki, [/evidence/i, /maintenance/i, /source/i, /Ingest/, /Query/, /Lint/, /authority/i, /generated/i]],
  ["AGENTS.md", [/Question 1 of N/, /Jujutsu|JJ/, /commit/i, /canonical URL/i]],
  [manifest.roles.authoring_policy, [/80%/, /meaning/i]],
  ["SECURITY.md", [/secret/i, /explicit authori[sz]ation/i, /least-privilege/i, /untrusted inputs/i, /must not execute/i, /no independent evidence authority/i, /saniti[sz]ed/i]],
  ["SOURCE_POLICY.md", [/personal/i, /confidential/i, /retention/i, /redacted/i, /access-controlled/i, /correction/i, /copyright/i, /do not redistribute/i]],
  [manifest.roles.validation_queue, [/blocked_by/i, /reopen_when/i, /last_checked/i]],
  ["LICENSING.md", [/third.party/i, /reuse|rights/i]],
]) for (const word of words) assert.match(read(file), word, file);
console.log("Verified release checksums, source identities, claim support, evidence limits, links, governance and OKF source bytes.");
