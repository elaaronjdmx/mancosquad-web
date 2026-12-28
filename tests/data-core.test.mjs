import test from 'node:test';
import assert from 'node:assert/strict';

import { CLAN_CONFIG } from '../js/config.js';
import { FALLBACK_DATA } from '../js/fallback-data.js';
import {
  computeWeeklyEvolution,
  normalizePayload,
  readCachedPayload,
  resolvePeriodPreset,
  writeCachedPayload,
} from '../js/data.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

test('fallback_has_real_four_snapshots', () => {
  assert.deepEqual(FALLBACK_DATA.snapshots, [
    '2026-12-16',
    '2026-12-21',
    '2026-12-24',
    '2026-12-27',
  ]);
  assert.equal(FALLBACK_DATA.resumenActual.length, 7);
  assert.equal(FALLBACK_DATA.historialSemanal.length, 28);
  assert.equal(FALLBACK_DATA.lastUpdated, '2026-12-27 04:31');
  assert.equal(FALLBACK_DATA.isDemoFallback, true);
});

test('config_has_v2_relative_paths_and_storage_keys', () => {
  assert.equal(CLAN_CONFIG.logoPath, 'assets/mancosquad-logo.png');
  assert.equal(CLAN_CONFIG.heroBackdropPath, 'assets/hero-battlefield.jpg');
  assert.equal(CLAN_CONFIG.storageKeys.cachedPayload, 'mancosquad_cached_payload_v1');
  assert.equal(CLAN_CONFIG.storageKeys.duelHistory, 'mancosquad_duel_history_v1');
  assert.equal(CLAN_CONFIG.logoPath.startsWith('/'), false);
  assert.equal(CLAN_CONFIG.heroBackdropPath.startsWith('/'), false);
  assert.equal(CLAN_CONFIG.groupPhotoPath.startsWith('/'), false);
});

test('normalize_propagates_previous_rank_when_inactive', () => {
  const normalized = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
  const row21 = normalized.historialSemanal.find(
    (r) => r.date === '2026-12-21' && r.gamertag === 'Carlosgtzmx'
  );
  assert.ok(row21);
  assert.equal(row21.rank, 'Bronze 4');
  assert.equal(row21.rankTier, 'Bronze');
  assert.equal(row21.rankSubTier, '4');

  const evo = computeWeeklyEvolution(
    normalized.historialSemanal,
    '2026-12-21',
    '2026-12-27',
    normalized.resumenActual
  );
  const monito = evo.find((e) => e.gamertag === 'Carlosgtzmx');
  assert.ok(monito);
  assert.equal(monito.rankChanged, false);
  assert.equal(monito.currRank, 'Bronze 4');
});

test('normalize_prefers_summary_rank_when_rp_and_rounds_match', () => {
  const raw = {
    snapshots: ['2026-12-16', '2026-12-21'],
    resumenActual: [
      {
        gamertag: 'Carlosgtzmx',
        rank: 'Bronze 4',
        rp: 1034,
        rounds: 6,
        kills: 1,
        deaths: 7,
        assists: 1,
        wins: 0,
        avgDamage: 39.1,
        kda: 0.29,
      },
    ],
    historialSemanal: [
      {
        date: '2026-12-16',
        season: 'division.bro.official.console-44',
        gamertag: 'Carlosgtzmx',
        rank: 'Bronze 2',
        rp: 1034,
        rounds: 6,
        kills: 1,
        deaths: 7,
        assists: 1,
        wins: 0,
        avgDamage: 39.1,
        kda: 0.29,
      },
      {
        date: '2026-12-21',
        season: 'division.bro.official.console-44',
        gamertag: 'Carlosgtzmx',
        rank: 'Bronze 1',
        rp: 1034,
        rounds: 6,
        kills: 1,
        deaths: 7,
        assists: 1,
        wins: 0,
        avgDamage: 39.1,
        kda: 0.29,
      },
    ],
  };

  const normalized = normalizePayload(raw);
  assert.equal(normalized.historialSemanal[0].rank, 'Bronze 4');
  assert.equal(normalized.historialSemanal[1].rank, 'Bronze 4');
});

test('normalize_preserves_real_rank_changes', () => {
  const normalized = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
  const evo = computeWeeklyEvolution(
    normalized.historialSemanal,
    '2026-12-16',
    '2026-12-27',
    normalized.resumenActual
  );
  const aaron = evo.find((e) => e.gamertag === 'aaronjdmx');
  assert.ok(aaron);
  assert.equal(aaron.rankChanged, true);
  assert.equal(aaron.prevRank, 'Platinum 4');
  assert.equal(aaron.currRank, 'Platinum 2');
});

test('resolve_period_presets', () => {
  const snaps = ['2026-12-16', '2026-12-21', '2026-12-24', '2026-12-27'];
  assert.deepEqual(resolvePeriodPreset(snaps, '7d'), {
    preset: '7d',
    fromDate: '2026-12-16',
    toDate: '2026-12-27',
  });
  assert.deepEqual(resolvePeriodPreset(snaps, 'last_cut'), {
    preset: 'last_cut',
    fromDate: '2026-12-24',
    toDate: '2026-12-27',
  });
  assert.deepEqual(resolvePeriodPreset(snaps, 'season'), {
    preset: 'season',
    fromDate: '2026-12-16',
    toDate: '2026-12-27',
  });

  // Single cut degradation
  assert.deepEqual(resolvePeriodPreset(['2026-12-27'], '7d'), {
    preset: '7d',
    fromDate: '2026-12-27',
    toDate: '2026-12-27',
  });
  assert.deepEqual(resolvePeriodPreset(['2026-12-27'], 'last_cut'), {
    preset: 'last_cut',
    fromDate: '2026-12-27',
    toDate: '2026-12-27',
  });
  assert.deepEqual(resolvePeriodPreset(['2026-12-27'], 'season'), {
    preset: 'season',
    fromDate: '2026-12-27',
    toDate: '2026-12-27',
  });

  // Empty degradation
  assert.deepEqual(resolvePeriodPreset([], '7d'), {
    preset: '7d',
    fromDate: '',
    toDate: '',
  });
});

test('cache_handles_corrupt_demo_and_throwing_storage', () => {
  const corrupt = createMemoryStorage({
    [CLAN_CONFIG.storageKeys.cachedPayload]: '{invalid-json',
  });
  assert.equal(readCachedPayload(corrupt), null);

  const demoStorage = createMemoryStorage({
    [CLAN_CONFIG.storageKeys.cachedPayload]: JSON.stringify({
      ...FALLBACK_DATA,
      isDemoFallback: true,
    }),
  });
  assert.equal(readCachedPayload(demoStorage), null);

  const emptySummaryStorage = createMemoryStorage({
    [CLAN_CONFIG.storageKeys.cachedPayload]: JSON.stringify({
      ok: true,
      isDemoFallback: false,
      resumenActual: [],
      historialSemanal: [],
      snapshots: [],
    }),
  });
  assert.equal(readCachedPayload(emptySummaryStorage), null);

  const throwingStorage = {
    getItem() {
      const err = new Error('blocked');
      err.name = 'SecurityError';
      throw err;
    },
    setItem() {
      const err = new Error('quota');
      err.name = 'QuotaExceededError';
      throw err;
    },
  };
  assert.equal(readCachedPayload(throwingStorage), null);

  const livePayload = normalizePayload(
    { ...FALLBACK_DATA, isDemoFallback: false },
    { isDemoFallback: false }
  );
  assert.equal(writeCachedPayload(livePayload, throwingStorage), false);

  const mem = createMemoryStorage();
  assert.equal(writeCachedPayload({ ...livePayload, isDemoFallback: true }, mem), false);
  assert.equal(mem.getItem(CLAN_CONFIG.storageKeys.cachedPayload), null);

  assert.equal(writeCachedPayload(livePayload, mem), true);
  const loaded = readCachedPayload(mem);
  assert.ok(loaded);
  assert.equal(loaded.isDemoFallback, false);
  assert.equal(loaded.resumenActual.length, 7);
  assert.equal(loaded.snapshots.length, 4);
});
