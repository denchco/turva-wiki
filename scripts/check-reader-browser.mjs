import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { chromium, webkit } from "@playwright/test";
import { checkGoverningQuestionInsets, findGoverningQuestionRoutes } from "./governing-question-browser.mjs";
import { inspectHeaderControls, tabTo } from "./header-browser-contract.mjs";

const output = "output/verification";
mkdirSync(output, { recursive: true });
const config = JSON.parse(readFileSync("config/wiki-appearance.json", "utf8"));
const report = { ok: false, engines: {} };
const server = spawn(process.execPath, ["scripts/serve-built-site.mjs"], {
  env: { ...process.env, HOST: "127.0.0.1", PORT: "0", SITE_DIR: "site" }, stdio: ["ignore", "pipe", "inherit"]
});
const foreground = "rgb(" + config.accent.slice(1).match(/../g).map(c => parseInt(c, 16)).join(", ") + ")";

async function readPage(page, origin, route) {
  const response = await page.goto(origin + route, { waitUntil: "networkidle" });
  assert(response?.ok(), route);
  await page.locator(".md-content__inner h1").waitFor();
}

async function withinViewport(page) {
  const delta = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(delta <= 1, `${page.url()} exceeds viewport by ${delta}px`);
}

async function inspectCitation(page) {
  const selector = ".md-content a[data-source-id]";
  const anchor = page.locator(selector).first();
  const id = await anchor.getAttribute("data-source-id");
  assert.equal(await anchor.getAttribute("aria-label"), "Source " + id);
  assert.equal(await anchor.innerText(), id.slice(4));
  assert.equal(await anchor.evaluate(a => a.parentElement.tagName), "SUP");
  await tabTo(page, selector);
  const active = page.locator(".md-content a[data-source-id]:focus");
  const selected = await active.getAttribute("data-source-id");
  const outline = await active.evaluate(a => [getComputedStyle(a).outlineStyle, getComputedStyle(a).outlineWidth]);
  assert.notEqual(outline[0], "none");
  assert(parseFloat(outline[1]) >= 2);
  await page.keyboard.press("Enter");
  await page.waitForURL(url => url.pathname === "/sources/" && url.hash === "#" + selected.toLowerCase());
  assert((await page.locator("tr").filter({ has: page.locator("#" + selected.toLowerCase()) }).innerText()).includes(selected));
  return { selected, outline, route: new URL(page.url()).pathname + new URL(page.url()).hash };
}

async function inspectGraph(page, origin, dimensions) {
  const route = dimensions === 2 ? "/graph/" : "/graph-3d/";
  await readPage(page, origin, route);
  const shell = page.locator(".graph-shell");
  await shell.scrollIntoViewIfNeeded();
  const frame = page.frameLocator("iframe.graph-frame");
  await frame.locator("canvas").first().waitFor();
  const input = frame.locator("#search");
  await input.fill("SRC-001");
  if (dimensions === 2) {
    await frame.locator(".search-item").first().click();
    await frame.locator("#info-content").filter({ hasText: "SRC-001" }).waitFor();
  } else {
    await frame.locator("#status").filter({ hasText: /nodes loaded/ }).waitFor();
    await input.press("Enter");
    await frame.locator("#info").filter({ hasText: "SRC-001" }).waitFor();
  }
  const alternative = page.locator(".graph-text-alternative");
  await alternative.locator("summary").click();
  const jsonAddress = await alternative.locator('a[href$="/graph.json"]').getAttribute("href");
  const response = await page.request.get(jsonAddress);
  const dataset = await response.json();
  assert(dataset.nodes.length > 0 && dataset.links.some(edge => edge.relation === "cites source"));
  return { route, nodes: dataset.nodes.length, edges: dataset.links.length, searched: "SRC-001", textAlternative: true };
}

async function inspectSearch(page) {
  await page.locator(".md-search__button").click();
  const search = page.locator('input[role="combobox"]');
  await search.fill("Follow a safety file");
  const result = page.locator('a[role="option"][href*="/workflow/"]').first();
  await result.waitFor({ state: "visible" });
  await result.click();
  await page.waitForURL(url => url.pathname === "/workflow/");
  assert.match(await page.locator(".md-content__inner h1").innerText(), /Follow a safety file/);
}

async function inspectEngine(name, engine, origin) {
  const browser = await engine.launch();
  const defects = [], external = [];
  const result = { ok: false, viewports: [], questionRoutes: [], graphs: [] };
  report.engines[name] = result;
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if (["https:", "http:"].includes(url.protocol) && url.origin !== origin) {
        external.push(url.href); return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", error => defects.push(error.message));
    page.on("response", response => { if (response.status() >= 400) defects.push(`${response.status()} ${response.url()}`); });
    await readPage(page, origin, "/");
    result.questionRoutes = await findGoverningQuestionRoutes(page, "site");
    assert(result.questionRoutes.length > 0);
    await checkGoverningQuestionInsets(browser, origin, result.questionRoutes);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      await readPage(page, origin, "/");
      await withinViewport(page);
      assert.equal(await page.locator(".layout-width-toggle").isVisible(), width >= 960);
      const { snapshot, contrast } = await inspectHeaderControls(page, { scheme: "default", label: name + "/" + width, hover: false });
      assert.equal(snapshot.header.background, foreground);
      if (width !== 320) {
        await page.screenshot({ path: `${output}/${name}-${width}.png` });
        result.citation = await inspectCitation(page);
        await withinViewport(page);
      }
      result.viewports.push({ width, contrast, contained: true });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await readPage(page, origin, "/");
    await page.locator(".layout-width-toggle").click();
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("html").getAttribute("data-layout-width"), "standard");
    await page.locator(".layout-width-toggle").click();
    await page.locator('.md-header__option[data-md-component="palette"] label:visible').click();
    await page.waitForFunction(() => document.body.dataset.mdColorScheme === "slate");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("body").getAttribute("data-md-color-scheme"), "slate");
    await inspectHeaderControls(page, { scheme: "slate", label: name + "/dark", hover: false });
    await inspectSearch(page);
    result.search = { query: "Follow a safety file", destination: "/workflow/" };
    const diagram = page.locator("div.mermaid").first();
    await diagram.waitFor({ state: "visible" });
    const bounds = await diagram.boundingBox();
    assert(bounds.width > 50 && bounds.height > 50);
    if (name === "chromium") {
      const cdp = await context.newCDPSession(page);
      await cdp.send("DOM.enable");
      const { nodes } = await cdp.send("DOM.getFlattenedDocument", { depth: -1, pierce: true });
      assert(nodes.some(node => node.nodeName.toLowerCase() === "svg" && node.attributes?.includes("flowchart-v2")));
      await cdp.detach();
    }
    result.diagram = { route: "/workflow/", width: bounds.width, height: bounds.height };
    for (const dimensions of [2, 3]) result.graphs.push(await inspectGraph(page, origin, dimensions));
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/workflow/", "/project/", "/safety/", "/graph/", "/graph-3d/", "/sources/", "/evidence/", "/validation/", "/llm-wiki/"]) {
      await readPage(page, origin, route);
      await withinViewport(page);
    }
    assert.deepEqual(external, [], "Unexpected off-origin requests");
    assert.deepEqual(defects, [], "Browser or response errors");
    Object.assign(result, { ok: true, external, defects, preferencesPersist: true });
  } finally { await browser.close(); }
}

try {
  const lines = createInterface({ input: server.stdout });
  const [line] = await once(lines, "line", { signal: AbortSignal.timeout(10000) });
  const origin = new URL(JSON.parse(line).url).origin;
  for (const [name, engine] of Object.entries({ chromium, webkit })) await inspectEngine(name, engine, origin);
  report.ok = true;
  console.log("Reader checks passed in Chromium and WebKit.");
} catch (error) {
  report.error = error.stack;
  console.error(error.stack);
  process.exitCode = 1;
} finally {
  server.kill();
  writeFileSync(output + "/browser.json", JSON.stringify(report, null, 2) + "\n");
}
