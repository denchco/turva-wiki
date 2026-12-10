import assert from "node:assert/strict";
import {
  assertFocus, checkBrandTones, contrastRatio, inspectHeaderControls, inspectPressedActions, rgba, tabTo,
} from "./header-browser-contract.mjs";

async function sampleMasthead(page) {
  const header = page.locator(".md-header");
  const bitmap = await header.screenshot({ scale: "css", animations: "disabled" });
  return header.evaluate(async (element, data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const box = element.getBoundingClientRect();
    function colour(x, y) {
      const offset = 4 * (Math.floor(y - box.top) * canvas.width + Math.floor(x - box.left));
      return "#" + Array.from(pixels.subarray(offset, offset + 3), channel => channel.toString(16).padStart(2, "0")).join("");
    }
    function histogram(rect) {
      const counts = {};
      for (let x = Math.ceil(rect.left); x < Math.floor(rect.right); x++) {
        for (let y = Math.ceil(rect.top); y < Math.floor(rect.bottom); y++) {
          const paint = colour(x, y);
          counts[paint] = (counts[paint] ?? 0) + 1;
        }
      }
      return counts;
    }
    const logo = element.querySelector(".md-logo img").getBoundingClientRect();
    const logoPixels = histogram(logo);
    const [field, fieldPixels] = Object.entries(logoPixels).sort((a, b) => b[1] - a[1])[0];
    const motifPixels = logoPixels["#716c9e"] ?? 0;
    // Sample just outside both vertical edges of the logo rather than reading
    // the background declaration. A frame or overlay may change these pixels.
    const surround = [logo.left - 1, logo.right + 1].map(x => colour(x, (logo.top + logo.bottom) / 2));
    const title = [...element.querySelectorAll(".md-header__topic")].find(topic =>
      Number(getComputedStyle(topic).opacity) === 1 && getComputedStyle(topic).visibility === "visible");
    const label = title.querySelector(".md-ellipsis");
    const text = document.createRange();
    text.selectNodeContents(label);
    const titlePixels = histogram(text.getBoundingClientRect());
    context.fillStyle = getComputedStyle(label).color;
    context.fillRect(0, 0, 1, 1);
    const titleInk = context.fillStyle;
    return { field, fieldPixels, motifPixels, surround, title: label.textContent.trim(), titleInk, titlePixels: titlePixels[titleInk] ?? 0 };
  }, bitmap.toString("base64"));
}

function verifyBrandPair(painted) {
  assert.equal(painted.field, "#dec55e", "Rendered mustard logo field");
  assert.deepEqual(painted.surround, ["#716c9e", "#716c9e"], "The masthead must match the original Turva purple");
  return contrastRatio(painted.field, painted.surround[0]);
}

async function checkBodyRoles(page, palette) {
  const actual = await page.evaluate(() => {
    const question = document.querySelector("blockquote.governing-question");
    return {
      brandAccent: getComputedStyle(document.body).getPropertyValue("--brand-accent").trim(),
      text: getComputedStyle(document.querySelector(".md-content__inner")).color,
      accent: getComputedStyle(document.querySelector(".md-content a[data-source-id]")).color,
      questionBackground: getComputedStyle(question).backgroundColor,
      questionText: getComputedStyle(question.querySelector("p")).color,
      questionBorder: getComputedStyle(question).borderInlineStartColor,
    };
  });
  for (const [role, paint] of Object.entries(actual)) {
    assert.deepEqual(rgba(paint), rgba(palette[role]), "Reading palette " + role);
  }
  return actual;
}

export async function checkTurvaMasthead(page, { scheme, label, masthead, palette }) {
  const { snapshot, contrast, hovered } = await inspectHeaderControls(page, { scheme, label });
  const { surfaces } = await checkBrandTones(page, snapshot, masthead.accent, label);
  const painted = await sampleMasthead(page);
  const logoContrast = verifyBrandPair(painted);
  assert(painted.fieldPixels > 0 && painted.motifPixels > 0, "Both logo colours must be visible");
  assert.equal(masthead.accent, "#716c9e");
  assert.equal(painted.title, "Turva");
  assert.deepEqual(rgba(painted.titleInk), rgba(snapshot.tokens["header-text"]));
  assert(painted.titlePixels > 0, "Native title ink must actually be painted");
  const titleContrast = contrastRatio(painted.titleInk, snapshot.header.background);
  assert(titleContrast >= 4.5, "Visible masthead title contrast");
  const body = await checkBodyRoles(page, palette);
  const pressed = await inspectPressedActions(page, { scheme, label });
  const focus = {};
  for (const [name, selector] of Object.entries({
    search: ".md-search__button", width: ".layout-width-toggle", appearance: '.md-header__option input:checked',
  })) {
    await tabTo(page, selector);
    focus[name] = await assertFocus(page, selector);
  }
  await page.evaluate(() => document.activeElement?.blur());
  // Recreate both earlier fills, including the darker violet that passes a
  // 3:1 contrast test but differs from the selected logo colour.
  const rejectedFills = [];
  for (const fill of ["#dec55e", "#514d73"]) {
    const defect = await page.addStyleTag({ content: `.md-header { background-color:${fill}!important }` });
    try {
      const sample = await sampleMasthead(page);
      assert.deepEqual(sample.surround, [fill, fill]);
      assert.throws(() => verifyBrandPair(sample), /must match the original Turva purple/);
      rejectedFills.push({ fill, contrast: contrastRatio(sample.field, sample.surround[0]) });
    } finally { await defect.evaluate(style => style.remove()); }
  }
  return {
    scheme, painted, logoContrast, titleContrast, body, rejectedFills, rejectedLogoContrast: rejectedFills[0].contrast,
    controls: { surfaces, rest: contrast, hover: hovered.map(frames => frames.at(-1)), pressed, focus },
  };
}
