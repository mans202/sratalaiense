import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sendPasswordSetup } from '../../../../lib/password-reset';
import {verifyTurnstile} from '../../../../lib/turnstile';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });

  if(!await verifyTurnstile(body?.captchaToken, 'password_reset'))return NextResponse.json({error:'Verificação de segurança inválida.'},{status:403});
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.isActive) {
      const recent = await prisma.passwordResetToken.count({
        where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 15 * 60_000) } }
      });
      if (recent < 2) {
        try {
          await sendPasswordSetup(user.id, email);
        } catch (error) {
          // Nunca registar emails, tokens, URLs de ligação ou mensagens SMTP que possam conter credenciais.
          console.error('[password-recovery] delivery_failed', {
            category: 'mail_or_token_persistence',
            errorType: error instanceof Error ? error.name : 'UnknownError'
          });
        }
      }
    }
  } catch (error) {
    // A resposta pública mantém-se genérica para evitar enumeração de contas.
    console.error('[password-recovery] lookup_failed', {
      category: 'database_lookup',
      errorType: error instanceof Error ? error.name : 'UnknownError'
    });
  }

  return NextResponse.json({ message: 'Se o endereço estiver registado, receberá instruções por email.' });
}
