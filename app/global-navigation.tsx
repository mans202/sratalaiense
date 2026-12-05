import Link from "next/link";
import ActiveNavLink from "./components/active-nav-link";
import MobileNavigation from "./mobile-navigation";
import NavigationCommand from "./components/navigation-command";
import PublicBrandImage from "./components/public-brand-image";
import { publicAssets } from "../lib/public-assets";
import { sessionContext } from "../lib/session";
import { prisma } from "../lib/db";
import { currentClubScope } from "../lib/tenant-context";
import { canPerformClubAction, type Area } from "../lib/club-permissions";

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
type NavEntry = { href: string; icon: string; label: string };
type NavSection = { heading: string; items: NavEntry[] };
function NavItem({ href, icon, label }: NavEntry) {
  return <ActiveNavLink href={href} icon={icons[icon]} label={label} />;
}
export default async function GlobalNavigation() {
  const session = await sessionContext(), user = session?.user;
  const users =
    user?.role === "SUPER_ADMIN" && !session?.impersonator
      ? await prisma.user.findMany({
          where: { role: { not: "SUPER_ADMIN" } },
          select: { id: true, name: true, email: true, role: true },
          orderBy: { email: "asc" },
        })
      : [];

  const account: NavEntry[] = [{ href: "/", icon: "home", label: "Início" }];
  const sports: NavEntry[] = [];
  const finance: NavEntry[] = [];
  const administration: NavEntry[] = [];

  if (user) {
    account.push(
      { href: "/area-reservada", icon: "home", label: "Área reservada" },
      { href: "/notificacoes", icon: "notifications", label: "Notificações" },
      { href: "/notificacoes/preferencias", icon: "notifications", label: "Preferências de email" },
    );
    if (["GUARDIAN", "SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE"].includes(user.role)) {
      account.push({
        href: "/meus-atletas",
        icon: "athletes",
        label: user.role === "GUARDIAN" ? "Os meus atletas" : "Perfis desportivos",
      });
    }
    if (user.role === "GUARDIAN") {
      account.push({ href: "/meus-atletas/documentos", icon: "documents", label: "Inscrições e documentos" });
    }

    if (["SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE", "COACH"].includes(user.role)) {
      sports.push({ href: "/admin/desporto", icon: "teams", label: "Atletas e equipas" });
    }
    if (["SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE", "COACH"].includes(user.role)) {
      sports.push(
        { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
        { href: "/jogos", icon: "matches", label: "Jogos e resultados" },
        { href: "/competicoes", icon: "matches", label: "Competições e locais" },
        { href: "/estatisticas", icon: "matches", label: "Estatísticas" },
        { href: "/treinos", icon: "trainings", label: "Calendário desportivo" },
        { href: "/admin/desporto/planeamento", icon: "trainings", label: "Planos de treino" },
        { href: "/avaliacoes", icon: "evaluations", label: "Avaliações" },
        { href: "/avisos", icon: "notifications", label: "Gestão de avisos" },
        { href: "/historico-atletas", icon: "history", label: "Histórico dos atletas" },
      );
    }
    if (["SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE", "GUARDIAN"].includes(user.role)) {
      finance.push({
        href: "/financeiro",
        icon: "finance",
        label: user.role === "GUARDIAN" ? "Os meus pagamentos" : "Cobranças e pagamentos",
      });
      if (user.role !== "GUARDIAN") {
        finance.push(
          { href: "/financeiro/validacoes", icon: "finance", label: "Validar pagamentos" },
          { href: "/financeiro/relatorios", icon: "finance", label: "Relatórios financeiros" },
          { href: "/financeiro/pessoal", icon: "finance", label: "Pagamentos ao staff" },
        );
      }
    }
    if (["SUPER_ADMIN", "CLUB_MANAGER", "ADMIN", "COORDINATOR", "ADMINISTRATIVE"].includes(user.role)) {
      if (user.role === "SUPER_ADMIN" && !session?.impersonator) {
        administration.push({ href: "/admin/clubes", icon: "teams", label: "Clubes" });
      }
      if (user.role === "CLUB_MANAGER") {
        administration.push({ href: "/admin/permissoes", icon: "users", label: "Permissões do clube" });
      }
      administration.push(
        { href: "/admin/utilizadores", icon: "users", label: "Utilizadores" },
        { href: "/admin/desporto/equipamento", icon: "teams", label: "Equipamento entregue" },
        { href: "/admin/inscricoes", icon: "documents", label: "Inscrições e documentação" },
      );
    }
  } else {
    account.push({ href: "/login", icon: "login", label: "Entrar" });
  }

  // Menu visibility follows the effective club permissions, not only the global role.
  // APIs remain the security boundary; this keeps navigation consistent with them.
  if (user && (user.role !== "SUPER_ADMIN" || session?.impersonator)) {
    const scope = await currentClubScope(user.id);
    if (!scope) {
      sports.length = 0;
    } else {
      const areaByHref: Record<string, Area> = {
        "/admin/desporto": "ATHLETES",
        "/dashboard": "TECHNICAL_COORDINATION",
        "/jogos": "MATCHES",
        "/competicoes": "MATCHES",
        "/estatisticas": "MATCHES",
        "/treinos": "TRAINING",
        "/admin/desporto/planeamento": "PLANNING",
        "/avaliacoes": "EVALUATIONS",
        "/avisos": "COMMUNICATIONS",
        "/historico-atletas": "ATHLETES",
      };
      const areas = [...new Set(sports.map(item => areaByHref[item.href]).filter((area): area is Area => Boolean(area)))];
      const permissionEntries = await Promise.all(areas.map(async area => [
        area,
        await canPerformClubAction({
          userId: user.id,
          clubId: scope.clubId,
          role: scope.role,
          area,
          action: "VIEW",
        }),
      ] as const));
      const allowed = new Map(permissionEntries);
      for (let index = sports.length - 1; index >= 0; index -= 1) {
        const area = areaByHref[sports[index].href];
        if (area && !allowed.get(area)) sports.splice(index, 1);
      }
    }
  }

  const sections: NavSection[] = [
    { heading: "", items: account },
    { heading: "GESTÃO DESPORTIVA", items: sports },
    { heading: "FINANCEIRO", items: finance },
    { heading: "ADMINISTRAÇÃO", items: administration },
  ].filter(section => section.items.length > 0);
  const quickLinks = sections.flatMap(section =>
    section.items.map(item => ({ href: item.href, label: item.label, section: section.heading || "Geral" })),
  );

  return (
    <>
      <MobileNavigation />
      <aside className="app-sidebar" id="sra-mobile-navigation" aria-label="Menu da plataforma">
        <div className="sidebar-brand">
          <Link href="/">
            <PublicBrandImage src={publicAssets.sponsor || publicAssets.logo} fallback="/sponsor-new-game.JPG" alt="" width={44} height={44} />
            <span><strong>NEW GAME</strong><small>Gestão desportiva</small></span>
          </Link>
        </div>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          {sections.map(section => (
            <div className="sidebar-section" key={section.heading || "geral"}>
              {section.heading && <div className="sidebar-heading">{section.heading}</div>}
              {section.items.map(item => <NavItem key={item.href} {...item} />)}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span>Plataforma New Game</span>
          <small>Gestão do clube</small>
        </div>
      </aside>
      <div className="app-topbar">
        <div className="topbar-title">
          <strong>Plataforma desportiva</strong>
          <span>Gestão e desenvolvimento dos atletas</span>
        </div>
        <div className="topbar-actions">
          <NavigationCommand items={quickLinks} />
          {user ? (
            <div className="topbar-user">
              <span className="topbar-avatar" aria-hidden="true">{(user.name || user.email || "U").slice(0, 1).toUpperCase()}</span>
              <span className="topbar-user-info"><strong>{user.name || user.email}</strong><small>{user.role}</small></span>
              <form action="/api/auth/logout" method="post">
                <button type="submit" className="topbar-logout">Sair</button>
              </form>
            </div>
          ) : (
            <Link href="/login" className="topbar-logout">Entrar</Link>
          )}
        </div>
      </div>
      {session?.impersonator && (
        <aside className="impersonation-banner" role="status">
          <strong>Modo de impersonação:</strong> {user?.name || user?.email} ({user?.role}).{" "}
          <form action="/api/auth/stop-impersonation" method="post">
            <button type="submit">Voltar ao administrador</button>
          </form>
        </aside>
      )}
      {user?.role === "SUPER_ADMIN" && !session?.impersonator && users.length > 0 && (
        <form className="impersonation-picker" action="/api/auth/impersonate" method="post">
          <label htmlFor="impersonate-user">Testar como outro perfil:</label>
          <select id="impersonate-user" name="userId" required defaultValue="">
            <option value="" disabled>Selecionar utilizador</option>
            {users.map(u => <option key={u.id} value={u.id}>{u.name || u.email} — {u.role}</option>)}
          </select>
          <button type="submit">Impersonar</button>
        </form>
      )}
    </>
  );
}
