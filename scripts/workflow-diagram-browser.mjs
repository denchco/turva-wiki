import assert from "node:assert/strict";

// Keep the renderer's original shadow mode and nodes. Only the test page
// retains a reference so WebKit and Chromium can measure the actual SVG.
async function observeDiagramRoot(page) {
  await page.addInitScript(() => {
    const attach = Element.prototype.attachShadow;
    const roots = new WeakMap();
    Element.prototype.attachShadow = function (options) {
      const root = attach.call(this, options);
      if (this.matches(".mermaid")) roots.set(this, root);
      return root;
    };
    window.turvaDiagramRoot = host => roots.get(host) ?? host.shadowRoot ?? host;
  });
}

function assertCentred(left, right, centre, description) {
  const difference = (left + right) / 2 - centre;
  assert(Math.abs(difference) <= 1, `${description}: midpoint is ${difference.toFixed(2)} CSS px off the content rail.`);
}

async function measureDiagram(host) {
  return host.evaluate(element => {
    const root = window.turvaDiagramRoot(element);
    const svg = root.querySelector("svg.flowchart");
    const bounds = node => {
      const { left, right, width } = node.getBoundingClientRect();
      return { left, right, width };
    };
    const nodes = [...svg.querySelectorAll("g.node")];
    const links = [...svg.querySelectorAll(".edgePaths path")];
    const drawing = [...nodes, ...links].map(bounds);
    return {
      rail: bounds(element.closest("article")), pane: bounds(element), svg: bounds(svg),
      drawing: { left: Math.min(...drawing.map(node => node.left)), right: Math.max(...drawing.map(node => node.right)) },
      prose: Array.from(element.parentElement.querySelectorAll(":scope > p"), bounds),
      heading: bounds(element.previousElementSibling),
      list: bounds(element.parentElement.querySelector(":scope > ol")),
      listIndent: parseFloat(getComputedStyle(element.parentElement.querySelector(":scope > ol")).marginInlineStart),
      nodes: nodes.length, connectors: links.length, scroll: element.scrollLeft,
      overflow: element.scrollWidth - element.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

// The native mobile table-of-contents control can overlap a screenshot of the
// pane. Count the diagram's resolved outline colour, so floating controls and
// text elsewhere in the page do not alter its measured bounds.
async function measurePaint(host) {
  const bitmap = await host.screenshot({ scale: "css", animations: "disabled" });
  return host.evaluate(async (element, data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    const node = window.turvaDiagramRoot(element).querySelector("svg.flowchart g.node rect");
    context.fillStyle = getComputedStyle(node).stroke;
    context.fillRect(0, 0, 1, 1);
    const colour = context.getImageData(0, 0, 1, 1).data;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let left = canvas.width;
    let right = -1;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        if (Math.abs(pixels[i] - colour[0]) > 16 || Math.abs(pixels[i + 1] - colour[1]) > 16 ||
            Math.abs(pixels[i + 2] - colour[2]) > 16) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    const pane = element.getBoundingClientRect();
    return { left: pane.left + left, right: pane.left + right + 1 };
  }, bitmap.toString("base64"));
}

async function checkGeometry(host, description) {
  const geometry = await measureDiagram(host);
  const { rail, svg, drawing, overflow, scroll } = geometry;
  const centre = (rail.left + rail.right) / 2;
  assert.equal(geometry.nodes, 5);
  assert.equal(geometry.connectors, 5);
  assert(svg.width > 100 && drawing.right - drawing.left > 100);
  assert(geometry.pageOverflow <= 1);
  assert(Math.abs(scroll - overflow / 2) <= 1, description + ": initial diagram scroll");
  assertCentred(svg.left, svg.right, centre, description + " SVG");
  assertCentred(drawing.left, drawing.right, centre, description + " drawing");
  assert(geometry.prose.length > 0);
  const listWithMarkerGutter = { left: geometry.list.left - geometry.listIndent, right: geometry.list.right };
  for (const box of [...geometry.prose, geometry.heading, listWithMarkerGutter]) {
    assert(Math.abs(box.left - rail.left) <= 1 && Math.abs(box.right - rail.right) <= 1,
      description + ": prose, heading and list boxes must reach the available article rail.");
  }
  const paint = await measurePaint(host);
  assert(paint.right - paint.left > 100, description + ": visible paint");
  assertCentred(paint.left, paint.right, centre, description + " painted drawing");
  return { ...geometry, paint };
}

export async function checkWorkflowDiagram(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1570, height: 1512 } });
  const cases = [];
  try {
    await observeDiagramRoot(page);
    await page.goto(origin + "/workflow/", { waitUntil: "networkidle" });
    const selector = "article .mermaid";
    const host = page.locator(selector);
    await page.waitForFunction(selector => {
      const element = document.querySelector(selector);
      return element && window.turvaDiagramRoot(element).querySelector("svg.flowchart g.node");
    }, selector);
    for (const [width, height] of [[1570, 1512], [1280, 960], [785, 756], [390, 844], [320, 844]]) {
      await page.setViewportSize({ width, height });
      for (const mode of (width >= 960 ? ["wide", "standard"] : ["mobile"])) {
        if (mode !== "mobile" && await page.locator("html").getAttribute("data-layout-width") !== mode) {
          await page.locator(".layout-width-toggle").click();
        }
        // The pinned adapter settles overflow after the SVG has its final width.
        await page.waitForFunction(selector => {
          const element = document.querySelector(selector);
          return Math.abs(element.scrollLeft - (element.scrollWidth - element.clientWidth) / 2) <= 1;
        }, selector);
        cases.push({ width, height, mode, ...await checkGeometry(host, `${width}px ${mode}`) });
      }
    }
    // Displace only the SVG, retaining the host's passing grid declaration.
    // An outer-box-only check would accept this regression.
    await page.setViewportSize({ width: 1570, height: 1512 });
    await page.waitForFunction(selector => document.querySelector(selector).scrollLeft === 0, selector);
    await host.evaluate(element => {
      window.turvaDiagramRoot(element).querySelector("svg.flowchart").style.transform = "translateX(24px)";
    });
    await assert.rejects(() => checkGeometry(host, "shifted fixture"), /SVG: midpoint is .* off the content rail/);
    await host.evaluate(element => {
      const svg = window.turvaDiagramRoot(element).querySelector("svg.flowchart");
      svg.style.transform = "";
      svg.querySelector("g.root").style.transform = "translateX(24px)";
    });
    await assert.rejects(() => checkGeometry(host, "shifted contents"), /drawing: midpoint is .* off the content rail/);
    return { route: "/workflow/", cases, rejectedShift: true, rejectedDrawingShift: true };
  } finally {
    await page.close();
  }
}
