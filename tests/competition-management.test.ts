import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const schema = readFileSync('prisma/schema.prisma', 'utf8');
const competitionsApi = readFileSync('app/api/competitions/route.ts', 'utf8');
const venuesApi = readFileSync('app/api/venues/route.ts', 'utf8');
const matchesApi = readFileSync('app/api/matches/route.ts', 'utf8');
const matchStatsApi = readFileSync('app/api/match-stats/route.ts', 'utf8');
const statisticsPage = readFileSync('app/estatisticas/page.tsx', 'utf8');
const page = readFileSync('app/competicoes/page.tsx', 'utf8');
const matchesPage = readFileSync('app/jogos/page.tsx', 'utf8');

test('synthetic integration database applies the v0.58 opponent venue migration', () => {
  const helper = readFileSync('tests/helpers/test-database.ts', 'utf8');
  assert.match(helper, /20261201180000_v054_match_rules/);
  assert.match(helper, /20261202120000_v058_opponent_venues/);
});

test('competition records persist canonical game format and default duration', () => {
  assert.match(schema, /gameFormat String\? @db\.VarChar\(3\)/);
  assert.match(schema, /durationMinutes Int\?/);
  assert.match(competitionsApi, /Formato de jogo obrigatório/);
  assert.match(competitionsApi, /A duração por defeito deve estar entre 1 e 150 minutos/);
});

test('competition, round and venue records are club-owned and match references are tenant-scoped', () => {
  assert.match(schema, /model Competition \{/);
  assert.match(schema, /@@unique\(\[clubId,name,season\]\)/);
  assert.match(schema, /model CompetitionRound \{/);
  assert.match(schema, /@@unique\(\[competitionId,number\]\)/);
  assert.match(schema, /model Venue \{/);
  assert.match(schema, /opponentClubId String\?/);
  assert.match(schema, /isDefault Boolean @default\(false\)/);
  assert.match(schema, /opponentClub OpponentClub\?/);
  assert.match(schema, /@@unique\(\[id,clubId\]\)/);
  assert.match(schema, /roundRecord CompetitionRound\? @relation\(fields: \[roundId, competitionId, clubId\]/);
  assert.match(schema, /venueRecord Venue\? @relation\(fields: \[venueId, clubId\]/);
});

test('competition and venue APIs require club scope and explicit match-area permissions', () => {
  for (const source of [competitionsApi, venuesApi]) {
    assert.match(source, /currentClubScope/);
    assert.match(source, /canPerformClubAction/);
    assert.match(source, /area: 'MATCHES'/);
    assert.match(source, /scope\.clubId/);
    assert.match(source, /financeOriginAllowed/);
  }
  assert.match(competitionsApi, /clubId: scope\.clubId/);
  assert.match(venuesApi, /clubId: scope\.clubId/);
});

test('linked competition rounds and venues are checked against the team club', () => {
  assert.match(matchesApi, /resolveMatchReferences/);
  assert.match(matchesApi, /competition\.findFirst\(\{where:\{id:competitionId,clubId:team\.clubId/);
  assert.match(matchesApi, /competitionRound\.findFirst\(\{where:\{id:roundId,competitionId,clubId:team\.clubId/);
  assert.match(matchesApi, /venue\.findFirst\(\{where:\{id:venueId,clubId:team\.clubId/);
  assert.match(matchesApi, /item\.opponentClubId&&item\.opponentClubId!==data\.opponentClubId/);
});

test('competition and venue deletion is blocked while match history references the record', () => {
  assert.match(competitionsApi, /competition has|competition\.\_count\.matches/);
  assert.match(competitionsApi, /round\.\_count\.matches/);
  assert.match(venuesApi, /venue\.\_count\.matches/);
});

test('competition administration provides rounds, opponent venues and Google Maps navigation', () => {
  assert.match(page, /Adicionar jornada/);
  assert.match(page, /opponentClubId/);
  assert.match(page, /Recinto predefinido/);
  assert.match(page, /google\.com\/maps\?q=/);
  assert.match(page, /google\.com\/maps\/dir/);
  assert.doesNotMatch(page, /OpenFreeMap/);
  assert.match(matchesPage, /Competição registada/);
  assert.match(matchesPage, /Recinto registado/);
  assert.match(matchesPage, /v\.opponentClubId===selectedClubId/);
  assert.match(matchesPage, /v\.opponentClubId===form\.opponentClubId/);
});

test('match rules enforce duration, starter limits and separate own goals', () => {
  assert.match(matchesApi, /maxStartersForGameFormat/);
  assert.match(matchesApi, /durationMinutes:effectiveDuration/);
  assert.match(matchesApi, /Os golos próprios dos atletas não podem exceder os golos sofridos/);
  assert.match(matchesApi, /matchData\.ownGoalsFor/);
  assert.match(schema, /ownGoals Int @default\(0\)/);
  assert.match(schema, /ownGoalsFor Int @default\(0\)/);
});

test('match participation reads and writes remain constrained to the active club', () => {
  assert.match(matchesApi, /players:\{include:\{athlete:\{select:/);
  assert.match(matchesApi, /athleteRecord\.clubId!==teamRecord\.clubId/);
  assert.match(matchesApi, /\['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'\]/);
  assert.doesNotMatch(matchesApi, /'GUARDIAN'/);
});

test('statistics dashboard filters the team metrics and athlete rows by valid competition', () => {
  assert.match(matchStatsApi, /competitionId=req\.nextUrl\.searchParams/);
  assert.match(matchStatsApi, /season:team\.season/);
  assert.match(matchStatsApi, /match:\{teamId,status:'COMPLETED'.*competitionId/);
  assert.match(statisticsPage, /Todas as competições/);
  assert.match(statisticsPage, /Escalão \/ equipa/);
  assert.match(statisticsPage, /Época/);
  assert.match(statisticsPage, /Média min\.\/jogo/);
});


test('historical match participants remain included after leaving the current roster', () => {
  const matchStats = readFileSync('app/api/match-stats/route.ts', 'utf8');
  assert.match(matchStats, /summarizeAthleteSeasonStats/);
  assert.match(matchStats, /athlete:\{select:\{id:true,name:true,jerseyNumber:true\}\}/);
});


test('collective match report and tactical details are hidden from administrative-only role', () => {
  assert.match(matchesApi, /canViewCollectiveReport=canManagePostMatchAnalysis\(role\)/);
  assert.match(matchesApi, /if\(!canManagePostMatchAnalysis\(reportRole\)\)/);
  assert.match(matchesApi, /collectiveReport:null,materialChecklist:null,strategy:null,canManageReport:false/);
  assert.match(matchesApi, /reportRole=scope\?\.role\?\?user\.role/);
  assert.match(matchesApi, /O relatório coletivo está reservado à equipa técnica/);
});


test('competitions with match history can be archived and archived competitions cannot receive new matches', () => {
  assert.match(competitionsApi, /body\.action === 'setActive'/);
  assert.match(competitionsApi, /data: \{ isActive: body\.isActive \}/);
  assert.match(matchesApi, /if\(!item\.isActive&&competitionId!==existing\?\.competitionId\)throw Error\('A competição está arquivada/);
  assert.match(page, /item\.isActive \? 'Arquivar' : 'Reativar'/);
  assert.match(matchesPage, /c\.isActive&&c\.clubId===t\.clubId/);
});


test('archived competitions preserve existing match edits but block new rounds and matches', () => {
  assert.match(competitionsApi, /if \(!competition\.isActive\) return NextResponse\.json\(\{ error: 'Não é possível adicionar jornadas/);
  assert.match(matchesApi, /!item\.isActive&&competitionId!==existing\?\.competitionId/);
  assert.match(page, /permissions\.create && item\.isActive && <button/);
});
