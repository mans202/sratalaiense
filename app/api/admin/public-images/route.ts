import { NextRequest, NextResponse } from "next/server";
import { put, head } from "@vercel/blob";
import sharp from "sharp";
import { z } from "zod";
import { createHash } from "node:crypto";
import { currentUser } from "../../../../lib/session";
import {
  publicStoreId,
  approvedPublicStoreToken,
  validPublicImageKind,
  imageMime,
} from "../../../../lib/public-image-policy";
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN")
    return NextResponse.json(
      {
        error: "Apenas administradores podem publicar imagens institucionais.",
      },
      { status: 403 },
    );
  const origin = req.headers.get("origin");
  if (
    (origin &&
      origin !==
        new URL(req.url).protocol +
          "//" +
          (req.headers.get("host") || new URL(req.url).host)) ||
    req.headers.get("x-sra-public-upload") !== "1"
  )
    return NextResponse.json(
      { error: "Pedido não autorizado." },
      { status: 403 },
    );
  if (process.env.BLOB_STORE_ID !== publicStoreId)
    return NextResponse.json(
      { error: "O armazenamento público institucional não está configurado." },
      { status: 503 },
    );
  if (Number(req.headers.get("content-length") || 0) > 6 * 1024 * 1024)
    return NextResponse.json(
      { error: "A imagem deve ter no máximo 5 MB." },
      { status: 413 },
    );
  try {
    const form = await req.formData(),
      file = form.get("file"),
      kind = form.get("kind");
    const parsedKind = z.enum(["logo", "sponsor"]).safeParse(kind);
    if (
      !parsedKind.success ||
      !(file instanceof File) ||
      file.size < 1 ||
      file.size > 5 * 1024 * 1024
    )
      return NextResponse.json(
        { error: "Seleciona um emblema ou logótipo válido, até 5 MB." },
        { status: 400 },
      );
    const input = Buffer.from(await file.arrayBuffer());
    if (!imageMime(input))
      return NextResponse.json(
        { error: "Usa uma imagem PNG, JPEG ou WebP válida." },
        { status: 400 },
      );
    // Decode, bound dimensions and strip EXIF before any file becomes public.
    const body = await sharp(input, { limitInputPixels: 16000000 })
      .rotate()
      .resize({
        width: 1200,
        height: 1200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png()
      .toBuffer();
    const digest = createHash("sha256").update(body).digest("hex");
    const path = "brand/v020/" + parsedKind.data + "-" + digest + ".png";
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!approvedPublicStoreToken(token))
      throw new Error("Approved public store token is not configured.");
    let url: string;
    try {
      url = (
        await put(path, body, {
          access: "public",
          token,
          addRandomSuffix: false,
          allowOverwrite: false,
          contentType: "image/png",
        })
      ).url;
    } catch (error) {
      try {
        url = (await head(path, { token })).url;
      } catch {
        throw error;
      }
    }
    return NextResponse.json({ url, kind, public: true }, { status: 201 });
  } catch (error) {
    console.error("[public-image] upload_failed", {
      type: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      {
        error:
          "Não foi possível validar ou publicar a imagem. O original não foi alterado.",
      },
      { status: 422 },
    );
  }
}
