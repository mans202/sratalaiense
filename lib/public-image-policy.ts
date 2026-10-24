export const publicStoreId = "store_LRvz03A7JwQDvGWA";
export function validPublicImageKind(
  value: unknown,
): value is "logo" | "sponsor" {
  return value === "logo" || value === "sponsor";
}
export function imageMime(bytes: Uint8Array) {
  if (
    bytes.length >= 8 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)
  )
    return "image/png";
  if (
    bytes.length >= 3 &&
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255
  )
    return "image/jpeg";
  if (
    bytes.length >= 12 &&
    Buffer.from(bytes.slice(0, 4)).toString() === "RIFF" &&
    Buffer.from(bytes.slice(8, 12)).toString() === "WEBP"
  )
    return "image/webp";
  return null;
}

// Match the store identifier encoded by the pinned Blob SDK token format.
export function approvedPublicStoreToken(token: string | undefined) {
  return (
    !!token &&
    token.startsWith("vercel_blob_rw_" + publicStoreId.slice(6) + "_")
  );
}
