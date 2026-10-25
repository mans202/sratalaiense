import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '../../../../lib/session';
import { canManageFinance } from '../../../../lib/finance-policy';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { prisma } from '../../../../lib/db';
import { suggestBankMatches } from '../../../../lib/finance-bank-matching';
import { previewBankStatementCsv } from '../../../../lib/finance-bank-csv';

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (!canManageFinance(user.role) || !financeOriginAllowed(request))
    return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  const size = Number(request.headers.get('content-length') || 0);
  if (size > 512_000) return NextResponse.json({ error: 'O ficheiro excede 512 KB.' }, { status: 413 });
  const csv = await request.text();
  try {
    const preview = previewBankStatementCsv(csv);
    const pending = await prisma.financePayment.findMany({
      where: { validationStatus: 'PENDING', method: 'BANK_TRANSFER' },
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
