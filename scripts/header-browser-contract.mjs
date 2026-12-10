import assert from "node:assert/strict";

export const headerControlSelector = ".md-header .md-header__button:not(.md-logo):visible, .md-search__button:visible, .layout-width-toggle:visible";
export function rgba(value) {
  const text = String(value).trim();
  if (text === "transparent") return [0, 0, 0, 0];
  if (/^#[\da-f]{6}$/i.test(text)) return [1, 3, 5].map(offset => parseInt(text.slice(offset, offset + 2), 16)).concat(1);
  const match = text.match(/^rgba?\(([^)]+)\)$/);
  assert.ok(match, `Unsupported computed colour: ${value}`);
  const parts = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  assert.ok(parts.length >= 3 && parts.length <= 4 && parts.every(Number.isFinite), `Invalid computed colour: ${value}`);
  return parts.length === 3 ? [...parts, 1] : parts;
}

export async function checkBrandTones(page, snapshot, accent, label) {
  assert.deepEqual(rgba(snapshot.header.background), rgba(accent), `${label}: retain exact configured header colour`);
  const surfaces = ["header-control-surface", "header-hover", "header-pressed"].map(key => snapshot.tokens[key]);
  const [brand, ...fills] = await page.evaluate(colours => {
    const probe = document.body.appendChild(document.createElement("span"));
    try {
      return colours.map(colour => {
        probe.style.color = `oklch(from ${colour} l c h)`;
        const css = getComputedStyle(probe).color;
        if (!css.startsWith("oklch(")) throw new Error(`Browser could not measure ${colour} in OKLCH`);
        const [l, c, h] = css.slice(6, -1).split(/\s+/).map(Number);
        return { l, c, h };
      });
    } finally { probe.remove(); }
  }, [accent, ...surfaces]);
  const neutral = colour => new Set(rgba(colour).slice(0, 3)).size === 1;
  for (const [i, fill] of fills.entries()) {
    if (neutral(accent)) {
      assert.ok(neutral(surfaces[i]), `${label}: neutral headers need neutral controls`);
    } else {
      // Hue angles are unstable near grey in 8-bit sRGB. Measure the distance
      // between the two hue directions at the fill's actual chroma instead.
      const distance = Math.abs(((fill.h - brand.h + 540) % 360) - 180);
      const hueError = fill.c <= 0.002 || brand.c <= 0.002 ? 0 : 2 * fill.c * Math.sin(distance * Math.PI / 360);
      assert.ok(fill.c <= brand.c + 0.003 && fill.c + 0.002 >= Math.min(brand.c / 4, 0.015)
        && hueError <= 0.003 + 0.1 * fill.c,
        `${label}: retain brand hue and chroma on each fill; measured chroma ${fill.c}, hue error ${hueError}`);
    }
    assert.ok(fill.l >= 0.72 && (brand.l >= 0.82 || fill.l > brand.l), `${label}: use light-toned controls`);
  }
  assert.ok(surfaces.every(surface => contrastRatio(surface, accent) >= 1.1), `${label}: distinguish each tint from the header`);
  assert.ok(fills[0].l > fills[1].l && fills[1].l > fills[2].l, `${label}: distinct resting, hover and pressed tones`);
  return { accent, surfaces, brand, fills };
}

export function contrastRatio(foreground, background) {
  const front = rgba(foreground), back = rgba(background);
  assert.equal(back[3], 1, "Contrast requires an opaque background");
  const luminance = color => color.slice(0, 3).map(value => {
    const c = value / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  const composed = front.slice(0, 3).map((value, index) => value * front[3] + back[index] * (1 - front[3]));
  const a = luminance(composed), b = luminance(back);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

export function assertNoColourTransition(style, label) {
  const properties = style.transitionProperty.split(",").map(value => value.trim());
  const durations = style.transitionDuration.split(",").map(value => parseFloat(value));
  const delays = style.transitionDelay.split(",").map(value => parseFloat(value));
  for (let index = 0; index < properties.length; index++) {
    if (!/^(?:all|color|background(?:-color)?|opacity|filter|fill|stroke)$/.test(properties[index])) continue;
    assert.equal(durations[index % durations.length], 0, `${label}: foreground/background must switch without a crossfade`);
    assert.equal(delays[index % delays.length], 0, `${label}: foreground/background must switch without delay`);
  }
}

export function assertHeaderSnapshot(snapshot, { scheme, state = "rest", label = scheme } = {}) {
  assert.ok(["default", "slate"].includes(scheme), `${label}: known appearance required`);
  assert.equal(snapshot.scheme, scheme, `${label}: active appearance differs`);
  assert.ok(snapshot.controls.length >= 3, `${label}: expected Search, appearance and width/menu actions`);
  assert.equal(snapshot.visiblePaletteLabels, 1, `${label}: exactly one native appearance action must be visible`);
  assert.equal(snapshot.revealedHiddenLabels, 0, `${label}: native hidden labels must remain hidden`);
  assert.equal(snapshot.hiddenTabStops, 0, `${label}: hidden actions must not enter the tab order`);
  assert.ok(snapshot.pageOverflow <= 1, `${label}: header must not create page overflow (${snapshot.pageOverflow}px)`);
  assert.equal(snapshot.header.background, snapshot.tokens["header-surface"], `${label}: the rendered header preserves its semantic brand surface`);
  assert.equal(rgba(snapshot.header.background)[3], 1, `${label}: header surface must be opaque`);
  for (const logo of snapshot.logos) {
    assert.equal(rgba(logo.background)[3], 0, `${label}: logos must remain unframed`);
    assert.equal(logo.borderWidth, 0, `${label}: logos must not have a control border`);
    assert.equal(logo.boxShadow, "none", `${label}: logos must not have a control shadow`);
  }
  const textRatios = [], iconRatios = [], edgeWidths = [];
  for (const control of snapshot.controls) {
    const name = `${label}/${control.name}`;
    const expectedHeight = snapshot.rem * 1.6 * snapshot.zoom;
    assert.ok(Math.abs(control.height - expectedHeight) <= .5, `${name}: height ${control.height} must equal 1.6rem (${expectedHeight})`);
    assert.ok(control.radii.every(radius => Math.abs(radius - snapshot.rem * .4) <= .05), `${name}: rounding must equal .4rem on every corner`);
    assert.ok(Math.abs(control.centreY - snapshot.controls[0].centreY) <= .5, `${name}: controls must share a vertical centre`);
    assert.equal(rgba(control.background)[3], 1, `${name}: backgrounds must be opaque`);
    assert.equal(control.opacity, 1, `${name}: control opacity must not fade its foreground/background`);
    if (control.square) {
      assert.ok(Math.abs(control.width - control.height) <= .5, `${name}: icon-only control must be square`);
      assert.ok(control.svg, `${name}: icon-only control must contain the actual SVG`);
      assert.ok(Math.abs(control.svg.offsetX) <= .5 && Math.abs(control.svg.offsetY) <= .5,
        `${name}: actual SVG must be centred within .5 CSS pixels (${JSON.stringify(control.svg)})`);
    }
    if (control.svg) assert.ok(Math.abs(control.svg.offsetY) <= .5, `${name}: actual SVG must be vertically centred within .5 CSS pixels`);
    if (control.kind === "width") assert.ok(control.group && Math.abs(control.group.offsetX) <= .5 && Math.abs(control.group.offsetY) <= .5,
      `${name}: Wide icon/text group must be centred within .5 CSS pixels`);
    assertNoColourTransition(control.transition, name);
    const ratio = contrastRatio(control.foreground, control.background);
    (control.square ? iconRatios : textRatios).push(ratio);
    assert.ok(ratio >= (control.square ? 3 : 4.5), `${name}: accessible contrast is insufficient (${ratio})`);
    assert.equal(control.borders.length, 4, `${name}: inspect all four physical edges`);
    for (const edge of control.borders) {
      assert.equal(edge.width, 0, `${name}: each header action edge must be borderless`);
      edgeWidths.push(edge.width);
    }
    if (!control.keyboardFocus) {
      assert.ok(control.outline.width === 0 || control.outline.style === "none", `${name}: only keyboard focus may display an outline`);
    }
    assert.ok(control.name?.trim(), `${name}: controls must have a label`);
    if (control.svg) {
      // A transparent fill leaves the stroke as the visible glyph (and vice versa).
      const paints = control.svg.paints.filter(paint => rgba(paint)[3] > 0);
      const ratios = paints.map(paint => contrastRatio(paint, control.background));
      assert.ok(ratios.length && ratios.every(ratio => ratio >= 3),
        `${name}: rendered icon artwork needs 3:1 contrast against the fill`);
      iconRatios.push(...ratios);
    }
    if (state === "rest") {
      assert.equal(control.background, snapshot.tokens["header-control-surface"], `${name}: shared resting background`);
      assert.equal(control.foreground, snapshot.tokens["header-control-text"], `${name}: shared resting foreground`);
      if (control.kind === "width" && snapshot.width === "wide") assert.ok(control.weight >= 700, `${name}: bold active width label`);
    }
    assert.equal(control.shadow, "none", `${name}: shared shape excludes a control-specific shadow or stripe`);
    if (control.searchParts) assertSearchParts(control.searchParts, control, name);
  }
  return {
    maximumBorderWidth: Math.max(...edgeWidths),
    minimumTextContrast: textRatios.length ? Math.min(...textRatios) : null,
    minimumIconContrast: iconRatios.length ? Math.min(...iconRatios) : null,
  };
}

export function assertSearchParts(parts, control, label) {
  for (const [name, part] of Object.entries(parts.rendered)) {
    assert.ok(part.display !== "none" && part.visibility === "visible" && part.opacity === 1 && part.width > 0 && part.height > 0 && !["none", "normal"].includes(part.content), `${label}: Search ${name} must remain rendered and readable`);
  }
  assert.ok(!['""', "''"].includes(parts.rendered.shortcut.content), `${label}: shortcut text must not be empty`);
  assert.equal(parts.icon, control.foreground, `${label}: Search magnifier must follow the readable foreground`);
  assert.equal(parts.shortcutBackground, control.background, `${label}: shortcut badge must match its control surface`);
  assert.equal(parts.shortcutForeground, control.foreground, `${label}: shortcut badge must match its control ink`);
  assert.equal(rgba(parts.shortcutBackground)[3], 1, `${label}: shortcut badge must be opaque`);
  assert.ok(contrastRatio(parts.shortcutForeground, parts.shortcutBackground) >= 4.5, `${label}: shortcut text contrast`);
  assert.ok(contrastRatio(parts.icon, control.background) >= 3, `${label}: magnifier contrast`);
  assertNoColourTransition(parts.beforeTransition, `${label}/magnifier`);
  assertNoColourTransition(parts.afterTransition, `${label}/shortcut`);
}

export async function measureHeader(page) {
  return page.evaluate(() => {
    const visible = element => {
      const rect = element.getBoundingClientRect(), style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const transition = style => ({ transitionProperty: style.transitionProperty, transitionDuration: style.transitionDuration, transitionDelay: style.transitionDelay });
    const rendered = style => ({ content: style.content, display: style.display, visibility: style.visibility, opacity: Number(style.opacity), width: parseFloat(style.width), height: parseFloat(style.height) });
    const canvas = document.createElement("canvas");
    canvas.height = canvas.width = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    function surround(element) {
      const ancestors = [];
      for (let node = element.parentElement; node; node = node.parentElement) ancestors.unshift(node);
      context.clearRect(0, 0, 1, 1);
      for (const node of ancestors) {
        context.fillStyle = getComputedStyle(node).backgroundColor;
        context.fillRect(0, 0, 1, 1);
      }
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return `rgba(${r}, ${g}, ${b}, ${a / 255})`;
    }
    const metric = element => {
      const box = element.getBoundingClientRect(), style = getComputedStyle(element);
      const svg = element.querySelector(":scope > svg");
      const icon = svg?.getBoundingClientRect();
      const paints = new Set();
      if (svg && visible(svg) && Number(getComputedStyle(svg).opacity) === 1) {
        for (const part of svg.querySelectorAll("path, circle, line, polyline, polygon, rect, ellipse")) {
          const paint = getComputedStyle(part);
          if (paint.display === "none" || paint.visibility !== "visible" || Number(paint.opacity) < 1) continue;
          if (paint.fill !== "none" && Number(paint.fillOpacity) === 1) paints.add(paint.fill);
          if (paint.stroke !== "none" && parseFloat(paint.strokeWidth) > 0 && Number(paint.strokeOpacity) === 1) paints.add(paint.stroke);
        }
      }
      const square = element.classList.contains("md-header__button");
      const kind = element.classList.contains("layout-width-toggle") ? "width" : element.classList.contains("md-search__button") ? "search" : "icon";
      const before = getComputedStyle(element, "::before"), after = getComputedStyle(element, "::after");
      const text = kind === "width" ? element.querySelector(":scope > span")?.getBoundingClientRect() : null;
      const active = document.activeElement;
      const focused = element === active || (active.matches("input.md-option") && element.closest("form") === active.form);
      const group = icon && text ? { left: Math.min(icon.left, text.left), right: Math.max(icon.right, text.right), top: Math.min(icon.top, text.top), bottom: Math.max(icon.bottom, text.bottom) } : null;
      return {
        name: element.getAttribute("aria-label") || element.title || element.textContent.trim(),
        kind, square, width: box.width, height: box.height, centreY: box.top + box.height / 2,
        radii: [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius].map(parseFloat), background: style.backgroundColor, foreground: style.color,
        keyboardFocus: focused && active.matches(":focus-visible, .focus-visible"),
        outline: { style: style.outlineStyle, width: parseFloat(style.outlineWidth) },
        focus: focused ? { style: style.outlineStyle, width: parseFloat(style.outlineWidth), offset: parseFloat(style.outlineOffset), color: style.outlineColor } : null,
        surround: surround(element), weight: Number(style.fontWeight), shadow: style.boxShadow,
        borders: ["Top", "Right", "Bottom", "Left"].map(side => ({
          color: style[`border${side}Color`], width: parseFloat(style[`border${side}Width`]), style: style[`border${side}Style`],
        })),
        opacity: Number(style.opacity), transition: transition(style),
        svg: icon ? { paints: [...paints], width: icon.width, height: icon.height, offsetX: icon.left + icon.width / 2 - box.left - box.width / 2, offsetY: icon.top + icon.height / 2 - box.top - box.height / 2 } : null,
        group: group ? { offsetX: (group.left + group.right - box.left - box.right) / 2, offsetY: (group.top + group.bottom - box.top - box.bottom) / 2 } : null,
        searchParts: kind === "search" ? {
          icon: before.backgroundColor, shortcutBackground: after.backgroundColor, shortcutForeground: after.color,
          beforeTransition: transition(before), afterTransition: transition(after),
          rendered: { magnifier: rendered(before), shortcut: rendered(after) },
        } : null,
      };
    };
    const probe = document.createElement("span");
    document.querySelector(".md-header").append(probe);
    const tokens = {};
    for (const token of ["header-surface", "header-text", "header-control-text", "header-control-surface", "header-hover", "header-hover-text", "header-pressed", "header-pressed-text"]) {
      probe.style.color = `var(--${token})`; tokens[token] = getComputedStyle(probe).color;
    }
    probe.remove();
    const controls = [...document.querySelectorAll(".md-header .md-header__button:not(.md-logo), .md-search__button, .layout-width-toggle")].filter(visible);
    return {
      scheme: document.body.dataset.mdColorScheme, width: document.documentElement.dataset.layoutWidth,
      rem: parseFloat(getComputedStyle(document.documentElement).fontSize), zoom: parseFloat(getComputedStyle(document.documentElement).zoom) || 1,
      tokens, header: { background: getComputedStyle(document.querySelector(".md-header")).backgroundColor },
      controls: controls.map(metric), pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      visiblePaletteLabels: [...document.querySelectorAll('form[data-md-component="palette"] label')].filter(visible).length,
      revealedHiddenLabels: [...document.querySelectorAll('.md-header label[hidden]')].filter(visible).length,
      hiddenTabStops: [...document.querySelectorAll('.md-header label[tabindex]')].filter(element => !visible(element) && element.tabIndex >= 0).length,
      logos: [...document.querySelectorAll('.md-header .md-logo, .md-header .md-logo img, .md-header .md-logo > svg')].filter(visible).map(element => {
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, borderWidth: [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].reduce((sum, value) => sum + parseFloat(value), 0), boxShadow: style.boxShadow };
      }),
    };
  });
}

const tabNavigationKeys = new WeakMap();
export async function tabTo(page, selector) {
  // WebKit on macOS follows the reader's keyboard-navigation preference.
  // Option+Tab is the native full-control traversal alternative. Do not change
  // OS preferences or inject tabindex into native controls for the test.
  const keys = tabNavigationKeys.has(page) ? [tabNavigationKeys.get(page)] :
    page.context().browser().browserType().name() === "webkit" && process.platform === "darwin" ? ["Tab", "Alt+Tab"] : ["Tab"];
  for (const key of keys) {
    await page.locator(".md-skip").focus();
    for (let index = 0; index < 24; index++) {
      await page.keyboard.press(key);
      if (await page.locator(selector).evaluateAll(elements => elements.includes(document.activeElement))) { tabNavigationKeys.set(page, key); return key; }
    }
  }
  throw new Error(`Keyboard Tab cannot reach ${selector}`);
}
export async function assertFocus(page, selector) {
  assert.ok(await page.locator(selector).evaluate(element => document.activeElement === element), `Keyboard focus required for ${selector}`);
  const snapshot = await measureHeader(page);
  const control = snapshot.controls.find(item => item.focus);
  assert.ok(control?.keyboardFocus, `A visible control must expose keyboard focus for ${selector}`);
  const result = { ...control.focus, surround: control.surround };
  assert.ok(result.style !== "none" && result.width >= 2 && result.offset > 0, `Visible external focus ring required for ${selector}`);
  result.contrast = contrastRatio(result.color, result.surround);
  assert.ok(result.contrast >= 3, `Keyboard focus ring must contrast with its actual surround for ${selector}`);
  assertHeaderSnapshot(snapshot, { scheme: snapshot.scheme, label: "keyboard focus keeps common action colours" });
  return result;
}
export async function inspectHeaderControls(page, { scheme, label = scheme, hover = true, artworkSizes = false } = {}) {
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(0, 200);
  const snapshot = await measureHeader(page);
  const contrast = assertHeaderSnapshot(snapshot, { scheme, label });
  const hovered = [];
  if (hover) for (const control of await page.locator(headerControlSelector).all()) {
    await control.hover();
    // Wait for the input state alone. A wrong hover colour must fail immediately.
    await control.and(page.locator(":hover:not(:active)")).waitFor({ state: "visible", timeout: 2500 });
    const samples = [];
    for (let frame = 0; frame < 3; frame++) {
      const sample = await control.evaluate(element => {
        const style = getComputedStyle(element), before = getComputedStyle(element, "::before"), after = getComputedStyle(element, "::after");
        return { background: style.backgroundColor, foreground: style.color, icon: before.backgroundColor, badge: after.backgroundColor, badgeText: after.color };
      });
      assert.equal(sample.background, snapshot.tokens["header-hover"], `${label}: every action must use its accent hover`);
      assert.equal(sample.foreground, snapshot.tokens["header-hover-text"], `${label}: accent hover foreground must switch with background`);
      assert.ok(contrastRatio(sample.foreground, sample.background) >= 4.5, `${label}: hover contrast`);
      if (await control.evaluate(element => element.classList.contains("md-search__button"))) {
        assert.equal(sample.icon, sample.foreground, `${label}: hovered Search magnifier`);
        assert.equal(sample.badge, sample.background, `${label}: hovered shortcut surface`);
        assert.equal(sample.badgeText, sample.foreground, `${label}: hovered shortcut text`);
      }
      samples.push(sample);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    }
    const hoveredMetrics = assertHeaderSnapshot(await measureHeader(page), { scheme, label: `${label}/hover`, state: "hover" });
    Object.assign(samples.at(-1), hoveredMetrics);
    hovered.push(samples);
  }
  await page.mouse.move(0, 200);
  const resized = [];
  if (artworkSizes) for (const size of [13, 21]) {
    const style = await page.addStyleTag({ content: `.md-header__button:not(.md-logo) > svg { width:${size}px!important; height:${size}px!important; }` });
    try {
      const changed = await measureHeader(page);
      assertHeaderSnapshot(changed, { scheme, label: `${label}/artwork-${size}px` });
      assert.ok(changed.controls.filter(control => control.square).every(control => Math.abs(control.svg.width - size * changed.zoom) <= .5), `${label}: independent SVG size probe must actually change artwork size`);
      resized.push({ size, controls: changed.controls.filter(control => control.square).map(control => control.svg) });
    } finally { await style.evaluate(element => element.remove()); }
  }
  return { snapshot, contrast, hovered, resized };
}


// A press may open Search, change the scheme or save a width preference. Let it
// finish on its own original action. Discard the context before the next action.
export async function inspectPressedActions(page, { scheme, label = scheme, searchDefect = null }) {
  const original = await measureHeader(page);
  const storageState = await page.context().storageState();
  const viewport = page.viewportSize();
  const url = page.url();
  const settings = await page.evaluate(() => ({
    zoom: document.documentElement.style.zoom, fontSize: document.documentElement.style.fontSize,
    colorScheme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  }));
  const results = [];
  for (const [index, expected] of original.controls.entries()) {
    if (searchDefect && expected.kind !== "search") continue;
    const context = await page.context().browser().newContext({ viewport, colorScheme: settings.colorScheme, storageState });
    try {
      const isolated = await context.newPage();
      isolated.setDefaultTimeout(10000);
      const external = [];
      await context.route("**/*", route => {
        const request = route.request().url();
        if (/^https?:/.test(request) && new URL(request).origin !== new URL(url).origin) {
          external.push(request);
          return route.abort();
        }
        return route.continue();
      });
      await isolated.goto(url, { waitUntil: "domcontentloaded" });
      await isolated.waitForFunction(({ scheme, width }) => document.querySelector(".layout-width-toggle") &&
        document.body.dataset.mdColorScheme === scheme && document.documentElement.dataset.layoutWidth === width,
        { scheme, width: original.width });
      await isolated.evaluate(({ zoom, fontSize }) => {
        document.documentElement.style.zoom = zoom;
        document.documentElement.style.fontSize = fontSize;
      }, settings);
      if (searchDefect) await isolated.addStyleTag({ content: searchDefect });
      const action = isolated.locator(headerControlSelector).nth(index);
      await action.hover();
      await action.and(isolated.locator(":hover:not(:active)")).waitFor();
      await isolated.mouse.down();
      try {
        await action.and(isolated.locator(":active")).waitFor();
        const active = await measureHeader(isolated);
        const measured = active.controls[index];
        assert.equal(measured.name, expected.name, `${label}: original action identity`);
        assert.equal(active.zoom, original.zoom, `${label}: original layout zoom`);
        assert.equal(active.rem, original.rem, `${label}: original text sizing`);
        assert.equal(measured.background, active.tokens["header-pressed"], `${label}/${expected.name}: pointer-down surface`);
        assert.equal(measured.foreground, active.tokens["header-pressed-text"], `${label}/${expected.name}: pointer-down foreground`);
        const contrast = assertHeaderSnapshot(active, { scheme, label: `${label}/${expected.name}/pointer-down`, state: "pressed" });
        results.push({ name: expected.name, fill: measured.background, ink: measured.foreground, ...contrast });
      } finally {
        await isolated.mouse.up();
      }
      assert.deepEqual(external, [], `${label}: isolated press stays within the fixture origin`);
    } finally {
      await context.close();
    }
  }
  assert.ok(results.length, `${label}: at least one rendered action was exercised`);
  return results;
}
