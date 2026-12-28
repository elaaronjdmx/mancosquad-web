import test from 'node:test';
import assert from 'node:assert/strict';

import { CLAN_CONFIG } from '../js/config.js';
import { FALLBACK_DATA } from '../js/fallback-data.js';
import {
  computeDuelAnalysis,
  computePlayerProfileAnalytics,
  computeSquadAwards,
  computeWeeklyEvolution,
  normalizePayload,
  readCachedPayload,
  writeCachedPayload,
} from '../js/data.js';
import { generateClanNews, generateDuelCommentary } from '../js/news.js';

function memStorage(map) {
  const m = new Map(Object.entries(map || {}));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

test('cache_rejects_ok_false_string_demo_and_blank_gamertags', () => {
  const key = CLAN_CONFIG.storageKeys.cachedPayload;
  assert.equal(
    readCachedPayload(
      memStorage({
        [key]: JSON.stringify({ isDemoFallback: 'true', resumenActual: [{ gamertag: 'aaronjdmx', rp: 1000 }] }),
      })
    ),
    null
  );
  assert.equal(
    readCachedPayload(
      memStorage({
        [key]: JSON.stringify({ ok: false, resumenActual: [{ gamertag: 'aaronjdmx', rp: 1000 }] }),
      })
    ),
    null
  );
  assert.equal(
    readCachedPayload(memStorage({ [key]: JSON.stringify({ resumenActual: [null, { gamertag: '' }] }) })),
    null
  );
  assert.equal(writeCachedPayload({ ok: true, isDemoFallback: false, resumenActual: [null] }, memStorage()), false);
});

test('single_cut_evolution_has_no_comparison_and_desaparecido_uses_season_rounds', () => {
  const base = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
  const evo = computeWeeklyEvolution(
    base.historialSemanal.filter((r) => r.date === '2026-12-27'),
    '2026-12-27',
    '2026-12-27',
    base.resumenActual
  );
  assert.ok(evo.length === 7);
  assert.ok(evo.every((e) => e.hasComparison === false));

  const awards = computeSquadAwards(base.resumenActual, evo);
  const des = awards.roast.find((a) => a.id === 'desaparecido');
  assert.ok(des);
  assert.equal(des.primaryLabel, 'Partidas en temporada');
});

test('news_avoids_duplicate_destructor_and_doubled_asistencias', () => {
  const base = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
  const evoSame = computeWeeklyEvolution(
    base.historialSemanal.filter((r) => r.date === '2026-12-27'),
    '2026-12-27',
    '2026-12-27',
    base.resumenActual
  );
  const awardsSingle = computeSquadAwards(base.resumenActual, evoSame);
  const newsSingle = generateClanNews({
    data: { ...base, snapshots: ['2026-12-27'] },
    evolutionRows: evoSame,
    awards: awardsSingle,
    fromDate: '2026-12-27',
    toDate: '2026-12-27',
  });
  const fuegoCount = newsSingle.items.filter((i) => i.category === 'Fuego' || i.category === 'Daño').length;
  assert.ok(fuegoCount <= 1, `Duplicate destructor note emitted: ${JSON.stringify(newsSingle.items)}`);
  assert.equal(/asistencias\s*\(asistencias/i.test(newsSingle.whatsappText), false);
});

test('duel_commentary_handles_50_50_tiebreak_and_lower_kda_blowout', () => {
  const a = {
    gamertag: 'a',
    nickname: 'Alpha',
    rank: 'Gold 1',
    rankTier: 'Gold',
    rp: 2000,
    rounds: 10,
    kills: 10,
    deaths: 10,
    assists: 10,
    wins: 2,
    avgDamage: 200,
    kda: 2.0,
    winPct: 20,
  };
  const tiebreak = {
    ...computeDuelAnalysis(a, { ...a, gamertag: 'b', nickname: 'Beta' }),
    winner: 'a',
    scoreA: 4,
    scoreB: 3,
    pctA: 50,
    pctB: 50,
    marginPct: 0,
  };
  const c1 = generateDuelCommentary(tiebreak, '2026-12-27');
  assert.equal(c1.tone, 'tiebreak');
  assert.equal(c1.body.includes('Apenas 0% separa'), false);

  const lowerKda = {
    ...computeDuelAnalysis(
      { ...a, kda: 1.0, avgDamage: 400, rp: 3000, wins: 20, kills: 100, assists: 100, winPct: 50 },
      { ...a, gamertag: 'b', nickname: 'Beta', kda: 2.5, avgDamage: 50, rp: 1000, wins: 1, kills: 2, assists: 2, winPct: 2 }
    ),
  };
  const c2 = generateDuelCommentary(lowerKda, '2026-12-27');
  assert.equal(/con -\d/.test(c2.body), false, `Negative KDA delta in blowout copy: ${c2.body}`);
});

test('profile_best_cut_is_null_when_no_positive_activity', () => {
  const flatData = normalizePayload({
    snapshots: ['2026-12-16', '2026-12-21'],
    resumenActual: [
      { gamertag: 'aaronjdmx', rank: 'Platinum 4', rp: 2200, rounds: 10, kills: 10, deaths: 10, assists: 5, wins: 1, avgDamage: 200, kda: 1.5 },
    ],
    historialSemanal: [
      { date: '2026-12-16', gamertag: 'aaronjdmx', rank: 'Platinum 4', rp: 2200, rounds: 10, kills: 10, deaths: 10, assists: 5, wins: 1, avgDamage: 200, kda: 1.5 },
      { date: '2026-12-21', gamertag: 'aaronjdmx', rank: 'Platinum 4', rp: 2200, rounds: 10, kills: 10, deaths: 10, assists: 5, wins: 1, avgDamage: 200, kda: 1.5 },
    ],
  });
  const profile = computePlayerProfileAnalytics('aaronjdmx', flatData, null);
  assert.equal(profile.bestCut, null);
});
