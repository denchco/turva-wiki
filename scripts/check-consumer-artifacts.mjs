import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { parse } from "yaml";
import { contrastRatio, rgba } from "./header-browser-contract.mjs";
import { deriveAppearance } from "./wiki-appearance.mjs";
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
    assert.equal(run.diagram.route, "/workflow/");
    assert.equal(run.diagram.rejectedShift, true);
    assert.equal(run.diagram.rejectedDrawingShift, true);
    assert.deepEqual(run.diagram.cases.map(sample => [sample.width, sample.mode]), [
      [1570, "wide"], [1570, "standard"], [1280, "wide"], [1280, "standard"],
      [785, "mobile"], [390, "mobile"], [320, "mobile"],
    ]);
    for (const sample of run.diagram.cases) {
      for (const box of [sample.svg, sample.drawing, sample.paint]) {
        const midpointError = (box.left + box.right - sample.rail.left - sample.rail.right) / 2;
        assert(Math.abs(midpointError) <= 1, "Diagram alignment at " + sample.width);
      }
      assert(sample.prose.length > 0 && sample.pageOverflow <= 1);
    }
    for (const name of ["logo", "favicon"]) {
      const asset = run.brand.assets[name];
      assert.match(asset.path, /^\/assets\/brand\//);
      assert.match(asset.sha256, /^[a-f0-9]{64}$/);
    }
    assert.deepEqual(run.brand.geometry.map(sample => [sample.route, sample.width, sample.mode]), [
      ["/", 1570, "wide"], ["/workflow/", 1570, "wide"],
      ["/", 1570, "standard"], ["/workflow/", 1570, "standard"],
      ["/workflow/", 1024, "drawer"], ["/workflow/", 390, "drawer"],
    ]);
    const desktopWorkflow = run.brand.geometry.filter(sample => sample.route === "/workflow/" && sample.width === 1570);
    for (const sample of desktopWorkflow) {
      assert.equal(sample.title.label, "Turva");
      assert.equal(sample.scrolledTitle.label, "Follow a safety file");
      assert(Math.abs(sample.scrolledTitle.left - sample.article.left) <= 1);
    }
    assert.equal(desktopWorkflow.find(sample => sample.mode === "wide").rejectedDrift, 47);
    assert.deepEqual(run.masthead.map(sample => sample.scheme), ["default", "slate"]);
    const appearance = deriveAppearance(json("config/wiki-appearance.json"));
    const mastheadSurface = json("config/turva-masthead.json").accent;
    assert.equal(mastheadSurface, "#716c9e", "The masthead must match the original Turva purple");
    for (const sample of run.masthead) {
      const { painted, controls } = sample;
      assert.equal(painted.field, "#dec55e");
      assert.equal(painted.title, "Turva");
      assert(painted.fieldPixels > 0 && painted.motifPixels > 0 && painted.titlePixels > 0);
      assert.deepEqual(painted.surround, [mastheadSurface, mastheadSurface]);
      assert.equal(sample.logoContrast, contrastRatio(painted.field, mastheadSurface));
      assert.equal(sample.titleContrast, contrastRatio(painted.titleInk, mastheadSurface));
      assert(sample.titleContrast >= 4.5);
      assert.equal(sample.rejectedLogoContrast, 1);
      assert.deepEqual(sample.rejectedFills, [
        { fill: "#dec55e", contrast: 1 },
        { fill: "#514d73", contrast: contrastRatio("#dec55e", "#514d73") },
      ]);
      const palette = sample.scheme === "default" ? appearance.light : appearance.dark;
      for (const role of ["brandAccent", "accent", "text", "questionBorder", "questionText", "questionBackground"]) {
        assert.deepEqual(rgba(sample.body[role]), rgba(palette[role]));
      }
      assert.equal(new Set(controls.surfaces).size, 3);
      assert(controls.hover.length >= 3 && controls.hover.length === controls.pressed.length);
      for (const metrics of [controls.rest, ...controls.hover, ...controls.pressed]) {
        assert(metrics.minimumTextContrast >= 4.5 && metrics.minimumIconContrast >= 3);
      }
      for (const action of ["search", "width", "appearance"]) {
        assert(controls.focus[action].width >= 2 && controls.focus[action].contrast >= 3);
      }
    }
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
