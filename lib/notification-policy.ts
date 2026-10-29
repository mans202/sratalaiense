import { canPublish } from "./announcement-policy";
export type NoticeRole = "SUPER_ADMIN" | "CLUB_MANAGER" | "ADMIN" | "COORDINATOR" | "ADMINISTRATIVE" | "COACH" | "GUARDIAN";
export function canPublishAnnouncement(
  role: NoticeRole,
  audience: "ALL" | "TEAM",
  assignedToTeam: boolean,
) {
  return canPublish(role, audience, assignedToTeam);
}
export function validAnnouncement(title: string, body: string) {
  return (
    title.trim().length > 0 &&
    title.trim().length <= 160 &&
    body.trim().length > 0 &&
    body.trim().length <= 3000
  );
}
