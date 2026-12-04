import test from "node:test";
import assert from "node:assert/strict";
import { emitTeamActivityNotification } from "../lib/activity-notifications";

function fakeTx(overrides: Record<string, unknown> = {}) {
  const calls: Record<string, unknown> = {};
  const tx = {
    team: { findFirst: async (args: unknown) => { calls.teamWhere = args; return { id: "team-1", clubId: "club-1" }; } },
    teamMembership: { findMany: async (args: unknown) => { calls.membershipWhere = args; return [{ athleteId: "athlete-1" }, { athleteId: "athlete-2" }]; } },
    guardianLink: { findMany: async (args: unknown) => { calls.guardianWhere = args; return [{ userId: "guardian-1", athleteId: "athlete-1" }, { userId: "guardian-1", athleteId: "athlete-2" }, { userId: "guardian-2", athleteId: "athlete-2" }]; } },
    coachAssignment: { findMany: async (args: unknown) => { calls.coachWhere = args; return [{ userId: "coach-1" }]; } },
    activityNotification: { createManyAndReturn: async (args: any) => { calls.createManyAndReturn = args; return args.data.map((row: any, index: number) => ({ id: "activity-" + index, userId: row.userId })); } },
    ...overrides,
  };
  return { tx: tx as any, calls };
}

test("activity notifications resolve only active linked guardians and assigned coaches", async () => {
  const { tx, calls } = fakeTx();
  const result = await emitTeamActivityNotification(tx, {
    clubId: "club-1", teamId: "team-1", sourceType: "MATCH", sourceId: "match-1", eventKey: "match-1:v1",
    type: "MATCH_CHANGED", title: "Jogo alterado", body: "Consulta o calendário.",
    href: "/jogos", includeCoaches: true,
  });
  assert.equal(result.count, 3);
  assert.equal(result.emailQueued, 0);
  assert.deepEqual(result.emailDeliveryIds, []);
  assert.deepEqual((calls.createManyAndReturn as any).data.map((row: any) => row.userId), ["guardian-1", "guardian-2", "coach-1"]);
  assert.equal((calls.createManyAndReturn as any).skipDuplicates, true);
  const rows = (calls.createManyAndReturn as any).data;
  assert.deepEqual(rows[0].guardianAthleteIds, ["athlete-1", "athlete-2"]);
  assert.equal(rows[0].coachAssignmentTeamId, null);
  assert.deepEqual(rows[2].guardianAthleteIds, []);
  assert.equal(rows[2].coachAssignmentTeamId, "team-1");
  assert.equal(rows[0].recipientContextVersion, 1);
  assert.deepEqual((calls.teamWhere as any).where, { id: "team-1", clubId: "club-1" });
  assert.deepEqual((calls.guardianWhere as any).where.user, { isActive: true });
  assert.deepEqual((calls.coachWhere as any).where, { teamId: "team-1", user: { isActive: true } });
});

test("athlete-scoped events only resolve guardians linked to that athlete", async () => {
  const { tx, calls } = fakeTx();
  await emitTeamActivityNotification(tx, {
    clubId: "club-1", teamId: "team-1", sourceType: "EVALUATION", sourceId: "evaluation-1", athleteId: "athlete-1",
    eventKey: "evaluation-1:published", type: "EVALUATION_PUBLISHED",
    title: "Avaliação publicada", body: "Consulta a área do atleta.", href: "/atleta",
  });
  assert.deepEqual((calls.guardianWhere as any).where.athleteId, { in: ["athlete-1"] });
  assert.equal(calls.coachWhere, undefined);
});

test("rejects external or protocol-relative destinations", async () => {
  const { tx } = fakeTx();
  await assert.rejects(() => emitTeamActivityNotification(tx, {
    clubId: "club-1", teamId: "team-1", sourceType: "MATCH", sourceId: "match-unsafe", eventKey: "unsafe",
    type: "MATCH_CHANGED", title: "x", body: "y", href: "//evil.example",
  }), /relative application paths/);
});

test("rejects a team outside the requested club", async () => {
  const { tx } = fakeTx({
    team: { findFirst: async () => null },
  });
  await assert.rejects(() => emitTeamActivityNotification(tx, {
    clubId: "other-club", teamId: "team-1", sourceType: "MATCH", sourceId: "match-cross", eventKey: "cross-club",
    type: "MATCH_CHANGED", title: "x", body: "y", href: "/jogos",
  }), /outside the authorized club/);
});


test("optional activity email outbox failure does not roll back the in-app notification", async () => {
  const original = {
    enabled: process.env.EMAIL_DELIVERY_ENABLED,
    activity: process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED,
    appUrl: process.env.APP_URL,
  };
  const savepoints: string[] = [];
  try {
    process.env.EMAIL_DELIVERY_ENABLED = "true";
    process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = "true";
    process.env.APP_URL = "https://www.newgameacademy.app";
    const { tx } = fakeTx({
      activityNotification: {
        createManyAndReturn: async (args: any) => args.data.map((row: any) => ({ id: "created-notice", userId: row.userId })),
        findMany: async () => [{
          id: "created-notice",
          userId: "guardian-1",
          type: "MATCH_CHANGED",
          recipientContextVersion: 1,
          sourceType: "MATCH",
          sourceId: "match-1",
          teamId: "team-1",
          guardianAthleteIds: ["athlete-1"],
          coachAssignmentTeamId: null,
          user: { email: "guardian@example.invalid", name: "Encarregado", isActive: true, activityEmailEnabled: true },
        }],
      },
      emailDelivery: {
        createManyAndReturn: async () => { throw new Error("synthetic outbox failure"); },
      },
      $executeRawUnsafe: async (sql: string) => { savepoints.push(sql); return 0; },
    });
    const result = await emitTeamActivityNotification(tx, {
      clubId: "club-1", teamId: "team-1", sourceType: "MATCH", sourceId: "match-1",
      eventKey: "match-1:email-failure", type: "MATCH_CHANGED",
      title: "Jogo alterado", body: "Consulta o calendário.", href: "/jogos", includeCoaches: true,
    });
    assert.equal(result.count, 3);
    assert.equal(result.emailQueued, 0);
    assert.deepEqual(result.emailDeliveryIds, []);
    assert.deepEqual(savepoints, [
      "SAVEPOINT activity_email_outbox",
      "ROLLBACK TO SAVEPOINT activity_email_outbox",
      "RELEASE SAVEPOINT activity_email_outbox",
    ]);
  } finally {
    if (original.enabled === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
    else process.env.EMAIL_DELIVERY_ENABLED = original.enabled;
    if (original.activity === undefined) delete process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
    else process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = original.activity;
    if (original.appUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = original.appUrl;
  }
});


test("replayed activity event never creates retroactive email deliveries", async () => {
  const original = {
    enabled: process.env.EMAIL_DELIVERY_ENABLED,
    activity: process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED,
  };
  try {
    process.env.EMAIL_DELIVERY_ENABLED = "true";
    process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = "true";
    const { tx } = fakeTx({
      activityNotification: {
        createManyAndReturn: async () => [],
        findMany: async () => { throw new Error("replayed event must not query or create email rows"); },
      },
    });
    const result = await emitTeamActivityNotification(tx, {
      clubId: "club-1", teamId: "team-1", sourceType: "MATCH", sourceId: "match-1",
      eventKey: "match-1:already-created", type: "MATCH_CHANGED",
      title: "Jogo alterado", body: "Consulta o calendário.", href: "/jogos",
    });
    assert.equal(result.count, 0);
    assert.equal(result.emailQueued, 0);
    assert.deepEqual(result.emailDeliveryIds, []);
  } finally {
    if (original.enabled === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
    else process.env.EMAIL_DELIVERY_ENABLED = original.enabled;
    if (original.activity === undefined) delete process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
    else process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = original.activity;
  }
});
