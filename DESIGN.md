---
version: "1.0"
name: "Turva"
description: "Agent-readable visual contract for the subject Wiki."
colors:
  primary: "#716C9E"
  accent: "#685700"
  brand: "#DEC55E"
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
  masthead:
    backgroundColor: "{colors.brand}"
  reading-card-rail:
    backgroundColor: "{colors.primary}"
  governing-question:
    textColor: "{colors.accent}"
---

# Turva wiki design

Use the colours sampled from the Turva organisation icon. The same values appear in the project’s favicon. [Palette source](docs/sources.md#src-011)

| Role | Light | Dark |
|---|---|---|
| Masthead | `#DEC55E` mustard | `#DEC55E` mustard |
| Masthead text | `#181610` | `#181610` |
| Reading-card border | `#716C9E` purple | `#716C9E` purple |
| Reading-card surface / ink | `#EEEDF5` / `#363148` | `#302D3D` / `#F0EEF9` |
| Governing question, rail and link ink | `#685700` | `#D6BD56` |
| Visited link | `#725F00` | `#E3CA63` |
| Focus | `#5B4C00` | `#EAD16A` |

The appearance adapter converts the mustard seed to OKLCH, adjusts lightness against the reading surfaces and emits light, dark, visited, focus and alpha roles. The renderer and graph share the generated palette. Normal text needs a contrast ratio of at least 4.5 to 1. Interactive boundaries and focus indicators need 3 to 1. The secondary violet defines cards and section dividers. Serif headings and system sans-serif text distinguish titles from closely spaced evidence.

## Reading and navigation

Lead with the governing question and the project’s documented safety position. Use the home page to route readers to the workflow, the people responsible and the limitations on reliance. Each superscript source number links to a single labelled row. The question uses matching text and rail colours with equal insets on every side. The workflow diagram follows the hazard through to a draft PDF. Its adjacent prose supplies a text equivalent.

## Appearance and controls

Use light appearance and Wide layout for a new desktop reader. Honour saved choices on navigation and reload. The native appearance control remains available on mobile, which hides the width control. Preserve visible focus, keyboard operation, icon and label contrast for both header controls. Keep Mermaid, the 2D graph, the 3D graph and search assets local. Browser checks cover Chromium and WebKit.

The input is `config/wiki-appearance.json`. The generated role values are in `docs/assets/appearance/tokens.json`. The secondary violet styles are in `docs/assets/turva.css`.
