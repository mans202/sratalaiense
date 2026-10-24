import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  canPublishAnnouncement,
  validAnnouncement,
} from "../lib/notification-policy";
test("ADMIN may publish global and team announcements", () => {
  assert.equal(canPublishAnnouncement("ADMIN", "ALL", false), true);
  assert.equal(canPublishAnnouncement("ADMIN", "TEAM", false), true);
});
test("COORDINATOR may manage global and team announcements", () => {
  assert.equal(canPublishAnnouncement("COORDINATOR", "TEAM", false), true);
  assert.equal(canPublishAnnouncement("COORDINATOR", "ALL", true), true);
});
test("COACH requires assignment and cannot publish global announcements", () => {
  assert.equal(canPublishAnnouncement("COACH", "TEAM", true), true);
  assert.equal(canPublishAnnouncement("COACH", "TEAM", false), false);
  assert.equal(canPublishAnnouncement("COACH", "ALL", true), false);
});
test("GUARDIAN cannot publish announcements", () => {
  assert.equal(canPublishAnnouncement("GUARDIAN", "TEAM", true), false);
  assert.equal(canPublishAnnouncement("GUARDIAN", "ALL", true), false);
});
test("notice content requires nonempty bounded title and body", () => {
  assert.equal(validAnnouncement("Olá", "Mensagem"), true);
  assert.equal(validAnnouncement(" ", "Mensagem"), false);
  assert.equal(validAnnouncement("Título", " "), false);
  assert.equal(validAnnouncement("a".repeat(161), "Mensagem"), false);
  assert.equal(validAnnouncement("Título", "a".repeat(3001)), false);
});
