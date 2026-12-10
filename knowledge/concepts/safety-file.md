---
type: Evidence record
title: "Clinical Safety Management File"
description: "Where Turva keeps a deployment’s safety evidence."
resource: ../../docs/workflow.md
status: draft
sources:
  - id: SRC-003
    title: Project README
    resource: https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/README.md
  - id: SRC-006
    title: Technical overview
    resource: https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/docs/docs/technical-overview.md
---

# Clinical Safety Management File

A Clinical Safety Management File holds a system's safety evidence in its deployment context. Turva gives each file its own Git repository. Staff edit the evidence through the application. Git records who changed the file and when. [^SRC-003]

PostgreSQL stores the repository index alongside users, access records and sessions. Git can reconstruct the index. Recovery of users and permissions also needs the database. [^SRC-006]

The file contains [hazards and mitigation evidence](risk-and-mitigation.md) and supplies the version used for a [controlled draft export](controlled-export.md).

[^SRC-003]: [Project README](https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/README.md).
[^SRC-006]: [Technical overview](https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/docs/docs/technical-overview.md).
