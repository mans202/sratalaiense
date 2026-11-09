import { NextRequest, NextResponse } from 'next/server';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canManageFinance } from '../../../../lib/finance-policy';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { prisma } from '../../../../lib/db';
import { suggestBankMatches } from '../../../../lib/finance-bank-matching';
import { previewBankStatementCsv } from '../../../../lib/finance-bank-csv';

export async function POST(request: NextRequest) {
  const session = await sessionContext();
  const user = session?.user;
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  const global = user.role === 'SUPER_ADMIN' && !session?.impersonator;
  const scope = global ? null : await currentClubScope(user.id);
  if (!global && (!scope || !canManageFinance(scope.role))) return NextResponse.json({ error: 'Clube não autorizado.' }, { status: 403 });
  if (!global && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VIEW' })) return NextResponse.json({ error: 'Sem permissão para consultar o financeiro.' }, { status: 403 });
  if (!financeOriginAllowed(request))
    return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  const size = Number(request.headers.get('content-length') || 0);
  if (size > 512_000) return NextResponse.json({ error: 'O ficheiro excede 512 KB.' }, { status: 413 });
  const csv = await request.text();
  try {
    const preview = previewBankStatementCsv(csv);
    const pending = await prisma.financePayment.findMany({
      where: { validationStatus: 'PENDING', method: 'BANK_TRANSFER', ...(scope ? { clubId: scope.clubId } : {}) },
      select: { id: true, amountCents: true, reference: true,
        charge: { select: { description: true, athlete: { select: { name: true } } } } },
      take: 200,
    });
    const candidates = pending.map(p => ({
      id: p.id, amountCents: p.amountCents, reference: p.reference,
      athlete: p.charge.athlete.name, description: p.charge.description,
    }));
    const rows = preview.rows.map(row => ({ ...row, suggestions: suggestBankMatches(row, candidates) }));
    return NextResponse.json({ ...preview, rows, readOnly: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Extrato CSV inválido. Usa as colunas data;referencia;valor e datas AAAA-MM-DD.' }, { status: 400 });
  }
}
