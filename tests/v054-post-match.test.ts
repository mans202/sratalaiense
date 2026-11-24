import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canManagePostMatchAnalysis, matchBelongsToClub } from '../lib/match-access-policy';

const matchesApi = readFileSync('app/api/matches/route.ts', 'utf8');
const statsApi = readFileSync('app/api/match-stats/route.ts', 'utf8');
const page = readFileSync('app/jogos/page.tsx', 'utf8');

test('post-match collective analysis is writable only by technical staff after completion', () => {
  const report = matchesApi.slice(matchesApi.indexOf("if(b.action==='report')"), matchesApi.indexOf("if(b.action==='player')"));
  assert.match(report, /canManagePostMatchAnalysis\(role\)/);
  assert.doesNotMatch(report, /ADMINISTRATIVE/);
  assert.match(report, /old\.status!=='COMPLETED'/);
});

test('strategy editing retains the pre-existing club manager and admin permissions', () => {
  const strategy = matchesApi.slice(matchesApi.indexOf("if(b.action==='strategy')"), matchesApi.indexOf("if(b.action==='report')"));
  assert.match(strategy, /SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','COACH/);
});

test('non-technical match readers do not receive the collective report', () => {
  assert.match(matchesApi, /canManageAnalysis=\['SUPER_ADMIN','COORDINATOR','COACH'\]/);
  assert.match(matchesApi, /matches:visibleMatches/);
  assert.match(matchesApi, /collectiveReport:null,materialChecklist:null/);
  assert.match(page, /current&&canManageAnalysis&&current.status==='COMPLETED'&&<section className="matches-panel"/);
});

test('team statistics include match outcomes and player call-ups separately from appearances', () => {
  assert.match(statsApi, /goalsFor:true,goalsAgainst:true/);
  assert.match(statsApi, /summarizeTeamMatchResults\(matches\)/);
  const summary = readFileSync('lib/match-summary.ts', 'utf8');
  assert.match(summary, /wins:/);
  assert.match(summary, /draws:/);
  assert.match(summary, /losses:/);
  assert.match(summary, /goalDifference:/);
  assert.match(statsApi, /callups:own\.filter\(r=>r\.calledUp\)/);
  assert.match(statsApi, /games:played\.length/);
  assert.match(page, /Vitórias/);
  assert.match(page, /Derrotas/);
  assert.match(page, /Convocatórias/);
});

test('player match statistics retain the distinction between call-up and actual participation', () => {
  const validation = readFileSync('lib/match-validation.ts', 'utf8');
  assert.match(validation, /if\(!played&&\(starter\|\|minutes>0\|\|goals>0\|\|assists>0\|\|rating!==null\)\)/);
  assert.match(validation, /if\(!calledUp&&played\)/);
});

test('post-match analysis policy allows only technical staff', () => {
  for (const role of ['SUPER_ADMIN', 'COORDINATOR', 'COACH']) assert.equal(canManagePostMatchAnalysis(role), true, role);
  for (const role of ['CLUB_MANAGER', 'ADMIN', 'ADMINISTRATIVE', 'GUARDIAN', 'UNKNOWN']) assert.equal(canManagePostMatchAnalysis(role), false, role);
});

test('match tenant policy fails closed across clubs and permits global scope', () => {
  assert.equal(matchBelongsToClub('club-a', 'club-a'), true);
  assert.equal(matchBelongsToClub('club-b', 'club-a'), false);
  assert.equal(matchBelongsToClub(null, 'club-a'), false);
  assert.equal(matchBelongsToClub('club-b', null), true);
});
