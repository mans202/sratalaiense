import test from "node:test";
import assert from "node:assert/strict";
import nodemailer from "nodemailer";

// Stream transport creates the complete MIME message without opening SMTP sockets.
const transport = nodemailer.createTransport({
  streamTransport: true,
  buffer: true,
  newline: "unix",
});

test("Nodemailer 10 generates institutional HTML and plain text without network", async () => {
  const result = await transport.sendMail({
    from: "SRA <no-reply@example.invalid>",
    to: "recipient@example.invalid",
    subject: "Aviso de treino",
    text: "Treino confirmado",
    html: "<p>Treino confirmado</p>",
    messageId: "<synthetic-notice@sratalaiense.vercel.app>",
  });
  const mime = result.message.toString("utf8");
  assert.match(mime, /Subject: Aviso de treino/);
  assert.match(mime, /multipart\/alternative/);
  assert.match(mime, /text\/plain/);
  assert.match(mime, /text\/html/);
  assert.match(mime, /Treino confirmado/);
  assert.equal(result.messageId, "<synthetic-notice@sratalaiense.vercel.app>");
});

test("Nodemailer 10 does not create an injected Bcc header from CRLF input", async () => {
  const result = await transport.sendMail({
    from: "sender@example.invalid\\r\\nBcc: injected@example.invalid",
    to: "recipient@example.invalid",
    subject: "Synthetic",
    text: "Synthetic",
  });
  const mime = result.message.toString("utf8");
  assert.doesNotMatch(mime, /^Bcc:/im);
  assert.doesNotMatch(mime, /\\r?\\nBcc:/i);
});

test("Nodemailer 10 preserves explicit access restrictions", async () => {
  const safeTransport = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  await assert.rejects(
    safeTransport.sendMail({
      from: "sender@example.invalid",
      to: "recipient@example.invalid",
      subject: "Synthetic",
      text: "Synthetic",
      attachments: [{ filename: "blocked.txt", path: "/etc/passwd" }],
    }),
    /file access|disabled|access/i,
  );
});

test("deliverMail fails closed without explicit enablement, including production", async () => {
  const { deliverMail, MailDeliveryError } = await import("../lib/mail");
  const original = {
    enabled: process.env.EMAIL_DELIVERY_ENABLED,
    env: process.env.VERCEL_ENV,
    provider: process.env.EMAIL_PROVIDER,
  };
  try {
    process.env.VERCEL_ENV = "production";
    process.env.EMAIL_PROVIDER = "smtp";
    for (const enabled of [undefined, "", "false", "TRUE"]) {
      if (enabled === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
      else process.env.EMAIL_DELIVERY_ENABLED = enabled;
      await assert.rejects(
        deliverMail({
          to: "synthetic@example.invalid",
          subject: "Synthetic",
          html: "<p>Synthetic</p>",
          text: "Synthetic",
        }),
        (error: unknown) =>
          error instanceof MailDeliveryError &&
          error.safeCode === "DELIVERY_DISABLED",
      );
    }
  } finally {
    for (const [key, value] of [
      ["EMAIL_DELIVERY_ENABLED", original.enabled],
      ["VERCEL_ENV", original.env],
      ["EMAIL_PROVIDER", original.provider],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});


test("production email action origins are restricted to official New Game domains", async () => {
  const { activityAppOrigin } = await import("../lib/email/template");
  const env = process.env as unknown as Record<string, string | undefined>;
  const original = { nodeEnv: env.NODE_ENV, appUrl: process.env.APP_URL };
  try {
    env.NODE_ENV = "production";
    process.env.APP_URL = "https://www.newgameacademy.app";
    assert.equal(activityAppOrigin(), "https://www.newgameacademy.app");
    process.env.APP_URL = "https://newgameacademy.app";
    assert.equal(activityAppOrigin(), "https://newgameacademy.app");
    process.env.APP_URL = "https://sratalaiense.vercel.app";
    assert.throws(() => activityAppOrigin(), /Unapproved activity email application origin/);
  } finally {
    if (original.nodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = original.nodeEnv;
    if (original.appUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = original.appUrl;
  }
});
