import nodemailer, { type Transporter } from "nodemailer";

// Fail-safe SMTP email helper.
//
// Reads SMTP configuration from environment variables. If the SMTP config is
// missing or sending fails, it logs a warning and resolves to `false` instead
// of throwing - so a missing mail server never breaks the core flow that
// triggered the notification (e.g. creating an employee).
//
// Required env vars to actually send mail:
//   SMTP_HOST      e.g. smtp.gmail.com / smtp.resend.com
//   SMTP_PORT      e.g. 587 (STARTTLS) or 465 (SSL)
//   SMTP_USER      SMTP username
//   SMTP_PASS      SMTP password / API key
//   SMTP_FROM      From address, e.g. "Zi HR Portal <hr@example.com>"
//                  (falls back to SMTP_USER if not set)

let cachedTransporter: Transporter | null = null;
let transporterResolved = false;

function getTransporter(): Transporter | null {
  if (transporterResolved) return cachedTransporter;
  transporterResolved = true;

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !port || !user || !pass) {
    console.warn(
      "[email] SMTP not configured (need SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS). Emails will be skipped."
    );
    cachedTransporter = null;
    return null;
  }

  const portNum = Number(port);
  cachedTransporter = nodemailer.createTransport({
    host,
    port: portNum,
    secure: portNum === 465, // true for 465 (SSL), false for 587/STARTTLS
    auth: { user, pass },
  });

  return cachedTransporter;
}

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
}

/**
 * Sends an email via SMTP. Returns `true` if sent, `false` if SMTP is not
 * configured or sending failed. Never throws.
 */
export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  try {
    await transporter.sendMail({
      from,
      to: Array.isArray(options.to) ? options.to.join(", ") : options.to,
      subject: options.subject,
      text: options.text,
      html: options.html ?? plainTextToHtml(options.text),
    });
    return true;
  } catch (error) {
    console.error("[email] Failed to send email:", error);
    return false;
  }
}

/** Minimal text -> HTML conversion (preserves line breaks). */
function plainTextToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1f2937;">${escaped.replace(
    /\n/g,
    "<br/>"
  )}</div>`;
}
