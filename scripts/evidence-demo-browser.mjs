import assert from "node:assert/strict";
import { expect } from "@playwright/test";

export async function checkEvidenceDemo(page, origin) {
  await page.goto(origin + "/demo/", { waitUntil: "networkidle" });
  const demo = page.locator("[data-evidence-demo]");
  const hazard = demo.locator("#hazard-record");
  const mitigation = demo.locator("#mitigation-record");
  const draft = demo.locator("#draft-comparison");
  const cited = draft.getByRole("radio", { name: /Version 1/ });
  const later = draft.getByRole("radio", { name: /Version 2/ });
  const issued = draft.locator(".evidence-demo__snapshot").filter({ has: page.getByRole("heading", { name: "Issued draft D-01" }) });
  const status = draft.getByRole("status");

  const requests = [];
  function recordRequest(request) {
    if (!["GET", "HEAD"].includes(request.method()) ||
        ["fetch", "xhr", "ping"].includes(request.resourceType())) {
      requests.push(request.method() + " " + request.url());
    }
  }
  const recordSocket = socket => requests.push("WebSocket " + socket.url());
  page.on("request", recordRequest);
  page.on("websocket", recordSocket);
  try {
    await expect(hazard).toBeVisible();
    await expect(mitigation).toBeHidden();
    await expect(draft).toBeHidden();
    await hazard.getByRole("link", { name: /MIT-001/ }).press("Enter");
    await expect(mitigation.getByRole("heading")).toBeFocused();
    await expect(hazard).toBeHidden();
    await mitigation.getByRole("link", { name: /Compare the draft/ }).press("Enter");
    await expect(draft.getByRole("heading", { level: 2 })).toBeFocused();
    await expect(demo.locator('[aria-current="step"]')).toHaveAttribute("href", "#draft-comparison");
    await expect(cited).toBeChecked();
    await expect(status).toContainText("Match.");
    await expect(draft.locator('[data-demo-source="1"]')).toBeVisible();
    await expect(draft.locator('[data-demo-source="2"]')).toBeHidden();

    const originalDraft = await issued.innerText();
    assert.match(originalDraft, /E-01/);
    assert.match(originalDraft, /Pending/);
    await cited.press("ArrowRight");
    await expect(later).toBeChecked();
    await expect(status).toContainText("Evidence added after issue");
    await expect(draft.locator('[data-demo-source="1"]')).toBeHidden();
    await expect(draft.locator('[data-demo-source="2"]')).toContainText("E-02");
    await expect(draft.locator('[data-demo-source="2"]')).toBeVisible();
    assert.equal(await issued.innerText(), originalDraft, "Changing the compared source must preserve the issued draft");

    await page.setViewportSize({ width: 320, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(overflow <= 1, "The comparison must fit a 320px viewport");
    await draft.getByRole("link", { name: /Start again/ }).press("Enter");
    await expect(hazard.getByRole("heading")).toBeFocused();
    await demo.getByRole("link", { name: "Draft comparison" }).press("Enter");
    await expect(cited).toBeChecked();
    await expect(status).toContainText("Match.");
    await cited.press("ArrowRight");
    await expect(later).toBeChecked();
    assert.deepEqual(requests, [], "Demo interactions must work without network API calls or writes");
  } finally {
    page.off("request", recordRequest);
    page.off("websocket", recordSocket);
  }
  await page.reload({ waitUntil: "networkidle" });
  await expect(draft).toBeVisible();
  await expect(cited).toBeChecked();
  await expect(status).toContainText("Match.");
  return { route: "/demo/", keyboardTrail: true, comparedVersions: [1, 2], restartAndReload: true, narrowWidth: 320, requests };
}
