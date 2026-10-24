/** Build-only publisher: a fixed allowlist of already-public institutional assets. */
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { put, head, BlobNotFoundError } from "@vercel/blob";
import {
  publicStoreId,
  approvedPublicStoreToken,
} from "../lib/public-image-policy";
async function main() {
  if (process.env.PUBLISH_PUBLIC_BRANDING !== "true") {
    console.log(
      "[branding] Public upload disabled; using the checked-in safe fallback.",
    );
    return;
  }
  if (
    process.env.BLOB_STORE_ID !== publicStoreId ||
    !approvedPublicStoreToken(process.env.BLOB_READ_WRITE_TOKEN)
  )
    throw new Error("Approved public store configuration is missing.");
  async function publish(kind: "logo" | "sponsor", body: Buffer) {
    const path =
      "brand/v020/" +
      kind +
      "-" +
      createHash("sha256").update(body).digest("hex") +
      ".png";
    try {
      return (await head(path)).url;
    } catch (error) {
      if (!(error instanceof BlobNotFoundError)) throw error;
    }
    try {
      return (
        await put(path, body, {
          access: "public",
          addRandomSuffix: false,
          allowOverwrite: false,
          contentType: "image/png",
        })
      ).url;
    } catch (error) {
      try {
        return (await head(path)).url;
      } catch {
        throw error;
      }
    }
  }
  // Reuse the repository's existing vector emblem; do not redraw or publish private photos.
  const logo = await publish(
    "logo",
    await sharp(await readFile("public/logo-sra.svg"), {
      limitInputPixels: 16000000,
    })
      .resize(400, 400)
      .png()
      .toBuffer(),
  );
  let sponsor: string | null = null;
  let sponsorPng: Buffer | null = null;
  try {
    const source = await readFile("public/sponsor-new-game.jpg");
    sponsorPng = await sharp(source, { limitInputPixels: 16000000 })
      .resize({
        width: 400,
        height: 400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png()
      .toBuffer();
  } catch {
    console.warn(
      "[branding] Sponsor original could not be decoded; keep the existing text attribution and preserve the original.",
    );
  }
  if (sponsorPng) sponsor = await publish("sponsor", sponsorPng);
  const manifest = { logo, sponsor, hostname: new URL(logo).hostname };
  await writeFile(
    "lib/public-assets.generated.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
  console.log("[branding] Public asset manifest: " + JSON.stringify(manifest));
}
main().catch(() => {
  console.error(
    "[branding] Public publication failed. No originals were changed.",
  );
  process.exitCode = 1;
});
