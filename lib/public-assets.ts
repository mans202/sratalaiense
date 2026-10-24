import manifest from "./public-assets.generated.json";
const generated = manifest as {
  logo: string | null;
  sponsor: string | null;
  hostname: string | null;
};
// Only institutional branding is public. Never migrate athlete photos or documents here.
export function isPublicBlobImage(
  value: string,
  hostname = process.env.PUBLIC_BLOB_HOSTNAME || generated.hostname || "",
) {
  try {
    const url = new URL(value);
    return (
      !!hostname &&
      url.protocol === "https:" &&
      url.hostname === hostname &&
      url.hostname.endsWith(".public.blob.vercel-storage.com") &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      /\.(png|jpe?g|webp)$/i.test(url.pathname)
    );
  } catch {
    return false;
  }
}
// The club-approved originals were uploaded to /public on 2026-10-24.
// Prefer these immutable local assets over the previous v0.20 Blob manifest.
export const publicAssets = {
  logo: "/logo-sra.JPG",
  sponsor: "/sponsor-new-game.JPG",
};
