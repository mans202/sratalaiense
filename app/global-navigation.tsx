import Link from "next/link";
import ActiveNavLink from "./components/active-nav-link";
import MobileNavigation from "./mobile-navigation";
import PublicBrandImage from "./components/public-brand-image";
import { publicAssets } from "../lib/public-assets";
import { sessionContext } from "../lib/session";
import { prisma } from "../lib/db";
const icons: { [key: string]: string } = {
  home: "⌂",
  dashboard: "▦",
  athletes: "♙",
  teams: "♧",
  evaluations: "▤",
  history: "◷",
  matches: "⚽",
  trainings: "◫",
  users: "♙",
  notifications: "◉",
  login: "→",
  finance: "€",
  documents: "▧",
};
function NavItem({href,icon,label}:{href:string;icon:string;label:string}) {
 return <ActiveNavLink href={href} icon={icons[icon]} label={label}/>;
}
export default async function GlobalNavigation() {
  const session = await sessionContext(),
    user = session?.user;
  const users =
    user?.role === "SUPER_ADMIN" && !session?.impersonator
      ? await prisma.user.findMany({
          where: { role: { not: "SUPER_ADMIN" } },
          select: { id: true, name: true, email: true, role: true },
          orderBy: { email: "asc" },
        })
      : [];
  return (
    <>
      <MobileNavigation />
      <aside className="app-sidebar" id="sra-mobile-navigation" aria-label="Menu da plataforma">
        <div className="sidebar-brand">
          <Link href="/" aria-label="SR Atalaiense — início">
            <PublicBrandImage
              src={publicAssets.logo}
              fallback="/logo-sra.svg"
              alt=""
              width={44}
              height={44}
            />
            <span>
              <strong>SR ATALAIENSE</strong>
              <small>Escola de Futebol</small>
            </span>
          </Link>
        </div>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          <NavItem href="/" icon="home" label="Início" />
          {user && (
            <>
              <NavItem
                href="/area-reservada"
                icon="home"
                label="Área reservada"
              />
              <NavItem
                href="/notificacoes"
                icon="notifications"
                label="Notificações"
              />
            </>
          )}
          {user && ["GUARDIAN", "SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE"].includes(user.role) && (
            <NavItem
              href="/meus-atletas"
              icon="athletes"
              label={
                user.role === "GUARDIAN"
                  ? "Os meus atletas"
                  : "Perfis desportivos"
              }
            />
          )}
          {user?.role === "GUARDIAN" && (
            <NavItem href="/meus-atletas/documentos" icon="documents" label="Inscrições e documentos" />
          )}
          {user && (
            <>
              <div className="sidebar-heading">GESTÃO DESPORTIVA</div>
              <NavItem href="/admin/desporto" icon="teams" label="Atletas e equipas" />
            </>
          )}
          {user && ["SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE", "COACH"].includes(user.role) && (
            <>
              <NavItem href="/dashboard" icon="dashboard" label="Dashboard" />
              <NavItem
                href="/jogos"
                icon="matches"
                label="Jogos e resultados"
              />
              <NavItem href="/treinos" icon="trainings" label="Treinos" />
              <NavItem href="/admin/desporto/planeamento" icon="trainings" label="Planos de treino" />
              <NavItem
                href="/avaliacoes"
                icon="evaluations"
                label="Avaliações"
              />
              <NavItem
                href="/avisos"
                icon="notifications"
                label="Gestão de avisos"
              />
              <NavItem
                href="/historico-atletas"
                icon="history"
                label="Histórico dos atletas"
              />
            </>
          )}
          {user && ["SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE", "GUARDIAN"].includes(user.role) && (
            <>
              <div className="sidebar-heading">FINANCEIRO</div>
              <NavItem href="/financeiro" icon="finance" label={user.role === "GUARDIAN" ? "Os meus pagamentos" : "Cobranças e pagamentos"} />
              {user.role !== "GUARDIAN" && <><NavItem href="/financeiro/validacoes" icon="finance" label="Validar pagamentos" /><NavItem href="/financeiro/relatorios" icon="finance" label="Relatórios financeiros" /><NavItem href="/financeiro/pessoal" icon="finance" label="Pagamentos ao staff" /></>}
            </>
          )}
          {["SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE"].includes(user?.role || "") && (
            <>
              <div className="sidebar-heading">ADMINISTRAÇÃO</div>

              {user?.role === "SUPER_ADMIN" && !session?.impersonator && <NavItem href="/admin/clubes" icon="teams" label="Clubes" />}
              {user?.role === "CLUB_MANAGER" && <NavItem href="/admin/permissoes" icon="users" label="Permissões do clube" />}
              <NavItem
                href="/admin/utilizadores"
                icon="users"
                label="Utilizadores"
              />
              <NavItem href="/admin/desporto/equipamento" icon="teams" label="Equipamento entregue" />
              <NavItem href="/admin/inscricoes" icon="documents" label="Inscrições e documentação" />
            </>
          )}
          {!user && <NavItem href="/login" icon="login" label="Entrar" />}
        </nav>
        <div className="sidebar-bottom">
          <span>Sociedade Recreativa Atalaiense</span>
          <small>Acesso reservado</small>
        </div>
      </aside>
      <div className="app-topbar">
        <div className="topbar-title">
          <strong>Plataforma desportiva</strong>
          <span>Gestão e desenvolvimento dos atletas</span>
        </div>
        {user ? (
          <div className="topbar-user">
            <span className="topbar-avatar" aria-hidden="true">
              {(user.name || user.email || "U").slice(0, 1).toUpperCase()}
            </span>
            <span className="topbar-user-info">
              <strong>{user.name || user.email}</strong>
              <small>{user.role}</small>
            </span>
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="topbar-logout">
                Sair
              </button>
            </form>
          </div>
        ) : (
          <Link href="/login" className="topbar-logout">
            Entrar
          </Link>
        )}
      </div>
      {session?.impersonator && (
        <aside className="impersonation-banner" role="status">
          <strong>Modo de impersonação:</strong> {user?.name || user?.email} (
          {user?.role}).{" "}
          <form action="/api/auth/stop-impersonation" method="post">
            <button type="submit">Voltar ao administrador</button>
          </form>
        </aside>
      )}
      {user?.role === "SUPER_ADMIN" && !session?.impersonator && users.length > 0 && (
        <form
          className="impersonation-picker"
          action="/api/auth/impersonate"
          method="post"
        >
          <label htmlFor="impersonate-user">Testar como outro perfil:</label>
          <select id="impersonate-user" name="userId" required defaultValue="">
            <option value="" disabled>
              Selecionar utilizador
            </option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name || u.email} — {u.role}
              </option>
            ))}
          </select>
          <button type="submit">Impersonar</button>
        </form>
      )}
    </>
  );
}
