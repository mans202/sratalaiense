import { multiClubEnabled } from './tenant-context';
import { prisma } from './db';
import { duePeriods } from './finance-recurrence';

/** Idempotent state transition. Never touches payments or settled charges. */
export async function activateMonthlyCharges(now = new Date()) {
  if (multiClubEnabled()) throw new Error('MULTICLUB_FINANCE_CRON_NOT_ISOLATED');
  const through = duePeriods(now);
  const result = await prisma.financeCharge.updateMany({
    where: { recurrenceId: { not: null }, period: { lte: through }, status: 'PENDING' },
    data: { status: 'OPEN' },
  });
  return { updated: result.count, through };
}
