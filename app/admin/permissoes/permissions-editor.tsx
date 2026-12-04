'use client';

import { useEffect, useState } from 'react';

type Club = { id: string; name: string };
type Role = 'CLUB_MANAGER' | 'ADMIN' | 'COORDINATOR' | 'ADMINISTRATIVE' | 'COACH' | 'GUARDIAN';
type Permission = { role: Role; area: string; action: string; allowed: boolean; locked?: boolean };
type Audit = { id: string; role: Role; area: string; action: string; previous: boolean | null; next: boolean; createdAt: string; actor: { name: string | null; email: string } };

const roles: Role[] = ['CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH', 'GUARDIAN'];
const roleNames: Record<Role, string> = {
  CLUB_MANAGER: 'Responsável do clube', ADMIN: 'Administrador', COORDINATOR: 'Coordenação',
  ADMINISTRATIVE: 'Administrativo', COACH: 'Treinador', GUARDIAN: 'Encarregado',
};
const names: Record<string, string> = {
  CLUB_SETTINGS: 'Definições do clube', USERS: 'Utilizadores', ATHLETES: 'Atletas',
  TEAMS: 'Equipas', PLANNING: 'Planeamento', TRAINING: 'Treinos', MATCHES: 'Jogos',
  EVALUATIONS: 'Avaliações', COMMUNICATIONS: 'Comunicações', FINANCE: 'Financeiro',
  FAMILY: 'Área familiar', TECHNICAL_COORDINATION: 'Coordenação técnica',
  VIEW: 'Consultar', CREATE: 'Criar', UPDATE: 'Editar', DELETE: 'Eliminar',
  PUBLISH: 'Publicar', VALIDATE: 'Validar', MANAGE: 'Gerir',
};

export default function ClubPermissionsEditor({ clubs }: { clubs: Club[] }) {
  const [clubId, setClubId] = useState(clubs[0]?.id || '');
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const query = clubId ? '?clubId=' + encodeURIComponent(clubId) : '';

  async function load() {
    if (!clubId) return;
    const response = await fetch('/api/admin/club-permissions' + query, { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Não foi possível carregar as permissões.');
    setPermissions(data.permissions);
    setAudit(data.audit);
  }

  useEffect(() => {
    void load().catch(error => setMessage(error instanceof Error ? error.message : 'Erro ao carregar.'));
  }, [clubId]);

  async function save() {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/club-permissions' + query, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ permissions }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível guardar.');
      await load();
      setMessage('Permissões guardadas. Alterações auditadas: ' + data.changed + '.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao guardar permissões.');
    } finally {
      setBusy(false);
    }
  }

  const areas = Array.from(new Set(permissions.map(item => item.area)));
  return <main className="users-admin">
    <header className="users-header"><div>
      <p className="users-eyebrow">ADMINISTRAÇÃO</p>
      <h1>Permissões do clube</h1>
      <p className="users-subtitle">Define o acesso de cada perfil por área e ação. As regras são guardadas por clube e registadas na auditoria.</p>
    </div></header>
    {clubs.length > 1 && <label>Clube
      <select value={clubId} onChange={event => setClubId(event.target.value)}>
        {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
      </select>
    </label>}
    {message && <p role="status">{message}</p>}
    <div style={{ overflowX: 'auto' }}>
      <table><thead><tr><th>Área</th><th>Ação</th>{roles.map(role => <th key={role}>{roleNames[role]}</th>)}</tr></thead>
        <tbody>{areas.flatMap(area => Array.from(new Set(permissions.filter(item => item.area === area).map(item => item.action))).map(action =>
          <tr key={area + ':' + action}>
            <th scope="row">{names[area] || area}</th><td>{names[action] || action}</td>
            {roles.map(role => {
              const item = permissions.find(value => value.role === role && value.area === area && value.action === action);
              const protectedManager = role === 'CLUB_MANAGER' && area === 'CLUB_SETTINGS' && action === 'MANAGE';
              return <td key={role}><input type="checkbox"
                aria-label={roleNames[role] + ' — ' + names[area] + ' — ' + names[action]}
                checked={item?.allowed || false} disabled={busy || !item || protectedManager || item.locked === true}
                onChange={event => setPermissions(old => old.map(value => value === item ? { ...value, allowed: event.target.checked } : value))}
              /></td>;
            })}
          </tr>
        ))}</tbody>
      </table>
    </div>
    <button type="button" disabled={busy || permissions.length === 0} onClick={() => void save()}>
      {busy ? 'A guardar…' : 'Guardar permissões'}
    </button>
    <section><h2>Auditoria recente</h2>
      {audit.length === 0 ? <p>Sem alterações registadas.</p> : <ul>{audit.map(entry =>
        <li key={entry.id}>{new Date(entry.createdAt).toLocaleString('pt-PT')} — {entry.actor.name || entry.actor.email}: {roleNames[entry.role]} · {names[entry.area]} / {names[entry.action]} ({entry.previous === null ? 'por omissão' : entry.previous ? 'permitido' : 'negado'} → {entry.next ? 'permitido' : 'negado'})</li>
      )}</ul>}
    </section>
  </main>;
}
