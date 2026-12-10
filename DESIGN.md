---
version: "1.0"
name: "Turva"
description: "Agent-readable visual contract for the subject Wiki."
colors:
  primary: "#716C9E"
  accent: "#685700"
  brand: "#DEC55E"
  mastheadText: "#F8F8FC"
  background: "#fbfaf6"
  text: "#23221b"
typography:
  body:
    fontFamily: "system-ui"
    fontSize: "1rem"
    lineHeight: "1.6"
rounded:
  component: ".35rem"
components:
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text}"
  logo-field:
    backgroundColor: "{colors.brand}"
  masthead:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.mastheadText}"
  reading-card-rail:
    backgroundColor: "{colors.primary}"
  governing-question:
    textColor: "{colors.accent}"
---

# Turva wiki design

Use the colours sampled from the Turva organisation icon. The same values appear in the project’s favicon. [Palette source](docs/sources.md#src-011)

| Role | Light | Dark |
|---|---|---|
| Masthead | `#716C9E` purple | `#716C9E` purple |
| Masthead text | `#F8F8FC` | `#F8F8FC` |
| Reading-card border | `#716C9E` purple | `#716C9E` purple |
| Reading-card surface / ink | `#EEEDF5` / `#363148` | `#302D3D` / `#F0EEF9` |
| Governing question, rail and link ink | `#685700` | `#D6BD56` |
| Visited link | `#725F00` | `#E3CA63` |
| Focus | `#5B4C00` | `#EAD16A` |

The appearance adapter converts the mustard seed to OKLCH, adjusts lightness against the reading surfaces and emits light, dark, visited, focus and alpha roles. The renderer and graph share the generated palette. Normal text needs a contrast ratio of at least 4.5 to 1. Interactive boundaries and focus indicators need 3 to 1. The secondary violet defines cards and section dividers. Serif headings and system sans-serif text distinguish titles from closely spaced evidence.

## Reading and navigation

Lead with the governing question and the project’s documented safety position. Use the home page to route readers to the workflow, the people responsible and the limitations on reliance. Each superscript source number links to a single labelled row. The question uses matching text and rail colours with equal insets on every side. The workflow diagram follows the hazard through to a draft PDF. Its adjacent prose supplies a text equivalent. The workflow paragraphs, list and headings share the full article rail in Standard and Wide. Centre the visible drawing on that rail. When the intrinsic SVG is wider than a mobile pane, open the diagram at its midpoint and keep the page within the viewport.

The masthead matches the official purple motif at `#716C9E`. Against it the mustard logo field has 2.82 to 1 contrast and the near-white title has 4.57 to 1. The pale lilac control fill is `#CCC9ED`, with `#1A182A` text and icons. A light outline marks keyboard focus. The masthead palette applies to the header in both themes. The body, governing question, search results and graphs draw from the mustard accent.

When the primary navigation sidebar is visible, the header logo occupies the left rail. The title starts at the article text rail. The sidebar width and article inset define this position in both desktop width settings. Smaller screens keep the native menu and title together. The logo and favicon come from Turva’s published assets. [Asset provenance](LICENSING.md).

## Appearance and controls

Use light appearance and Wide layout for a new desktop reader. Honour saved choices on navigation and reload. The native appearance control remains available on mobile, which hides the width control. Preserve visible focus, keyboard operation, icon and label contrast for both header controls. Keep Mermaid, the 2D graph, the 3D graph and search assets local. Browser checks cover Chromium and WebKit.

The standalone product preview follows the same defaults and reads the reader’s wiki preferences. In Wide layout, align the logo, records and footer on a shared fluid rail with small gutters. Use the wiki canvas, text, panel and control colours in both themes. Keep the risk and status colours from Turva’s components so readers can interpret the records.

The input is `config/wiki-appearance.json`. The generated role values are in `docs/assets/appearance/tokens.json`. The secondary violet styles are in `docs/assets/turva.css`.

## Verify the rendered Turva pages

The rc.20 reference runner measures its visible header title against the article heading and checks the DenchCo image paths. Its sample header fixtures exercise controls across themes, widths and engines. Turva supplies its own logo, favicon and pages, so its reader checks must bind those expectations to local assets and routes. [Reference runner](https://github.com/denchco/knowledge-base-wiki-standard/blob/5bb12f777719eb83a865833801516c46321908ff/scripts/runtime-browser-contract.playwright.js#L816-L894)

On the home and evidence-workflow pages, verify that the visible title aligns with the article to within one CSS pixel when desktop navigation is shown. Fetch the actual header and favicon URLs and compare their bytes with the recorded upstream assets. On the workflow page, compare the midpoint of the rendered SVG, the visible nodes and the painted drawing with the midpoint of the article. A deliberately displaced drawing must fail. Keep these measurements in the reader browser report for both Chromium and WebKit.
