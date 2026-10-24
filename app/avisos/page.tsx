import { redirect } from "next/navigation";
import { currentUser } from "../../lib/session";
import { authorsNotices } from "../../lib/announcement-policy";
import AnnouncementsWorkspace from "./workspace";
import "../components/communication/communication.css";
export default async function AnnouncementsPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=%2Favisos");
  if (!authorsNotices(user.role))
    return (
      <section className="communication-page">
        <h1>Acesso reservado</h1>
        <p>
          Consulta os avisos que te foram enviados na tua caixa de notificações.
        </p>
        <a href="/notificacoes">Abrir notificações</a>
      </section>
    );
  return <AnnouncementsWorkspace role={user.role} />;
}
