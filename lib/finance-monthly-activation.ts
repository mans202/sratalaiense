import { multiClubEnabled } from './tenant-context';
import { prisma } from './db';
import { duePeriods } from './finance-recurrence';

/** Idempotent state transition. Never touches payments or settled charges. */
export async function activateMonthlyCharges(now = new Date()) {
  if (multiClubEnabled()) {
    // Batch by active club and require both charge and recurrence ownership.
    const through = duePeriods(now);
    const clubs = await prisma.club.findMany({ where: { isActive: true }, select: { id: true } });
    let updated = 0;
    for (const club of clubs) {
      const result = await prisma.financeCharge.updateMany({
        where: { clubId: club.id, recurrence: { clubId: club.id }, recurrenceId: { not: null }, period: { lte: through }, status: 'PENDING' },
        data: { status: 'OPEN' },
      });
      updated += result.count;
    }
    return { updated, through };
  }
  const through = duePeriods(now);
  const result = await prisma.financeCharge.updateMany({
    where: { recurrenceId: { not: null }, period: { lte: through }, status: 'PENDING' },
    data: { status: 'OPEN' },
  });
  return { updated: result.count, through };
}
