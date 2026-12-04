import { redirect } from "next/navigation";
import { currentUser } from "../../../lib/session";
import NotificationPreferences from "./preferences";
import "../../components/communication/communication.css";

export default async function NotificationPreferencesPage() {
  if (!(await currentUser())) redirect("/login?next=%2Fnotificacoes%2Fpreferencias");
  return <NotificationPreferences />;
}
