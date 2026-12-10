(() => {
  const root = document.querySelector("[data-evidence-demo]");
  if (!root) return;

  const panels = Array.from(root.querySelectorAll("[data-demo-panel]"));
  const steps = root.querySelectorAll("[data-demo-step]");
  const selector = root.querySelector("[data-demo-selector]");
  const options = selector.querySelectorAll('input[name="source-version"]');
  const result = root.querySelector("[data-demo-result]");
  const sources = root.querySelectorAll("[data-demo-source]");

  function compare(version) {
    for (const source of sources) source.hidden = source.dataset.demoSource !== version;
    result.textContent = version === "1"
      ? "Match. Both records show the planned test and a pending result."
      : "Evidence added after issue. Version 2 includes the rehearsal note. Draft D-01 still cites the plan in version 1.";
  }

  function showStep(moveFocus = false) {
    const panel = panels.find(item => "#" + item.id === location.hash) ?? panels[0];
    for (const item of panels) item.hidden = item !== panel;
    for (const step of steps) {
      if (step.hash === "#" + panel.id) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    }
    if (moveFocus) panel.querySelector("h2").focus({ preventScroll: true });
  }

  root.addEventListener("click", event => {
    const link = event.target.closest("a[href^='#']");
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const panel = panels.find(item => "#" + item.id === link.hash);
    if (!panel) return;
    // Reveal the destination before the native fragment navigation scrolls to it.
    panel.hidden = false;
    if (link.hasAttribute("data-demo-restart")) {
      options[0].checked = true;
      compare("1");
    }
    if (link.hash === location.hash) showStep(true);
  });

  selector.addEventListener("change", event => {
    if (event.target.matches('input[name="source-version"]')) compare(event.target.value);
  });
  window.addEventListener("hashchange", () => showStep(true));

  options[0].checked = true;
  compare("1");
  selector.hidden = false;
  result.hidden = false;
  showStep();
})();
