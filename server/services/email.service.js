import nodemailer from "nodemailer";
import { randomBytes } from "node:crypto";
export function createMailer(env) {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === "true",
    requireTLS: env.SMTP_SECURE !== "true",
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 20000,
  });
}
const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export async function deliver(mailer, data, env) {
  const reference = "VC-" + randomBytes(6).toString("hex").toUpperCase();
  const recipient = env.MAIL_TO || "vcretixtechnology@gmail.com";
  const rows = [
    ["Enquiry reference", reference],
    ["Submitted (UTC)", new Date().toISOString()],
    ["Name", data.fullName],
    ["Email", data.email],
    ["Contact number", data.phone],
    ["Business", data.company],
    ["Service", data.service],
    ["Website", data.website],
    ["Preferred contact", data.method],
    ["Expected timeline", data.timeline],
    ["Project requirements", data.requirements],
    ["Additional information", data.additional],
  ];
  const info = await mailer.sendMail({
    from: env.MAIL_FROM || env.SMTP_USER,
    to: recipient,
    replyTo: data.email,
    subject: "New Project Enquiry — Vcretix Technology",
    text: [
      "Vcretix Technology",
      ...rows.map(([key, val]) => key + " — " + (val || "Not provided")),
    ].join("\n\n"),
    html:
      '<h1>Vcretix Technology</h1><h2>New project enquiry</h2><table style="border-collapse:collapse;font:15px Arial,sans-serif">' +
      rows
        .map(
          ([key, val]) =>
            '<tr><th style="text-align:left;vertical-align:top;border-bottom:1px solid #ddd;padding:12px">' +
            key +
            '</th><td style="border-bottom:1px solid #ddd;padding:12px">' +
            escape(val || "Not provided").replaceAll("\n", "<br>") +
            "</td></tr>",
        )
        .join("") +
      "</table>",
  });
  if (
    !info.accepted?.some(
      (address) => String(address).toLowerCase() === recipient.toLowerCase(),
    )
  )
    throw new Error("Mail transport did not accept the recipient.");
  return reference;
}
