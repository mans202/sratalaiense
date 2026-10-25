import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '../../../../lib/session';
import { canManageFinance } from '../../../../lib/finance-policy';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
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
    return NextResponse.json({ ...preview, readOnly: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Extrato CSV inválido. Usa as colunas data;referencia;valor e datas AAAA-MM-DD.' }, { status: 400 });
  }
}
