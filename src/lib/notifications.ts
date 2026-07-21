import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

export interface NotificationRecipient {
  /** User id - used for the in-app Message record. */
  userId: string;
  /** Email address - used for the email. Optional; email skipped if absent. */
  email?: string | null;
}

export interface NotificationInput {
  /** User id the in-app message is sent "from" (a system/HR/admin user). */
  senderId: string;
  recipients: NotificationRecipient[];
  subject: string;
  /** Plain-text body. Used for both the Message record and the email. */
  body: string;
  /** Optional HTML body for the email (falls back to a formatted `body`). */
  html?: string;
  /**
   * Extra email addresses that are NOT app users (e.g. a reception/front-desk
   * distribution list). They receive the email only - no in-app message.
   */
  extraEmails?: string[];
}

export interface NotificationResult {
  messagesCreated: number;
  emailsSent: number;
}

/**
 * Sends a notification both as in-app Message records and as real emails.
 *
 * - Recipients are de-duplicated by userId.
 * - Message creation and email sending are independent and fail-safe: a
 *   failure in one recipient (or a missing email server) never aborts the rest.
 * - When sender === receiver, the sender is swapped for another active admin if
 *   one exists (matching the existing maternity-leave behaviour).
 */
export async function sendNotification(
  input: NotificationInput
): Promise<NotificationResult> {
  const { senderId, subject, body, html } = input;

  // De-duplicate recipients by userId, keeping the first email seen.
  const byUserId = new Map<string, NotificationRecipient>();
  for (const r of input.recipients) {
    if (!r.userId) continue;
    if (!byUserId.has(r.userId)) byUserId.set(r.userId, r);
  }
  const recipients = Array.from(byUserId.values());

  let messagesCreated = 0;
  let emailsSent = 0;

  // Track emails already sent so extraEmails don't get a duplicate.
  const emailedAddresses = new Set<string>();

  // Cache an alternative sender for self-sends.
  let altSenderId: string | undefined;
  async function resolveSender(receiverId: string): Promise<string> {
    if (receiverId !== senderId) return senderId;
    if (altSenderId === undefined) {
      const alt = await prisma.user.findFirst({
        where: { role: "ADMIN", isActive: true, id: { not: receiverId } },
        select: { id: true },
      });
      altSenderId = alt?.id ?? senderId;
    }
    return altSenderId ?? senderId;
  }

  for (const recipient of recipients) {
    // In-app message (fail-safe per recipient).
    try {
      const resolvedSender = await resolveSender(recipient.userId);
      await prisma.message.create({
        data: {
          senderId: resolvedSender,
          receiverId: recipient.userId,
          subject,
          body,
          status: "SENT",
        },
      });
      messagesCreated++;
    } catch (error) {
      console.error(
        `[notifications] Failed to create message for user ${recipient.userId}:`,
        error
      );
    }

    // Email (fail-safe; sendEmail never throws).
    if (recipient.email) {
      const key = recipient.email.trim().toLowerCase();
      if (!emailedAddresses.has(key)) {
        emailedAddresses.add(key);
        const sent = await sendEmail({ to: recipient.email, subject, text: body, html });
        if (sent) emailsSent++;
      }
    }
  }

  // Extra email-only recipients (no in-app message), de-duplicated.
  for (const raw of input.extraEmails ?? []) {
    const email = raw.trim();
    if (!email) continue;
    const key = email.toLowerCase();
    if (emailedAddresses.has(key)) continue;
    emailedAddresses.add(key);
    const sent = await sendEmail({ to: email, subject, text: body, html });
    if (sent) emailsSent++;
  }

  return { messagesCreated, emailsSent };
}

/**
 * Parses a comma/semicolon/newline-separated env var of email addresses.
 * Returns [] if unset or empty.
 */
export function parseEmailList(value: string | undefined | null): string[] {
  if (!value) return [];
  return value
    .split(/[,;\n]/)
    .map((e) => e.trim())
    .filter(Boolean);
}
