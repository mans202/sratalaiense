import { publicAssets } from "../public-assets";
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
// Existing Announcement email links retain their established origin behavior.
export function appOrigin() {
  const url = new URL(process.env.APP_URL || "https://sratalaiense.vercel.app");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("Invalid application origin");
  return url.origin;
}

// Activity notification email links are restricted to the official New Game domains.
export function activityAppOrigin() {
  const url = new URL(process.env.APP_URL || "https://www.newgameacademy.app");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !["https://newgameacademy.app", "https://www.newgameacademy.app"].includes(url.origin)
  )
    throw new Error("Unapproved activity email application origin");
  return url.origin;
}
export type InstitutionalEmail = {
  title: string;
  body: string;
  preheader?: string;
  recipientName?: string | null;
  action?: { label: string; url: string };
  footer?: string;
  origin?: string;
};
export function institutionalEmail(input: InstitutionalEmail) {
  const origin = input.origin || appOrigin();
  if (input.origin && !["https://newgameacademy.app", "https://www.newgameacademy.app"].includes(origin))
    throw new Error("Unapproved email template origin");
  if (input.action) {
    const url = new URL(input.action.url);
    if (url.origin !== origin || url.username || url.password)
      throw new Error("Invalid email action URL");
  }
  const title = escapeHtml(input.title),
    body = escapeHtml(input.body).replace(/\n/g, "<br>");
  const greeting = input.recipientName
    ? "Olá, " + input.recipientName + "."
    : "Olá.";
  const action = input.action
    ? `<table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#075d38" style="border-radius:8px"><a href="${escapeHtml(input.action.url)}" style="display:inline-block;padding:14px 22px;font:bold 16px Arial,sans-serif;color:#ffffff;text-decoration:none">${escapeHtml(input.action.label)}</a></td></tr></table><p style="font-size:13px;line-height:1.6;color:#465a52;overflow-wrap:anywhere">Se o botão não funcionar, abre esta ligação:<br><a style="color:#075d38" href="${escapeHtml(input.action.url)}">${escapeHtml(input.action.url)}</a></p>`
    : "";
  const brandImage = /\.(png|jpe?g)(?:[?#]|$)/i.test(publicAssets.logo)
    ? `<img src="${escapeHtml(publicAssets.logo)}" width="56" height="56" alt="SR Atalaiense" style="display:block;border:0;background:#ffffff;border-radius:8px;margin-bottom:12px">`
    : "";
  const footer =
    input.footer ||
    "Mensagem da plataforma desportiva da Sociedade Recreativa Atalaiense. Não partilhes ligações pessoais de acesso.";
  const text = [
    "SR ATALAIENSE — Escola de Futebol",
    "",
    input.title,
    "",
    greeting,
    "",
    input.body,
    "",
    input.action ? input.action.label + ": " + input.action.url : "",
    "",
    footer,
  ].join("\n");
  const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${title}</title><style>@media(max-width:620px){.email-shell{width:100%!important}.email-content{padding:24px 20px!important}}</style></head><body style="margin:0;padding:0;background:#f1f6f3;font:16px Arial,Helvetica,sans-serif;color:#183b2b"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(input.preheader || input.title)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f6f3"><tr><td align="center" style="padding:24px 12px"><table class="email-shell" role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d5e2d9;border-radius:12px"><tr><td style="padding:24px;background:#075d38;color:#ffffff">${brandImage}<strong style="font-size:18px">SR ATALAIENSE</strong><br><span style="font-size:14px">Escola de Futebol</span></td></tr><tr><td class="email-content" style="padding:32px"><h1 style="font-size:26px;line-height:1.3;margin:0 0 24px;color:#183b2b">${title}</h1><p style="line-height:1.6">${escapeHtml(greeting)}</p><p style="font-size:16px;line-height:1.7;color:#243c30">${body}</p>${action}</td></tr><tr><td style="padding:24px;border-top:1px solid #d5e2d9;font:13px/1.6 Arial,sans-serif;color:#465a52">${escapeHtml(footer)}<br><a style="color:#075d38" href="${origin}">Plataforma SR Atalaiense</a></td></tr></table></td></tr></table></body></html>`;
  return { html, text };
}
