---
type: Interactive example
title: Trace a handover hazard
description: Follow a fictional referral from a hazard report to the evidence cited in a draft.
status: draft
---

# Trace a handover hazard

A handover list leaves out an outstanding referral. Follow the hazard to its control, then check which evidence a reviewer could see when the draft was issued.

[Open the working hazard log](assets/turva-app/app.html) to try Turva’s hazard and mitigation screens. Follow HAZ-001 to its linked control and edit the evidence note. The preview keeps your change in this tab until you reload.

The guided exercise below uses the same fictional handover to show which evidence an issued draft contains. The [workflow guide](workflow.md) describes the Turva project’s separate BP@Home example.

<div class="evidence-demo" data-evidence-demo>
  <nav class="evidence-demo__steps" aria-label="Evidence trail">
    <a data-demo-step href="#hazard-record">Hazard</a>
    <a data-demo-step href="#mitigation-record">Mitigation and evidence</a>
    <a data-demo-step href="#draft-comparison">Draft comparison</a>
  </nav>
  <section class="evidence-demo__panel" data-demo-panel id="hazard-record" aria-labelledby="demo-hazard-heading">
    <p class="evidence-demo__record-id">Hazard HAZ-001</p>
    <h2 id="demo-hazard-heading" tabindex="-1">An outstanding referral drops off the list</h2>
    <dl class="evidence-demo__fields">
      <dt>Cause</dt><dd>The shift filter includes referrals created during the current shift. It skips older referrals that are still open.</dd>
      <dt>Possible harm</dt><dd>The incoming team could miss a referral that still needs action, delaying follow-up.</dd>
      <dt>Linked mitigation</dt><dd><a href="#mitigation-record">MIT-001 · Carry open referrals forward</a></dd>
    </dl>
  </section>
  <section class="evidence-demo__panel" data-demo-panel id="mitigation-record" aria-labelledby="demo-mitigation-heading">
    <p class="evidence-demo__record-id">Mitigation MIT-001 · linked to <a href="#hazard-record">HAZ-001</a></p>
    <h2 id="demo-mitigation-heading" tabindex="-1">Carry open referrals forward</h2>
    <p>The proposed change keeps an open referral on the next shift’s list until someone records an outcome. The fictional file holds two versions of its evidence.</p>
    <ol class="evidence-demo__records">
      <li><strong>Version 1 · Test plan E-01</strong><p>The tester plans to carry three synthetic referrals across a shift change. The result is pending.</p></li>
      <li><strong>Version 2 · Rehearsal note E-02</strong><p>The tester records that all three referrals appeared on the next list. A reviewer still needs to assess the result.</p></li>
    </ol>
    <p><a class="evidence-demo__action" href="#draft-comparison">Compare the draft with the source</a></p>
  </section>
  <section class="evidence-demo__panel" data-demo-panel id="draft-comparison" aria-labelledby="demo-draft-heading">
    <p class="evidence-demo__record-id">Draft D-01 · refers to <a href="#mitigation-record">MIT-001</a></p>
    <h2 id="demo-draft-heading" tabindex="-1">Which evidence does the draft cite?</h2>
    <p>Draft D-01 cites version 1 of the file. The rehearsal result was added after the draft was issued.</p>
    <fieldset class="evidence-demo__selector" data-demo-selector hidden>
      <legend>Compare the draft with</legend>
      <label><input type="radio" name="source-version" value="1" checked> Version 1 · cited source</label>
      <label><input type="radio" name="source-version" value="2"> Version 2 · later source</label>
    </fieldset>
    <div class="evidence-demo__compare">
      <div class="evidence-demo__snapshot">
        <h3>Issued draft D-01</h3>
        <dl><dt>Source version</dt><dd>Version 1</dd><dt>Evidence cited</dt><dd>E-01 · Test plan</dd><dt>Test result</dt><dd>Pending</dd></dl>
      </div>
      <div class="evidence-demo__snapshot" data-demo-source="1">
        <h3>Source version 1</h3>
        <dl><dt>Mitigation</dt><dd>MIT-001 · Carry open referrals forward</dd><dt>Evidence on file</dt><dd>E-01 · Test plan</dd><dt>Test result</dt><dd>Pending</dd></dl>
      </div>
      <div class="evidence-demo__snapshot" data-demo-source="2">
        <h3>Source version 2</h3>
        <dl><dt>Mitigation</dt><dd>MIT-001 · Carry open referrals forward</dd><dt>Evidence on file</dt><dd>E-01 · Test plan and E-02 · Rehearsal note</dd><dt>Test result</dt><dd>Three referrals carried forward. Review pending.</dd></dl>
      </div>
    </div>
    <p class="evidence-demo__result" role="status" data-demo-result hidden></p>
    <p><a href="#hazard-record" data-demo-restart>Start again at the hazard</a></p>
  </section>
</div>
