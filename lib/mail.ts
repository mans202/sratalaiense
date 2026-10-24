import nodemailer from "nodemailer";
import { Resend } from "resend";
import { randomUUID } from "node:crypto";
import { institutionalEmail, type InstitutionalEmail } from "./email/template";
export class MailDeliveryError extends Error {
  constructor(
    public category: "RETRYABLE" | "PERMANENT" | "UNKNOWN",
    public safeCode: string,
  ) {
    super(safeCode);
  }
}
export type MailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
};
export async function deliverMail(
  message: MailMessage,
): Promise<{ provider: string; messageId: string }> {
  const provider = process.env.EMAIL_PROVIDER || "smtp";
  if (
    process.env.EMAIL_DELIVERY_ENABLED !== "true" &&
    (process.env.VERCEL_ENV !== "production" ||
      process.env.EMAIL_DELIVERY_ENABLED === "false")
  )
    throw new MailDeliveryError("RETRYABLE", "DELIVERY_DISABLED");
  if (provider === "resend") {
    if (!process.env.RESEND_API_KEY || !process.env.SMTP_FROM)
      throw new MailDeliveryError("PERMANENT", "PROVIDER_NOT_CONFIGURED");
    try {
      const result = await new Resend(process.env.RESEND_API_KEY).emails.send(
        {
          from: process.env.SMTP_FROM,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        },
        { idempotencyKey: message.idempotencyKey || randomUUID() },
      );
      if (result.error) {
        const status = Number(
          "statusCode" in result.error ? result.error.statusCode : 0,
        );
        throw new MailDeliveryError(
          status === 429 || status >= 500 ? "RETRYABLE" : "PERMANENT",
          "PROVIDER_REJECTED_" + (status || "REQUEST"),
        );
      }
      if (!result.data?.id)
        throw new MailDeliveryError("RETRYABLE", "PROVIDER_EMPTY_RESPONSE");
      return { provider, messageId: result.data.id };
    } catch (error) {
      if (error instanceof MailDeliveryError) throw error;
      throw new MailDeliveryError("RETRYABLE", "PROVIDER_NETWORK");
    }
  }
  if (provider !== "smtp")
    throw new MailDeliveryError("PERMANENT", "UNSUPPORTED_PROVIDER");
  const host = process.env.SMTP_HOST,
    user = process.env.SMTP_USER,
    pass = process.env.SMTP_PASSWORD,
    from = process.env.SMTP_FROM;
  if (!host || !user || !pass || !from)
    throw new MailDeliveryError("PERMANENT", "PROVIDER_NOT_CONFIGURED");
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
  try {
    const result = await transport.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      messageId: message.idempotencyKey
        ? "<" +
          Buffer.from(message.idempotencyKey).toString("hex") +
          "@sratalaiense.vercel.app>"
        : undefined,
    });
    if (!result.accepted?.length)
      throw new MailDeliveryError("PERMANENT", "SMTP_REJECTED");
    return { provider, messageId: String(result.messageId) };
  } catch (error) {
    if (error instanceof MailDeliveryError) throw error;
    const e = error as { code?: string; responseCode?: number };
    if (e.responseCode && e.responseCode >= 400)
      throw new MailDeliveryError(
        e.responseCode < 500 ? "RETRYABLE" : "PERMANENT",
        "SMTP_REJECTED_" + e.responseCode,
      );
    if (
      ["ECONNECTION", "ECONNREFUSED", "ENOTFOUND", "EAUTH"].includes(
        e.code || "",
      )
    )
      throw new MailDeliveryError(
        e.code === "EAUTH" ? "PERMANENT" : "RETRYABLE",
        "SMTP_" + e.code,
      );
    throw new MailDeliveryError("UNKNOWN", "SMTP_UNCONFIRMED");
  } finally {
    transport.close();
  }
}
export async function sendInstitutionalMail(
  to: string,
  subject: string,
  input: InstitutionalEmail,
) {
  const content = institutionalEmail(input);
  return deliverMail({ to, subject, ...content });
}
export async function sendMail(to: string, subject: string, text: string) {
  return sendInstitutionalMail(to, subject, { title: subject, body: text });
}
