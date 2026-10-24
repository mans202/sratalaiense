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
const logo = process.env.NEXT_PUBLIC_SRA_LOGO_URL || generated.logo || "",
  sponsor = process.env.NEXT_PUBLIC_SRA_SPONSOR_URL || generated.sponsor || "";
export const publicAssets = {
  logo: isPublicBlobImage(logo) ? logo : "/logo-sra.svg",
  sponsor: isPublicBlobImage(sponsor) ? sponsor : "",
};
