const form = document.querySelector("#enquiry form");
const status = document.querySelector("#form-status");
const alternative = document.querySelector("#form-alt");
const selected = new URLSearchParams(location.search).get("service");
const choice = Array.from(form.elements.service.options).find(
  (option) => option.dataset.serviceId === selected,
);
if (choice) choice.selected = true;
form.noValidate = true;
function showError(input, message) {
  document.getElementById(input.name + "-error").textContent = message;
  input.setAttribute("aria-invalid", String(Boolean(message)));
}
function problem(input) {
  const value = input.value.trim();
  if (input.required && !value) return "Please complete this field.";
  if (input.type === "email" && input.validity.typeMismatch)
    return "Enter a valid email address.";
  if (
    input.name === "phone" &&
    (!/^[+\d\s().-]+$/.test(value) ||
      !/^\d{7,15}$/.test(value.replace(/\D/g, "")))
  )
    return "Enter a phone number with 7 to 15 digits.";
  if (input.name === "requirements" && value.length < 15)
    return "Describe your project in at least 15 characters.";
  if (input.name === "fullName" && value.length < 2)
    return "Enter at least two characters.";
  if (
    input.name === "website" &&
    value &&
    (input.validity.typeMismatch || !/^https?:\/\//i.test(value))
  )
    return "Enter a full website address starting with https:// or http://.";
  if (!input.validity.valid) return "Please check this value.";
  return "";
}
const fields = [
  ...form.querySelectorAll(".field input,.field select,.field textarea"),
];
for (const input of fields)
  input.addEventListener("input", () => {
    if (input.getAttribute("aria-invalid") === "true")
      showError(input, problem(input));
  });
const edgeEndpoint = document.querySelector('meta[name="vcretix-enquiry-endpoint"]')?.content;
let pending = false;
let fingerprint;
let submissionId;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending) return;
  status.textContent = "";
  alternative.hidden = true;
  let first;
  for (const input of fields) {
    const message = problem(input);
    showError(input, message);
    if (message && !first) first = input;
  }
  if (first) {
    status.textContent = "Please check the highlighted fields.";
    first.focus();
    return;
  }
  const submit = form.querySelector("[type=submit]");
  pending = true;
  submit.disabled = true;
  submit.textContent = "Sending…";
  status.textContent = "Sending your enquiry.";
  try {
    if (location.protocol === "file:")
      throw new Error(
        "Open this site through its Node server to send the form, or contact us on WhatsApp.",
      );
    const payload = JSON.stringify(Object.fromEntries(new FormData(form)));
    const headers = { "Content-Type": "application/json", Accept: "application/json" };
    if (edgeEndpoint) {
      if (fingerprint !== payload) {
        submissionId = crypto.randomUUID();
        fingerprint = payload;
      }
      headers["Idempotency-Key"] = submissionId;
    } else if (location.hostname === "vcretixtechnology.github.io") {
      throw new Error("The enquiry service is temporarily unavailable. Please use WhatsApp to reach us.");
    }
    const response = await fetch(edgeEndpoint || "/api/contact", {
      method: "POST",
      headers,
      body: payload,
    });
    const data = await response.json();
    if (!response.ok || !data.reference) {
      if (data.errors)
        for (const [name, message] of Object.entries(data.errors)) {
          const input = fields.find((field) => field.name === name);
          if (input) showError(input, message);
        }
      fields.find((el) => el.getAttribute("aria-invalid") === "true")?.focus();
      throw new Error(
        data.message || "We could not submit your enquiry. Please try again.",
      );
    }
    try {
      sessionStorage.setItem("vcretix-reference", data.reference);
    } catch {
      /* Reference is optional. */
    }
    location.assign("thank-you.html");
  } catch (error) {
    status.textContent =
      error instanceof TypeError
        ? "We could not reach the studio. Check your connection or use WhatsApp."
        : error.message;
    alternative.hidden = false;
  } finally {
    pending = false;
    submit.disabled = false;
    submit.textContent = "Send Enquiry";
  }
});
