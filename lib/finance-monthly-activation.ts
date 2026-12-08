import { multiClubEnabled } from './tenant-context';
import { prisma } from './db';
import { duePeriods } from './finance-recurrence';
import { writeSportsAudit } from './sports-audit';

/** Idempotent state transition. Never touches payments or settled charges. */
export async function activateMonthlyCharges(now = new Date(), actorId?: string) {
  const through = duePeriods(now);
  if (multiClubEnabled()) {
    // Batch by active club and require both charge and recurrence ownership.
    return prisma.$transaction(async tx => {
      const clubs = await tx.club.findMany({ where: { isActive: true }, select: { id: true } });
      let updated = 0;
      for (const club of clubs) {
        const result = await tx.financeCharge.updateMany({
          where: { clubId: club.id, recurrence: { clubId: club.id }, recurrenceId: { not: null }, period: { lte: through }, status: 'PENDING' },
          data: { status: 'OPEN' },
        });
        updated += result.count;
        if (actorId) await writeSportsAudit(tx, { clubId: club.id, actorId, entityType: 'FINANCE_MONTH_ACTIVATION', entityId: `${through}:${club.id}`, action: 'EXECUTED', after: { updatedCount: result.count, through } });
      }
      return { updated, through };
    });
  }
  return prisma.$transaction(async tx => {
    const result = await tx.financeCharge.updateMany({
      where: { recurrenceId: { not: null }, period: { lte: through }, status: 'PENDING' },
      data: { status: 'OPEN' },
    });
    if (actorId) await writeSportsAudit(tx, { clubId: null, actorId, entityType: 'FINANCE_MONTH_ACTIVATION', entityId: through, action: 'EXECUTED', after: { updatedCount: result.count, through } });
    return { updated: result.count, through };
  });
}
