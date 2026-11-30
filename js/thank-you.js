try {
  const ref = sessionStorage.getItem("vcretix-reference");
  if (ref && /^VC-[A-F0-9]{12}$/.test(ref)) {
    const field = document.querySelector("#reference");
    field.textContent = "Enquiry reference · " + ref;
    field.hidden = false;
  }
} catch {
  /* The confirmation page also works without browser storage. */
}
