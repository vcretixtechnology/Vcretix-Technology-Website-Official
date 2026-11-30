import {openEnquiries} from "./enquiries.js";
import {
  $,
  esc,
  pretty,
  icon,
  photo,
  option,
  button,
  statusBadge,
  typeLabel,
  types,
  mediaName,
  field,
  checkbox,
  section,
  lines,
  notification,
  confirmAction,
  previewHtml,
  imagePreview,
} from "./ui.js";
import { editRecord, editMedia, openUpload } from "./editors.js";
const sections = {
  enquiries: "Enquiries",
  overview: "Overview",
  projects: "Portfolio",
  categories: "Categories",
  featured: "Featured projects",
  services: "Services",
  content: "Website content",
  media: "Media library",
  settings: "Website settings",
  account: "Account",
};
const headings = {
  enquiries: "Website enquiries.",
  overview: "Studio overview.",
  projects: "Portfolio projects.",
  categories: "Project categories.",
  featured: "Homepage features.",
  services: "Studio services.",
  content: "Website content.",
  media: "Media library.",
  settings: "Website settings.",
  account: "Your account.",
};
const groups = [
  ["Workspace", ["overview", "projects", "categories", "featured", "services"]],
  ["Website", ["content", "media", "enquiries", "settings"]],
  ["Account", ["account"]],
];
const singular = {
  projects: "project",
  categories: "category",
  services: "service",
};
let state = null,
  active = "overview",
  dirty = false,
  proposal = [],
  filters = {},
  mutation = false,
  dragged = "";
const getState = () => state;
const editor = $("editor");
const api = async (path, init = {}) => {
  const result = await fetch(path, { cache: "no-store", ...init });
  if (result.status === 401 && path !== "/api/auth/account") {
    location.replace("login.html");
    throw Error("Your session has expired. Sign in again.");
  }
  const data = await result.json().catch(() => ({}));
  if (!result.ok) {
    const e = Error(
      data.message ||
        data.error ||
        "The server could not complete this request.",
    );
    e.status = result.status;
    throw e;
  }
  return data;
};
async function refresh() {
  const next = await api("/api/admin/state");
  state = next;
  $("account-name").textContent =
    state.account?.name || state.account?.email || "Administrator";
  $("initial").textContent = (
    $("account-name").textContent[0] || "V"
  ).toUpperCase();
}
function mutationHeaders() {
  return {
    "X-CSRF-Token": String(state.csrf),
    "If-Match": String(state.revision),
  };
}
async function change(path, method, values, opts = {}) {
  if (mutation) throw Error("Another change is being saved. Please wait.");
  mutation = true;
  try {
    let data;
    if (opts.file) {
      data = await new Promise((resolve, reject) => {
        const req = new XMLHttpRequest();
        req.open(method, path);
        Object.entries(mutationHeaders()).forEach(([k, v]) =>
          req.setRequestHeader(k, v),
        );
        req.setRequestHeader(
          "Content-Type",
          opts.file.type || "application/octet-stream",
        );
        req.upload.onprogress = (e) => {
          if (e.lengthComputable) opts.progress?.(e.loaded / e.total);
        };
        req.onload = () => {
          let reply = {};
          try {
            reply = JSON.parse(req.responseText);
          } catch {
            /* The host may return an empty response. */
          }
          if (req.status === 401) {
            location.replace("login.html");
            reject(Error("Please sign in again."));
          } else if (req.status >= 200 && req.status < 300) resolve(reply);
          else {
            const e = Error(reply.message || "Upload could not be completed.");
            e.status = req.status;
            reject(e);
          }
        };
        req.onerror = () =>
          reject(Error("The upload connection was interrupted."));
        req.send(opts.file);
      });
    } else
      data = await api(path, {
        method,
        headers: { ...mutationHeaders(), "Content-Type": "application/json" },
        ...(values === undefined ? {} : { body: JSON.stringify(values) }),
      });
    if(data.signInAgain){dirty=false;location.replace("login.html");return data;}
    if (!opts.preview && !opts.noRefresh) await refresh();
    return data;
  } catch (error) {
    if ([409, 412, 428].includes(error.status)) {
      await refresh();
      if (
        error.status === 412 ||
        /revision|changed|refresh/i.test(error.message)
      ) {
        $("editor").close();
        dirty = false;
        resetView();
        notification(
          "Another administrator saved changes. The latest version is shown. Reopen the record to edit it.",
          true,
        );
      }
    }
    throw error;
  } finally {
    mutation = false;
  }
}
function setDirty(value = true) {
  dirty = value;
}
const actions = {
  getState,
  change,
  setDirty,
  render: () => resetView(),
  notify: notification,
};
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
function setMenu(open) {
  document.body.classList.toggle("menu-open", open);
  document.querySelector(".workspace-shell").inert=open;
  $("shade").hidden = !open;
  $("open-menu").setAttribute("aria-expanded", String(open));
  if (open) $("close-menu").focus();
  else if (innerWidth <= 800) $("open-menu").focus();
}
matchMedia("(min-width:801px)").addEventListener("change",event=>{if(event.matches)setMenu(false);});
$("open-menu").onclick = () => setMenu(true);
$("close-menu").onclick = $("shade").onclick = () => setMenu(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("menu-open"))
    setMenu(false);
});
async function mayLeave() {
  return (
    !dirty ||
    (await confirmAction(
      "Discard unsaved changes?",
      "Your saved website content will stay as it is.",
      "Discard changes",
    ))
  );
}
async function closeEditor() {
  if (await mayLeave()) {
    dirty = false;
    editor.close();
  }
}
editor.addEventListener("cancel", (event) => {
  event.preventDefault();
  void closeEditor();
});
editor.querySelector("[data-dismiss]").onclick = closeEditor;
$("preview").querySelector("[data-dismiss]").onclick = () =>
  $("preview").close();
$("preview").addEventListener("close", () => {
  $("preview-body").replaceChildren();
});
$("signout").onclick = async () => {
  if (!(await mayLeave())) return;
  try {
    await change("/api/auth/logout", "POST", {}, { noRefresh: true });
    dirty = false;
    location.replace("login.html");
  } catch (e) {
    notification(e.message, true);
  }
};
function sectionFromHash() {
  return Object.hasOwn(sections, location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
}
async function navigate(to, { fromHistory = false } = {}) {
  if (!Object.hasOwn(sections, to) || !state) return;
  if (!(await mayLeave())) {
    if (fromHistory) history.replaceState(null, "", "#" + active);
    return;
  }
  dirty = false;
  active = to;
  filters = {};
  notification("");
  if (!fromHistory) history.pushState(null, "", "#" + to);
  setMenu(false);
  resetView();
  $("workspace").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
window.addEventListener("popstate", () =>
  navigate(sectionFromHash(), { fromHistory: true }),
);
$("admin-nav").innerHTML = groups
  .map(
    ([name, keys]) =>
      '<div class="nav-group">' +
      esc(name) +
      "</div>" +
      keys
        .map(
          (k) =>
            '<a href="#' +
            k +
            '" data-tab="' +
            k +
            '">' +
            icon(k) +
            "<span>" +
            sections[k] +
            "</span></a>",
        )
        .join(""),
  )
  .join("");
$("admin-nav").onclick = (e) => {
  const a = e.target.closest("[data-tab]");
  if (a) {
    e.preventDefault();
    void navigate(a.dataset.tab);
  }
};
function head(actionsHtml = "") {
  return (
    '<header class="view-head"><div><p class="eyebrow">Vcretix Technology</p><h1>' +
    headings[active] +
    '</h1></div><div class="actions">' +
    actionsHtml +
    "</div></header>"
  );
}
function resetView() {
  if (!state) return;
  document.querySelectorAll("[data-tab]").forEach((a) => {
    if (a.dataset.tab === active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.title = sections[active] + " | Vcretix Technology";
  $("current-section").textContent = sections[active];
  const view = $("view");
  view.setAttribute("aria-busy", "false");
  if (active === "enquiries") { view.innerHTML = head() + '<div id="enquiry-workspace"><div class="filter-bar"><label>Search<input type="search"></label><label>Status<select name="status"><option value="">All statuses</option></select></label><label>Service<select name="service"><option value="">All services</option></select></label></div><p role="status">Loading enquiries…</p><div class="record-list enquiry-results"></div></div>'; void openEnquiries($("enquiry-workspace"),api); } else if (active === "overview") view.innerHTML = overview();
  else if (singular[active]) {
    view.innerHTML =
      head(button("add", "Add " + singular[active], 'class="primary"')) +
      filterBar() +
      '<div id="results"></div>';
    renderResults();
  } else if (active === "media") {
    view.innerHTML =
      head(button("upload", "Upload media", 'class="primary"')) +
      filterBar() +
      '<div id="results"></div>';
    renderResults();
  } else if (active === "featured") {
    proposal = [...state.featured];
    view.innerHTML = head() + '<div id="featured-form"></div>';
    renderFeatured();
  } else if (active === "account") {
    view.innerHTML = head() + accountForm();
    $("account-form").elements.accountEmail.readOnly = true;
  } else if (active === "settings") view.innerHTML = head() + settingsForm();
  else if (active === "content") view.innerHTML = head() + contentForm();
}
function overview() {
  const p = state.projects,
    published = p.filter((r) => r.status === "published").length;
  const featured = state.featured
    .filter((id) =>
      p.some((r) => r.id === id && r.visible && r.status === "published"),
    )
    .slice(0, state.settings.featuredCount ?? 2);
  const counts = [
    ["Total projects", p.length],
    ["Published projects", published],
    ["Homepage features", featured.length],
    [
      "Available services",
      state.services.filter((s) => s.status === "published").length,
    ],
  ];
  const detail = [
    [
      "Completed client projects",
      p.filter((x) => x.type === "Client project").length,
    ],
    ["Demo projects", p.filter((x) => x.type === "Demo project").length],
    ["Draft projects", p.filter((x) => x.status === "draft").length],
    ["Portfolio categories", state.categories.length],
    ["Services in catalogue", state.services.length],
  ];
  const recent = (title, key) =>
    '<section class="panel"><div class="panel-head"><h2>' +
    title +
    "</h2></div>" +
    ([...p]
      .sort((a, b) => String(b[key] || "").localeCompare(String(a[key] || "")))
      .slice(0, 4)
      .map(
        (item) =>
          '<div class="recent"><div><button class="name-button" data-action="edit-project" data-id="' +
          esc(item.id) +
          '">' +
          esc(item.title) +
          "</button><p>" +
          esc(item.industry || typeLabel(item.type)) +
          "</p></div>" +
          statusBadge(item.status) +
          "</div>",
      )
      .join("") || "<p>No projects yet.</p>") +
    "</section>";
  return (
    head() +
    '<div class="metrics">' +
    counts
      .map(
        ([label, n]) =>
          '<div class="metric"><strong>' +
          n +
          "</strong><span>" +
          label +
          "</span></div>",
      )
      .join("") +
    '</div><div class="overview-grid"><section class="panel"><div class="panel-head"><h2>Portfolio breakdown</h2></div><dl class="counts">' +
    detail
      .map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>")
      .join("") +
    '</dl></section><section class="panel"><div class="panel-head"><h2>Quick actions</h2></div><div class="quick">' +
    [
      ["new-project", "Add new project"],
      ["new-category", "Create category"],
      ["go-featured", "Manage featured projects"],
      ["new-service", "Add service"],
      ["upload", "Upload media"],
    ]
      .map(([k, v]) => button(k, v))
      .join("") +
    '<a class="external" href="../index.html" target="_blank" rel="noopener">Preview website</a></div></section></div><div class="paired">' +
    recent("Recently added", "createdAt") +
    recent("Recently updated", "updatedAt") +
    "</div>"
  );
}
function filterSelect(key, label, options) {
  return (
    "<label>" +
    label +
    '<select data-filter="' +
    key +
    '">' +
    option("", "All " + label.toLowerCase(), filters[key] || "") +
    options.map((o) => option(o[0], o[1], filters[key])).join("") +
    "</select></label>"
  );
}
function filterBar() {
  let extra = "";
  if (active === "projects") {
    extra +=
      filterSelect(
        "cat",
        "Categories",
        state.categories.map((c) => [c.id, c.name]),
      ) +
      filterSelect(
        "type",
        "Types",
        types.map((t) => [t, typeLabel(t)]),
      );
  }
  if (["projects", "services"].includes(active))
    extra += filterSelect(
      "status",
      "Statuses",
      ["draft", "published", "archived"].map((x) => [x, pretty(x)]),
    );
  if (active === "categories")
    extra += filterSelect("status", "Statuses", [
      ["active", "Active"],
      ["inactive", "Inactive"],
    ]);
  if (active === "media")
    extra += filterSelect(
      "kind",
      "Types",
      [...new Set(state.media.map((m) => m.kind))]
        .filter(Boolean)
        .map((k) => [k, pretty(k)]),
    );
  return (
    '<div class="filter-bar"><label>Search<input type="search" data-filter="query" placeholder="Search ' +
    esc(sections[active].toLowerCase()) +
    '" value="' +
    esc(filters.query || "") +
    '"></label>' +
    extra +
    '<label>Sort by<select data-filter="sort">' +
    [
      ["position", "Display order"],
      ["title", "Name A–Z"],
      ["updated", "Recently updated"],
    ]
      .map(([v, l]) => option(v, l, filters.sort || "position"))
      .join("") +
    "</select></label></div>"
  );
}
function renderResults() {
  const rows = [...state[active]]
    .filter((r) => {
      const key = [
        r.title,
        r.name,
        r.slug,
        r.industry,
        r.business,
        r.alt,
        mediaName(r),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return (
        (!filters.query || key.includes(filters.query.toLowerCase())) &&
        (!filters.cat || r.categoryIds?.includes(filters.cat)) &&
        (!filters.type || r.type === filters.type) &&
        (!filters.kind || r.kind === filters.kind) &&
        (!filters.status ||
          (active === "categories"
            ? r.active
              ? "active"
              : "inactive"
            : r.status) === filters.status)
      );
    })
    .sort((a, b) =>
      filters.sort === "title"
        ? String(a.title || a.name || mediaName(a)).localeCompare(
            String(b.title || b.name || mediaName(b)),
          )
        : filters.sort === "updated"
          ? String(b.updatedAt || b.createdAt || "").localeCompare(
              String(a.updatedAt || a.createdAt || ""),
            )
          : (a.position || 0) - (b.position || 0),
    );
  const target = $("results");
  const limit = filters.limit || 40;
  if (!rows.length) {
    target.innerHTML =
      '<p class="empty">No matching records. Change your filters or add a record.</p>';
    return;
  }
  const list =
    active === "media"
      ? rows.slice(0, limit).map(renderMedia).join("")
      : rows.slice(0, limit).map(renderRecord).join("");
  target.innerHTML =
    '<p class="help" role="status">' +
    rows.length +
    " " +
    (rows.length === 1 ? "record" : "records") +
    '</p><div class="' +
    (active === "media" ? "media-grid" : "record-list") +
    '">' +
    list +
    "</div>" +
    (rows.length > limit
      ? '<p class="help">' + button("more", "Show more") + "</p>"
      : "");
}
function renderRecord(r) {
  const cat = state.categories
    .filter((c) => r.categoryIds?.includes(c.id))
    .map((c) => c.name)
    .join(", ");
  const type =
    active === "projects"
      ? typeLabel(r.type) + (cat ? " · " + cat : "")
      : active === "categories"
        ? state.projects.filter((p) => p.categoryIds.includes(r.id)).length +
          " linked projects"
        : r.home
          ? "Shown on homepage"
          : "Services page";
  const m = state.media.find(
    (x) =>
      x.id ===
      (r.coverId || r.media?.[0]?.id || r.imageId || r.coverId || r.iconId),
  );
  return (
    '<article class="record" data-id="' +
    esc(r.id) +
    '"><div class="record-main">' +
    (active === "projects"
      ? '<div class="record-thumb">' +
        (m ? photo(m) : icon("projects")) +
        "</div>"
      : "") +
    '<div><button class="name-button" data-action="edit">' +
    esc(r.title || r.name) +
    "</button><p>" +
    esc(type) +
    '</p></div></div><div class="row-actions">' +
    statusBadge(
      active === "categories" ? (r.active ? "active" : "inactive") : r.status,
    ) +
    button("edit", "Edit") +
    (active === "projects" ? button("duplicate", "Duplicate") : "") +
    button("delete", "Delete") +
    "</div></article>"
  );
}
function renderMedia(m) {
  return (
    '<article class="media-item" data-id="' +
    esc(m.id) +
    '"><button class="media-image" data-action="image" aria-label="Preview ' +
    esc(mediaName(m)) +
    '">' +
    photo(m) +
    '</button><div class="media-body"><strong>' +
    esc(mediaName(m)) +
    "</strong><p>" +
    esc(
      [
        m.kind,
        m.width && m.height ? m.width + " × " + m.height : "",
        fileSize(m.size),
      ]
        .filter(Boolean)
        .join(" · "),
    ) +
    '</p><div class="row-actions">' +
    button("media-edit", "Details") +
    (m.protected ? "" : button("delete", "Delete")) +
    "</div></div></article>"
  );
}
export function fileSize(bytes) {
  return Number.isFinite(bytes)
    ? bytes > 1048576
      ? (bytes / 1048576).toFixed(1) + " MB"
      : Math.round(bytes / 1024) + " KB"
    : "";
}
function renderFeatured() {
  const projects = state.projects.filter(
    (p) => p.status === "published" && p.visible !== false,
  );
  const current = proposal
    .map((id) => projects.find((p) => p.id === id))
    .filter(Boolean);
  const remaining = projects.filter((p) => !proposal.includes(p.id));
  $("featured-form").innerHTML =
    '<div class="featured-layout"><section class="panel"><div class="panel-head"><h2>Homepage selection</h2></div><p class="help">The homepage shows up to ' +
    esc(state.settings.featuredCount) +
    ' selected projects in this order.</p><ol class="selected-list">' +
    (current
      .map(
        (p, i) =>
          '<li class="feature-line" draggable="true" data-id="' +
          esc(p.id) +
          '"><div><strong>' +
          esc(p.title) +
          '</strong></div><div class="row-actions">' +
          button("feature-up", "Up", i === 0 ? "disabled" : "") +
          button(
            "feature-down",
            "Down",
            i === current.length - 1 ? "disabled" : "",
          ) +
          button("feature-remove", "Remove") +
          "</div></li>",
      )
      .join("") ||
      '<li class="empty">Select a published project to feature.</li>') +
    '</ol></section><section class="panel"><div class="panel-head"><h2>Available projects</h2></div>' +
    (remaining
      .map(
        (p) =>
          '<div class="feature-line" data-id="' +
          esc(p.id) +
          '"><strong>' +
          esc(p.title) +
          "</strong>" +
          button("feature-add", "Add") +
          "</div>",
      )
      .join("") || "<p>All eligible projects are selected.</p>") +
    '</section></div><div class="actions">' +
    button("feature-save", "Save selection", 'class="primary"') +
    button("feature-preview", "Preview selection") +
    "</div>";
}
function accountForm() {
  return (
    '<form id="account-form" class="settings-form panel">' +
    section(
      "Account details",
      field("name", "Administrator name", state.account.name, {
        required: true,
      }) +
        field("accountEmail", "Account email", state.account.email, {
          type: "email",
        }),
    ) +
    section(
      "Confirm changes",
      field("currentPassword", "Current password", "", {
        required: true,
        type: "password",
        autocomplete: "current-password",
      }) +
        field("password", "New password", "", {
          type: "password",
          autocomplete: "new-password",
          help: "Leave empty to keep your password.",
        }),
    ) +
    '<div class="form-actions"><button class="primary">Save account changes</button></div></form>'
  );
}
function socials(rows = []) {
  return (
    '<div id="socials">' +
    rows.map(socialRow).join("") +
    "</div>" +
    button("social-add", "Add social link")
  );
}
function socialRow(s = {}) {
  return (
    '<div class="social-row"><label>Link label<input name="socialLabel" value="' +
    esc(s.label) +
    '" required></label><label>Profile URL<input type="url" name="socialUrl" value="' +
    esc(s.url) +
    '" required></label>' +
    button("social-remove", "Remove") +
    "</div>"
  );
}
function settingsForm() {
  const s = state.settings;
  return (
    '<form id="settings-form" class="settings-form panel">' +
    section(
      "Public contact details",
      field("phone", "Phone number", s.phone, { required: true }) +
        field("whatsapp", "WhatsApp number", s.whatsapp, { required: true }) +
        field("email", "Public email address", s.email, {
          type: "email",
          required: true,
          help: "Shown to visitors. Enquiry delivery is configured separately.",
        }),
    ) +
    section(
      "Homepage and portfolio",
      field("featuredCount", "Featured project limit", s.featuredCount, {
        type: "number",
        min: 1,
        upper: 24,
        required: true,
      }) +
        field("projectOrder", "Default portfolio order", s.projectOrder, {
          options: [
            ["position", "Display order"],
            ["newest", "Newest first"],
            ["title", "Name A–Z"],
          ],
        }) +
        checkbox("introEnabled", "Cinematic introduction", s.introEnabled) +
        checkbox("scrollEnabled", "Scroll animations", s.scrollEnabled),
    ) +
    section(
      "Social profiles",
      '<div class="wide">' + socials(s.socials) + "</div>",
    ) +
    '<div class="form-actions"><button class="primary">Save website settings</button></div></form>'
  );
}
function contentForm() {
  const byGroup = new Map();
  for (const key of Object.keys(state.contentLabels||state.content)) {
    const val=state.content[key];
    const info = state.contentLabels?.[key],
      label = typeof info === "string" ? info : info?.label || pretty(key);
    const group =
      info?.group ||
      (typeof info === "string" && info.includes(" · ")
        ? info.split(" · ")[0]
        : null) ||
      (key.match(
        /^(home|hero|about|contact|footer|seo|process|founder|final)/i,
      ) || [])[1] ||
      "Website";
    const body = key.endsWith("Id")
      ? field(key, label, val, {
          wide: true,
          options: [
            ["", "None"],
            ...state.media.map((m) => [m.id, mediaName(m)]),
          ],
        })
      : field(key, label, val, {
          area: true,
          wide: true,
          rows: Array.isArray(val)
            ? Math.min(8, Math.max(3, val.length))
            : String(val).length > 90
              ? 3
              : 2,
          help: Array.isArray(val) ? "Enter one item per line." : "",
        });
    if (!byGroup.has(group)) byGroup.set(group, []);
    byGroup.get(group).push(body);
  }
  return (
    '<form id="content-form" class="settings-form panel">' +
    [...byGroup]
      .map(
        ([name, fields], index) =>
          '<details class="content-fields"' +
          (index === 0 ? " open" : "") +
          "><summary>" +
          esc(pretty(name)) +
          '</summary><div class="field-grid">' +
          fields.join("") +
          "</div></details>",
      )
      .join("") +
    '<div class="form-actions"><label>Preview page<select id="preview-page">' +
    [
      ["index", "Homepage"],
      ["portfolio", "Portfolio"],
      ["services", "Services"],
      ["about", "About us"],
      ["contact", "Contact"],
      ["privacy", "Privacy"],
      ["thank-you", "Thank you"],
      ["404", "Page not found"],
    ]
      .map(([v, l]) => option(v, l, "index"))
      .join("") +
    "</select></label>" +
    button("content-preview", "Preview changes") +
    '<button class="primary">Save website content</button></div></form>'
  );
}
function contentValues(form) {
  return Object.fromEntries(
    Object.entries(state.content).map(([key, value]) => [
      key,
      Array.isArray(value)
        ? lines(form.elements.namedItem(key).value)
        : form.elements.namedItem(key).value,
    ]),
  );
}
async function removeRecord(kind, item) {
  const linked =
    kind === "categories"
      ? state.projects
          .filter((p) => p.categoryIds.includes(item.id))
          .map((p) => p.title)
      : kind === "media"
        ? item.usage || []
        : [];
  if (linked.length) {
    notification(
      "In use by " +
        linked
          .map((v) => (typeof v === "string" ? v : v.name || v.title))
          .join(", ") +
        ". Reassign or remove these references before deleting.",
      true,
    );
    return;
  }
  if (
    !(await confirmAction(
      "Delete " + (singular[kind] || "media") + "?",
      String(item.title || item.name || mediaName(item)) +
        " will be permanently removed.",
      "Delete",
    ))
  )
    return;
  await change(
    "/api/admin/" + kind + "/" + encodeURIComponent(item.id),
    "DELETE",
  );
  resetView();
  notification("Record deleted.");
}
$("view").addEventListener("input", (e) => {
  if (e.target.dataset.filter !== undefined) {
    filters[e.target.dataset.filter] = e.target.value;
    filters.limit = 40;
    renderResults();
  } else if (e.target.closest("form") && e.target.id!=="preview-page") setDirty();
});
$("view").addEventListener("change", (e) => {
  if (e.target.dataset.filter !== undefined) {
    filters[e.target.dataset.filter] = e.target.value;
    filters.limit = 40;
    renderResults();
  }
});
$("view").addEventListener("dragstart", (e) => {
  const el = e.target.closest("[draggable=true]");
  if (el) dragged = el.dataset.id;
});
$("view").addEventListener("dragover", (e) => {
  if (dragged && e.target.closest(".selected-list")) e.preventDefault();
});
$("view").addEventListener("drop", (e) => {
  const el = e.target.closest(".feature-line");
  if (!dragged || !el || !proposal.includes(el.dataset.id)) return;
  e.preventDefault();
  const idx = proposal.indexOf(el.dataset.id);
  proposal = proposal.filter((id) => id !== dragged);
  proposal.splice(idx, 0, dragged);
  dragged = "";
  setDirty();
  renderFeatured();
});
$("view").addEventListener("dragend", () => {
  dragged = "";
});
$("view").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const a = b.dataset.action;
  const id = b.closest("[data-id]")?.dataset.id;
  try {
    if (a === "add" || a === "edit")
      editRecord(
        active,
        a === "edit" ? state[active].find((x) => x.id === id) : null,
        actions,
      );
    else if (a === "edit-project")
      editRecord(
        "projects",
        state.projects.find((x) => x.id === id),
        actions,
      );
    else if (a.startsWith("new-"))
      editRecord(
        { project: "projects", category: "categories", service: "services" }[
          a.slice(4)
        ],
        null,
        actions,
      );
    else if (a === "duplicate") {
      await change(
        "/api/admin/projects/" + encodeURIComponent(id) + "/duplicate",
        "POST",
        {},
      );
      resetView();
      notification("Project duplicated as a draft.");
    } else if (a === "delete")
      await removeRecord(
        active,
        state[active].find((x) => x.id === id),
      );
    else if (a === "more") {
      filters.limit = (filters.limit || 40) + 40;
      renderResults();
    } else if (a === "upload") {
      await openUpload(actions);
      resetView();
    } else if (a === "image")
      imagePreview(state.media.find((m) => m.id === id));
    else if (a === "media-edit")
      editMedia(
        state.media.find((m) => m.id === id),
        actions,
      );
    else if (a === "go-featured") await navigate("featured");
    else if (a === "feature-save") {
      await change("/api/admin/featured", "PUT", { ids: proposal });
      dirty = false;
      resetView();
      notification("Homepage selection saved.");
    } else if (a === "feature-preview" || a === "content-preview") {
      const v =
        a === "feature-preview" ? proposal : contentValues($("content-form"));
      const data = await change(
        "/api/admin/preview",
        "POST",
        {
          kind: a === "feature-preview" ? "featured" : "content",
          value: v,
          ...(a === "content-preview" ? { page: $("preview-page").value } : {}),
        },
        { preview: true },
      );
      previewHtml(
        a === "feature-preview" ? "Homepage selection" : "Website content",
        data.html,
      );
    } else if (a.startsWith("feature-")) {
      if (a === "feature-add" && !proposal.includes(id)) proposal.push(id);
      if (a === "feature-remove") proposal = proposal.filter((x) => x !== id);
      if (a === "feature-up" || a === "feature-down") {
        const i = proposal.indexOf(id),
          j = i + (a === "feature-up" ? -1 : 1);
        if (j >= 0 && j < proposal.length)
          [proposal[i], proposal[j]] = [proposal[j], proposal[i]];
      }
      dirty = true;
      renderFeatured();
    } else if (a === "social-add") {
      $("socials").insertAdjacentHTML("beforeend", socialRow());
      dirty = true;
    } else if (a === "social-remove") {
      b.closest(".social-row").remove();
      dirty = true;
    }
  } catch (error) {
    notification(error.message, true);
  }
});
$("view").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target,
    values = Object.fromEntries(new FormData(form));
  let url,
    method = "PUT",
    payload;
  if (form.id === "settings-form") {
    url = "/api/admin/settings";
    payload = {
      phone: values.phone,
      whatsapp: values.whatsapp,
      email: values.email,
      featuredCount: Number(values.featuredCount),
      projectOrder: values.projectOrder,
      introEnabled: !!values.introEnabled,
      scrollEnabled: !!values.scrollEnabled,
      socials: [...form.querySelectorAll(".social-row")].map((el) => ({
        label: el.querySelector("[name=socialLabel]").value,
        url: el.querySelector("[name=socialUrl]").value,
      })),
    };
  } else if (form.id === "content-form") {
    url = "/api/admin/content";
    payload = contentValues(form);
  } else if (form.id === "account-form") {
    url = "/api/auth/account";
    method = "POST";
    payload = {
      name: values.name,
      currentPassword: values.currentPassword,
      ...(values.password ? { password: values.password } : {}),
    };
  } else return;
  if (form.id === "account-form") form.elements.accountEmail.readOnly = true;
  const submit = e.submitter;
  if (submit) submit.disabled = true;
  try {
    await change(url, method, payload);
    dirty = false;
    resetView();
    notification("Changes saved.");
  } catch (error) {
    notification(error.message, true);
  } finally {
    if (submit) submit.disabled = false;
  }
});
async function boot() {
  try {
    await refresh();
    active = sectionFromHash();
    resetView();
  } catch (error) {
    $("view").innerHTML =
      '<h1>Workspace unavailable.</h1><p class="help">' +
      esc(error.message) +
      '</p><button id="retry">Try again</button>';
    $("retry").onclick = boot;
  }
}
void boot();
