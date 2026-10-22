import { PrismaClient } from '@prisma/client';
import { sendPasswordSetup } from '../lib/password-reset';
const prisma = new PrismaClient();
async function main() {
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email || !email.includes('@')) throw new Error('Defina INITIAL_ADMIN_EMAIL');
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) throw new Error('Configure SMTP antes de criar o administrador');
  const user = await prisma.user.upsert({ where: { email }, create: { email, role: 'ADMIN' }, update: { role: 'ADMIN' } });
  await sendPasswordSetup(user.id, email);
  process.stdout.write('Convite de definição de palavra-passe enviado ao administrador.\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
