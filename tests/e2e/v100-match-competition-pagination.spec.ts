import { expect, test } from '@playwright/test';
import { prisma } from '../../lib/db';

test.describe('v1.0 — paginação de jogos e competições', () => {
  test('aplica paginação, filtros, contagens e isolamento server-side', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    const ids = {
      competitions: ['pagination-competition-a', 'pagination-competition-b'],
      matches: ['pagination-match-a', 'pagination-match-b', 'pagination-match-archived'],
    };
    const team = await prisma.team.findUnique({ where: { id: 'team-a' }, select: { id: true, clubId: true, season: true } });
    expect(team?.clubId).toBeTruthy();
    await prisma.match.deleteMany({ where: { id: { in: ids.matches } } });
    await prisma.competition.deleteMany({ where: { id: { in: ids.competitions } } });

    await prisma.competition.createMany({
      data: [
        { id: ids.competitions[0], clubId: team!.clubId!, name: 'Pagination League A', season: team!.season, gameFormat: 'F11', durationMinutes: 90, isActive: true },
        { id: ids.competitions[1], clubId: team!.clubId!, name: 'Pagination League B', season: team!.season, gameFormat: 'F11', durationMinutes: 90, isActive: true },
      ],
    });
    await prisma.match.createMany({
      data: [
        { id: ids.matches[0], teamId: team!.id, clubId: team!.clubId!, opponent: 'Pagination Match A', kickoff: new Date('2026-12-20T15:00:00.000Z'), isHome: true, status: 'SCHEDULED' },
        { id: ids.matches[1], teamId: team!.id, clubId: team!.clubId!, opponent: 'Pagination Match B', kickoff: new Date('2026-12-19T15:00:00.000Z'), isHome: false, status: 'SCHEDULED' },
        { id: ids.matches[2], teamId: team!.id, clubId: team!.clubId!, opponent: 'Pagination Match Archived', kickoff: new Date('2026-12-18T15:00:00.000Z'), isHome: true, status: 'SCHEDULED', archivedAt: new Date() },
      ],
    });

    try {
      await page.goto('/__test__/session?role=CLUB_MANAGER&club=A');

      const competitionsPage1Response = await page.request.get('/api/competitions?page=1&pageSize=1&q=Pagination%20League&season=' + encodeURIComponent(team!.season));
      expect(competitionsPage1Response.status(), await competitionsPage1Response.text()).toBe(200);
      const competitionsPage1 = await competitionsPage1Response.json();
      expect(competitionsPage1.competitions).toHaveLength(1);
      expect(competitionsPage1.pagination).toMatchObject({ page: 1, pageSize: 1 });
      expect(competitionsPage1.pagination.total).toBeGreaterThanOrEqual(2);

      const competitionsPage2Response = await page.request.get('/api/competitions?page=2&pageSize=1&q=Pagination%20League&season=' + encodeURIComponent(team!.season));
      expect(competitionsPage2Response.status()).toBe(200);
      const competitionsPage2 = await competitionsPage2Response.json();
      expect(competitionsPage2.competitions).toHaveLength(1);
      expect(competitionsPage2.competitions[0].id).not.toBe(competitionsPage1.competitions[0].id);

      const competitionSearchResponse = await page.request.get('/api/competitions?page=1&pageSize=10&q=Pagination%20League%20A&season=' + encodeURIComponent(team!.season));
      expect(competitionSearchResponse.status()).toBe(200);
      const competitionSearch = await competitionSearchResponse.json();
      expect(competitionSearch.competitions.map((item: { id: string }) => item.id)).toContain(ids.competitions[0]);
      expect(competitionSearch.competitions).toHaveLength(1);
      expect((await page.request.get('/api/competitions?season=invalid')).status()).toBe(400);
      const clampedCompetitionsResponse = await page.request.get('/api/competitions?page=1&pageSize=999');
      expect((await clampedCompetitionsResponse.json()).pagination.pageSize).toBe(100);

      const matchesPage1Response = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=1&q=Pagination%20Match');
      expect(matchesPage1Response.status(), await matchesPage1Response.text()).toBe(200);
      const matchesPage1 = await matchesPage1Response.json();
      expect(matchesPage1.matches).toHaveLength(1);
      expect(matchesPage1.pagination).toMatchObject({ page: 1, pageSize: 1 });
      expect(matchesPage1.pagination.total).toBeGreaterThanOrEqual(3);
      expect(matchesPage1.matches[0].id).toBe(ids.matches[0]);

      const matchesPage2Response = await page.request.get('/api/matches?teamId=team-a&page=2&pageSize=1&q=Pagination%20Match');
      expect(matchesPage2Response.status()).toBe(200);
      const matchesPage2 = await matchesPage2Response.json();
      expect(matchesPage2.matches).toHaveLength(1);
      expect(matchesPage2.matches[0].id).toBe(ids.matches[1]);
      expect(matchesPage2.matches[0].id).not.toBe(matchesPage1.matches[0].id);

      const matchSearchResponse = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=10&q=Pagination%20Match%20A');
      expect(matchSearchResponse.status()).toBe(200);
      const matchSearch = await matchSearchResponse.json();
      expect(matchSearch.matches.map((item: { id: string }) => item.id)).toEqual([ids.matches[0]]);
      expect((await page.request.get('/api/matches?teamId=team-a&status=INVALID')).status()).toBe(400);
      const clampedMatchesResponse = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=999');
      expect((await clampedMatchesResponse.json()).pagination.pageSize).toBe(100);

      const archivedResponse = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=10&archivedPage=1&archivedPageSize=10&q=Pagination%20Match%20Archived');
      expect(archivedResponse.status()).toBe(200);
      const archived = await archivedResponse.json();
      expect(archived.archivedPagination.total).toBeGreaterThanOrEqual(1);
      expect(archived.archivedMatches.some((item: { id: string }) => item.id === ids.matches[2])).toBe(true);

      expect((await page.request.get('/api/matches?teamId=team-b&page=1&pageSize=1')).status()).toBe(403);
    } finally {
      await prisma.match.deleteMany({ where: { id: { in: ids.matches } } });
      await prisma.competition.deleteMany({ where: { id: { in: ids.competitions } } });
    }
  });
});
