import validator from "validator";
import { serviceNames, methods, timelines } from "../../data/services.js";
export function validate(body, allowedServices=serviceNames) {
  const data = {},
    errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body))
    return { errors: { form: "Invalid enquiry." }, data };
  const fields = {
    fullName: [2, 100],
    email: [3, 254],
    phone: [7, 30],
    service: [1, 100],
    requirements: [15, 5000],
    company: [0, 120],
    website: [0, 500],
    method: [0, 40],
    timeline: [0, 40],
    additional: [0, 2000],
  };
  for (const [name, [min, max]] of Object.entries(fields)) {
    const raw = body[name] ?? "";
    if (typeof raw !== "string") {
      errors[name] = "Please check this value.";
      continue;
    }
    const value = raw.trim().normalize("NFC");
    data[name] = value;
    if (value.length < min || value.length > max)
      errors[name] = min
        ? "Enter between " + min + " and " + max + " characters."
        : "Enter at most " + max + " characters.";
    if (!["requirements", "additional"].includes(name) && /[\r\n]/.test(value))
      errors[name] = "Enter a single line of text.";
  }
  if (!validator.isEmail(data.email || ""))
    errors.email = "Enter a valid email address.";
  if (
    !/^[+\d\s().-]+$/.test(data.phone || "") ||
    !/^\d{7,15}$/.test((data.phone || "").replace(/\D/g, ""))
  )
    errors.phone = "Enter a phone number with 7 to 15 digits.";
  if (!allowedServices.includes(data.service))
    errors.service = "Select one of the listed services.";
  if (data.method && !methods.includes(data.method))
    errors.method = "Select a listed contact method.";
  if (data.timeline && !timelines.includes(data.timeline))
    errors.timeline = "Select a listed project timeline.";
  if (
    data.website &&
    !validator.isURL(data.website, {
      protocols: ["http", "https"],
      require_protocol: true,
      allow_protocol_relative_urls: false,
    })
  )
    errors.website = "Enter a valid http or https website address.";
  return { data, errors };
}
