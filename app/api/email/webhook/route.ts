import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { prisma } from "../../../../lib/db";
export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret)
    return NextResponse.json({ error: "Indisponível." }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 65536)
    return NextResponse.json({ error: "Pedido inválido." }, { status: 413 });
  let event: ReturnType<Resend["webhooks"]["verify"]>;
  try {
    event = new Resend(
      process.env.RESEND_API_KEY || "re_verification_only",
    ).webhooks.verify({
      payload: raw,
      headers: {
        id: req.headers.get("svix-id") || "",
        timestamp: req.headers.get("svix-timestamp") || "",
        signature: req.headers.get("svix-signature") || "",
      },
      webhookSecret: secret,
    });
  } catch {
    return NextResponse.json(
      { error: "Assinatura inválida." },
      { status: 400 },
    );
  }
  if (
    ![
      "email.delivered",
      "email.bounced",
      "email.failed",
      "email.complained",
    ].includes(event.type)
  )
    return NextResponse.json({ ok: true });
  const emailId = "email_id" in event.data ? event.data.email_id : null;
  if (typeof emailId !== "string")
    return NextResponse.json({ error: "Evento inválido." }, { status: 400 });
  let job = await prisma.emailDelivery.findFirst({
    where: { provider: "resend", providerMessageId: emailId },
  });
  if (!job) {
    const attempt = await prisma.emailAttempt.findFirst({
      where: { providerMessageId: emailId },
      select: { deliveryId: true },
    });
    if (attempt)
      job = await prisma.emailDelivery.findUnique({
        where: { id: attempt.deliveryId },
      });
  }
  if (!job)
    return NextResponse.json(
      { error: "Entrega ainda não disponível." },
      { status: 503 },
    );
  const occurredAt = new Date(event.created_at);
  if (Number.isNaN(occurredAt.getTime()))
    return NextResponse.json({ error: "Evento inválido." }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      await tx.emailDeliveryEvent.create({
        data: {
          id: req.headers.get("svix-id")!,
          deliveryId: job!.id,
          type: event.type,
          occurredAt,
        },
      });
      if (job!.providerMessageId !== emailId) return; // An older resend wave is retained in the event log without changing the current wave.
      const status =
        event.type === "email.delivered"
          ? "DELIVERED"
          : event.type === "email.failed"
            ? "FAILED"
            : "BOUNCED";
      await tx.emailDelivery.updateMany({
        where: {
          id: job!.id,
          status: { notIn: ["BOUNCED", "CANCELLED"] },
          ...(status === "FAILED"
            ? { status: { in: ["ACCEPTED", "PROCESSING"] } }
            : {}),
        },
        data: {
          status,
          ...(status === "DELIVERED"
            ? { deliveredAt: occurredAt }
            : { lastErrorCode: event.type.toUpperCase().replace(".", "_") }),
        },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    )
      return NextResponse.json({ ok: true });
    return NextResponse.json(
      { error: "Evento não registado." },
      { status: 503 },
    );
  }
}
