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
