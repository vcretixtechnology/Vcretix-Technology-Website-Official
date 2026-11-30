import "dotenv/config";
import { createMailer } from "../server/services/email.service.js";
const mailer = createMailer(process.env);
if (!mailer) {
  console.error("Set SMTP_HOST, SMTP_USER and SMTP_PASS first.");
  process.exitCode = 1;
} else {
  try {
    await mailer.verify();
    console.log("SMTP connection and authentication verified.");
  } catch {
    console.error(
      "Unable to verify SMTP. Check the configuration with your provider.",
    );
    process.exitCode = 1;
  } finally {
    mailer.close();
  }
}
