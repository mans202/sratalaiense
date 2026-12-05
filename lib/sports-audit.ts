import { Prisma } from '@prisma/client';

type AuditInput = {
  clubId?: string | null;
  actorId: string;
  entityType: 'ATHLETE' | 'MATCH_CALLUP' | 'EVALUATION' | 'MATCH_LIFECYCLE';
  entityId: string;
  action: string;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
};

function jsonValue(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === undefined || value === null) return Prisma.DbNull;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function writeSportsAudit(tx: Prisma.TransactionClient, input: AuditInput) {
  await tx.sportsAuditLog.create({
    data: {
      clubId: input.clubId ?? null,
      actorId: input.actorId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      before: jsonValue(input.before),
      after: jsonValue(input.after),
      metadata: jsonValue(input.metadata),
    },
  });
}
