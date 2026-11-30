const form = document.querySelector("#auth-form");
const status = document.querySelector("#auth-status");
const other = document.querySelector("#auth-other");
const title = document.querySelector("#auth-title");
const help = document.querySelector("#auth-help");
const mode = new URLSearchParams(location.search).get("mode") || "login";
const reset = mode === "reset",
  forgot = mode === "forgot";
function addField(label, type, name, autocomplete, minLength = 0) {
  const wrap = document.createElement("label");
  wrap.textContent = label;
  const el = document.createElement("input");
  Object.assign(el, { type, name, required: true, autocomplete, minLength });
  wrap.append(el);
  form.append(wrap);
}
if (forgot || reset) {
  title.textContent = reset ? "Reset password." : "Recover access.";
  help.textContent = reset
    ? "Choose a new password for your administrator account."
    : "Enter the email address associated with your studio account.";
  other.textContent = "Return to sign in";
  other.href = "login.html";
}
if (!reset) addField("Email address", "email", "email", "username");
if (!forgot)
  addField(
    reset ? "New password" : "Password",
    "password",
    "password",
    reset ? "new-password" : "current-password",
    reset ? 12 : 1,
  );
if (reset)
  addField("Confirm new password", "password", "repeat", "new-password", 12);
const submit = document.createElement("button");
submit.type = "submit";
submit.className = "primary";
submit.textContent = forgot
  ? "Send reset link"
  : reset
    ? "Save new password"
    : "Sign in";
form.append(submit);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  const values = Object.fromEntries(new FormData(form));
  if (reset && values.password !== values.repeat) {
    status.textContent = "The passwords must match.";
    return;
  }
  delete values.repeat;
  if (reset)
    values.token = new URLSearchParams(location.search).get("token") || "";
  submit.disabled = true;
  status.textContent = "Please wait…";
  try {
    const res = await fetch(
      "/api/auth/" + (forgot ? "forgot" : reset ? "reset" : "login"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      },
    );
    const result = await res.json().catch(() => ({}));
    if (!res.ok)
      throw Error(
        result.message || "Unable to complete this request. Please try again.",
      );
    if (forgot)
      status.textContent =
        "If the account is eligible, a reset link will be sent to its email address.";
    else if (reset) {
      form.hidden = true;
      status.textContent = "Password updated. Sign in with your new password.";
    } else location.replace("index.html");
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
