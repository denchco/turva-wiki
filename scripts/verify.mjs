#!/usr/bin/env node

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { parse } from "yaml";

import { selectedNotCheckedCapabilityIds } from "./full-profile-report.mjs";

const root = process.cwd();
const derivedOutputs = [
  "site/",
  "site-local/",
  "zensical.local.toml",
  "zensical.appearance.toml",
  "graphify-out/",
  ".cache/",
  "docs/assets/vendor/",
  "docs/assets/appearance/",
  "docs/assets/graphify/",
  "output/verification/",
  "output/standard-proposals/",
  "GRAPH_REPORT.md",
];
const environmentRoots = new Set([".git", ".jj", ".venv", "node_modules", ".playwright-cli"]);
const startedAt = new Date().toISOString();
const provenanceMode = process.env.DKBWS_PROVENANCE_MODE ?? "maintainer";
const gates = [
  "check:toolchain",
  "build",
  "check",
  "check:graphify",
  "check:citations-built",
  "check:browser",
  "check:appearance-browser",
  "check:header-browser",
  "audit:node",
  "audit:python",
  ...(provenanceMode === "maintainer" ? ["service:status"] : []),
];
const receiptDirectory = path.join(root, "output", "verification");
const receiptPath = path.join(receiptDirectory, "receipt.json");
const reportPath = path.join(receiptDirectory, "conformance-report.json");

for (const generatedReceipt of [receiptPath, reportPath]) rmSync(generatedReceipt, { force: true });

const ignoreFailures = derivedOutputs.filter((entry) => !isIgnored(entry));
if (ignoreFailures.length) {
  console.error("Verification cannot start because declared derived outputs are not ignored:");
  for (const entry of ignoreFailures) console.error(`- ${entry}`);
  process.exit(1);
}

const canonicalBefore = snapshotCanonical();
const protectedBefore = snapshotProtectedIgnored();
console.log(`Verification mutation guard: ${canonicalBefore.size} canonical files snapshotted before gates.`);

const failedAudits = new Map();
let gateFailure = null;
for (const gate of gates) {
  console.log(`\n[verify] npm run ${gate}`);
  const result = spawnSync("npm", ["run", gate], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) {
    gateFailure = `${gate}: ${result.error.message}`;
    break;
  }
  if (result.status !== 0 && gate.startsWith("audit:")) {
    failedAudits.set(gate, result.status ?? 1);
    continue;
  }
  if (result.status !== 0) {
    gateFailure = `${gate}: exited ${result.status ?? `after signal ${result.signal}`}`;
    break;
  }
}

const canonicalAfter = snapshotCanonical();
const protectedAfter = snapshotProtectedIgnored();
const mutations = [
  ...compareSnapshots(canonicalBefore, canonicalAfter, "canonical"),
  ...compareSnapshots(protectedBefore, protectedAfter, "ignored non-derived"),
];

if (gateFailure || mutations.length) {
  console.error("\nVerification failed.");
  if (gateFailure) console.error(`- gate failure: ${gateFailure}`);
  if (mutations.length) {
    console.error("- unexpected repository mutations:");
    for (const mutation of mutations) console.error(`  - ${mutation}`);
  }
  process.exit(1);
}

const provenance = commandJson(
  process.execPath,
  ["scripts/check-provenance.mjs", "--mode", provenanceMode, "--json"],
  "provenance receipt",
);
const receipt = buildReceipt(provenance);
mkdirSync(receiptDirectory, { recursive: true });
writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`);

const fullReport = spawnSync(
  process.execPath,
  ["scripts/full-profile-report.mjs", "--target", ".", "--receipt", receiptPath],
  { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
);
if (fullReport.error) fail(`full-profile report could not run: ${fullReport.error.message}`);
let parsedReport;
try {
  parsedReport = JSON.parse(fullReport.stdout);
} catch (error) {
  fail(`full-profile report did not emit JSON: ${error.message}\n${fullReport.stderr.trim()}`);
}
writeFileSync(reportPath, `${JSON.stringify(parsedReport, null, 2)}\n`);

console.log("\n[verify] npm run check:schema-artifacts (generated receipt and report)");
const finalSchemaCheck = spawnSync("npm", ["run", "check:schema-artifacts"], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});
if (finalSchemaCheck.error || finalSchemaCheck.status !== 0) {
  fail(`generated receipt/report schema validation failed${finalSchemaCheck.error ? `: ${finalSchemaCheck.error.message}` : ""}`);
}

const finalMutations = [
  ...compareSnapshots(canonicalBefore, snapshotCanonical(), "canonical"),
  ...compareSnapshots(protectedBefore, snapshotProtectedIgnored(), "ignored non-derived"),
];
if (finalMutations.length) {
  console.error("\nVerification failed after report generation; unexpected repository mutations:");
  for (const mutation of finalMutations) console.error(`- ${mutation}`);
  process.exit(1);
}

if (provenanceMode === "maintainer") {
  if (failedAudits.size) {
    fail("Dependency audits failed: " + [...failedAudits.keys()].join(", ") + ". See output/verification/conformance-report.json for the verified scope.");
  }
  if (fullReport.status !== 0 || parsedReport.summary?.profileComplete !== true) {
    fail(`maintainer full-profile report is not conformant: ${fullReport.stderr.trim() || parsedReport.summary?.status}`);
  }
} else if (provenanceMode === "distribution") {
  const notChecked = (parsedReport.requirementResults ?? [])
    .filter((result) => result.status === "not-checked")
    .map((result) => result.requirement);
  const notCheckedCapabilities = selectedNotCheckedCapabilityIds(parsedReport);
  const failed = (parsedReport.requirementResults ?? []).filter((result) => result.status === "fail");
  const expectedDistributionGap = exactSet(notChecked, ["DKBWS-PROV-001", "DKBWS-RUNTIME-002"]);
  const expectedCapabilityGap = exactSet(notCheckedCapabilities, ["jujutsu", "local_service"]);
  if (![0, 1].includes(fullReport.status) || failed.length || parsedReport.summary?.failedCapabilities !== 0 || !expectedDistributionGap || !expectedCapabilityGap) {
    fail(`distribution report has gaps beyond the explicit maintainer-only provenance and managed-service checks: ${fullReport.stderr.trim() || JSON.stringify({ notChecked, notCheckedCapabilities, failed })}`);
  }
} else {
  fail(`unsupported DKBWS_PROVENANCE_MODE ${provenanceMode}`);
}

console.log(
  `\nVerification passed without canonical mutation: ${canonicalAfter.size} files unchanged; ` +
  `writes were confined to declared ignored derived outputs. ` +
  `Full-profile report: ${path.relative(root, reportPath)} (${parsedReport.verification.result.evaluation}, ${parsedReport.verification.result.conformance}).`,
);

function buildReceipt(provenance) {
  const manifest = parse(readFileSync(".wiki-standard.yaml", "utf8"));
  const proof = (requirement, ids) => ["DKBWS-" + requirement, ids.split(" ")];
  const staticChecks = [
    [...proof("CORE-001", "canonical-source"), ["scripts/check-consumer.mjs", "knowledge/index.md"]],
    [...proof("CORE-002", "manifest"), [".wiki-standard.yaml", "scripts/check-consumer-artifacts.mjs"]],
    [...proof("OKF-001", "okf-validation source-identity lossless-fixtures"), ["tools/denchco-release/okf-source-lock.json", "scripts/consumer-contract.test.mjs", "scripts/check-consumer-artifacts.mjs"]],
    [...proof("OKF-002", "lossless-fixtures"), ["scripts/consumer-contract.test.mjs"]],
    [...proof("OKF-003", "bundle-mapping"), [".wiki-standard.yaml", "knowledge/index.md", "scripts/check-consumer.mjs"]],
    [...proof("EVID-001", "source-register"), ["docs/sources.md", "scripts/check-consumer.mjs"]],
    [...proof("EVID-002", "evidence-review"), ["docs/evidence.md", "docs/validation.md", "docs/log.md", "scripts/check-consumer.mjs"]],
    [...proof("HUMAN-004", "source-consistency"), ["docs/index.md", ".wiki-standard.yaml", "scripts/check-governing-question-repetitions.mjs", "scripts/check-governing-question-repetitions.test.mjs"]],
    [...proof("LLM-001", "agent-contract"), ["docs/llm-wiki/index.md", "docs/llm-wiki/maintenance.md", "scripts/check-consumer.mjs"]],
    [...proof("LINK-001", "source-links"), ["scripts/check-consumer.mjs"]],
    [...proof("LINK-002", "source-links renderer-fixtures"), ["scripts/link-source-citations.mjs", "scripts/test_source_citations.py"]],
    [...proof("DESIGN-001", "design-source design-fixtures"), ["DESIGN.md", "config/wiki-appearance.json", "scripts/design-validator.test.mjs", "scripts/wiki-appearance.test.mjs"]],
    [...proof("DESIGN-002", "header-source header-fixtures"), ["docs/assets/theme.css", "docs/assets/layout-width.css", "scripts/header-browser-contract.test.mjs"]],
    [...proof("RENDER-001", "dependencies"), ["package-lock.json", "uv.lock", "scripts/check-zensical-runtime.mjs", "scripts/runtime-bundle.test.mjs"]],
    [...proof("PROV-001", "turn-policy"), ["AGENTS.md", "scripts/jj-phase.test.mjs"]],
    [...proof("VERIFY-002", "report-fixtures"), ["scripts/consumer-contract.test.mjs", "scripts/full-profile-report.mjs"]],
    [...proof("RUNTIME-002", "service-fixtures"), ["scripts/dev-service.test.mjs"]],
    [...proof("PROMPT-001", "policy-source policy-fixtures"), ["AUTHORING.md", "AGENTS.md", "config/standard-release.json", "scripts/standard-stack.test.mjs", "scripts/development-next-steps.test.mjs"]],
    [...proof("PROMPT-002", "policy-source response-fixtures"), ["AGENTS.md", "scripts/development-response-links.test.mjs"]],
    [...proof("UPDATE-001", "lifecycle-fixtures"), ["scripts/consumer-contract.test.mjs", "scripts/standard-stack.test.mjs"]],
    [...proof("UPDATE-002", "record-validation lifecycle-fixtures approval-fixtures release-fixtures remote-write-fixtures"), ["scripts/standard-proposal-cli.test.mjs", "scripts/standard-proposal-cli.mjs", "standard-proposals/README.md"]],
  ];
  const policyFiles = ["SECURITY.md", "SOURCE_POLICY.md", "LICENSING.md"];
  const observations = {
    "check:toolchain": {
      files: ["scripts/check-reference-toolchain.mjs", ".node-version", ".python-version"],
      controls: [proof("VERIFY-001", "toolchain")],
    },
    build: {
      files: ["site/index.html", "site/llms.txt", "docs/assets/graphify/summary.json"],
      controls: [proof("HUMAN-001", "strict-build"), proof("GRAPH-001", "publication")],
    },
    check: {
      files: [...new Set([...staticChecks.flatMap(([, , files]) => files), ...policyFiles])],
      controls: staticChecks,
    },
    "check:graphify": {
      files: ["docs/assets/graphify/graph.json", "docs/assets/graphify/summary.json"],
      controls: [proof("GRAPH-001", "publication")],
    },
    "check:citations-built": { files: ["output/verification/citations.json"], controls: [proof("LINK-002", "built-citations")] },
    "check:browser": {
      files: [
        "output/verification/browser.json", "scripts/check-reader-browser.mjs", "scripts/governing-question-browser.mjs",
        "scripts/turva-brand-browser.mjs", "scripts/turva-masthead-browser.mjs", "scripts/workflow-diagram-browser.mjs",
        "docs/assets/layout-width.css", "docs/assets/turva.css", "docs/workflow.md", "zensical.toml",
        "config/turva-masthead.json", "scripts/prepare-wiki-appearance.mjs",
        "docs/assets/brand/turva-solid-yellow-purple-master-logo.png", "docs/assets/brand/turva-favicon.svg",
      ],
      controls: [proof("RUNTIME-001", "canonical-http"), proof("HUMAN-001", "http browser-navigation"),
        proof("HUMAN-002", "browser-presentation browser-question-insets"), proof("HUMAN-004", "browser-repetitions"), proof("LINK-002", "browser-citations"),
        proof("DESIGN-001", "browser-layout"), proof("GRAPH-001", "browser-2d browser-3d"), proof("RENDER-001", "browser-network")],
    },
    "check:appearance-browser": {
      files: ["scripts/check-wiki-appearance-browser.mjs", "output/verification/appearance/contract.json"],
      controls: [proof("DESIGN-001", "browser-defaults browser-saved-preferences browser-appearance")],
    },
    "check:header-browser": {
      files: ["scripts/header-browser-contract.mjs", "output/verification/header/contract.json",
        ".wiki-standard.yaml", "DESIGN.md"],
      controls: [proof("DESIGN-002", "browser-chromium browser-webkit browser-header-interaction browser-header-reflow browser-header-surface browser-header-tones")],
    },
    "audit:node": {
      files: ["package-lock.json", "output/verification/audit-node.json"],
      controls: [proof("VERIFY-001", "toolchain")],
    },
    "audit:python": {
      files: ["uv.lock", "output/verification/audit-python.json"],
      controls: [proof("VERIFY-001", "toolchain")],
    },
    "service:status": {
      files: ["scripts/dev-service.mjs", "docs/assets/service-identity.json"],
      controls: [proof("RUNTIME-002", "live-service")],
    },
  };
  const recorded = [];
  for (const command of gates) {
    const observation = observations[command];
    const files = observation.files.map((file, index) => evidence("item-" + (index + 1), "verified-input-or-result", file, file));
    const identifiers = files.map(file => file.id);
    const auditExit = failedAudits.get(command);
    if (auditExit !== undefined) {
      const file = observation.files.at(-1);
      const detail = JSON.parse(readFileSync(file, "utf8"));
      const reason = detail.summary;
      recorded.push({
        id: command.replaceAll(":", "-"), status: "fail", command: "npm run " + command, exitCode: auditExit, evidence: files,
        results: [{ requirement: "DKBWS-VERIFY-001", status: "fail", reason, evidence: identifiers }],
      });
      continue;
    }
    const byPath = new Map(files.map(item => [item.location, item.id]));
    const results = observation.controls.map(([requirement, proofs, proofFiles]) => {
      const support = proofFiles ? proofFiles.map(file => byPath.get(file)) : identifiers;
      const waiver = manifest.deviations?.find(entry => entry.requirement === requirement && entry.status === "waived");
      if (!waiver) return result(requirement, proofs, support);
      const scope = "The shared fixtures and project browser checks passed within their tested scopes. The consumer documents this waiver: " + waiver.reason;
      return result(requirement, proofs, support, scope);
    });
    if (command === "check") {
      const controls = ["secrets-and-authorization", "personal-and-confidential-data", "copyright-licensing-and-retention", "untrusted-and-generated-content"];
      const policies = policyFiles.map(file => byPath.get(file));
      results.push({ ...result("DKBWS-SEC-001", [], policies), subcontrols: controls.map(id => subcontrol(id, policies)) });
    }
    recorded.push({ id: command.replaceAll(":", "-"), status: "pass", command: "npm run " + command, exitCode: 0, evidence: files, results });
  }
  recorded.push({
    id: "canonical-input-mutation", status: "pass", command: "before/after canonical SHA-256 comparison", exitCode: 0,
    evidence: [{ id: "snapshots", kind: "mutation-guard", description: canonicalAfter.size + " canonical files unchanged across all gates." }],
    results: [result("DKBWS-VERIFY-001", ["canonical-mutation"], ["snapshots"])],
  });
  return {
    $schema: "https://denchco.github.io/knowledge-base-wiki-documentation/schema/verification-receipt-v1.json",
    receiptVersion: "1.0", target: root, profile: manifest.profile, evaluationDate: startedAt.slice(0, 10), startedAt,
    completedAt: new Date().toISOString(),
    environment: { runtime: "node", runtimeVersion: process.version, platform: process.platform, architecture: process.arch, ci: Boolean(process.env.CI) },
    canonicalMutation: { status: "pass", changedPaths: [], method: "Compare canonical file SHA-256, file modes and protected ignored paths before and after verification." },
    gates: recorded, provenance,
  };
}

function evidence(id, kind, description, location) {
  const absolute = path.join(root, location);
  const item = { id, kind, description, location };
  try {
    item.sha256 = createHash("sha256").update(readFileSync(absolute)).digest("hex");
  } catch (error) {
    fail(`receipt evidence ${location} is unavailable: ${error.message}`);
  }
  return item;
}

function result(requirement, proofs, evidenceIds, reason = "The successful gate supplied explicit current-repository evidence.") {
  return { requirement, status: "pass", reason, evidence: evidenceIds, ...(proofs.length ? { proofs } : {}) };
}

function subcontrol(id, evidenceIds) {
  return { id, status: "pass", reason: "The canonical content gate verified the required declaration boundary.", evidence: evidenceIds };
}

function exactSet(actual, expected) {
  return actual.length === expected.length
    && expected.every((item) => actual.includes(item));
}

function commandJson(command, args, label) {
  const outcome = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (outcome.error || outcome.status !== 0) fail(`${label} failed: ${outcome.error?.message ?? outcome.stderr.trim()}`);
  try {
    return JSON.parse(outcome.stdout);
  } catch (error) {
    fail(`${label} did not emit JSON: ${error.message}`);
  }
}

function fail(message) {
  console.error(`\nVerification failed: ${message}`);
  process.exit(1);
}

function git(args, options = {}) {
  const result = spawnSync("git", args, {
    cwd: root,
    encoding: options.encoding ?? "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${String(result.stderr).trim()}`);
  }
  return result.stdout;
}

function canonicalPaths() {
  const output = git(["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { encoding: "buffer" });
  return output.toString("utf8").split("\0").filter(Boolean).sort();
}

function snapshotCanonical() {
  return snapshotPaths(canonicalPaths());
}

function snapshotProtectedIgnored() {
  const paths = [];
  visit("");
  // Evaluate the same Git ignore rules in one process per snapshot. Keep NUL
  // delimiters throughout so whitespace and newlines in paths stay unambiguous.
  if (!paths.length) return new Map();
  const ignored = spawnSync("git", ["check-ignore", "--no-index", "--stdin", "-z"], {
    cwd: root,
    input: Buffer.from(paths.join("\0") + "\0"),
    maxBuffer: 16 * 1024 * 1024,
  });
  if (ignored.error || ![0, 1].includes(ignored.status)) fail("Git could not classify protected files.");
  return snapshotPaths(ignored.stdout.toString("utf8").split("\0").filter(Boolean).sort());

  function visit(relativeDirectory) {
    const absoluteDirectory = path.join(root, relativeDirectory);
    for (const entry of readdirSync(absoluteDirectory, { withFileTypes: true })) {
      const relative = relativeDirectory
        ? `${relativeDirectory}/${entry.name}`
        : entry.name;
      if (environmentRoots.has(relative) || isDerived(relative)) continue;
      if (entry.isDirectory()) visit(relative);
      else if (entry.isFile() || entry.isSymbolicLink()) {
        paths.push(relative);
      }
    }
  }
}

function snapshotPaths(paths) {
  const snapshot = new Map();
  for (const relative of paths) {
    const absolute = path.join(root, relative);
    try {
      const metadata = lstatSync(absolute);
      const payload = metadata.isSymbolicLink()
        ? Buffer.from(`symlink:${readlinkSync(absolute)}`)
        : readFileSync(absolute);
      snapshot.set(relative, {
        mode: metadata.mode & 0o777,
        sha256: createHash("sha256").update(payload).digest("hex"),
      });
    } catch (error) {
      if (error.code === "ENOENT") snapshot.set(relative, null);
      else throw error;
    }
  }
  return snapshot;
}

function compareSnapshots(before, after, label) {
  const messages = [];
  const paths = [...new Set([...before.keys(), ...after.keys()])].sort();
  for (const entry of paths) {
    if (!before.has(entry)) messages.push(`${label} file added: ${entry}`);
    else if (!after.has(entry)) messages.push(`${label} file deleted: ${entry}`);
    else if (JSON.stringify(before.get(entry)) !== JSON.stringify(after.get(entry))) {
      messages.push(`${label} file changed: ${entry}`);
    }
  }
  return messages;
}

function isIgnored(relative) {
  const probe = relative.endsWith("/") ? `${relative}.dkbws-derived-probe` : relative;
  const result = spawnSync("git", ["check-ignore", "--quiet", "--no-index", "--", probe], {
    cwd: root,
    stdio: "ignore",
  });
  return result.status === 0;
}

function isDerived(relative) {
  return derivedOutputs.some((entry) => {
    const normalized = entry.endsWith("/") ? entry.slice(0, -1) : entry;
    return relative === normalized || relative.startsWith(`${normalized}/`);
  });
}
