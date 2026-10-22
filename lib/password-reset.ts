import { randomBytes, createHash } from 'node:crypto';
import { prisma } from './db';
import { sendMail } from './mail';
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export async function sendPasswordSetup(userId: string, email: string) {
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  await prisma.passwordResetToken.create({
    data: { userId, tokenHash, expiresAt: new Date(Date.now() + 1800000) }
  });
  const base = process.env.APP_URL || 'https://sratalaiense.vercel.app';
  try {
    await sendMail(email, 'Definir palavra-passe SR Atalaiense', 'Abra o link: ' + base + '/definir-password?token=' + token);
  } catch (error) {
    await prisma.passwordResetToken.delete({ where: { tokenHash } });
    throw error;
  }
}
