import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { uploadClubLogo } from '../../../../lib/club-logo-upload';
import { sessionContext } from '../../../../lib/session';
import { prisma } from '../../../../lib/db';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { canAccessClub } from '../../../../lib/club-authorization-v034';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  const session = await sessionContext();
  if (!session || session.impersonator) return fail('Acesso negado.', 403);
  if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);
  const token = process.env.SRA_PUBLIC_BLOB_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
  if (!token || token === process.env.FINANCE_PRIVATE_BLOB_READ_WRITE_TOKEN) return fail('Armazenamento público não configurado.', 503);
  if (Number(request.headers.get('content-length') || 0) > 1024 * 1024) return fail('Ficheiro demasiado grande.', 413);
  try {
    const form = await request.formData();
    const clubId = form.get('clubId');
    const file = form.get('file');
    if (typeof clubId !== 'string' || !(file instanceof File) || file.size < 1 || file.size > 512 * 1024)
      return fail('Clube e imagem até 512 KB obrigatórios.', 400);
    const memberships = await prisma.clubMembership.findMany({ where: { userId: session.user.id, isActive: true, club: { isActive: true } }, select: { clubId: true, role: true, isActive: true } });
    if (!canAccessClub({ id: session.user.id, role: session.user.role, isActive: session.user.isActive, memberships }, clubId, 'manage_brand')) return fail('Sem permissão para o emblema deste clube.', 403);
    const club = await prisma.club.findUnique({ where: { id: clubId }, select: { id: true, isActive: true } });
    if (!club || (!club.isActive && session.user.role !== 'SUPER_ADMIN')) return fail('Clube inexistente.', 404);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const isPng = bytes.length > 8 && [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v);
    const isJpeg = bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const isWebp = bytes.length > 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP';
    const mime = isPng ? 'image/png' : isJpeg ? 'image/jpeg' : isWebp ? 'image/webp' : null;
    if (!mime || file.type !== mime) return fail('Imagem inválida. Usa PNG, JPG ou WebP.', 400);
    const ext = isPng ? 'png' : isJpeg ? 'jpg' : 'webp';
    let url: string;
    try {
      url = await uploadClubLogo({
        clubId: club.id, bytes, mime, ext, token,
        putBlob: (pathname, payload, options) => put(pathname, payload, options),
        saveUrl: async logoUrl => { await prisma.club.update({ where: { id: club.id }, data: { logoUrl } }); },
      });
    } catch (error) {
      console.error('[club-logo] persist_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
      return fail('Não foi possível guardar o logótipo do clube.', 503);
    }
    return NextResponse.json({ logoUrl: url }, { status: 201 });
  } catch (error) {
    console.error('[club-logo] upload_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível carregar o logótipo.', 503);
  }
}
