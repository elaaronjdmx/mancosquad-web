import test from 'node:test';
import assert from 'node:assert/strict';

import { ROSTER } from '../js/config.js';
import { FALLBACK_DATA } from '../js/fallback-data.js';
import {
  computeDuelAnalysis,
  computeSquadAwards,
  computeWeeklyEvolution,
  normalizePayload,
} from '../js/data.js';
import { VIEWS, buildRouteHash, parseRoute } from '../js/router.js';
import { generateClanNews, generateDuelCommentary } from '../js/news.js';

const baseData = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
const evo7d = computeWeeklyEvolution(
  baseData.historialSemanal,
  '2026-12-16',
  '2026-12-27',
  baseData.resumenActual
);
const awards7d = computeSquadAwards(baseData.resumenActual, evo7d);

test('router_parses_all_v2_routes_and_subtabs', () => {
  assert.deepEqual(VIEWS, ['inicio', 'cartas', 'duelo', 'stats', 'premios', 'fama', 'liga', 'jugador']);
  assert.deepEqual(parseRoute('#inicio', ROSTER), { view: 'inicio' });
  assert.deepEqual(parseRoute('#cartas', ROSTER), { view: 'cartas' });
  assert.deepEqual(parseRoute('#duelo', ROSTER), { view: 'duelo' });
  assert.deepEqual(parseRoute('#stats', ROSTER), { view: 'stats', subTab: 'tabla' });
  assert.deepEqual(parseRoute('#stats/carga', ROSTER), { view: 'stats', subTab: 'carga' });
  assert.deepEqual(parseRoute('#stats/evolucion', ROSTER), { view: 'stats', subTab: 'evolucion' });
  assert.deepEqual(parseRoute('#premios', ROSTER), { view: 'premios' });
  assert.deepEqual(parseRoute('#jugador/AARONJDMX', ROSTER), {
    view: 'jugador',
    gamertag: 'aaronjdmx',
  });
});

test('router_redirects_v1_hashes_and_handles_missing_player', () => {
  assert.equal(parseRoute('#top', ROSTER).view, 'inicio');
  assert.equal(parseRoute('#rankings', ROSTER).view, 'inicio');
  assert.equal(parseRoute('#divisiones', ROSTER).view, 'cartas');
  assert.deepEqual(
    { view: parseRoute('#tabla-completa', ROSTER).view, subTab: parseRoute('#tabla-completa', ROSTER).subTab },
    { view: 'stats', subTab: 'tabla' }
  );
  assert.deepEqual(
    { view: parseRoute('#evolucion', ROSTER).view, subTab: parseRoute('#evolucion', ROSTER).subTab },
    { view: 'stats', subTab: 'evolucion' }
  );
  assert.equal(parseRoute('#destacados', ROSTER).view, 'premios');

  const missing = parseRoute('#jugador/noexiste', ROSTER);
  assert.equal(missing.view, 'inicio');
  assert.equal(missing.notFound, true);

  assert.equal(parseRoute('', ROSTER).view, 'inicio');
  assert.equal(parseRoute('#???', ROSTER).view, 'inicio');
});

test('router_build_hash_roundtrips', () => {
  const route = { view: 'stats', subTab: 'carga' };
  assert.deepEqual(parseRoute(buildRouteHash(route), ROSTER), route);
  assert.equal(buildRouteHash({ view: 'jugador', gamertag: 'aaronjdmx' }), '#jugador/aaronjdmx');
  assert.equal(buildRouteHash({ view: 'inicio' }), '#inicio');
});

test('news_generates_deterministic_notes_without_fake_demotion', () => {
  const newsA = generateClanNews({
    data: baseData,
    evolutionRows: evo7d,
    awards: awards7d,
    fromDate: '2026-12-16',
    toDate: '2026-12-27',
  });
  const newsB = generateClanNews({
    data: baseData,
    evolutionRows: evo7d,
    awards: awards7d,
    fromDate: '2026-12-16',
    toDate: '2026-12-27',
  });
  assert.deepEqual(newsA, newsB);
  assert.ok(newsA.headline.length > 10);
  assert.ok(newsA.items.length >= 3 && newsA.items.length <= 4);
  assert.ok(newsA.whatsappText.includes('MANCOSQUAD NEWS'));
  assert.equal(newsA.whatsappText.includes('Bronze 2'), false);
  assert.equal(newsA.whatsappText.includes('undefined'), false);
  assert.equal(newsA.whatsappText.includes('NaN'), false);
});

test('news_handles_single_snapshot_and_empty_evolution', () => {
  const singleAwards = computeSquadAwards(baseData.resumenActual, []);
  const news = generateClanNews({
    data: { ...baseData, snapshots: ['2026-12-27'] },
    evolutionRows: [],
    awards: singleAwards,
    fromDate: '2026-12-27',
    toDate: '2026-12-27',
  });
  assert.ok(news.headline.length > 5);
  assert.ok(news.items.length >= 2);
  assert.equal(news.whatsappText.includes('undefined'), false);
  assert.equal(news.whatsappText.includes('NaN'), false);
});

test('duel_commentary_covers_all_patterns', () => {
  const aaron = baseData.resumenActual.find((p) => p.gamertag === 'aaronjdmx');
  const bubu = baseData.resumenActual.find((p) => p.gamertag === 'BubuSavage24');
  const monito = baseData.resumenActual.find((p) => p.gamertag === 'Carlosgtzmx');
  const joso = baseData.resumenActual.find((p) => p.gamertag === 'JosoJaguar96');
  const nady = baseData.resumenActual.find((p) => p.gamertag === 'Nady3');

  const blowout = generateDuelCommentary(computeDuelAnalysis(aaron, monito), '2026-12-27');
  assert.equal(blowout.tone, 'blowout');
  assert.ok(blowout.headline && blowout.body);

  const monitoDuel = generateDuelCommentary(
    computeDuelAnalysis(
      { ...bubu, rp: 1100, kda: 0.45, avgDamage: 62, kills: 2, assists: 2, wins: 0, winPct: 0 },
      monito
    ),
    '2026-12-27'
  );
  assert.ok(monitoDuel.headline && monitoDuel.body);

  const close = generateDuelCommentary(computeDuelAnalysis(joso, nady), '2026-12-27');
  assert.ok(close.headline && close.body);

  const tie = generateDuelCommentary(computeDuelAnalysis(joso, { ...joso, gamertag: 'J2' }), '2026-12-27');
  assert.equal(tie.tone, 'tie');
  assert.ok(tie.headline && tie.body);

  const combatVsSupport = generateDuelCommentary(
    computeDuelAnalysis(
      { ...aaron, assists: 10 },
      { ...bubu, assists: 95, kills: 60, avgDamage: 160, kda: 1.5, rp: 2200, wins: 12, winPct: 16 }
    ),
    '2026-12-27'
  );
  assert.ok(combatVsSupport.headline && combatVsSupport.body);

  // Determinism
  const repeat = generateDuelCommentary(computeDuelAnalysis(aaron, bubu), '2026-12-27');
  const repeat2 = generateDuelCommentary(computeDuelAnalysis(aaron, bubu), '2026-12-27');
  assert.deepEqual(repeat, repeat2);
});
