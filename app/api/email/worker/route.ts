import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { drainNoticeMail } from "../../../../lib/email/worker";
export const maxDuration = 300;
export async function GET(req: NextRequest) {
  const expected = process.env.CRON_SECRET,
    provided = req.headers.get("authorization") || "";
  if (
    !expected ||
    Buffer.byteLength(provided) !== Buffer.byteLength("Bearer " + expected) ||
    !timingSafeEqual(Buffer.from(provided), Buffer.from("Bearer " + expected))
  )
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  try {
    return NextResponse.json(await drainNoticeMail(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Processamento indisponível." },
      { status: 503 },
    );
  }
}
