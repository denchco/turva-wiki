---
type: Output
title: "Controlled draft PDF"
description: "What a reviewer can infer from an exported safety file."
resource: ../../docs/workflow.md
status: draft
sources:
  - id: SRC-007
    title: Controlled PDF decision
    resource: https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/specifications/adr/0005-controlled-pdf-exports.md
---

# Controlled draft PDF

The export takes its content from a named Git revision. It assembles four specified source documents with hazard and mitigation appendices. The PDF identifies the revision, carries draft markings and references attachments. This gives a reviewer a way to match the document to the evidence available at export. [^SRC-007]

The [safety file](safety-file.md) can change after export. The project's [release readiness](release-readiness.md) determines how the maintainers say the software can be used.

[^SRC-007]: [Controlled PDF decision](https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/specifications/adr/0005-controlled-pdf-exports.md).
