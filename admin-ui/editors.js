import {
  $,
  esc,
  pretty,
  field,
  section,
  option,
  checkbox,
  button,
  types,
  typeLabel,
  mediaRoles,
  mediaName,
  lines,
  photo,
  previewHtml,
  imagePreview,
  confirmAction,
} from "./ui.js";
const names = {
  projects: "project",
  categories: "category",
  services: "service",
};
const pathFor = (key, id) =>
  "/api/admin/" + key + (id ? "/" + encodeURIComponent(id) : "");
const libraryOptions = (state) => [
  ["", "None"],
  ...state.media.map((m) => [m.id, mediaName(m)]),
];
const idPicker = (name, label, id, state) =>
  field(name, label, id, { options: libraryOptions(state) });
const numberField = (r, next) =>
  field("position", "Display order", r.position ?? next, {
    type: "number",
    min: 0,
    upper: 999999,
    required: true,
    help: "Lower values appear first.",
  });
const stages = [
  ["draft", "Draft"],
  ["published", "Published"],
  ["archived", "Archived"],
];
const urlFields = {
  website: "Live website",
  app: "Application",
  demo: "Software demonstration",
  video: "Demonstration video",
  googlePlay: "Google Play Store",
  appStore: "Apple App Store",
  info: "Additional project information",
};
const copy = (value) => JSON.parse(JSON.stringify(value));
function nextPosition(list) {
  return (
    list.reduce((n, item) => Math.max(n, Number(item.position) || 0), -1) + 1
  );
}
function makeSlug(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
}
function formMessage(text) {
  const el = $("record-message");
  if (el) el.textContent = text;
}
function titleAndSlug(r, kind) {
  const key = kind === "projects" ? "title" : "name";
  return (
    field(
      key,
      pretty(names[kind]) + (kind === "projects" ? " title" : " name"),
      r[key],
      { required: true, max: kind === "services" ? 90 : 160 },
    ) +
    field("slug", "URL slug", r.slug, {
      required: true,
      max: 100,
      help: "Lowercase words separated by hyphens.",
    })
  );
}
function statusField(value) {
  return field("status", "Publication status", value || "draft", {
    options: stages,
  });
}
function attachmentRow(a, index, total, state) {
  const item = state.media.find((m) => m.id === a.id);
  if (!item) return "";
  return (
    '<div class="attachment" data-media-id="' +
    esc(a.id) +
    '"><strong>' +
    esc(mediaName(item)) +
    "</strong><label>Preview type<select data-role>" +
    mediaRoles.map((r) => option(r, pretty(r), a.role)).join("") +
    '</select></label><label>Project alt text<input data-alt maxlength="500" value="' +
    esc(a.alt || "") +
    '" placeholder="Use library description"></label><div class="row-actions">' +
    button("up", "Up", index === 0 ? "disabled" : "") +
    button("down", "Down", index === total - 1 ? "disabled" : "") +
    button("detach", "Remove") +
    "</div></div>"
  );
}
function projectFields(r, state) {
  return (
    section(
      "Project details",
      titleAndSlug(r, "projects") +
        field("business", "Client or business name", r.business) +
        field("industry", "Business industry", r.industry) +
        field("type", "Project classification", r.type || "Demo project", {
          options: types.map((x) => [x, typeLabel(x)]),
        }) +
        field("date", "Completion date", r.date, { type: "date" }) +
        '<div class="wide"><span class="group-label">Categories</span><div class="check-group">' +
        state.categories
          .map((c) =>
            checkbox(
              "cat:" + c.id,
              c.name + (c.active ? "" : " (inactive)"),
              r.categoryIds?.includes(c.id),
            ),
          )
          .join("") +
        "</div></div>",
    ) +
    section(
      "Description",
      field("short", "Short description", r.short, {
        area: true,
        wide: true,
        max: 1400,
      }) +
        field("detail", "Detailed description", r.detail, {
          area: true,
          wide: true,
          max: 10000,
        }) +
        ["technologies", "highlights", "features"]
          .map((k) =>
            field(k, pretty(k), r[k] || [], {
              area: true,
              wide: true,
              help: "Enter one item per line.",
            }),
          )
          .join(""),
    ) +
    section(
      "Project links",
      Object.entries(urlFields)
        .map(([k, label]) =>
          field("link-" + k, label, r.links?.[k], { type: "url", max: 2048 }),
        )
        .join(""),
    ) +
    section(
      "Project media",
      '<div class="wide" id="project-attachments"></div><div class="inline-picker wide"><select aria-label="Choose media to attach" id="asset-pick"></select>' +
        button("attach", "Attach image") +
        button("upload-images", "Upload images") +
        '</div><div class="wide" id="cover-choice"></div>',
    ) +
    section(
      "Visibility and ordering",
      statusField(r.status) +
        numberField(r, nextPosition(state.projects)) +
        checkbox(
          "visible",
          "Show on the public portfolio when published",
          r.visible !== false,
        ),
    )
  );
}
function categoryFields(r, state) {
  const linked = state.projects.filter((p) => p.categoryIds.includes(r.id));
  const others = state.categories.filter((c) => c.id !== r.id);
  return (
    section(
      "Category details",
      titleAndSlug(r, "categories") +
        field("description", "Description", r.description, {
          wide: true,
          area: true,
          max: 3000,
        }) +
        numberField(r, nextPosition(state.categories)) +
        checkbox("active", "Enable category filter", r.active !== false),
    ) +
    section(
      "Category artwork",
      idPicker("iconId", "Category icon", r.iconId, state) +
        idPicker("coverId", "Category cover", r.coverId, state) +
        button("upload-images", "Upload images"),
    ) +
    (linked.length
      ? section(
          "Reassign projects",
          '<div class="wide"><p class="help">' +
            esc(linked.length) +
            ' projects reference this category. Move these references before deleting it.</p><div class="inline-picker"><select id="reassign-to" aria-label="Replacement category">' +
            option("", "Select a category", "") +
            others.map((c) => option(c.id, c.name, "")).join("") +
            "</select>" +
            button(
              "reassign",
              "Reassign projects",
              others.length ? "" : "disabled",
            ) +
            "</div></div>",
        )
      : "")
  );
}
function serviceFields(r, state) {
  return (
    section(
      "Service details",
      titleAndSlug(r, "services") +
        field("short", "Short description", r.short, {
          wide: true,
          area: true,
          max: 1400,
        }) +
        field("detail", "Detailed description", r.detail, {
          area: true,
          wide: true,
          max: 10000,
        }) +
        field("features", "Features", r.features || [], {
          area: true,
          wide: true,
          help: "Enter one item per line.",
        }) +
        field("cta", "Enquiry button label", r.cta || "Discuss Your Project", {
          max: 72,
          required: true,
        }),
    ) +
    section(
      "Service artwork",
      idPicker("iconId", "Service icon", r.iconId, state) +
        idPicker("imageId", "Service image", r.imageId, state) +
        button("upload-images", "Upload images"),
    ) +
    section(
      "Visibility and ordering",
      statusField(r.status) +
        numberField(r, nextPosition(state.services)) +
        checkbox("home", "Include in homepage services", r.home !== false),
    )
  );
}
export function editRecord(kind, record, app) {
  const state = app.getState(),
    r = copy(record || {}),
    existing = Boolean(r.id);
  let attachments = copy(r.media || []),
    cover = r.coverId || "";
  $("editor-kind").textContent = pretty(kind);
  $("editor-title").textContent = (existing ? "Edit " : "Add ") + names[kind];
  const contents =
    kind === "projects"
      ? projectFields(r, state)
      : kind === "categories"
        ? categoryFields(r, state)
        : serviceFields(r, state);
  $("editor-body").innerHTML =
    '<form id="record-form" class="edit-form">' +
    contents +
    '<p class="form-note" id="record-message" role="status" aria-live="polite"></p><div class="form-actions">' +
    (kind === "categories" ? "" : button("preview", "Preview")) +
    '<button type="submit" class="primary">Save ' +
    names[kind] +
    "</button></div></form>";
  const form = $("record-form"),
    titleKey = kind === "projects" ? "title" : "name";
  let lastSlug = r.slug || "",
    autoSlug = !existing && !lastSlug;
  function refreshAttachments() {
    const lib = app.getState(),
      pick = $("asset-pick");
    if (!pick) return;
    pick.innerHTML =
      option("", "Select a library image", "") +
      lib.media
        .filter((m) => !attachments.some((a) => a.id === m.id))
        .map((m) => option(m.id, mediaName(m), ""))
        .join("");
    $("project-attachments").innerHTML =
      attachments
        .map((a, i) => attachmentRow(a, i, attachments.length, lib))
        .join("") ||
      '<p class="help">Choose a library image or upload an original screenshot.</p>';
    $("cover-choice").innerHTML = idPicker(
      "coverId",
      "Project cover image",
      cover,
      lib,
    );
  }
  refreshAttachments();
  function collect() {
    const f = new FormData(form),
      v = (key) => String(f.get(key) || "").trim();
    const base = {
      slug: v("slug"),
      [titleKey]: v(titleKey),
      position: Number(v("position")),
    };
    if (kind === "categories")
      return {
        ...base,
        active: f.has("active"),
        description: v("description"),
        iconId: v("iconId"),
        coverId: v("coverId"),
      };
    const shared = {
      ...base,
      status: v("status"),
      short: v("short"),
      detail: v("detail"),
      features: lines(v("features")),
    };
    if (kind === "services")
      return {
        ...shared,
        home: f.has("home"),
        iconId: v("iconId"),
        imageId: v("imageId"),
        cta: v("cta"),
      };
    return {
      ...shared,
      business: v("business"),
      industry: v("industry"),
      type: v("type"),
      date: v("date"),
      categoryIds: app
        .getState()
        .categories.filter((c) => f.has("cat:" + c.id))
        .map((c) => c.id),
      visible: f.has("visible"),
      links: Object.fromEntries(
        Object.keys(urlFields)
          .filter((k) => v("link-" + k))
          .map((k) => [k, v("link-" + k)]),
      ),
      technologies: lines(v("technologies")),
      highlights: lines(v("highlights")),
      media: attachments,
      coverId: v("coverId"),
    };
  }
  form.addEventListener("input", (e) => {
    app.setDirty();
    if (e.target.name === titleKey && autoSlug) {
      lastSlug = makeSlug(e.target.value);
      form.elements.slug.value = lastSlug;
    }
    if (e.target.name === "slug")
      autoSlug = !existing && (!e.target.value || e.target.value === lastSlug);
    if (e.target.name === "coverId") cover = e.target.value;
    const id = e.target.closest("[data-media-id]")?.dataset.mediaId,
      a = attachments.find((a) => a.id === id);
    if (a) {
      if (e.target.hasAttribute("data-alt")) a.alt = e.target.value;
      if (e.target.hasAttribute("data-role")) a.role = e.target.value;
    }
  });
  form.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-action]");
    if (!b) return;
    const action = b.dataset.action;
    const id = b.closest("[data-media-id]")?.dataset.mediaId,
      i = attachments.findIndex((m) => m.id === id);
    b.disabled = true;
    formMessage("");
    try {
      if (action === "preview") {
        if (!form.reportValidity()) return;
        const response = await app.change(
          "/api/admin/preview",
          "POST",
          { kind, value: { ...r, ...collect() } },
          { preview: true },
        );
        previewHtml("Preview " + names[kind], response.html);
      } else if (action === "upload-images") {
        const ids = await openUpload(
          app,
          kind === "services"
            ? "service"
            : kind === "categories"
              ? "category"
              : "desktop",
        );
        if (kind === "projects") {
          for (const itemId of ids) {
            const m = app.getState().media.find((x) => x.id === itemId);
            if (m && !attachments.some((a) => a.id === itemId))
              attachments.push({
                id: itemId,
                role: m.kind || "gallery",
                alt: "",
              });
          }
          if (!cover && ids.length) cover = ids[0];
          refreshAttachments();
        } else {
          for (const key of ["iconId", "coverId", "imageId"]) {
            const el = form.elements.namedItem(key);
            if (el) {
              const previous = el.value;
              el.innerHTML = libraryOptions(app.getState())
                .map(([id, label]) => option(id, label, previous))
                .join("");
            }
          }
        }
        if (ids.length) {
          app.setDirty();
          formMessage(ids.length + " image(s) added to the library.");
        }
      } else if (action === "attach") {
        const m = app
          .getState()
          .media.find((x) => x.id === $("asset-pick").value);
        if (!m) return;
        attachments.push({
          id: m.id,
          role: mediaRoles.includes(m.kind) ? m.kind : "gallery",
          alt: "",
        });
        if (!cover) cover = m.id;
        refreshAttachments();
        app.setDirty();
      } else if (action === "detach" && i >= 0) {
        attachments.splice(i, 1);
        if (cover === id) cover = "";
        refreshAttachments();
        app.setDirty();
      } else if ((action === "up" || action === "down") && i >= 0) {
        const j = i + (action === "up" ? -1 : 1);
        if (j >= 0 && j < attachments.length) {
          [attachments[i], attachments[j]] = [attachments[j], attachments[i]];
          refreshAttachments();
          app.setDirty();
        }
      } else if (action === "reassign") {
        const toId = $("reassign-to").value;
        if (!toId) {
          formMessage("Choose a replacement category.");
          return;
        }
        if (
          !(await confirmAction(
            "Reassign linked projects?",
            "Move all project references to the selected category. Other edits in this form stay unsaved.",
            "Reassign",
          ))
        )
          return;
        await app.change(pathFor("categories", r.id) + "/reassign", "POST", {
          toId,
        });
        $("reassign-to").closest("fieldset").remove();
        formMessage("Project references reassigned.");
      }
    } catch (error) {
      formMessage(error.message);
    } finally {
      if (b.isConnected) b.disabled = false;
    }
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submit = e.submitter;
    submit.disabled = true;
    formMessage("Saving…");
    try {
      await app.change(
        pathFor(kind, r.id),
        existing ? "PATCH" : "POST",
        collect(),
      );
      app.setDirty(false);
      $("editor").close();
      app.render();
      app.notify(pretty(names[kind]) + " saved.");
    } catch (error) {
      formMessage(error.message);
    } finally {
      submit.disabled = false;
    }
  });
  $("editor").showModal();
}
function uploadDialog() {
  const dialog = document.createElement("dialog");
  dialog.className = "upload-dialog";
  dialog.setAttribute("aria-label", "Upload media");
  document.body.append(dialog);
  return dialog;
}
const allRoles = [
  "desktop",
  "mobile",
  "tablet",
  "gallery",
  "cover",
  "app",
  "dashboard",
  "billing",
  "service",
  "category",
  "founder",
  "other",
];
export async function openUpload(app, role = "desktop", replace = null) {
  const dialog = uploadDialog(),
    updated = [];
  let pending = [],
    uploading = false,
    urls = [];
  let selectedRole = role;
  dialog.innerHTML =
    '<div class="dialog-head"><div><p class="eyebrow">Media library</p><h2>' +
    (replace ? "Replace image" : "Upload media") +
    '</h2></div><button type="button" class="icon-button" aria-label="Close upload dialog" data-close>×</button></div><div class="dialog-body"><div class="drop"><label><strong>Choose images or drop them here</strong><input type="file" accept="image/png,image/jpeg,image/webp" ' +
    (replace ? "" : "multiple") +
    '></label><p class="help">JPEG, PNG and WebP. Original images are retained.</p></div><div class="files"></div>' +
    field("uploadRole", "Media type", role, { options: allRoles }) +
    '<p class="help">For desktop previews use 1920 × 1080 or higher. Mobile previews work best at 1080 × 1920 or higher.</p><progress value="0" max="1" hidden aria-label="Upload progress"></progress><div class="form-note" role="status" aria-live="polite"></div><div class="actions"><button type="button" data-close>Done</button><button class="primary" type="button" data-upload disabled>' +
    (replace ? "Replace image" : "Upload selected") +
    "</button></div></div>";
  const input = dialog.querySelector("input[type=file]"),
    drop = dialog.querySelector(".drop"),
    submit = dialog.querySelector("[data-upload]"),
    notice = dialog.querySelector("[role=status]"),
    progress = dialog.querySelector("progress"),
    select = dialog.querySelector("select");
  function clearUrls() {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls = [];
  }
  function showFiles() {
    clearUrls();
    const list = dialog.querySelector(".files");
    list.replaceChildren();
    for (const file of pending) {
      const line = document.createElement("div");
      line.className = "file-preview";
      const img = document.createElement("img"),
        url = URL.createObjectURL(file);
      urls.push(url);
      img.src = url;
      img.alt = "";
      const text = document.createElement("span");
      text.textContent =
        file.name + " · " + Math.round(file.size / 1024) + " KB";
      line.append(img, text);
      list.append(line);
    }
    submit.disabled = !pending.length;
  }
  function choose(files) {
    if (uploading) return;
    const arr = [...files];
    if (replace && arr.length !== 1) {
      notice.textContent = "Choose one replacement image.";
      return;
    }
    pending = arr;
    notice.textContent = "";
    showFiles();
  }
  input.onchange = () => choose(input.files);
  select.onchange = () => {
    selectedRole = select.value;
  };
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add("dragging");
  };
  drop.ondragleave = () => drop.classList.remove("dragging");
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove("dragging");
    choose(e.dataTransfer.files);
  };
  dialog.addEventListener("cancel", (e) => {
    if (uploading) e.preventDefault();
  });
  for (const close of dialog.querySelectorAll("[data-close]"))
    close.onclick = () => {
      if (!uploading) dialog.close();
    };
  submit.onclick = async () => {
    if (uploading || !pending.length) return;
    uploading = true;
    submit.disabled = true;
    input.disabled = true;
    select.disabled = true;
    const total = pending.length;
    let completed = 0;
    progress.hidden = false;
    progress.value = 0;
    const warnings = [];
    try {
      while (pending.length) {
        const file = pending[0],
          before = new Set(app.getState().media.map((m) => m.id));
        notice.textContent = "Uploading " + file.name + "…";
        const query = new URLSearchParams({
          name: file.name,
          role: selectedRole,
        });
        const reply = await app.change(
          pathFor("media", replace?.id) + "?" + query,
          replace ? "PUT" : "POST",
          undefined,
          {
            file,
            progress: (p) => {
              progress.value = (completed + p) / total;
            },
          },
        );
        const media =
          app
            .getState()
            .media.find(
              (m) =>
                m.id ===
                (replace?.id ||
                  reply.id ||
                  reply.record?.id ||
                  reply.media?.id),
            ) || app.getState().media.find((m) => !before.has(m.id));
        if (media) {
          updated.push(media.id);
          warnings.push(...(media.warnings || []));
        }
        completed++;
        progress.value = completed / total;
        pending.shift();
      }
      notice.textContent =
        completed +
        " image(s) saved." +
        (warnings.length ? " " + [...new Set(warnings)].join(" ") : "");
      input.value = "";
      showFiles();
      if (!warnings.length) dialog.close();
    } catch (error) {
      notice.textContent = error.message;
      showFiles();
    } finally {
      uploading = false;
      submit.disabled = !pending.length;
      input.disabled = false;
      select.disabled = false;
    }
  };
  dialog.showModal();
  await new Promise((resolve) =>
    dialog.addEventListener("close", resolve, { once: true }),
  );
  clearUrls();
  dialog.remove();
  return updated;
}
export function editMedia(m, app) {
  $("editor-kind").textContent = "Media library";
  $("editor-title").textContent = "Image details";
  const usage = (m.usage || []).map((u) =>
    typeof u === "string" ? u : u.title || u.name || u.id,
  );
  $("editor-body").innerHTML =
    '<form class="edit-form" id="media-edit"><button class="media-image" type="button" data-preview>' +
    photo(m) +
    '</button><p class="help">' +
    esc(mediaName(m)) +
    " · " +
    esc(m.width) +
    " × " +
    esc(m.height) +
    " · " +
    Math.round((m.size || 0) / 1024) +
    " KB</p>" +
    field("alt", "Alternative text", m.alt || "", { area: true, max: 500 }) +
    '<p class="help">Used by ' +
    esc(usage.length ? usage.join(", ") : "no stored content") +
    '.</p><p class="help">' +
    esc((m.warnings || []).join(" ")) +
    '</p><p id="record-message" class="form-note" role="status"></p><div class="form-actions">' +
    (m.protected
      ? "<span>Protected studio asset</span>"
      : button("replace", "Replace image") +
        '<button class="primary" type="submit">Save description</button>') +
    "</div></form>";
  const form = $("media-edit");
  form.elements.alt.readOnly = Boolean(m.protected);
  form.oninput = () => app.setDirty();
  form.querySelector("[data-preview]").onclick = () => imagePreview(m);
  const replace = form.querySelector("[data-action=replace]");
  if (replace)
    replace.onclick = async () => {
      const changed = await openUpload(app, m.kind, m);
      if (changed.length) {
        $("editor").close();
        app.setDirty(false);
        app.render();
        app.notify("Image replaced.");
      }
    };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = e.submitter;
    submit.disabled = true;
    try {
      await app.change(pathFor("media", m.id), "PATCH", {
        alt: form.elements.alt.value,
      });
      $("editor").close();
      app.setDirty(false);
      app.render();
      app.notify("Image description saved.");
    } catch (error) {
      formMessage(error.message);
    } finally {
      submit.disabled = false;
    }
  };
  $("editor").showModal();
}
