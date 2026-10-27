import { randomUUID } from 'node:crypto';

type PutBlob = (pathname: string, payload: Buffer, options: {
  access: 'public'; token: string; contentType: string;
  addRandomSuffix: false; allowOverwrite: false;
}) => Promise<{ url: string }>;

export async function uploadClubLogo(input: {
  clubId: string;
  bytes: Uint8Array;
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
  token: string;
  putBlob: PutBlob;
  saveUrl: (url: string) => Promise<void>;
}): Promise<string> {
  const blob = await input.putBlob(
    'clubs/' + input.clubId + '/logos/' + randomUUID() + '.' + input.ext,
    Buffer.from(input.bytes),
    { access: 'public', token: input.token, contentType: input.mime, addRandomSuffix: false, allowOverwrite: false },
  );
  await input.saveUrl(blob.url);
  return blob.url;
}
