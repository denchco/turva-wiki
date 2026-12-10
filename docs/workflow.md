---
type: Guide
title: Follow a safety file
description: Trace a fictional hazard through assessment, mitigation, version history and draft export.
status: draft
---

# Follow a safety file { .turva-workflow-title }

A Clinical Safety Management File (CSMF) collects the evidence for one system in its setting. Turva stores each file as a Git repository. The web application handles the commits when an authorised user saves a change. [SRC-003](sources.md#src-003) [SRC-006](sources.md#src-006)

## From hazard to draft

```mermaid
flowchart TB
  accTitle: How a hazard reaches a draft safety file
  accDescr: A hazard has a risk assessment and links to mitigation evidence. A saved version of the file supplies the draft PDF.
  H["Hazard"] --> A["Risk assessment"]
  H --> M["Mitigation evidence"]
  A --> V["Saved version"]
  M --> V
  V --> P["Draft PDF"]
```

A hazard records what could go wrong and the harm that could follow. The CSO supplies severity, likelihood and justification. Turva derives a risk level for the initial assessment and another for residual risk. A linked mitigation describes the control and its evidence. Recording that a control was implemented leaves the assessment in the CSO’s hands. [SRC-004](sources.md#src-004) [SRC-009](sources.md#src-009)

To try the review in your browser, open the wiki’s [handover evidence demo](demo.md). Compare a draft with two versions of its source record. The exercise uses fictional referrals and resets when you reload.

## Worked example · BP@Home

The project supplies a fictional remote blood pressure monitoring deployment with six hazards and seven mitigations. Its [local demo walkthrough](https://github.com/turva-uk/turva/blob/a314727316de8b1452cde85a9658c6b1a43b0e0c/demo/README.md) describes setup and sign-in. Use its fictional records for this exercise. [SRC-009](sources.md#src-009)

1. In **Safety files**, open **BP@Home remote blood pressure monitoring**. Find `HAZ-001`. In the fictional deployment, a weekly review could delay action on a flagged reading.
2. Compare the initial and residual assessments. The example keeps severity at 4 and reduces likelihood from 3 to 1. Follow `MIT-001` (automatic flagging) and `MIT-002` (a daily report) to inspect the recorded basis for that judgement. [SRC-009](sources.md#src-009)
3. Inspect the hazard’s history. Look for the author and time of a saved change. Browsing the log leaves the recorded version intact.
4. Download the draft safety file. Its cover identifies the Git commit used for the export. That identifier ties the PDF to the evidence as it stood at one point in time. [SRC-007](sources.md#src-007) [SRC-009](sources.md#src-009)

The export includes four specified documents plus the recorded hazard narratives and mitigation evidence. Attachments appear as references. Every page carries a draft mark. A reviewer still has to assess whether the evidence supports the safety argument. [SRC-007](sources.md#src-007)

## Where supplier evidence fits

DCB0129 concerns the manufacturer’s risk management. DCB0160 concerns the organisation deploying and using the system. A supplier may identify a hazard that matters differently in a local service. The deploying team must consider that setting and document its judgement. [SRC-005](sources.md#src-005) [SRC-008](sources.md#src-008)

Turva’s funded plan starts with the supplier’s DCB0129 safety case and aims to produce the federation’s DCB0160 file. The plan includes extracting candidate hazards from Word or PDF and guiding the operator through local review. The snapshot distinguishes those planned steps from the demonstrated manual workflow above. [SRC-004](sources.md#src-004) [SRC-005](sources.md#src-005)

Read the [safety position](safety.md) for the review gaps that affect reliance on the result.
