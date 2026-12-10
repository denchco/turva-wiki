import assert from "node:assert/strict";
import { createHash } from "node:crypto";

// Exact bytes from turva-uk/turva at a314727316de8b1452cde85a9658c6b1a43b0e0c.
const upstreamAssets = {
  logo: {
    path: "/assets/brand/turva-solid-yellow-purple-master-logo.png",
    sha256: "dffc58c5b26be079c086d34c61ad1c5562e29bc2a53e836c20ba2e38d71d95e1"
  },
  favicon: {
    path: "/assets/brand/turva-favicon.svg",
    sha256: "106a53c002d643a598602f25388418d2fbd37e72ec75361bd8fcf95f61e1f741"
  }
};

async function checkLoadedAssets(page, origin) {
  const url = {
    logo: await page.locator(".md-header .md-logo img").evaluate(img => img.currentSrc),
    favicon: await page.locator('link[rel="icon"]').evaluate(link => link.href)
  };
  for (const [name, asset] of Object.entries(upstreamAssets)) {
    assert.equal(url[name], new URL(asset.path, origin).href, name + " source");
    const response = await page.request.get(url[name]);
    assert(response.ok(), name + " response");
    assert.equal(createHash("sha256").update(await response.body()).digest("hex"), asset.sha256);
  }
  assert.equal(await page.locator(".md-header .md-logo").getAttribute("aria-label"), "Turva");
  await page.locator(".md-header .md-logo img").evaluate(img => img.decode());
  return upstreamAssets;
}

async function borders(page, expectedLabel) {
  const label = page.locator(".md-header__topic > .md-ellipsis").filter({ hasText: new RegExp("^\\s*" + expectedLabel + "\\s*$") });
  // Native Zensical paints both topics in the same space and switches opacity.
  // A bounding box or Playwright’s :visible alone would accept the hidden topic.
  await page.waitForFunction(expected => {
    const visible = [...document.querySelectorAll(".md-header__topic")].filter(topic =>
      Number(getComputedStyle(topic).opacity) === 1 && getComputedStyle(topic).visibility === "visible" && topic.getBoundingClientRect().width > 0
    );
    return visible.length === 1 && visible[0].textContent.trim() === expected;
  }, expectedLabel);
  return label.evaluateAll(labels => {
    const match = labels.find(label => Number(getComputedStyle(label.parentElement).opacity) === 1);
    if (!match) throw new Error("No painted header label matched");
    function rect(element) {
      const { left, right, width } = element.getBoundingClientRect();
      return { left, right, width };
    }
    return {
      title: { ...rect(match), label: match.textContent.trim() },
      article: rect(document.querySelector(".md-content__inner > h1")),
      logo: rect(document.querySelector(".md-header .md-logo img")),
      menu: rect(document.querySelector('.md-header label[for="__drawer"]')),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
}

function assertAlignment(sample) {
  assert(Math.abs(sample.title.left - sample.article.left) <= 1, "The visible title must align with the article");
}

export async function checkTurvaBrand(page, origin) {
  const initialViewport = page.viewportSize();
  const desktop = { width: 1570, height: 1512 };
  await page.setViewportSize(desktop);
  await page.goto(new URL("/", origin).href);
  const assets = await checkLoadedAssets(page, origin);
  const toggle = page.locator(".layout-width-toggle");
  const initialWidth = await page.locator("html").getAttribute("data-layout-width");
  const geometry = [];
  try {
    for (const mode of ["wide", "standard"]) {
      if (await page.locator("html").getAttribute("data-layout-width") !== mode) await toggle.click();
      for (const route of ["/", "/workflow/"]) {
        await page.goto(new URL(route, origin).href);
        assert.equal(await page.locator("html").getAttribute("data-layout-width"), mode);
        const sample = await borders(page, "Turva");
        assertAlignment(sample);
        if (route === "/workflow/") {
          // Some tall viewports can scroll only as far as the section boundary.
          await page.locator(".md-content h2").first().evaluate(heading => heading.scrollIntoView({ behavior: "instant" }));
          const scrolled = await borders(page, "Follow a safety file");
          assertAlignment(scrolled);
          sample.scrolledTitle = scrolled.title;
          if (mode === "wide") {
            const drift = await page.addStyleTag({ content: ".md-header__title { position:relative; inset-inline-start:-47px }" });
            try {
              const misaligned = await borders(page, "Follow a safety file");
              assert.throws(() => assertAlignment(misaligned), /must align/);
              sample.rejectedDrift = 47;
            } finally { await drift.evaluate(style => style.remove()); }
          }
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        }
        assert(sample.logo.width > 0 && sample.logo.right < sample.title.left, mode + " logo belongs in the left rail");
        assert(sample.overflow <= 1);
        geometry.push({ route, width: desktop.width, mode, ...sample });
      }
    }
    for (const width of [1024, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const sample = await borders(page, "Turva");
      assert(sample.logo.width === 0 && sample.menu.width > 0, "Drawer replaces the desktop logo");
      const gap = sample.title.left - sample.menu.right;
      assert(gap >= 0 && gap <= 20, "Title must sit beside the native menu in a compact header");
      assert(sample.overflow <= 1);
      geometry.push({ route: "/workflow/", width, mode: "drawer", ...sample });
    }
  } finally {
    await page.setViewportSize(desktop);
    if (await page.locator("html").getAttribute("data-layout-width") !== initialWidth) await toggle.click();
    if (initialViewport) await page.setViewportSize(initialViewport);
  }
  return { assets, geometry };
}
