---
type: Project status
title: Wiki status
description: Research scope and conditions for revisiting Turva’s release evidence.
status: draft
---

# Wiki status

This wiki covers the documented safety workflow, who owns Turva and what the project says about its readiness. Its source review dates to 10 December 2026. The [research log](../log.md) records how the material was selected. The wiki’s [interactive demo](../demo.md) uses an original fictional handover to explain how source versions affect a draft.

## Verification follow-up

The pinned wiki toolchain includes `filelock 4.2.1` through its development dependency on `pip-audit`. On 10 December 2026 the Python audit reported 30 advisories for that package. The npm audit reported zero vulnerabilities. These checks cover this wiki’s dependencies.

When a verified Standard release supplies a corrected lock, compare it with the current pin. A further development pass can apply an authorised migration and rerun both audits and the complete verification suite.

## Parked subject work

| Question | Blocked by | Reopen when | Last checked |
|---|---|---|---|
| Has the release position changed? | The published safety file records open clinical ownership and review. | The maintainers update the named owner, hazard acceptance or formal assessment. | 2026-12-10 |
| Can the federation import supplier evidence through the planned interface? | The scope and demonstration have different coverage. | The project publishes a demonstration or acceptance record for supplier import. | 2026-12-10 |

The [validation queue](../validation.md) gives the source and completion condition for each open question.
