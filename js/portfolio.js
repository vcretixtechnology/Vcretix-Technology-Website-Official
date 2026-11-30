const filterBar = document.querySelector(".filters");
filterBar.hidden = false;
const projects = [...document.querySelectorAll(".case")];
filterBar.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  for (const item of filterBar.querySelectorAll("button"))
    item.setAttribute("aria-pressed", String(item === button));
  let count = 0;
  for (const project of projects) {
    project.hidden = ![
      "All projects",
      project.dataset.category,
      ...JSON.parse(project.dataset.filters || "[]"),
      project.dataset.type,
    ].includes(button.dataset.filter);
    if (!project.hidden) count++;
  }
  document.querySelector("#filter-count").textContent =
    count + " " + (count === 1 ? "project" : "projects") + " shown.";
});
const viewer = document.querySelector(".viewer");
let opener;
for (const project of projects) {
  const tools = project.querySelector(".preview-tools");
  if (!tools) continue;
  tools.hidden = false;
  const expand = tools.querySelector(".expand");
  expand.hidden = typeof viewer.showModal !== "function";
  const panes=[...project.querySelectorAll("[data-pane]")];
  let view = panes.length ? "0" : "desktop";
  tools.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.view) {
      view = button.dataset.view;
      for (const item of tools.querySelectorAll("[data-view]"))
        item.setAttribute("aria-pressed", String(item === button));
      if(panes.length){for(const pane of panes)pane.hidden=pane.dataset.pane!==view;}else {project.querySelector(".deskshot").hidden = view !== "desktop";
      project.querySelector(".phoneshot").hidden = view !== "mobile";}
    } else if (button === expand) {
      opener = button;
      const name = project.querySelector("h2").textContent;
      const active=panes.find(p=>p.dataset.pane===view),label=active?.dataset.label || view;
      viewer.querySelector("h2").textContent = name + " · " + label.toLowerCase() + " preview";
      const img = viewer.querySelector("img");
      img.alt = name + " website, full-resolution " + label.toLowerCase() + " screenshot";
      img.src = active?.dataset.full || expand.dataset[view];
      viewer.classList.toggle("mobile", ["mobile","app"].includes(active?.dataset.role || view));
      viewer.showModal();
      document.body.classList.add("locked");
      viewer.querySelector("button").focus();
    }
  });
}
viewer.querySelector("button").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", (event) => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener("close", () => {
  document.body.classList.remove("locked");
  viewer.querySelector("img").removeAttribute("src");
  opener?.focus({ preventScroll: true });
});
