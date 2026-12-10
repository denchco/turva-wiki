---
type: Evidence Matrix
title: Evidence matrix
description: Trace the wiki’s claims to project records, public standards and dated observations.
status: draft
---

# Evidence matrix

“Documented” means a primary source makes the claim. “Demonstrated upstream” means the project describes an implementation and a repeatable exercise or test. “Observed” records a direct check made for this wiki.

| Claim | Support | State | Limitation |
|---|---|---|---|
| The Turva team governs the project. OHTF is its delivery partner. | [SRC-001](sources.md#src-001) [SRC-002](sources.md#src-002) | Documented | The partner page describes delivery work in progress for a GP federation. |
| Clinical Safety Officers and their teams use Turva’s web interface to assemble a versioned safety file. | [SRC-001](sources.md#src-001) [SRC-003](sources.md#src-003) [SRC-009](sources.md#src-009) | Documented | The demonstrated use case is fictional. Real-world reliance exceeds the project’s current safety position. |
| Each file’s Git repository holds its safety evidence. PostgreSQL holds the index and operational records. | [SRC-003](sources.md#src-003) [SRC-006](sources.md#src-006) | Documented | Only the database’s index can be reconstructed from Git. |
| Initial and residual risk derive from severity and likelihood. Recorded mitigations can link to hazards. | [SRC-004](sources.md#src-004) [SRC-009](sources.md#src-009) | Demonstrated upstream | These records cannot establish that an organisation’s criteria or a mitigation’s effectiveness have been clinically accepted. |
| A draft PDF can cite the committed version used and include hazard and mitigation evidence. | [SRC-007](sources.md#src-007) [SRC-009](sources.md#src-009) | Demonstrated upstream | The documented test covers the fictional file and controlled text export. Attachments remain references. |
| The funded workflow takes the supplier’s DCB0129 case as input to the federation’s DCB0160 case. | [SRC-005](sources.md#src-005) [SRC-008](sources.md#src-008) | Planned scope | Supplier hazard extraction and operator guidance remain planned in the reviewed records. |
| Clinical safety ownership, draft hazard acceptance and the formal medical-device assessment remain open. | [SRC-001](sources.md#src-001) [SRC-004](sources.md#src-004) | Documented | The maintainers describe Turva as pre-release. The technical owner named in the safety record holds a different role. |
| The main application uses AGPL-3.0 for code and CC BY-SA 4.0 for written documentation. | [SRC-003](sources.md#src-003) | Documented | Related repositories publish their own terms. |
| The DCB0129 Markdown template and the Turva application are separate resources. | [SRC-002](sources.md#src-002) [SRC-003](sources.md#src-003) [SRC-010](sources.md#src-010) | Documented | Availability of a template does not establish that the application produces a complete manufacturer safety case. |
| The organisation icon contains the wiki’s mustard and purple colours. | [SRC-011](sources.md#src-011) | Observed | These values describe the sampled artwork. |
| The main domain showed Cloudflare Error 1000 while GitHub Pages served the documentation. | [SRC-012](sources.md#src-012) [SRC-013](sources.md#src-013) | Observed | Checked on 10 December 2026. The responses do not predict future availability. |
| The archived landing page described the clinical safety project and announced forthcoming public access. | [SRC-014](sources.md#src-014) [SRC-015](sources.md#src-015) [SRC-016](sources.md#src-016) | Historical observation | The March 2026 home capture preserves the landing-page script. Later captures of named paths returned the same HTML shell. Their names cannot establish that a hazard log or safety case was published. |
