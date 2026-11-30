export const $ = (id) => document.getElementById(id);
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const pretty = (key) =>
  String(key)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_.-]/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
export const statusOptions = ["draft", "published", "archived"];
export const types = [
  "Client project",
  "Demo project",
  "Internal project",
  "Prototype",
  "Concept project",
];
export const mediaRoles = [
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
export const typeLabel = (value) =>
  value === "Client project" ? "Completed client project" : value;
export const sorted = (values) =>
  [...values].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
export const lines = (value) =>
  String(value || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
export function option(value, label, selected) {
  return (
    '<option value="' +
    esc(value) +
    '"' +
    (String(value) === String(selected) ? " selected" : "") +
    ">" +
    esc(label) +
    "</option>"
  );
}
export function field(name, label, value = "", options = {}) {
  const id = "field-" + name,
    required = options.required ? " required" : "",
    key = esc(name),
    ref = ' id="' + esc(id) + '" name="' + key + '"' + required;
  let control;
  if (options.options)
    control =
      "<select" +
      ref +
      ">" +
      options.options
        .map((o) =>
          Array.isArray(o)
            ? option(o[0], o[1], value)
            : option(o, pretty(o), value),
        )
        .join("") +
      "</select>";
  else if (options.area)
    control =
      "<textarea" +
      ref +
      ' rows="' +
      (options.rows || 3) +
      '"' +
      (options.max ? ' maxlength="' + options.max + '"' : "") +
      ">" +
      esc(Array.isArray(value) ? value.join("\n") : value) +
      "</textarea>";
  else
    control =
      "<input" +
      ref +
      ' type="' +
      esc(options.type || "text") +
      '" value="' +
      esc(value) +
      '"' +
      (options.max ? ' maxlength="' + options.max + '"' : "") +
      (options.min !== undefined ? ' min="' + esc(options.min) + '"' : "") +
      (options.upper !== undefined ? ' max="' + esc(options.upper) + '"' : "") +
      (options.autocomplete
        ? ' autocomplete="' + esc(options.autocomplete) + '"'
        : "") +
      ">";
  return (
    '<div class="field' +
    (options.wide ? " wide" : "") +
    '"><label for="' +
    esc(id) +
    '">' +
    esc(label) +
    (options.required ? ' <span aria-hidden="true">*</span>' : "") +
    "</label>" +
    control +
    (options.help ? "<small>" + esc(options.help) + "</small>" : "") +
    "</div>"
  );
}
export function checkbox(name, label, value) {
  return (
    '<label class="check"><input type="checkbox" name="' +
    esc(name) +
    '"' +
    (value ? " checked" : "") +
    "><span>" +
    esc(label) +
    "</span></label>"
  );
}
export function section(title, body) {
  return (
    "<fieldset><legend>" +
    esc(title) +
    '</legend><div class="field-grid">' +
    body +
    "</div></fieldset>"
  );
}
export function button(action, label, extra = "") {
  return (
    '<button type="button" data-action="' +
    esc(action) +
    '" ' +
    extra +
    ">" +
    esc(label) +
    "</button>"
  );
}
export const mediaName = (m) =>
  m?.name ||
  m?.filename ||
  m?.originalName ||
  m?.alt ||
  m?.id ||
  "Untitled media";
export function mediaSrc(m, full = false) {
  if (!m) return "";
  const variants = Object.keys(m.variants || {})
    .filter((k) => /^w[0-9]+$/.test(k))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const variant = full ? "original" : variants[0] || "original";
  return m.urls?.[variant] || m.urls?.original || "";
}
export function safeSrc(url) {
  try {
    const u = new URL(url, location.origin);
    return [location.origin, "https://bqharskzrgmwtgcavhem.supabase.co"].includes(u.origin) ? esc(u.href) : "";
  } catch {
    return "";
  }
}
export function photo(m, full = false) {
  if (!m) return "";
  return (
    '<img src="' +
    safeSrc(mediaSrc(m, full)) +
    '" alt="' +
    esc(m.alt || mediaName(m)) +
    '" loading="lazy">'
  );
}
export function notification(message, isError = false) {
  const n = $("notice");
  n.textContent = message;
  n.hidden = !message;
  n.classList.toggle("error", isError);
}
export async function confirmAction(title, description, action = "Confirm") {
  const dialog = $("confirm");
  $("confirm-title").textContent = title;
  $("confirm-detail").textContent = description;
  $("confirm-action").textContent = action;
  dialog.returnValue = "";
  dialog.showModal();
  return new Promise((resolve) =>
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "yes"),
      { once: true },
    ),
  );
}
export function previewHtml(title, html) {
  $("preview-title").textContent = title;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-same-origin");
  iframe.title = title;
  // The preview document has its own base so the public website's relative assets load.
  iframe.srcdoc = String(html).replace(
    /<head(?:\s[^>]*)?>/i,
    (m) => m + '<base href="/">',
  );
  $("preview-body").replaceChildren(iframe);
  $("preview").showModal();
}
export function imagePreview(m) {
  $("preview-title").textContent = mediaName(m);
  $("preview-body").innerHTML =
    '<div class="full-image">' + photo(m, true) + "</div>";
  $("preview").showModal();
}
export function busy(button, active) {
  if (button) button.disabled = active;
}
export function statusBadge(status) {
  return (
    '<span class="status ' +
    (status === "published" ? "published" : "") +
    '">' +
    esc(pretty(status || "draft")) +
    "</span>"
  );
}
export const icons = {
  overview:
    '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  projects:
    '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M8 6V3h8v3"/>',
  categories: '<path d="M3 5h8l10 10-7 7L3 11z"/><circle cx="7" cy="9" r="1"/>',
  featured: '<path d="m12 2 3 6.5 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1z"/>',
  services: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  content:
    '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8m-8 4h5"/>',
  media:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
  settings:
    '<path d="M3 6h7m5 0h6M3 12h13m3 0h2M3 18h3m5 0h10"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  account:
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
};
export function icon(key) {
  return (
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    (icons[key] || "") +
    "</svg>"
  );
}
