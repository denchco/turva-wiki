// Fictional training data for the standalone preview. SPDX-License-Identifier: AGPL-3.0-only
import type { Hazard, Mitigation } from "@/api/types";

const exampleAssessment = {
  severity: 3, likelihood: 2, risk_level: 3, risk_label: "Undesirable",
};

export const hazard: Hazard = {
  id: "HAZ-001",
  title: "Outstanding referral missing at handover",
  cause: "The handover list only includes referrals opened during the current shift.",
  effect: "An open referral from the previous shift disappears from the incoming team's list.",
  harm: "Follow-up could be delayed.",
  status: "open", owner: "handover@example.invalid",
  created: "2026-02-12", updated: "2026-02-13",
  initial: exampleAssessment, residual: exampleAssessment, requires_elimination: false,
  justification: "The example keeps the original assessment while the team reviews the proposed change.",
  mitigations: ["MIT-001"], body: "",
};

export const mitigation: Mitigation = {
  id: "MIT-001",
  title: "Carry open referrals forward",
  status: "proposed", control_type: "technical", owner: "handover@example.invalid",
  created: "2026-02-12", updated: "2026-02-13",
  evidence: "Test plan E-01: Carry three fictional open referrals into the next shift. The rehearsal result is pending.",
  hazards: [hazard.id], body: "",
};
