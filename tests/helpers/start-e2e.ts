// Test-only loopback fixture, never imported by the production application.
import { createServer, request as proxyRequest } from "node:http";
import { spawn } from "node:child_process";
import { SignJWT } from "jose";
import { randomUUID } from "node:crypto";
import { createTestDatabase } from "./test-database";
import { createWriteStream, mkdirSync } from "node:fs";
async function main() {
  const db = await createTestDatabase();
  await db.resetNotices();
  const { createNotice } = await import("../../lib/announcement-service");
  for (let i = 1; i <= 24; i++)
    await createNotice(
      { id: "test-admin", role: "ADMIN" },
      {
        title: "Aviso sintético " + String(i).padStart(2, "0"),
        body: "Comunicação de teste. Não foram enviados emails reais.",
        audience: "TEAM",
        teamId: "team-a",
        intent: "PUBLISH",
      },
      "fixture_notice_" + i,
    );
  const secret =
    "sra-v020-only-local-synthetic-auth-secret-DO-NOT-USE-IN-PRODUCTION";
  const webhook = "whsec_" + Buffer.alloc(32, 7).toString("base64");
  mkdirSync(".local-test", { recursive: true });
  const output = createWriteStream(".local-test/next.log");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: db.url,
    AUTH_SECRET: secret,
    EMAIL_DELIVERY_ENABLED: "false",
    RESEND_WEBHOOK_SECRET: webhook,
    APP_URL: "https://sratalaiense.vercel.app",
    BLOB_STORE_ID: "store_LRvz03A7JwQDvGWA",
    NODE_ENV: "production",
  };
  for (const key of [
    "SMTP_HOST",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "SMTP_FROM",
    "RESEND_API_KEY",
    "BLOB_READ_WRITE_TOKEN",
    "VERCEL_OIDC_TOKEN",
  ])
    delete env[key];
  const next = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3100",
    ],
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  next.stdout.pipe(output);
  next.stderr.pipe(output);
  process.once("exit", () => next.kill("SIGTERM"));
  await new Promise<void>((resolve, reject) => {
    next.stdout.on("data", (b) => {
      if (b.toString().includes("Ready in")) resolve();
    });
    next.on("exit", () =>
      reject(
        new Error("Next test server failed; inspect .local-test/next.log"),
      ),
    );
  });
  await db.prisma.user.create({ data: { id: "test-club-manager", email: "club-manager@example.invalid", name: "QA Gestor Clube", role: "CLUB_MANAGER" } });
  await db.prisma.user.create({ data: { id: "test-administrative", email: "administrative@example.invalid", name: "QA Administrativo", role: "ADMINISTRATIVE" } });
  // Tenant authorization is always enforced, including with the rollout flag OFF.
  // Seed explicit memberships in this disposable test database before browser sessions.
  await db.prisma.clubMembership.createMany({ data: [
    { userId: "test-admin", clubId: "sra-legacy-club", role: "ADMIN" },
    { userId: "test-club-manager", clubId: "sra-legacy-club", role: "CLUB_MANAGER" },
    { userId: "test-coordinator", clubId: "sra-legacy-club", role: "COORDINATOR" },
    { userId: "test-administrative", clubId: "sra-legacy-club", role: "ADMINISTRATIVE" },
    { userId: "test-coach", clubId: "sra-legacy-club", role: "COACH" },
    { userId: "test-guardian", clubId: "sra-legacy-club", role: "GUARDIAN" },
    { userId: "test-other-guardian", clubId: "sra-legacy-club", role: "GUARDIAN" },
  ], skipDuplicates: true });
  if (process.env.SRA_MULTICLUB_ENABLED === "true") {
    const clubA = "sra-legacy-club", clubB = "synthetic-club-b";
    await db.prisma.club.create({ data: { id: clubB, slug: "synthetic-b", name: "Synthetic B" } });
    await db.prisma.user.create({ data: { id: "test-b-guardian", email: "guardian-b@example.invalid", name: "QA Guardian B", role: "GUARDIAN" } });
    await db.prisma.clubMembership.upsert({
      where: { clubId_userId: { clubId: clubA, userId: "test-admin" } },
      create: { userId: "test-admin", clubId: clubA, role: "ADMIN" },
      update: { role: "ADMIN" },
    });
    // currentClubScope intentionally fails closed for ambiguous active-club membership.
    // In this two-club fixture, coach and guardian are scoped to club A; the second guardian
    // belongs only to club B. Remove their rollout-OFF legacy seed before adding club A.
    // Make every role used by the v0.52 suite deterministic in the opt-in tenant fixture.
    // The rollout-OFF fixture relies on legacy behavior; with multi-club enabled every
    // non-global user must have exactly one explicit membership.
    await db.prisma.clubMembership.deleteMany({
      where: { userId: { in: ["test-club-manager", "test-coach", "test-guardian"] } },
    });
    await db.prisma.clubMembership.createMany({ data: [
      { userId: "test-club-manager", clubId: clubA, role: "CLUB_MANAGER" },
      { userId: "test-coach", clubId: clubA, role: "COACH" },
      { userId: "test-guardian", clubId: clubA, role: "GUARDIAN" },
      { userId: "test-b-guardian", clubId: clubB, role: "GUARDIAN" },
    ], skipDuplicates: true });
    // A COACH must be able to read the game model; keep this explicit in the
    // opt-in fixture even if another test or migration introduced a deny override.
    await db.prisma.clubPermission.upsert({
      where: { clubId_role_area_action: {
        clubId: clubA, role: "COACH", area: "TECHNICAL_COORDINATION", action: "VIEW",
      } },
      create: { clubId: clubA, role: "COACH", area: "TECHNICAL_COORDINATION", action: "VIEW", allowed: true },
      update: { allowed: true },
    });
    await db.prisma.teamMembership.deleteMany({ where: { teamId: { in: ["team-a", "team-b"] } } });
    await db.prisma.team.update({ where: { id: "team-a" }, data: { clubId: clubA } });
    await db.prisma.team.update({ where: { id: "team-b" }, data: { clubId: clubB } });
    await db.prisma.athlete.update({ where: { id: "athlete-a" }, data: { clubId: clubA } });
    await db.prisma.athlete.update({ where: { id: "athlete-b" }, data: { clubId: clubB } });
    await db.prisma.teamMembership.createMany({ data: [
      { teamId: "team-a", athleteId: "athlete-a" },
      { teamId: "team-b", athleteId: "athlete-b" },
    ] });
    await db.prisma.tacticalGameModel.create({
      data: {
        id: "game-model-b", clubId: clubB, name: "Modelo privado Clube B",
        principles: {
          offensiveOrganization: { description: "B", coachingPoints: "B", drawing: {} },
          defensiveTransition: { description: "B", coachingPoints: "B", drawing: {} },
          defensiveOrganization: { description: "B", coachingPoints: "B", drawing: {} },
          offensiveTransition: { description: "B", coachingPoints: "B", drawing: {} },
          offensiveSetPieces: { description: "B", coachingPoints: "B", drawing: {} },
          defensiveSetPieces: { description: "B", coachingPoints: "B", drawing: {} },
        },
      },
    });
    await db.prisma.opponentClub.createMany({ data: [
      { id: "opponent-a", name: "Synthetic Opponent A", clubId: clubA },
      { id: "opponent-b", name: "Synthetic Opponent B", clubId: clubB },
    ] });
    await db.prisma.match.createMany({ data: [
      { id: "match-a", teamId: "team-a", clubId: clubA, opponent: "Synthetic Opponent A", opponentClubId: "opponent-a", kickoff: new Date("2026-11-01") },
      { id: "match-b", teamId: "team-b", clubId: clubB, opponent: "Synthetic Opponent B", opponentClubId: "opponent-b", kickoff: new Date("2026-11-01") },
    ] });
    await db.prisma.trainingSession.createMany({ data: [
      { id: "training-a", teamId: "team-a", clubId: clubA, startsAt: new Date("2026-11-01"), durationMinutes: 90 },
      { id: "training-b", teamId: "team-b", clubId: clubB, startsAt: new Date("2026-11-01"), durationMinutes: 90 },
    ] });
    await db.prisma.financeCharge.create({ data: { id: "tenant-charge-b", clubId: clubB, athleteId: "athlete-b", description: "Synthetic B only", amountCents: 500, dueAt: new Date("2026-10-28T12:00:00Z"), status: "OPEN" } });
    await db.prisma.financePayment.create({ data: { id: "tenant-payment-b", clubId: clubB, chargeId: "tenant-charge-b", amountCents: 200, method: "BANK_TRANSFER", paidAt: new Date(), validationStatus: "PENDING", recordedById: "test-admin", submittedById: "test-b-guardian" } });
  }
  if (process.env.SRA_EVALUATION_PDF_E2E === "true") {
    const logoSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="12" fill="#08743b"/><path d="M48 12 78 30v36L48 84 18 66V30z" fill="#fff"/><text x="48" y="56" text-anchor="middle" font-size="24" font-family="sans-serif" font-weight="700" fill="#08743b">NG</text></svg>';
    const athleteSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="140" viewBox="0 0 120 140"><rect width="120" height="140" fill="#e7f2eb"/><circle cx="60" cy="43" r="25" fill="#c98d67"/><path d="M18 140c2-37 18-56 42-56s40 19 42 56" fill="#08743b"/><path d="M35 39c2-25 48-32 52 2-12-9-33-12-52-2" fill="#3d2c24"/></svg>';
    await db.prisma.club.update({
      where: { id: "sra-legacy-club" },
      data: { logoUrl: "data:image/svg+xml;base64," + Buffer.from(logoSvg).toString("base64") },
    });
    await db.prisma.athlete.update({
      where: { id: "athlete-a" },
      data: { photoDataUrl: "data:image/svg+xml;base64," + Buffer.from(athleteSvg).toString("base64") },
    });
  }
  if (process.env.SRA_PERMISSION_MATRIX_E2E === "true") {
    await db.prisma.clubPermission.upsert({
      where: {
        clubId_role_area_action: {
          clubId: "sra-legacy-club",
          role: "ADMINISTRATIVE",
          area: "TEAMS",
          action: "DELETE",
        },
      },
      create: {
        clubId: "sra-legacy-club",
        role: "ADMINISTRATIVE",
        area: "TEAMS",
        action: "DELETE",
        allowed: false,
      },
      update: { allowed: false },
    });
  }
  if (process.env.SRA_USERS_PAGINATION_E2E === "true") {
    const paginationUsers = Array.from({ length: 31 }, (_, index) => {
      const suffix = String(index + 1).padStart(2, "0");
      return {
        id: "pagination-user-" + suffix,
        email: "qa-pagination-" + suffix + "@example.invalid",
        name: "QA Paginação " + suffix,
        role: "GUARDIAN" as const,
      };
    });
    await db.prisma.user.createMany({ data: paginationUsers, skipDuplicates: true });
    await db.prisma.clubMembership.createMany({
      data: paginationUsers.map(user => ({
        userId: user.id,
        clubId: "sra-legacy-club",
        role: "GUARDIAN" as const,
      })),
      skipDuplicates: true,
    });
  }
  if (process.env.SRA_EVALUATION_SCOPE_E2E === "true") {
    // Same-club athlete belongs to two teams, but the coach is assigned only to team-a.
    // The coach authored a draft for team-c; authorship must not bypass team scope.
    await db.prisma.team.create({
      data: { id: "team-c", name: "Equipa C — Não atribuída", season: "2026/2027", clubId: "sra-legacy-club" },
    });
    await db.prisma.teamMembership.create({ data: { teamId: "team-c", athleteId: "athlete-a" } });
    await db.prisma.evaluation.create({
      data: {
        id: "evaluation-unassigned-team-authored",
        clubId: "sra-legacy-club",
        athleteId: "athlete-a",
        teamId: "team-c",
        authorId: "test-coach",
        observation: "Rascunho sintético de equipa não atribuída",
      },
    });
    await db.prisma.trainingSession.create({
      data: {
        id: "training-unassigned-team",
        teamId: "team-c",
        clubId: "sra-legacy-club",
        startsAt: new Date("2026-11-03T10:00:00Z"),
        durationMinutes: 90,
        status: "COMPLETED",
      },
    });
    await db.prisma.trainingAttendance.create({
      data: {
        trainingId: "training-unassigned-team",
        athleteId: "athlete-a",
        present: true,
        participation: "PRESENT",
        minutes: 90,
        volumeValue: 90,
      },
    });
    await db.prisma.match.create({
      data: {
        id: "match-unassigned-team",
        teamId: "team-c",
        clubId: "sra-legacy-club",
        opponent: "Jogo de equipa não atribuída",
        kickoff: new Date("2026-11-03T15:00:00Z"),
        status: "COMPLETED",
        goalsFor: 2,
        goalsAgainst: 0,
      },
    });
    await db.prisma.matchPlayerStat.create({
      data: {
        matchId: "match-unassigned-team",
        athleteId: "athlete-a",
        sourceTeamId: "team-c",
        played: true,
        minutes: 80,
        goals: 2,
        assists: 0,
      },
    });
    await db.prisma.match.update({
      where: { id: "match-unassigned-team" },
      data: { sheetStatus: "CLOSED" },
    });
    await db.prisma.match.create({
      data: {
        id: "completed-match-no-player-stats",
        teamId: "team-a",
        clubId: "sra-legacy-club",
        opponent: "Jogo concluído sintético",
        kickoff: new Date("2026-11-02T15:00:00Z"),
        status: "COMPLETED",
        goalsFor: 1,
        goalsAgainst: 0,
        collectiveReport: { statistics: "Relatório sintético preservado" },
      },
    });
  }
  if (process.env.SRA_DASHBOARD_TENANT_E2E === "true") {
    if (process.env.SRA_MULTICLUB_ENABLED !== "true")
      throw new Error("Dashboard tenant E2E requires the isolated multi-club fixture.");

    await db.prisma.clubPermission.createMany({
      data: [
        { clubId: "sra-legacy-club", role: "ADMINISTRATIVE", area: "TEAMS", action: "VIEW", allowed: false },
        { clubId: "sra-legacy-club", role: "ADMINISTRATIVE", area: "ATHLETES", action: "VIEW", allowed: false },
        { clubId: "sra-legacy-club", role: "ADMINISTRATIVE", area: "EVALUATIONS", action: "VIEW", allowed: false },
        { clubId: "sra-legacy-club", role: "ADMINISTRATIVE", area: "MATCHES", action: "VIEW", allowed: false },
        { clubId: "sra-legacy-club", role: "COACH", area: "TRAINING", action: "VIEW", allowed: false },
      ],
      skipDuplicates: true,
    });

    await db.prisma.trainingSession.update({
      where: { id: "training-a" },
      data: { status: "COMPLETED" },
    });
    await db.prisma.trainingAttendance.createMany({
      data: [
        { trainingId: "training-a", athleteId: "athlete-a", present: true, participation: "PRESENT", minutes: 90, volumeValue: 90, updatedAt: new Date("2026-11-02T12:00:00Z") },
        // Deliberate legacy mismatch: an athlete from club B has an attendance row on club A training.
        { trainingId: "training-a", athleteId: "athlete-b", present: true, participation: "PRESENT", minutes: 90, volumeValue: 90, updatedAt: new Date("2026-11-02T12:00:00Z") },
      ],
    });

    await db.prisma.match.update({
      where: { id: "match-a" },
      data: { status: "COMPLETED", goalsFor: 2, goalsAgainst: 1 },
    });
    await db.prisma.match.update({
      where: { id: "match-b" },
      data: { status: "COMPLETED", goalsFor: 9, goalsAgainst: 0 },
    });
    await db.prisma.matchPlayerStat.createMany({
      data: [
        { matchId: "match-a", athleteId: "athlete-a", played: true, minutes: 80, goals: 1, assists: 1 },
        // Deliberate legacy mismatch: an athlete from club B has a stat on club A match.
        { matchId: "match-a", athleteId: "athlete-b", played: true, minutes: 80, goals: 9, assists: 9 },
      ],
    });
    await db.prisma.match.updateMany({
      where: { id: { in: ["match-a", "match-b"] } },
      data: { sheetStatus: "CLOSED" },
    });

    await db.prisma.evaluation.createMany({
      data: [
        { id: "evaluation-dashboard-a-published", clubId: "sra-legacy-club", athleteId: "athlete-a", authorId: "test-coordinator", teamId: "team-a", status: "PUBLISHED", createdAt: new Date("2026-09-15T12:00:00Z") },
        { id: "evaluation-dashboard-a-coordinator-draft", clubId: "sra-legacy-club", athleteId: "athlete-a", authorId: "test-coordinator", teamId: "team-a", status: "DRAFT", createdAt: new Date("2026-09-16T12:00:00Z") },
        { id: "evaluation-dashboard-a-coach-draft", clubId: "sra-legacy-club", athleteId: "athlete-a", authorId: "test-coach", teamId: "team-a", status: "DRAFT", createdAt: new Date("2026-09-17T12:00:00Z") },
        // Legacy null-tenant row: team A is linked to an athlete from club B.
        { id: "evaluation-dashboard-cross-club-legacy", clubId: null, athleteId: "athlete-b", authorId: "test-coordinator", teamId: "team-a", status: "PUBLISHED", createdAt: new Date("2026-09-18T12:00:00Z") },
        { id: "evaluation-dashboard-club-b", clubId: "synthetic-club-b", athleteId: "athlete-b", authorId: "test-coordinator", teamId: "team-b", status: "PUBLISHED", createdAt: new Date("2026-09-19T12:00:00Z") },
      ],
    });
    await db.prisma.evaluationScore.createMany({
      data: [
        { evaluationId: "evaluation-dashboard-a-published", criterion: "Técnica", score: 4 },
        { evaluationId: "evaluation-dashboard-a-coordinator-draft", criterion: "Técnica", score: 2 },
        { evaluationId: "evaluation-dashboard-a-coach-draft", criterion: "Técnica", score: 5 },
        { evaluationId: "evaluation-dashboard-cross-club-legacy", criterion: "Técnica", score: 5 },
        { evaluationId: "evaluation-dashboard-club-b", criterion: "Técnica", score: 5 },
      ],
    });
  }
  // The rollout-OFF fixture also needs a tenant on its seeded team and athletes.
  // Preserve the composite team/announcement FK instead of bypassing isolation.
  if (process.env.SRA_MULTICLUB_ENABLED !== "true") {
    await db.prisma.teamMembership.deleteMany({ where: { teamId: "team-a" } });
    await db.prisma.athlete.update({ where: { id: "athlete-a" }, data: { clubId: "sra-legacy-club" } });
    await db.prisma.team.update({ where: { id: "team-a" }, data: { clubId: "sra-legacy-club" } });
    await db.prisma.teamMembership.create({ data: { teamId: "team-a", athleteId: "athlete-a" } });
  }
  // Legacy notice fixtures were published before club memberships were seeded.
  // Attribute synthetic notices to the test club so tenant-scoped recipients can see them.
  await db.prisma.announcement.updateMany({
    where: { clubId: null, OR: [{ teamId: null }, { team: { clubId: "sra-legacy-club" } }] },
    data: { clubId: "sra-legacy-club" },
  });
  await db.prisma.user.create({ data: { id: "test-super-admin", email: "super-admin@example.invalid", name: "QA Global", role: "SUPER_ADMIN" } });
  const roles: Record<string, string> = {
    SUPER_ADMIN: "test-super-admin",
    ADMIN: "test-admin",
    CLUB_MANAGER: "test-club-manager",
    COORDINATOR: "test-coordinator",
    ADMINISTRATIVE: "test-administrative",
    COACH: "test-coach",
    GUARDIAN: "test-guardian",
    GUARDIAN_OTHER: "test-other-guardian",
    INACTIVE: "test-inactive",
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1:3101");
      if (url.pathname === "/__test__/session") {
        const role = url.searchParams.get("role") || "ADMIN";
        if (!roles[role]) {
          res.writeHead(400);
          res.end();
          return;
        }
        const token = await new SignJWT({})
          .setProtectedHeader({ alg: "HS256" })
          .setSubject(roles[role])
          .setIssuedAt()
          .setExpirationTime(
            url.searchParams.get("expired") === "1"
              ? Math.floor(Date.now() / 1000) - 60
              : "1h",
          )
          .sign(new TextEncoder().encode(secret));
        res.writeHead(302, {
          "Set-Cookie":
            ["sra_session=" + token + "; Path=/; HttpOnly; SameSite=Lax", "sra_active_club=" + (url.searchParams.get("club") === "B" ? "synthetic-club-b" : "sra-legacy-club") + "; Path=/; HttpOnly; SameSite=Lax"],
          Location: role === "GUARDIAN" || role === "GUARDIAN_OTHER" ? "/notificacoes" : "/avisos",
        });
        res.end();
        return;
      }
      if (url.pathname === "/__test__/pending-bank-transfer" && req.method === "POST") {
        const reference = "BANK-" + randomUUID().slice(0, 12);
        const charge = await db.prisma.financeCharge.create({
          data: { clubId: "sra-legacy-club", athleteId: "athlete-a", description: "Transferência QA " + reference,
            amountCents: 2500, dueAt: new Date("2026-10-08T12:00:00Z"), status: "OPEN" },
        });
        const payment = await db.prisma.financePayment.create({
          data: { clubId: "sra-legacy-club", chargeId: charge.id, amountCents: 2500, method: "BANK_TRANSFER",
            paidAt: new Date(), reference: null, validationStatus: "PENDING",
            recordedById: "test-admin", submittedById: "test-guardian" },
        });
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ paymentId: payment.id, chargeId: charge.id, reference, amountCents: 2500 }));
        return;
      }
      if (url.pathname === "/__test__/reconciliation-audit" && req.method === "GET") {
        const paymentId = url.searchParams.get("paymentId") || "";
        const events = await db.prisma.financeReconciliationEvent.findMany({
          where: { paymentId }, select: { action: true, actorId: true, amountCents: true, bankReference: true },
        });
        const payment = await db.prisma.financePayment.findUnique({
          where: { id: paymentId }, select: { validationStatus: true },
        });
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ events, payment }));
        return;
      }
      if (url.pathname === "/__test__/email-preview") {
        const { institutionalEmail } = await import("../../lib/email/template");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(
          institutionalEmail({
            title: "Informações do próximo treino",
            body: "Olá! O treino está marcado para sábado, às 10h00.\nLeva o equipamento e uma garrafa de água.",
            recipientName: "Família SRA",
            action: {
              label: "Consultar notificações",
              url: "https://sratalaiense.vercel.app/notificacoes",
            },
          }).html,
        );
        return;
      }
      if (url.pathname === "/__test__/state") {
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            attempts: await db.prisma.emailAttempt.count(),
            jobs: await db.prisma.emailDelivery.count(),
            announcements: await db.prisma.announcement.count(),
          }),
        );
        return;
      }
      if (
        url.pathname === "/__test__/prepare-webhook" &&
        req.method === "POST"
      ) {
        const job = await db.prisma.emailDelivery.findFirstOrThrow();
        await db.prisma.emailDelivery.update({
          where: { id: job.id },
          data: {
            status: "ACCEPTED",
            provider: "resend",
            providerMessageId: "synthetic-provider-id",
          },
        });
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ id: job.id }));
        return;
      }
      const proxy = proxyRequest(
        {
          hostname: "127.0.0.1",
          port: 3100,
          path: req.url,
          method: req.method,
          headers: req.headers,
        },
        (upstream) => {
          res.writeHead(upstream.statusCode || 502, upstream.headers);
          upstream.pipe(res);
        },
      );
      proxy.on("error", () => {
        res.writeHead(502);
        res.end("Test proxy unavailable");
      });
      req.pipe(proxy);
    } catch {
      res.writeHead(500);
      res.end("Synthetic fixture failed");
    }
  });
  await new Promise<void>((r) => server.listen(3101, "0.0.0.0", r));
  console.log("SRA_V020_FIXTURE_READY");
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    server.close();
    next.kill("SIGTERM");
    await db.close();
    process.exit();
  }
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
main().catch((error) => {
  console.error("Synthetic fixture failed", error);
  process.exit(1);
});
