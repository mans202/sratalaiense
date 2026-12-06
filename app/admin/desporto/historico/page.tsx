import Link from 'next/link';
import '../sports-admin.css';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';

const entityTypes = ['ATHLETE', 'MATCH_CALLUP', 'EVALUATION', 'MATCH_LIFECYCLE'] as const;

type Props = {
  searchParams?: Promise<{ type?: string; cursor?: string }>;
};

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function eventTitle(row: {
  entityType: string;
  entityId: string;
  action: string;
  before: unknown;
  after: unknown;
  metadata: unknown;
}) {
  const before = objectValue(row.before);
  const after = objectValue(row.after);
  const metadata = objectValue(row.metadata);
  if (row.entityType === 'ATHLETE') return String(after.name || before.name || row.entityId);
  if (row.entityType === 'MATCH_CALLUP') return String(metadata.athleteName || row.entityId);
  if (row.entityType === 'MATCH_LIFECYCLE') return String(metadata.opponent || row.entityId);
  return String(metadata.athleteId || row.entityId);
}

function actionTitle(action: string) {
  const labels: Record<string, string> = {
    DEACTIVATED: 'Atleta desativado',
    REACTIVATED: 'Atleta reativado',
    CALLED_UP: 'Atleta convocado',
    REMOVED_FROM_CALLUP: 'Removido da convocatória',
    CREATED_DRAFT: 'Avaliação criada em rascunho',
    UPDATED_DRAFT: 'Rascunho atualizado',
    PUBLISHED: 'Avaliação publicada',
    REOPENED: 'Avaliação reaberta',
    SHEET_CLOSED: 'Ficha de jogo fechada',
    SHEET_REOPENED: 'Ficha de jogo reaberta',
    MATCH_ARCHIVED: 'Jogo eliminado (arquivado)',
    MATCH_RESTORED: 'Jogo recuperado',
  };
  return labels[action] || action.replaceAll('_', ' ').toLocaleLowerCase('pt-PT');
}

export default async function SportsAuditHistoryPage({ searchParams }: Props) {
  const user = await currentUser();
  if (!user) {
    return <main className="sports-admin"><h1>Histórico de operações</h1><p role="alert">Inicia sessão para consultar esta área.</p><Link href="/login">Entrar</Link></main>;
  }

  const isSuperAdmin = user.role === 'SUPER_ADMIN';
  const scope = isSuperAdmin ? null : await currentClubScope(user.id);
  if (!isSuperAdmin && !scope) {
    return <main className="sports-admin"><h1>Histórico de operações</h1><p role="alert">Não foi possível determinar o clube autorizado.</p></main>;
  }
  const role = isSuperAdmin ? 'SUPER_ADMIN' : scope!.role;
  if (!['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR'].includes(role)) {
    return <main className="sports-admin"><h1>Histórico de operações</h1><p role="alert">Não tens permissões para consultar o histórico de operações.</p></main>;
  }
  if (scope && !await canPerformClubAction({
    userId: user.id,
    clubId: scope.clubId,
    role,
    area: 'ATHLETES',
    action: 'VIEW',
  })) {
    return <main className="sports-admin"><h1>Histórico de operações</h1><p role="alert">Não tens permissões para consultar o histórico deste clube.</p></main>;
  }

  const params = searchParams ? await searchParams : {};
  const entityType = entityTypes.find(value => value === params.type);
  const cursor = typeof params.cursor === 'string' ? params.cursor : undefined;
  const rows = await prisma.sportsAuditLog.findMany({
    where: {
      ...(scope ? { clubId: scope.clubId } : {}),
      ...(entityType ? { entityType } : {}),
    },
    include: { actor: { select: { name: true, email: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 51,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > 50;
  const logs = rows.slice(0, 50);
  const nextCursor = hasMore ? logs[logs.length - 1]?.id : null;
  const filterHref = (type?: string) => type
    ? '/admin/desporto/historico?type=' + encodeURIComponent(type)
    : '/admin/desporto/historico';

  return <main className="sports-admin">
    <div className="eyebrow">ADMINISTRAÇÃO DESPORTIVA</div>
    <h1>Histórico de operações</h1>
    <p className="muted">Registo cronológico das alterações a atletas, convocatórias, avaliações e fichas de jogo. Os registos são preservados para auditoria.</p>
    <nav aria-label="Navegação da administração desportiva" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '16px 0' }}>
      <Link href="/admin/desporto">Voltar a atletas e equipas</Link>
    </nav>
    <section className="sports-panel">
      <div className="sports-tabs" aria-label="Filtrar histórico">
        <Link href={filterHref()}>Todos</Link>
        <Link href={filterHref('ATHLETE')}>Atletas</Link>
        <Link href={filterHref('MATCH_CALLUP')}>Convocatórias</Link>
        <Link href={filterHref('EVALUATION')}>Avaliações</Link>
        <Link href={filterHref('MATCH_LIFECYCLE')}>Fichas de jogo</Link>
      </div>
      <p className="muted">{logs.length} registos nesta página{scope ? '' : ' · Todos os clubes'}</p>
      {logs.length === 0 && <p className="sports-no-results">Ainda não existem operações registadas para este âmbito.</p>}
      <div style={{ display: 'grid', gap: 12 }}>
        {logs.map(row => <article key={row.id} className="sports-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <strong>{eventTitle(row)}</strong>
              <p style={{ margin: '6px 0' }}>{actionTitle(row.action)} · {row.entityType === 'ATHLETE' ? 'Atleta' : row.entityType === 'MATCH_CALLUP' ? 'Convocatória' : row.entityType === 'EVALUATION' ? 'Avaliação' : 'Ficha de jogo'}</p>
              <small className="muted">{new Date(row.createdAt).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })} · {row.actor?.name || row.actor?.email || 'Utilizador'}{!scope && row.clubId ? ' · Clube ' + row.clubId : ''}</small>
            </div>
            <details>
              <summary>Ver detalhes</summary>
              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: '100%', fontSize: 12 }}>{JSON.stringify({ before: row.before, after: row.after, metadata: row.metadata }, null, 2)}</pre>
            </details>
          </div>
        </article>)}
      </div>
      {nextCursor && <nav aria-label="Paginação do histórico" style={{ marginTop: 16 }}>
        <Link href={'/admin/desporto/historico?' + new URLSearchParams({ ...(entityType ? { type: entityType } : {}), cursor: nextCursor }).toString()}>Registos anteriores</Link>
      </nav>}
    </section>
  </main>;
}
