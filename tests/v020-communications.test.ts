import test from "node:test";
import assert from "node:assert/strict";
import {
  parseNotice,
  canPublish,
  canEditNotice,
  parsePage,
  requestKey,
  NoticeError,
} from "../lib/announcement-policy";
import { institutionalEmail, escapeHtml, appOrigin } from "../lib/email/template";
import { outcomeForFailure, retryDelay } from "../lib/email/worker";
import { MailDeliveryError, deliverMail } from "../lib/mail";
import { safeReturnPath } from "../lib/safe-return-path";
import { imageMime, validPublicImageKind } from "../lib/public-image-policy";
import { isPublicBlobImage } from "../lib/public-assets";
import { readJsonResponse } from "../lib/api-response";
const input = {
  title: "Aviso",
  body: "Mensagem",
  audience: "TEAM",
  teamId: "A",
  intent: "DRAFT",
};
for (const role of ["ADMIN", "COORDINATOR", "COACH", "GUARDIAN", "UNKNOWN"])
  for (const audience of ["ALL", "TEAM"])
    for (const assigned of [false, true])
      test(
        "notice publication " + role + " " + audience + " assigned=" + assigned,
        () => {
          assert.equal(
            canPublish(role, audience, assigned),
            ["ADMIN", "COORDINATOR"].includes(role) ||
              (role === "COACH" && audience === "TEAM" && assigned),
          );
        },
      );
test("notice parser trims and discards global team id", () => {
  assert.deepEqual(
    parseNotice({ ...input, title: "  Título  ", audience: "ALL" }),
    {
      title: "Título",
      body: "Mensagem",
      audience: "ALL",
      teamId: null,
      intent: "DRAFT",
    },
  );
});
for (const invalid of [
  null,
  [],
  {},
  { ...input, title: " " },
  { ...input, title: "x".repeat(161) },
  { ...input, body: "x".repeat(3001) },
  { ...input, teamId: "" },
  { ...input, audience: "OTHER" },
  { ...input, intent: "DELETE" },
])
  test("notice parser rejects " + JSON.stringify(invalid).slice(0, 70), () =>
    assert.throws(() => parseNotice(invalid), NoticeError),
  );
test("coach edits only own assigned drafts; managers may edit any notice", () => {
  const draft = { authorId: "coach", status: "DRAFT" };
  assert.equal(
    canEditNotice({ id: "coach", role: "COACH" }, draft, true),
    true,
  );
  assert.equal(
    canEditNotice({ id: "other", role: "COACH" }, draft, true),
    false,
  );
  assert.equal(
    canEditNotice({ id: "coach", role: "COACH" }, draft, false),
    false,
  );
  assert.equal(
    canEditNotice(
      { id: "coach", role: "COACH" },
      { ...draft, status: "PUBLISHED" },
      true,
    ),
    false,
  );
  assert.equal(
    canEditNotice(
      { id: "manager", role: "COORDINATOR" },
      { ...draft, status: "PUBLISHED" },
      false,
    ),
    true,
  );
  assert.equal(
    canEditNotice({ id: "guardian", role: "GUARDIAN" }, draft, true),
    false,
  );
});
test("pagination and request keys reject invalid boundaries", () => {
  assert.equal(parsePage(null), 1);
  for (const n of ["0", "-1", "NaN", "1.5", "100001"])
    assert.throws(() => parsePage(n));
  assert.equal(requestKey("request_12345"), "request_12345");
  assert.throws(() => requestKey(null));
  assert.throws(() => requestKey("bad/key"));
});
test("institutional email escapes content, provides text and table presentation semantics", () => {
  const mail = institutionalEmail({
    title: "Aviso <script>",
    body: 'Linha 1\n<img onerror="x">',
    recipientName: "<Nome>",
    action: {
      label: "Abrir",
      url: new URL("/notificacoes", appOrigin()).toString(),
    },
  });
  assert.ok(mail.html.startsWith("<!doctype html>"));
  assert.ok(mail.html.includes('lang="pt-PT"'));
  assert.ok(mail.html.includes('role="presentation"'));
  assert.ok(mail.html.includes("&lt;script&gt;"));
  assert.ok(!mail.html.includes("<img onerror"));
  assert.ok(mail.text.includes("Linha 1\n<img"));
  assert.ok(mail.text.includes(new URL("/notificacoes", appOrigin()).toString()));
  assert.ok(mail.html.includes("@media(max-width:620px)"));
});
test("email action URLs cannot use javascript or foreign origins", () => {
  for (const url of [
    "javascript:alert(1)",
    "https://evil.example/reset",
    "https://user:pass@sratalaiense.vercel.app/reset",
  ])
    assert.throws(() =>
      institutionalEmail({
        title: "Teste",
        body: "Texto",
        action: { label: "Abrir", url },
      }),
    );
  assert.equal(escapeHtml("&<>\"'"), "&amp;&lt;&gt;&quot;&#39;");
});
test("mail is fail-closed outside production and does not access a provider when disabled", async () => {
  const before = process.env.EMAIL_DELIVERY_ENABLED;
  process.env.EMAIL_DELIVERY_ENABLED = "false";
  try {
    await assert.rejects(
      () =>
        deliverMail({
          to: "synthetic@example.invalid",
          subject: "Test",
          text: "No delivery",
          html: "<p>No delivery</p>",
        }),
      (e) =>
        e instanceof MailDeliveryError && e.safeCode === "DELIVERY_DISABLED",
    );
  } finally {
    if (before === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
    else process.env.EMAIL_DELIVERY_ENABLED = before;
  }
});
test("worker distinguishes temporary rejection from ambiguous send and exhausted retries", () => {
  assert.equal(
    outcomeForFailure(new MailDeliveryError("RETRYABLE", "TEMP"), 1),
    "RETRY",
  );
  assert.equal(
    outcomeForFailure(new MailDeliveryError("RETRYABLE", "TEMP"), 5),
    "FAILED",
  );
  assert.equal(
    outcomeForFailure(new MailDeliveryError("RETRYABLE", "TEMP"), 6, 10),
    "RETRY",
  );
  assert.equal(
    outcomeForFailure(new MailDeliveryError("PERMANENT", "BAD"), 1),
    "FAILED",
  );
  assert.equal(
    outcomeForFailure(new MailDeliveryError("UNKNOWN", "TIMEOUT"), 1),
    "UNKNOWN",
  );
  assert.equal(outcomeForFailure(new Error("unclassified"), 1), "UNKNOWN");
  assert.equal(retryDelay(1), 30000);
  assert.ok(retryDelay(20) <= 3600000);
});
test("public image policy allows only named branding assets and raster signatures", () => {
  assert.equal(validPublicImageKind("logo"), true);
  assert.equal(validPublicImageKind("sponsor"), true);
  for (const kind of ["athlete", "document", "../private"])
    assert.equal(validPublicImageKind(kind), false);
  assert.equal(
    imageMime(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])),
    "image/png",
  );
  assert.equal(imageMime(Buffer.from("<svg><script/>")), null);
  assert.equal(imageMime(Buffer.from("not an image")), null);
});
test("public URLs require the exact public blob host and raster extension", () => {
  const host = "example.public.blob.vercel-storage.com";
  assert.equal(
    isPublicBlobImage("https://" + host + "/brand/logo.png", host),
    true,
  );
  for (const url of [
    "https://example.private.blob.vercel-storage.com/x.png",
    "https://evil.example/x.png",
    "http://" + host + "/x.png",
    "https://" + host + "/x.svg",
    "https://" + host + "/x.png?token=secret",
  ])
    assert.equal(isPublicBlobImage(url, host), false);
});
test("return path never redirects to another origin", () => {
  assert.equal(safeReturnPath("/avisos?page=2"), "/avisos?page=2");
  for (const path of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/login",
    "javascript:alert(1)",
  ])
    assert.equal(safeReturnPath(path), "/area-reservada");
});
for (const [status, body] of [
  [200, ""],
  [200, "<html>"],
  [500, ""],
  [403, '{"error":"Sem permissão"}'],
] as const)
  test(
    "response reader controls invalid or failed payload " + status + " " + body,
    async () => {
      await assert.rejects(
        () => readJsonResponse(new Response(body, { status })),
        (e) =>
          e instanceof Error && !e.message.includes("Unexpected end of JSON"),
      );
    },
  );
test("response reader accepts JSON data", async () =>
  assert.deepEqual(await readJsonResponse(new Response('{"items":[]}')), {
    items: [],
  }));

test("JSON mutations validate the browser origin against the incoming host behind a proxy", async () => {
  const { mutationGuard } = await import("../lib/notice-http");
  assert.doesNotThrow(() =>
    mutationGuard(
      new Request("http://127.0.0.1:3100/api/announcements", {
        headers: {
          host: "127.0.0.1:3101",
          origin: "http://127.0.0.1:3101",
          "content-type": "application/json",
        },
      }),
    ),
  );
  assert.throws(() =>
    mutationGuard(
      new Request("https://sratalaiense.vercel.app/api/announcements", {
        headers: {
          host: "sratalaiense.vercel.app",
          origin: "https://evil.example",
          "content-type": "application/json",
        },
      }),
    ),
  );
});

test("public branding publication rejects credentials for another store", async () => {
  const { approvedPublicStoreToken } = await import(
    "../lib/public-image-policy"
  );
  assert.equal(approvedPublicStoreToken(undefined), false);
  assert.equal(
    approvedPublicStoreToken("vercel_blob_rw_other_synthetic"),
    false,
  );
  assert.equal(
    approvedPublicStoreToken("vercel_blob_rw_LRvz03A7JwQDvGWA_synthetic"),
    true,
  );
});
