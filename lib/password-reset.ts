import { randomBytes, createHash } from "node:crypto";
import { prisma } from "./db";
import { sendInstitutionalMail } from "./mail";
import { appOrigin } from "./email/template";
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function sendPasswordSetup(userId: string, email: string) {
  const base = appOrigin();
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  await prisma.passwordResetToken.create({
    data: { userId, tokenHash, expiresAt: new Date(Date.now() + 1800000) },
  });
  try {
    await sendInstitutionalMail(email, "Definir palavra-passe SR Atalaiense", {
      title: "Definir palavra-passe",
      body: "Recebemos um pedido para definir a tua palavra-passe. A ligação é pessoal, só pode ser utilizada uma vez e expira em 30 minutos. Se não fizeste este pedido, ignora esta mensagem.",
      action: {
        label: "Definir palavra-passe",
        url: base + "/definir-password?token=" + token,
      },
    });
  } catch (error) {
    await prisma.passwordResetToken.delete({ where: { tokenHash } });
    throw error;
  }
}
