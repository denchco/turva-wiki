import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { parse } from "yaml";
import { isDateTime, losslessExport } from "./okf-core.mjs";

const json = file => JSON.parse(readFileSync(file, "utf8"));
const ajv = new Ajv2020({ strict: false, allErrors: true });
ajv.addFormat("uri", { validate: value => URL.canParse(value) });
ajv.addFormat("date-time", { validate: isDateTime });
function validate(name, data) {
  const schema = json("schema/" + name + ".json");
  const check = ajv.getSchema(schema.$id) ?? ajv.compile(schema);
  assert(check(data), name + " " + ajv.errorsText(check.errors));
}
validate("manifest-v1", parse(readFileSync(".wiki-standard.yaml", "utf8")));
validate("standard-stack-report-v1", json("config/standard-release.json"));
validate("okf-source-lock-v1", json("tools/denchco-release/okf-source-lock.json"));
validate("service-identity-v1", json("docs/assets/service-identity.json"));
validate("wiki-appearance-v1", json("config/wiki-appearance.json"));
const { report, exportData } = losslessExport({ target: ".", strict: true });
assert(exportData, JSON.stringify(report.diagnostics));
validate("okf-export-v1", exportData);
for (const bundle of exportData.bundles) {
  for (const file of bundle.files) {
    if (file.kind === "concept") validate("okf-v0.2-frontmatter", file.frontmatter);
  }
}
validate("graph-publication-v1", json("docs/assets/graphify/graph.json"));
validate("graph-publication-summary-v1", json("docs/assets/graphify/summary.json"));
for (const [filename, schema] of [["receipt", "verification-receipt-v1"], ["conformance-report", "conformance-report-v1"]]) {
  const file = "output/verification/" + filename + ".json";
  if (existsSync(file)) validate(schema, json(file));
}
if (existsSync("output/verification/receipt.json")) {
  const readGate = name => json("output/verification/" + name + ".json");
  const browser = readGate("browser");
  assert.equal(browser.ok, true);
  for (const engine of ["chromium", "webkit"]) {
    const run = browser.engines[engine];
    assert.equal(run.ok, true, engine);
    assert(run.questionRoutes.length > 0);
    assert.equal(run.graphs.length, 2);
    assert(run.graphs.every(graph => graph.nodes > 0 && graph.edges > 0 && graph.textAlternative));
    assert(run.citation?.route.startsWith("/sources/#src-"));
    assert.equal(run.preferencesPersist, true);
    assert.deepEqual(run.external, []);
    assert.deepEqual(run.defects, []);
  }
  const header = readGate("header/contract");
  assert.equal(header.ok, true);
  assert.equal(header.cases.length, header.expectedMatrixCases);
  assert.equal(readGate("appearance/contract").ok, true);
  const citations = readGate("citations");
  assert(citations.ok && citations.citations > 0);
}
console.log("Validated Turva’s release identity, manifest, OKF, graph, and present verification evidence.");
