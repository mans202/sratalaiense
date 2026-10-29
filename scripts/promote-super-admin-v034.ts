/** Run only after a verified backup/restore, using a confirmed immutable user ID.
 * Does not delete records, reset passwords, or create an administrator. */
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const id = process.env.SRA_PRESERVE_ADMIN_USER_ID?.trim();
  if (!id || !process.env.SRA_CONFIRM_ADMIN_PROMOTION || process.env.SRA_CONFIRM_ADMIN_PROMOTION !== id)
    throw new Error('Explicit matching SRA_PRESERVE_ADMIN_USER_ID and SRA_CONFIRM_ADMIN_PROMOTION are required');
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, isActive: true } });
  if (!user || !user.isActive || !['ADMIN', 'SUPER_ADMIN'].includes(user.role))
    throw new Error('Confirmed active administrator ID not found; refusing promotion');
  if (user.role === 'ADMIN') {
    const changed = await prisma.user.updateMany({ where: { id, role: 'ADMIN', isActive: true }, data: { role: 'SUPER_ADMIN' } });
    if (changed.count !== 1) throw new Error('Administrator changed concurrently; refusing promotion');
  }
  const promoted = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (promoted?.role !== 'SUPER_ADMIN') throw new Error('Promotion verification failed');
  console.log('Verified SUPER_ADMIN promotion for confirmed user ID.');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
