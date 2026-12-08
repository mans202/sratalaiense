import { NextRequest, NextResponse } from 'next/server';
import { del, put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canManageFinance } from '../../../../lib/finance-policy';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { detectReceiptMime, receiptExtension, MAX_FINANCE_RECEIPT_BYTES } from '../../../../lib/finance-receipt';
import { AthleteDocumentKind, AthleteDocumentStatus } from '@prisma/client';
import { canUploadAthleteDocument } from '../../../../lib/family-document-retention';
import { writeSportsAudit } from '../../../../lib/sports-audit';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'private, no-store' } });
const documentKinds = new Set<string>(Object.values(AthleteDocumentKind));
const isDateOnly = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00.000Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const privateToken = () => {
  const token = process.env.FINANCE_PRIVATE_BLOB_READ_WRITE_TOKEN;
  return token && token !== process.env.BLOB_READ_WRITE_TOKEN ? token : null;
};
async function authorization() {
  const session = await sessionContext();
  if (!session || session.impersonator) return { error: fail('Acesso negado.', 403) } as const;
  const global = session.user.role === 'SUPER_ADMIN';
  const scope = global ? null : await currentClubScope(session.user.id);
  if (!global && !scope) return { error: fail('Clube não autorizado.', 403) } as const;
  const guardian = scope?.role === 'GUARDIAN';
  const manager = canManageFinance(scope?.role ?? session.user.role);
  if (!guardian && !manager && !global) return { error: fail('Acesso negado.', 403) } as const;
  return { session, scope, global, guardian, manager } as const;
}

export async function GET() {
  try {
    const auth = await authorization();
    if ('error' in auth) return auth.error;
    const where = {
      ...(auth.scope ? { clubId: auth.scope.clubId } : {}),
      ...(auth.guardian ? { athlete: { guardians: { some: { userId: auth.session.user.id } } } } : {}),
    };
    const [documents, athletes, clubs] = await Promise.all([
      prisma.athleteDocument.findMany({
      where,
      select: {
        id: true, clubId: true, athleteId: true, kind: true, status: true, isRequired: true,
        dueAt: true, retentionUntil: true, mimeType: true, sizeBytes: true, uploadedAt: true, blobPath: true,
        consentAt: auth.guardian ? false : true, reviewedAt: true,
        reviewNote: auth.guardian ? false : true, createdAt: true, updatedAt: true,
        athlete: { select: { id: true, name: true, fullName: true, displayName: true } },
        ...(auth.global ? { club: { select: { id: true, name: true } } } : {}),
      },
      orderBy: [{ athlete: { fullName: 'asc' } }, { kind: 'asc' }],
      take: 500,
      }),
      auth.guardian ? Promise.resolve([]) : prisma.athlete.findMany({
        where: { isActive: true, ...(auth.scope ? { clubId: auth.scope.clubId } : {}) },
        select: { id: true, name: true, clubId: true },
        orderBy: { name: 'asc' },
        take: 1000,
      }),
      auth.global ? prisma.club.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }) : Promise.resolve([]),
    ]);
    return NextResponse.json({ documents: documents.map(({ blobPath, ...document }) => ({ ...document, hasFile: Boolean(blobPath) })), athletes, clubs, global: auth.global }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('[athlete-documents] list_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível carregar os documentos.', 503);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorization();
    if ('error' in auth) return auth.error;
    if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);

    if (request.headers.get('content-type')?.includes('application/json')) {
      if (!auth.manager && !auth.global) return fail('Apenas a administração pode pedir documentos.', 403);
      const body = await request.json().catch(() => null);
      const athleteId = typeof body?.athleteId === 'string' ? body.athleteId.trim() : '';
      const kind = typeof body?.kind === 'string' ? body.kind : '';
      const clubId = auth.scope?.clubId ?? (auth.global && typeof body?.clubId === 'string' ? body.clubId.trim() : '');
      const dueAt = body?.dueAt === '' || body?.dueAt == null ? null : body.dueAt;
      const retentionUntil = body?.retentionUntil;
      if (!athleteId || !clubId || !documentKinds.has(kind) ||
          (dueAt !== null && !isDateOnly(dueAt)) || !isDateOnly(retentionUntil) ||
          typeof body?.isRequired !== 'boolean')
        return fail('Dados do requisito documental inválidos.', 400);
      if (auth.scope && clubId !== auth.scope.clubId) return fail('Clube não autorizado.', 403);
      const athlete = await prisma.athlete.findFirst({ where: { id: athleteId, clubId }, select: { id: true } });
      if (!athlete) return fail('Atleta não encontrado neste clube.', 404);
      const document = await prisma.$transaction(async tx => {
        const key = { clubId_athleteId_kind: { clubId, athleteId, kind: kind as AthleteDocumentKind } };
        const previous = await tx.athleteDocument.findUnique({ where: key, select: { id: true, status: true, isRequired: true, dueAt: true, retentionUntil: true } });
        const saved = await tx.athleteDocument.upsert({
          where: key,
          create: {
            clubId, athleteId, kind: kind as AthleteDocumentKind, isRequired: body.isRequired,
            dueAt: dueAt ? new Date(dueAt + 'T12:00:00.000Z') : null,
            retentionUntil: new Date(retentionUntil + 'T12:00:00.000Z'),
          },
          update: {
            isRequired: body.isRequired,
            dueAt: dueAt ? new Date(dueAt + 'T12:00:00.000Z') : null,
            retentionUntil: new Date(retentionUntil + 'T12:00:00.000Z'),
          },
          select: { id: true, athleteId: true, kind: true, status: true, isRequired: true, dueAt: true, retentionUntil: true },
        });
        await writeSportsAudit(tx, {
          clubId, actorId: auth.session.user.id, entityType: 'ATHLETE_DOCUMENT', entityId: saved.id,
          action: previous ? 'REQUIREMENT_UPDATED' : 'REQUIREMENT_CREATED',
          before: previous ? { status: previous.status, isRequired: previous.isRequired, dueAt: previous.dueAt, retentionUntil: previous.retentionUntil } : null,
          after: { kind: saved.kind, status: saved.status, isRequired: saved.isRequired, dueAt: saved.dueAt, retentionUntil: saved.retentionUntil },
          metadata: { athleteId },
        });
        return saved;
      });
      return NextResponse.json({ document }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
    }

    if (request.headers.get('x-sra-document-upload') !== '1') return fail('Pedido de upload não autorizado.', 403);
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_FINANCE_RECEIPT_BYTES + 1024 * 1024) return fail('Ficheiro demasiado grande.', 413);
    const form = await request.formData().catch(() => null);
    const documentId = form?.get('documentId');
    const file = form?.get('file');
    if (typeof documentId !== 'string' || !(file instanceof File) || file.size < 1 || file.size > MAX_FINANCE_RECEIPT_BYTES)
      return fail('Documento ou ficheiro inválido.', 400);
    if (auth.guardian && form?.get('consent') !== 'yes')
      return fail('Confirma que estás autorizado a enviar este documento.', 400);
    const existing = await prisma.athleteDocument.findFirst({
      where: { id: documentId, ...(auth.scope ? { clubId: auth.scope.clubId } : {}) },
      select: { id: true, clubId: true, athleteId: true, status: true, blobPath: true, mimeType: true, sizeBytes: true, retentionUntil: true },
    });
    if (!existing) return fail('Documento não disponível para substituição.', 404);
    if (!canUploadAthleteDocument(existing.status, existing.retentionUntil, new Date()))
      return fail('Documento aprovado ou expirado; não é possível substituir o ficheiro.', 409);
    if (auth.guardian) {
      const link = await prisma.guardianLink.findUnique({
        where: { userId_athleteId: { userId: auth.session.user.id, athleteId: existing.athleteId } },
        select: { athleteId: true },
      });
      if (!link) return fail('Documento não encontrado.', 404);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = detectReceiptMime(bytes);
    if (!mime || file.type !== mime) return fail('Formato não permitido. Usa PDF, PNG, JPEG ou WebP.', 400);
    const token = privateToken();
    if (!token) return fail('Armazenamento privado não configurado.', 503);
    const path = 'athlete-documents/' + existing.clubId + '/' + existing.athleteId + '/' + existing.id + '/' + randomUUID() + '.' + receiptExtension(mime);
    const blob = await put(path, Buffer.from(bytes), {
      access: 'private', token, contentType: mime, addRandomSuffix: false, allowOverwrite: false,
    });
    try {
      const updated = await prisma.$transaction(async tx => {
        const result = await tx.athleteDocument.updateMany({
          where: { id: existing.id, clubId: existing.clubId, status: existing.status, blobPath: existing.blobPath },
          data: {
            status: AthleteDocumentStatus.SUBMITTED, blobPath: blob.pathname, mimeType: mime, sizeBytes: file.size,
            uploadedById: auth.session.user.id, uploadedAt: new Date(), consentAt: auth.guardian ? new Date() : null,
            reviewedById: null, reviewedAt: null, reviewNote: null,
          },
        });
        if (result.count !== 1) return false;
        await writeSportsAudit(tx, {
          clubId: existing.clubId, actorId: auth.session.user.id, entityType: 'ATHLETE_DOCUMENT', entityId: existing.id,
          action: existing.blobPath ? 'FILE_REPLACED' : 'FILE_UPLOADED',
          before: { status: existing.status, mimeType: existing.mimeType, sizeBytes: existing.sizeBytes, hasFile: Boolean(existing.blobPath) },
          after: { status: AthleteDocumentStatus.SUBMITTED, mimeType: mime, sizeBytes: file.size, hasFile: true },
          metadata: { athleteId: existing.athleteId, guardianUpload: auth.guardian },
        });
        return true;
      });
      if (!updated) {
        await del(blob.pathname, { token });
        return fail('O estado do documento mudou. Atualiza a página e tenta novamente.', 409);
      }
      if (existing.blobPath) {
        try { await del(existing.blobPath, { token }); } catch { /* Old-file cleanup can be reconciled during retention review. */ }
      }
    } catch (error) {
      try { await del(blob.pathname, { token }); } catch { /* Storage cleanup can be reconciled by the retention process. */ }
      throw error;
    }
    return NextResponse.json({ uploaded: true }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('[athlete-documents] write_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível guardar o documento.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorization();
    if ('error' in auth) return auth.error;
    if ((!auth.manager && !auth.global) || !financeOriginAllowed(request)) return fail('Acesso negado.', 403);
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const status = typeof body?.status === 'string' ? body.status : '';
    const reviewNote = typeof body?.reviewNote === 'string' ? body.reviewNote.trim() : '';
    if (!id || !['APPROVED', 'REJECTED', 'EXPIRED'].includes(status) || reviewNote.length > 300 ||
        (status === 'REJECTED' && reviewNote.length < 3))
      return fail('Decisão documental inválida.', 400);
    const previous = await prisma.athleteDocument.findFirst({
      where: { id, ...(auth.scope ? { clubId: auth.scope.clubId } : {}) },
      select: { id: true, clubId: true, athleteId: true, status: true, reviewNote: true },
    });
    if (!previous) return fail('Documento não encontrado.', 404);
    const updated = await prisma.$transaction(async tx => {
      const result = await tx.athleteDocument.updateMany({
        where: { id, clubId: previous.clubId, status: previous.status },
        data: {
          status: status as AthleteDocumentStatus,
          reviewedById: auth.session.user.id, reviewedAt: new Date(),
          reviewNote: reviewNote || null,
        },
      });
      if (result.count !== 1) return false;
      await writeSportsAudit(tx, {
        clubId: previous.clubId, actorId: auth.session.user.id, entityType: 'ATHLETE_DOCUMENT', entityId: id,
        action: 'REVIEWED', before: { status: previous.status, reviewNote: previous.reviewNote },
        after: { status, reviewNote: reviewNote || null }, metadata: { athleteId: previous.athleteId },
      });
      return true;
    });
    if (!updated) return fail('Documento alterado em simultâneo. Atualiza a página.', 409);
    return NextResponse.json({ updated: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('[athlete-documents] review_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível atualizar o documento.', 503);
  }
}
