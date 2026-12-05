import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { del } from '@vercel/blob';
import { prisma } from '../../../../../lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const actual = request.headers.get('authorization') || '';
  const expected = secret ? 'Bearer ' + secret : '';
  if (!secret || Buffer.byteLength(actual) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected)))
    return fail('Não autorizado.', 401);

  const token = process.env.FINANCE_PRIVATE_BLOB_READ_WRITE_TOKEN;
  const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z');
  try {
    const candidates = await prisma.athleteDocument.findMany({
      where: { retentionUntil: { lte: today }, blobPath: { not: null } },
      select: { id: true, clubId: true, athleteId: true, blobPath: true },
      orderBy: { retentionUntil: 'asc' },
      take: 25,
    });
    if (candidates.length === 0) return NextResponse.json({ purged: 0 }, { headers: { 'Cache-Control': 'no-store' } });
    if (!token || token === process.env.BLOB_READ_WRITE_TOKEN) return fail('Armazenamento privado não configurado.', 503);

    let purged = 0;
    for (const candidate of candidates) {
      const expectedPrefix = 'athlete-documents/' + candidate.clubId + '/' + candidate.athleteId + '/' + candidate.id + '/';
      if (!candidate.blobPath?.startsWith(expectedPrefix)) {
        console.error('[athlete-documents] retention_path_rejected', { documentId: candidate.id });
        continue;
      }
      // Commit logical expiry before touching Blob. If the DB commit fails, the object remains available.
      // If Blob deletion fails, blobPath stays present and the next cron run retries it.
      const expired = await prisma.$transaction(async tx => {
        await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "AthleteDocument" WHERE "id" = ${candidate.id} FOR UPDATE`;
        const current = await tx.athleteDocument.findUnique({
          where: { id: candidate.id },
          select: { id: true, blobPath: true, retentionUntil: true },
        });
        if (!current?.blobPath || current.blobPath !== candidate.blobPath || !current.retentionUntil || current.retentionUntil > today)
          return null;
        await tx.athleteDocument.update({ where: { id: candidate.id }, data: { status: 'EXPIRED' } });
        return current.blobPath;
      }, { maxWait: 5000, timeout: 30000 });
      if (!expired) continue;

      // External storage operation runs only after the database transaction committed.
      await del(expired, { token });
      await prisma.athleteDocument.updateMany({
        where: { id: candidate.id, status: 'EXPIRED', blobPath: expired },
        data: { blobPath: null, mimeType: null, sizeBytes: null, uploadedById: null },
      });
      purged += 1;
    }
    return NextResponse.json({ purged }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[athlete-documents] retention_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível aplicar a conservação documental.', 503);
  }
}
