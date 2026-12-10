// Standalone adaptation of the Turva frontend. SPDX-License-Identifier: AGPL-3.0-only
import "@mantine/core/styles.css";
import "@/styles/typography.css";
import "@/styles/touch-targets.css";
import "@/styles/disabled-controls.css";
import "@/styles/dark-overrides.css";
import "@/styles/global.css";
import "./preview.css";

import { Button, Group, MantineProvider, Textarea } from "@mantine/core";
import type { MantineColorSchemeManager } from "@mantine/core";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import HazardDetail from "@/components/safety/HazardDetail";
import HazardTable from "@/components/safety/HazardTable";
import MitigationDetail from "@/components/safety/MitigationDetail";
import { cssVariablesResolver, theme } from "@/theme";
import { hazard, mitigation } from "./fixture";

type Screen = "hazards" | "HAZ-001" | "MIT-001";

function currentScreen(): Screen {
  const fragment = location.hash.slice(1);
  return fragment === "HAZ-001" || fragment === "MIT-001" ? fragment : "hazards";
}

function subscribeToRoute(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

const colourScheme: MantineColorSchemeManager = {
  get: (fallback) => fallback, set() {}, subscribe() {}, unsubscribe() {}, clear() {},
};

function MitigationScreen({ note, onApply }: { note: string; onApply: (note: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note);
  const [message, setMessage] = useState("");
  const editButton = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (editing) editor.current?.focus();
    else if (restoreFocus.current) editButton.current?.focus();
  }, [editing]);

  function finish(applied: boolean) {
    if (applied) onApply(draft);
    setMessage(applied ? "Evidence note updated in this tab." : "Edit cancelled.");
    restoreFocus.current = true;
    setEditing(false);
  }

  return <>
    {editing ?
      <form className="preview-editor" onSubmit={(event) => { event.preventDefault(); finish(true); }}>
        <Textarea ref={editor} label="Evidence note" description="Use fictional details. Refresh the page to restore the original note."
          rows={4} value={draft} onChange={event => setDraft(event.currentTarget.value)} />
        <Group mt="sm">
          <Button type="submit">Apply to preview</Button>
          <Button variant="default" type="button" onClick={() => finish(false)}>Cancel</Button>
        </Group>
      </form> :
      <Button ref={editButton} variant="default" onClick={() => {
        setDraft(note); setMessage(""); setEditing(true);
      }}>Edit evidence note</Button>}
    <p role="status" className="preview-message">{message}</p>
    <div data-component="MitigationDetail">
      <MitigationDetail mitigation={{ ...mitigation, evidence: note }} hazards={[hazard]}
        showTitle={false} onSelectHazard={() => { location.hash = hazard.id; }} />
    </div>
  </>;
}

function Preview() {
  const route = useSyncExternalStore(subscribeToRoute, currentScreen);
  const [note, setNote] = useState(mitigation.evidence);
  const [generation, setGeneration] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousRoute = useRef(route);
  const title = route === "hazards" ? "Handover hazard log" :
    route === "HAZ-001" ? hazard.id + " · " + hazard.title : mitigation.id + " · " + mitigation.title;

  useEffect(() => {
    document.title = title + " · Turva product preview";
    if (previousRoute.current !== route) {
      window.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
      previousRoute.current = route;
    }
  }, [route, title]);

  function reset() {
    setNote(mitigation.evidence);
    setGeneration(value => value + 1);
    location.hash = "hazards";
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }

  return <>
    <div className="preview-toolbar">
      <nav aria-label="Handover file">
        <span>Fictional handover file</span>
        {route !== "hazards" && <a href="#hazards">Hazard log</a>}
        {route === "MIT-001" && <a href="#HAZ-001">HAZ-001</a>}
      </nav>
      <button type="button" className="preview-reset" onClick={reset}>Reset demo</button>
    </div>
    <h1 ref={heading} tabIndex={-1}>{title}</h1>
    {route === "hazards" && <>
      <p className="preview-intro">Open HAZ-001 and follow its linked mitigation to edit the evidence note. This preview uses Turva’s components with fictional records. Changes last until you reset or reload the page.</p>
      <div data-component="HazardTable" key={generation}>
        <HazardTable label="Handover hazards" hazards={[hazard]} onSelect={() => { location.hash = hazard.id; }} />
      </div>
    </>}
    {route === "HAZ-001" && <div data-component="HazardDetail">
      <HazardDetail hazard={hazard} mitigations={[mitigation]} showTitle={false}
        onSelectMitigation={() => { location.hash = mitigation.id; }} />
    </div>}
    {route === "MIT-001" && <MitigationScreen key={generation} note={note} onApply={setNote} />}
  </>;
}

// A skip link moves focus without replacing the record's fragment.
document.querySelector<HTMLAnchorElement>(".skip-link")?.addEventListener("click", (event) => {
  event.preventDefault();
  document.getElementById("preview-main")?.focus();
});

const app = createRoot(document.getElementById("preview-root")!);
const wikiMount = location.pathname.endsWith("/assets/turva-app/app.html");
const paletteKey = new URL("../../", location.href).pathname + ".__palette";
const widthKey = "denchco-kb-wiki-layout-width";

function applyWikiAppearance() {
  let scheme: "light" | "dark" = "light";
  let width = "wide";
  if (wikiMount) {
    try {
      if (localStorage.getItem(widthKey) === "standard") width = "standard";
      const palette = JSON.parse(localStorage.getItem(paletteKey) ?? "null");
      if (palette?.color?.scheme === "slate") scheme = "dark";
    } catch {
      // A standalone download or a browser with restricted storage can use the defaults.
    }
  }
  document.documentElement.dataset.layoutWidth = width;
  document.documentElement.dataset.mantineColorScheme = scheme;
  app.render(
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme={scheme} forceColorScheme={scheme} colorSchemeManager={colourScheme}>
      <MemoryRouter><Preview /></MemoryRouter>
    </MantineProvider>,
  );
}

applyWikiAppearance();
window.addEventListener("storage", event => {
  if (event.key === paletteKey || event.key === widthKey || event.key === null) applyWikiAppearance();
});
window.addEventListener("pageshow", event => {
  if (event.persisted) applyWikiAppearance();
});
