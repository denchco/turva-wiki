import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";

import { buildFullProfileReport, ReceiptError } from "./full-profile-report.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const fixture = (name) => path.join(root, "fixtures", name);
const positive = fixture("conforming/okf-v0.2");
const negative = fixture("nonconforming/okf-v0.2");

function run(command, target, ...options) {
  return spawnSync(process.execPath, [
    path.join(root, "scripts/conformance-cli.mjs"), command, target,
    "--date", "2026-08-03", "--json", ...options,
  ], { cwd: root, encoding: "utf8" });
}

test("a conforming OKF bundle passes and its export preserves source bytes and extension fields", () => {
  const validation = run("validate", positive, "--strict");
  assert.equal(validation.status, 0, validation.stderr || validation.stdout);
  assert.equal(JSON.parse(validation.stdout).okf.conformant, true);

  const result = run("export-okf", positive);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const files = JSON.parse(result.stdout).bundles[0].files;
  for (const file of files) {
    const original = readFileSync(path.join(positive, "knowledge", file.path));
    assert.equal(file.raw, original.toString("utf8"));
    assert.equal(file.sha256, createHash("sha256").update(original).digest("hex"));
  }
  const concept = files.find((file) => file.path === "concepts/customer-orders.md");
  assert.deepEqual(concept.frontmatter["x-denchco"].nested, { preserve_me: true });
});

test("malformed OKF content yields diagnostic codes and cannot produce an export", () => {
  const result = run("validate", negative);
  assert.equal(result.status, 1, result.stderr || result.stdout);
  const codes = new Set(JSON.parse(result.stdout).diagnostics.map((issue) => issue.code));
  for (const code of ["OKF-FRONTMATTER-003", "OKF-TYPE-001", "OKF-LOG-ORDER-001"]) {
    assert.ok(codes.has(code), code);
  }
  const exported = run("export-okf", negative);
  assert.equal(exported.status, 1);
  assert.equal(exported.stdout, "");
});

test("an empty receipt and a project-only summary cannot prove full conformance", () => {
  const summary = JSON.parse(readFileSync(fixture("nonconforming/verification-receipt/consumer-summary.json"), "utf8"));
  for (const receipt of [{}, summary]) {
    assert.throws(() => buildFullProfileReport({ target: root, receipt }),
      (error) => error instanceof ReceiptError && /verification-receipt-v1/.test(error.message));
  }
});

test("lifecycle diff and upgrade use exact release objects and preserve consumer files", (t) => {
  const temporary = mkdtempSync(path.join(tmpdir(), "turva-lifecycle-"));
  t.after(() => rmSync(temporary, { recursive: true, force: true }));
  const reference = path.join(temporary, "reference");
  const consumer = path.join(temporary, "consumer");
  const requirements = path.join(reference, "docs", "spec");
  mkdirSync(requirements, { recursive: true });
  cpSync(path.join(root, "tools/denchco-release/requirements.md"), path.join(requirements, "requirements.md"));
  cpSync(path.join(root, "profiles"), path.join(reference, "profiles"), { recursive: true });
  cpSync(path.join(positive, ".wiki-standard.yaml"), path.join(reference, ".wiki-standard.yaml"));
  const git = (...args) => execFileSync("git", ["-C", reference, ...args], { encoding: "utf8" }).trim();
  git("init", "--quiet");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false",
    "-c", "core.hooksPath=/dev/null", "commit", "--quiet", "-m", "Isolated standard fixture");
  const revision = git("rev-parse", "HEAD");
  cpSync(positive, consumer, { recursive: true });
  const manifestPath = path.join(consumer, ".wiki-standard.yaml");
  const manifest = parse(readFileSync(manifestPath, "utf8"));
  manifest.standard.revision = revision;
  const original = stringify(manifest);
  writeFileSync(manifestPath, original);

  for (const command of [["diff"], ["upgrade", "--dry-run"]]) {
    const result = spawnSync(process.execPath, [
      path.join(root, "scripts/conformance-cli.mjs"), ...command,
      consumer, "--standard-revision", revision, "--json",
    ], { cwd: temporary, encoding: "utf8", env: { ...process.env, GIT_DIR: path.join(reference, ".git") } });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const plan = JSON.parse(result.stdout);
    assert.equal(plan.candidate.standard.revision, revision);
    assert.equal(plan.readOnly, true);
    assert.equal(plan.writesPerformed, false);
    assert.equal(readFileSync(manifestPath, "utf8"), original);
  }
});


test("a genuine audit failure is preserved and missing browser proofs remain unchecked", () => {
  const timestamp = new Date().toISOString();
  const receipt = {
    $schema: "https://denchco.github.io/knowledge-base-wiki-documentation/schema/verification-receipt-v1.json",
    receiptVersion: "1.0", target: root, profile: "standard-production", evaluationDate: timestamp.slice(0, 10),
    startedAt: timestamp, completedAt: timestamp,
    environment: { runtime: "node", runtimeVersion: process.version, platform: process.platform, architecture: process.arch },
    canonicalMutation: { status: "not-checked", changedPaths: [] },
    gates: [{
      id: "audit-python", status: "fail", exitCode: 1, evidence: [{ id: "audit-result", kind: "fixture", description: "Current audit failure" }],
      results: [{ requirement: "DKBWS-VERIFY-001", status: "fail", reason: "Fixture audit finding", evidence: ["audit-result"] }],
    }],
  };
  const report = buildFullProfileReport({ target: root, receipt });
  assert.equal(report.summary.profileComplete, false);
  const checks = new Map(report.requirementResults.map(item => [item.requirement, item]));
  assert.equal(checks.get("DKBWS-VERIFY-001").status, "fail");
  assert.equal(checks.get("DKBWS-GRAPH-001").status, "not-checked");
  assert.ok(checks.get("DKBWS-GRAPH-001").proofResults.every(proof => proof.status === "not-checked"));
});

test("the OKF reference lock points to its canonical and superseded immutable records", () => {
  const lock = JSON.parse(readFileSync(path.join(root, "tools/denchco-release/okf-source-lock.json"), "utf8"));
  assert.equal(new Set(lock.records.map(record => record.id)).size, lock.records.length);
  const canonical = lock.records.find(record => record.id === lock.canonical);
  assert.equal(canonical.role, "specification");
  assert.equal(canonical.supersessionStatus, "current");
  assert.equal(canonical.supersededBy, null);
  for (const record of lock.records) {
    assert.equal(record.url.replace("/blob/main/", "/blob/" + record.revision + "/"), record.immutableUrl);
    assert.equal(record.immutableUrl.replace("https://github.com/", "https://raw.githubusercontent.com/").replace("/blob/", "/"), record.rawUrl);
    if (record.supersessionStatus === "superseded") assert.equal(record.supersededBy, canonical.id);
  }
});
