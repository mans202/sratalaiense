import { redirect } from "next/navigation";
import { currentUser } from "../../lib/session";
import Inbox from "./inbox";
import "../components/communication/communication.css";
export default async function NotificationsPage() {
  if (!(await currentUser())) redirect("/login?next=%2Fnotificacoes");
  return <Inbox />;
}
