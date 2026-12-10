import assert from "node:assert/strict";
import { expect } from "@playwright/test";

// Keep this simulation independent of a live Turva server. Load its local
// assets but block writes, API requests and external traffic before dispatch.
export async function checkTurvaAppPreview(browser, siteBase) {
  const base = new URL(siteBase.endsWith("/") ? siteBase : siteBase + "/");
  const context = await browser.newContext({
    viewport: { width: 1570, height: 900 },
    colorScheme: "dark",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const unexpected = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base.origin || !["GET", "HEAD"].includes(request.method()) ||
        ["xhr", "fetch", "eventsource", "ping"].includes(request.resourceType()) ||
        /(?:^|\/)api(?:\/|$)/.test(url.pathname)) {
      unexpected.push(request.method() + " " + url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  await page.routeWebSocket("**/*", socket => {
    unexpected.push("WebSocket");
    socket.close();
  });
  try {
    await page.goto(new URL("assets/turva-app/app.html", base).href);
    await checkWikiAppearance(page, base);
    await checkFictionalRecord(page);
    const notices = page.getByRole("navigation", { name: "Source and licences" });
    for (const [name, file] of [
      ["Download source", "source.zip"],
      ["GNU AGPL v3", "LICENSE.txt"],
      ["Third-party notices", "THIRD-PARTY-NOTICES.txt"],
    ]) {
      await expect(notices.getByRole("link", { name })).toHaveJSProperty("href", new URL(file, page.url()).href);
    }
    assert.deepEqual(unexpected, [], "The interactive preview must run without a Turva API, writes or off-origin resources");
    return { route: "assets/turva-app/app.html", wikiColoursAndWidths: true, memoryOnlyEdit: true, sourceAndNotices: true, noApiOrWrites: true };
  } finally {
    await context.close();
  }
}

async function checkWikiAppearance(preview, base) {
  // A direct visit on a dark OS has no saved wiki preference yet.
  await expect(preview.locator("html")).toHaveAttribute("data-mantine-color-scheme", "light");
  const wiki = await preview.context().newPage();
  await wiki.goto(new URL("demo/#draft-comparison", base).href);
  for (const [native, scheme] of [["default", "light"], ["slate", "dark"]]) {
    if (scheme === "dark") {
      await wiki.locator('.md-header__option[data-md-component="palette"] label:visible').click();
      await expect(wiki.locator("body")).toHaveAttribute("data-md-color-scheme", native);
      // The saved choice also wins when the preview's OS preference is light.
      await preview.emulateMedia({ colorScheme: "light" });
      await preview.reload();
    }
    await expect(wiki.locator("body")).toHaveAttribute("data-md-color-scheme", native);
    await expect(preview.locator("html")).toHaveAttribute("data-mantine-color-scheme", scheme);
    for (const [reference, target, property] of [
      ["body", "body", "background-color"],
      ["body", "body", "color"],
      [".md-header", ".preview-bar", "background-color"],
      [".md-header", ".preview-bar", "color"],
      ["article h1", "#preview-main h1", "color"],
      [".evidence-demo__snapshot", "table tbody tr", "background-color"],
    ]) {
      const expected = await wiki.locator(reference).first().evaluate((node, prop) => getComputedStyle(node).getPropertyValue(prop), property);
      await expect(preview.locator(target).first()).toHaveCSS(property, expected);
    }
  }
  for (const target of ["#preview-main h1", "[data-component=HazardTable] table"]) {
    const gutters = await preview.locator(target).evaluate(node => {
      const box = node.getBoundingClientRect();
      return [box.left, document.documentElement.clientWidth - box.right];
    });
    assert(gutters.every(px => px >= 12 && px <= 32), `Wide preview ${target} gutters: ${gutters}`);
  }
  for (const width of ["standard", "wide"]) {
    await wiki.locator(".layout-width-toggle").click();
    await expect(wiki.locator("html")).toHaveAttribute("data-layout-width", width);
    await preview.reload();
    const grid = await wiki.locator(".md-main__inner.md-grid").boundingBox();
    const main = await preview.locator("#preview-main").boundingBox();
    assert(grid && main && Math.abs(grid.x - main.x) <= 1 && Math.abs(grid.width - main.width) <= 1,
      `The preview must follow the saved ${width} wiki grid`);
  }
  await wiki.close();
}

async function checkFictionalRecord(page) {
  const hazardTable = page.locator('[data-component="HazardTable"]');
  const hazardDetail = page.locator('[data-component="HazardDetail"]');
  const mitigationDetail = page.locator('[data-component="MitigationDetail"]');
  const note = "Fictional rehearsal carried three open referrals across the handover.";
  const editor = page.getByRole("textbox", { name: "Evidence note" });
  const edit = page.getByRole("button", { name: "Edit evidence note" });

  await expect(page.getByRole("heading", { level: 1, name: "Handover hazard log" })).toBeVisible();
  await hazardTable.getByRole("button", { name: "HAZ-001", exact: true }).press("Enter");
  await expect(page).toHaveURL(/#HAZ-001$/);
  await expect(hazardDetail).toBeVisible();
  await hazardDetail.getByRole("button", { name: "MIT-001", exact: true }).press("Enter");
  await expect(page).toHaveURL(/#MIT-001$/);
  await expect(mitigationDetail).toBeVisible();
  await edit.press("Enter");
  const original = await editor.inputValue();
  assert(original.trim().length > 0, "The fictional mitigation starts with an evidence note");
  await editor.fill(note);
  await page.getByRole("button", { name: "Apply to preview" }).press("Enter");
  await expect(mitigationDetail).toContainText(note);
  await page.goBack();
  await expect(hazardDetail).toBeVisible();
  await hazardDetail.getByRole("button", { name: "MIT-001", exact: true }).press("Enter");
  await expect(mitigationDetail).toContainText(note);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    { message: "The mitigation detail must fit a phone viewport" }).toBeLessThanOrEqual(1);
  await page.reload();
  await expect(page).toHaveURL(/#MIT-001$/);
  await expect(mitigationDetail).toContainText(original);
  await expect(mitigationDetail).not.toContainText(note);
  await edit.press("Enter");
  await editor.fill("An unsaved fictional change.");
  await page.getByRole("button", { name: "Cancel" }).press("Enter");
  await expect(mitigationDetail).toContainText(original);
  await expect(mitigationDetail).not.toContainText("An unsaved fictional change.");
  await page.getByRole("button", { name: "Reset demo" }).press("Enter");
  await expect(hazardTable).toBeVisible();
}
