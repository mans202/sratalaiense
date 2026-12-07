export type MatchSheetStatus = 'OPEN' | 'CLOSED';
export type MatchLifecycleAction = 'closeSheet' | 'reopenSheet' | 'archive' | 'restore';

const REOPEN_ROLES = ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'COACH'] as const;
const ARCHIVE_ROLES = ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'COACH'] as const;

export function isMatchSheetWritable(sheetStatus: string, archivedAt: Date | string | null | undefined): boolean {
  return sheetStatus === 'OPEN' && archivedAt == null;
}

export function canReopenMatchSheet(role: string): boolean {
  return (REOPEN_ROLES as readonly string[]).includes(role);
}

export function canManageMatchArchive(role: string): boolean {
  return (ARCHIVE_ROLES as readonly string[]).includes(role);
}

export function isOperationalMatchStatus(status: string): boolean {
  return status === 'SCHEDULED' || status === 'COMPLETED';
}

export function validateMatchLifecycleAction(input: {
  action: MatchLifecycleAction;
  sheetStatus: string;
  archivedAt: Date | string | null | undefined;
  role: string;
  reason: unknown;
}): string | null {
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 500) return 'A nota de auditoria não pode exceder 500 caracteres.';
  if (input.action === 'closeSheet' && input.sheetStatus !== 'OPEN') return 'A ficha já está fechada.';
  if (input.action === 'reopenSheet') {
    if (!canReopenMatchSheet(input.role)) return 'Não tens permissão para reabrir esta ficha.';
    if (input.archivedAt != null) return 'Recupera o jogo antes de reabrir a ficha.';
    if (input.sheetStatus !== 'CLOSED') return 'A ficha já está aberta.';
  }
  if (input.action === 'archive' || input.action === 'restore') {
    if (!canManageMatchArchive(input.role)) return 'Não tens permissão para gerir o arquivo de jogos.';
    if (input.action === 'archive' && input.archivedAt != null) return 'O jogo já está arquivado.';
    if (input.action === 'restore' && input.archivedAt == null) return 'O jogo não está arquivado.';
  }
  if (input.action === 'closeSheet' && input.archivedAt != null) return 'Um jogo arquivado não pode ser fechado novamente.';
  return null;
}
