import { NextResponse } from 'next/server';
import { get } from '@vercel/blob';
import { prisma } from '../../../../../../lib/db';
import { sessionContext } from '../../../../../../lib/session';
import { currentClubScope } from '../../../../../../lib/tenant-context';
import { canManageFinance } from '../../../../../../lib/finance-policy';
import { canDownloadAthleteDocument } from '../../../../../../lib/family-document-retention';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'private, no-store' } });
const privateToken = () => {
  const token = process.env.FINANCE_PRIVATE_BLOB_READ_WRITE_TOKEN;
  return token && token !== process.env.BLOB_READ_WRITE_TOKEN ? token : null;
};

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await sessionContext();
    if (!session || session.impersonator) return fail('Acesso negado.', 403);
    const global = session.user.role === 'SUPER_ADMIN';
    const scope = global ? null : await currentClubScope(session.user.id);
    if (!global && !scope) return fail('Documento não encontrado.', 404);
    if (!global && !canManageFinance(scope?.role ?? session.user.role) && scope?.role !== 'GUARDIAN')
      return fail('Documento não encontrado.', 404);
    const { id } = await context.params;
    if (!id) return fail('Documento não encontrado.', 404);
    const document = await prisma.athleteDocument.findFirst({
      where: { id, ...(scope ? { clubId: scope.clubId } : {}) },
      select: {
        id: true, clubId: true, athleteId: true, blobPath: true, mimeType: true, retentionUntil: true, status: true,
        athlete: { select: { guardians: { where: { userId: session.user.id }, select: { userId: true } } } },
      },
    });
    if (!document?.blobPath) return fail('Documento não encontrado.', 404);
    if (scope?.role === 'GUARDIAN' && document.athlete.guardians.length === 0) return fail('Documento não encontrado.', 404);
    if (!canDownloadAthleteDocument(document.status, document.retentionUntil, new Date()))
      return fail('O prazo de conservação deste documento terminou.', 410);
    const expectedPrefix = 'athlete-documents/' + document.clubId + '/' + document.athleteId + '/' + document.id + '/';
    if (!document.blobPath.startsWith(expectedPrefix)) return fail('Documento não encontrado.', 404);
    const token = privateToken();
    if (!token) return fail('Armazenamento privado não configurado.', 503);
    const result = await get(document.blobPath, { access: 'private', token });
    if (!result || result.statusCode !== 200) return fail('Documento não encontrado.', 404);
    const mime = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(result.blob.contentType)
      ? result.blob.contentType : 'application/octet-stream';
    const extension = mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'bin';
    return new NextResponse(result.stream, {
      headers: {
        'Content-Type': mime,
        'Content-Disposition': 'attachment; filename="documento.' + extension + '"',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': 'sandbox',
      },
    });
  } catch (error) {
    console.error('[athlete-documents] download_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível obter o documento.', 503);
  }
}
