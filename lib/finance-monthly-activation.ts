import { prisma } from './db';
import { duePeriods } from './finance-recurrence';

/** Idempotent state transition. Never touches payments or settled charges. */
export async function activateMonthlyCharges(now = new Date()) {
  const through = duePeriods(now);
  const result = await prisma.financeCharge.updateMany({
    where: { recurrenceId: { not: null }, period: { lte: through }, status: 'PENDING' },
    data: { status: 'OPEN' },
  });
  return { updated: result.count, through };
}
