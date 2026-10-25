import { notFound, redirect } from 'next/navigation';
import { currentUser } from '../../../lib/session';
import { canManageFinance } from '../../../lib/finance-policy';
import FinanceReportClient from './finance-report-client';

export default async function FinanceReportsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!canManageFinance(user.role)) notFound();
  return <FinanceReportClient />;
}
