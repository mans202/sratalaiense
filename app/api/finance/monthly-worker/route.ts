import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { activateMonthlyCharges } from '../../../../lib/finance-monthly-activation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const actual = request.headers.get('authorization') || '';
  const expected = secret ? 'Bearer ' + secret : '';
  if (!secret || Buffer.byteLength(actual) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  try {
    const result = await activateMonthlyCharges();
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[finance] monthly_cron_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return NextResponse.json({ error: 'Automatização indisponível.' }, { status: 503 });
  }
}
