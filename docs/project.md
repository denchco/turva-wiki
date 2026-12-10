---
type: Project
title: The Turva project
description: Who owns Turva, who it serves and where to find its software and documentation.
status: draft
---

# The Turva project

Turva is an open-source clinical safety evidence platform for Clinical Safety Officers and their development and deployment colleagues. Auditors can use the recorded history to review how a decision was reached. The Turva team owns and governs the project. The Open Health Technology Foundation (OHTF) works with the team on delivery. [SRC-001](sources.md#src-001) [SRC-003](sources.md#src-003)

## People and delivery

OHTF lists Dr Mark Bailey, Dr Marcus Baw, Nadia Kuftinoff Baw and Dr Grant Vallance as the core team. Turva names Marcus Baw as technical owner. Appointment of a clinical safety owner for the platform remains open. [SRC-001](sources.md#src-001) [SRC-004](sources.md#src-004)

OHTF describes work with an NHS GP federation that will run Turva on its own infrastructure. The funded scope names MBPCC Federation and focuses on the federation’s deployment safety file. That account describes work in progress. The [safety position](safety.md) records the current limits on use. [SRC-001](sources.md#src-001) [SRC-005](sources.md#src-005)

## How the application fits together

The React interface calls a Django REST Framework API. Git holds the Markdown and structured clinical evidence for each safety file. PostgreSQL holds accounts, sessions and access records, as well as an index of the safety files. The index can be rebuilt from Git. Restoring accounts and access records requires a database backup as well. Docker Compose runs the local stack. [SRC-006](sources.md#src-006)

## Find the right project resource

| Reader task | Resource |
|---|---|
| Read the introduction or run Turva locally | [Turva documentation](https://turva-uk.github.io/turva/) and the [fictional demo](https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/demo/README.md) |
| Inspect the application or report a problem | [Application repository](https://github.com/turva-uk/turva) and its [issue tracker](https://github.com/turva-uk/turva/issues) |
| Start from a Markdown template for DCB0129 | [Clinical Safety Management File template](https://github.com/turva-uk/dcb0129-template) |
| Locate related tools, including the generated Storybook | [Turva GitHub organisation](https://github.com/turva-uk) |
| Ask about delivery or support | [OHTF project page](https://openhealthtechnology.org/projects/turva/) |

The application README assigns AGPL-3.0 to the code and CC BY-SA 4.0 to written documentation. Consult each repository’s own licence when reusing related material. [SRC-002](sources.md#src-002) [SRC-003](sources.md#src-003) [SRC-010](sources.md#src-010)

On 10 December 2026, `turva.org` returned Cloudflare Error 1000. The project documentation on GitHub Pages was reachable the same day. [SRC-012](sources.md#src-012) [SRC-013](sources.md#src-013)

## Archived homepage

The [latest archived homepage](https://web.archive.org/web/20260324130019/https://turva.org/) was captured on **24 March 2026 at 13:00:19 UTC**. It described Turva as a clinical safety compliance platform and said public access was coming soon. Its GitHub button pointed to `digital-clinical-safety-alliance/turva`, which now redirects to the Turva team’s repository. The page text is preserved in the archived JavaScript. [SRC-014](sources.md#src-014)

The [28 November 2025 homepage](https://web.archive.org/web/20251128142813/https://turva.org/) used the same page script as the March capture. The August 2025 captures used an earlier script with a shorter “Coming soon!” notice. These messages document what visitors were told at the time. [SRC-015](sources.md#src-015)

The archive also lists ten paths dated **26 March 2026 at 10:39:31 UTC**, including `/hazard-log/` and `/clinical-safety-case-report/`. Each served the same HTML as the homepage. The application routed those paths to its missing-page screen, so their names provide no evidence of a published hazard log or safety case. [SRC-016](sources.md#src-016)
