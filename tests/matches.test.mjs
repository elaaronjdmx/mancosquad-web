import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import { ROSTER } from '../js/config.js';
import { normalizePayload } from '../js/data.js';
import {
  buildMatchGroups,
  computeBestLineups,
  computeMapStats,
  computeMatchHighlights,
  computePlayerAimStats,
  computeUniqueSquadWins,
  detectRecentSession,
  detectSnapshotActivity,
  normalizeMapName,
  normalizeMatchRows,
} from '../js/matches.js';
import { buildRouteHash, parseRoute } from '../js/router.js';

const appsScriptSrc = fs.readFileSync(new URL('../apps-script/pubg_clan_apps_script.gs', import.meta.url), 'utf8');

function loadAppsScriptParser() {
  const ctx = vm.createContext({
    Logger: { log: () => {} },
    Utilities: { formatDate: () => '2026-12-31' },
  });
  vm.runInContext(appsScriptSrc, ctx);
  return ctx;
}

test('apps_script_maps_and_parses_official_squad_matches_rejecting_arcade', () => {
  const ctx = loadAppsScriptParser();
  assert.equal(ctx.mapCodeToName_('Baltic_Main'), 'Erangel');
  assert.equal(ctx.mapCodeToName_('Neon_Main'), 'Rondo');
  assert.equal(ctx.mapCodeToName_('Tiger_Main'), 'Taego');

  const clan = ['aaronjdmx', 'BubuSavage24', 'Nady3', 'JosoJaguar96'];
  const accounts = { aaronjdmx: 'acc-1', bubusavage24: 'acc-2', nady3: 'acc-3', josojaguar96: 'acc-4' };

  const arcade = {
    data: { id: 'm-arc', attributes: { matchType: 'arcade', gameMode: 'tdm', mapName: 'Baltic_Main', createdAt: '2026-12-31T02:00:00Z' } },
    included: [],
  };
  assert.deepEqual(Array.from(ctx.parseMatchForClan_(arcade, clan, accounts)), []);

  const ranked = {
    data: {
      id: 'm-rank-1',
      attributes: { matchType: 'competitive', gameMode: 'squad', mapName: 'Baltic_Main', createdAt: '2026-12-31T03:00:00Z' },
    },
    included: [
      {
        type: 'roster',
        id: 'r-1',
        attributes: { stats: { rank: 1 } },
        relationships: { participants: { data: [{ id: 'p-1' }, { id: 'p-2' }] } },
      },
      {
        type: 'participant',
        id: 'p-1',
        attributes: {
          stats: {
            name: 'aaronjdmx',
            playerId: 'acc-1',
            winPlace: 1,
            kills: 6,
            assists: 2,
            deathType: 'alive',
            damageDealt: 712.44,
            headshotKills: 3,
            DBNOs: 5,
            longestKill: 214.87,
            timeSurvived: 1620,
          },
        },
      },
      {
        type: 'participant',
        id: 'p-2',
        attributes: {
          stats: {
            name: 'BubuSavage24',
            playerId: 'acc-2',
            winPlace: 1,
            kills: 1,
            assists: 5,
            deathType: 'byplayer',
            damageDealt: 280.1,
            headshotKills: 0,
            DBNOs: 2,
            longestKill: 45.2,
            timeSurvived: 910,
          },
        },
      },
      {
        type: 'participant',
        id: 'p-outsider',
        attributes: {
          stats: { name: 'RandomGuy', playerId: 'acc-99', winPlace: 12, kills: 0, damageDealt: 0 },
        },
      },
    ],
  };

  const rows = Array.from(ctx.parseMatchForClan_(ranked, clan, accounts));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].mapName, 'Erangel');
  assert.equal(rows[0].rosterId, 'r-1');
  assert.equal(rows[0].deaths, 0);
  assert.equal(rows[1].deaths, 0); // winPlace === 1
  assert.equal(rows[0].damageDealt, 712.4);
  assert.equal(rows[0].longestKill, 214.9);
});

test('normalize_dedupes_and_groups_match_rows', () => {
  assert.equal(normalizeMapName('Desert_Main'), 'Miramar');
  const raw = [
    { matchId: 'm1', createdAt: '2026-12-31T03:00:00Z', mapName: 'Baltic_Main', rosterId: 'r1', gamertag: 'aaronjdmx', winPlace: 1, kills: 4, damageDealt: 450 },
    { matchId: 'm1', createdAt: '2026-12-31T03:00:00Z', mapName: 'Baltic_Main', rosterId: 'r1', gamertag: 'AARONJDMX', winPlace: 1, kills: 99, damageDealt: 999 },
    { matchId: 'm1', createdAt: '2026-12-31T03:00:00Z', mapName: 'Baltic_Main', rosterId: 'r1', gamertag: 'BubuSavage24', winPlace: 1, kills: 2, damageDealt: 220 },
  ];
  const clean = normalizeMatchRows(raw);
  assert.equal(clean.length, 2);
  assert.equal(clean[0].kills, 4);

  const groups = buildMatchGroups(clean);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].squads.length, 1);
  assert.equal(groups[0].squads[0].size, 2);
});

test('detect_recent_session_covers_all_five_modes', () => {
  const mk = (matchId, iso, mapName, rosterId, gamertag, extras = {}) => ({
    matchId,
    createdAt: iso,
    mapName,
    rosterId,
    gamertag,
    winPlace: 4,
    kills: 2,
    assists: 1,
    damageDealt: 240,
    headshotKills: 1,
    dbnos: 2,
    longestKill: 85,
    timeSurvived: 1100,
    ...extras,
  });

  // full_squad
  const full = detectRecentSession([
    mk('m1', '2026-12-31T04:00:00Z', 'Baltic_Main', 'r1', 'aaronjdmx', { winPlace: 1 }),
    mk('m1', '2026-12-31T04:00:00Z', 'Baltic_Main', 'r1', 'BubuSavage24', { winPlace: 1 }),
    mk('m1', '2026-12-31T04:00:00Z', 'Baltic_Main', 'r1', 'Nady3', { winPlace: 1 }),
    mk('m1', '2026-12-31T04:00:00Z', 'Baltic_Main', 'r1', 'JosoJaguar96', { winPlace: 1 }),
  ], ROSTER);
  assert.equal(full.latest.mode, 'full_squad');
  assert.equal(full.latest.absentees.length, 3);
  assert.equal(full.latest.wins, 1);

  // trio
  const trio = detectRecentSession([
    mk('m2', '2026-12-31T04:00:00Z', 'Desert_Main', 'r2', 'aaronjdmx'),
    mk('m2', '2026-12-31T04:00:00Z', 'Desert_Main', 'r2', 'BubuSavage24'),
    mk('m2', '2026-12-31T04:00:00Z', 'Desert_Main', 'r2', 'HECTORPE50'),
  ], ROSTER);
  assert.equal(trio.latest.mode, 'trio');
  assert.match(trio.latest.headline, /trío/i);
  assert.match(trio.latest.commentary, /culones/i);

  // duo
  const duo = detectRecentSession([
    mk('m3', '2026-12-31T04:00:00Z', 'Tiger_Main', 'r3', 'aaronjdmx'),
    mk('m3', '2026-12-31T04:00:00Z', 'Tiger_Main', 'r3', 'Nady3'),
  ], ROSTER);
  assert.equal(duo.latest.mode, 'duo');

  // solo
  const solo = detectRecentSession([
    mk('m4', '2026-12-31T04:00:00Z', 'Neon_Main', 'r4', 'Carlosgtzmx'),
  ], ROSTER);
  assert.equal(solo.latest.mode, 'solo');
  assert.match(solo.latest.headline, /solo/i);

  // split_clan (two disjoint rosters in same 90-min window)
  const split = detectRecentSession([
    mk('m5', '2026-12-31T04:00:00Z', 'Baltic_Main', 'rA', 'aaronjdmx'),
    mk('m5', '2026-12-31T04:00:00Z', 'Baltic_Main', 'rA', 'BubuSavage24'),
    mk('m6', '2026-12-31T04:20:00Z', 'Desert_Main', 'rB', 'Nady3'),
    mk('m6', '2026-12-31T04:20:00Z', 'Desert_Main', 'rB', 'JosoJaguar96'),
  ], ROSTER);
  assert.equal(split.latest.mode, 'split_clan');
  assert.match(split.latest.headline, /División interna/i);
});

test('unique_wins_maps_lineups_aim_and_parachutist_highlights', () => {
  const rows = [
    // Match 1: 4-man win on Erangel
    { matchId: 'm1', createdAt: '2026-12-30T03:00:00Z', mapName: 'Baltic_Main', rosterId: 'r1', gamertag: 'aaronjdmx', winPlace: 1, kills: 7, assists: 2, damageDealt: 780, headshotKills: 4, dbnos: 6, longestKill: 245.5, timeSurvived: 1700 },
    { matchId: 'm1', createdAt: '2026-12-30T03:00:00Z', mapName: 'Baltic_Main', rosterId: 'r1', gamertag: 'BubuSavage24', winPlace: 1, kills: 2, assists: 5, damageDealt: 320, headshotKills: 1, dbnos: 2, longestKill: 80, timeSurvived: 1650 },
    { matchId: 'm1', createdAt: '2026-12-30T03:00:00Z', mapName: 'Baltic_Main', rosterId: 'r1', gamertag: 'Nady3', winPlace: 1, kills: 3, assists: 1, damageDealt: 410, headshotKills: 1, dbnos: 3, longestKill: 120, timeSurvived: 1700 },
    { matchId: 'm1', createdAt: '2026-12-30T03:00:00Z', mapName: 'Baltic_Main', rosterId: 'r1', gamertag: 'JosoJaguar96', winPlace: 1, kills: 1, assists: 2, damageDealt: 210, headshotKills: 0, dbnos: 1, longestKill: 50, timeSurvived: 1700 },
    // Match 2: Miramar early death for Monito
    { matchId: 'm2', createdAt: '2026-12-30T03:40:00Z', mapName: 'Desert_Main', rosterId: 'r2', gamertag: 'Carlosgtzmx', winPlace: 14, kills: 0, assists: 0, damageDealt: 22, headshotKills: 0, dbnos: 0, longestKill: 0, timeSurvived: 94 },
    { matchId: 'm2', createdAt: '2026-12-30T03:40:00Z', mapName: 'Desert_Main', rosterId: 'r2', gamertag: 'aaronjdmx', winPlace: 14, kills: 2, assists: 0, damageDealt: 260, headshotKills: 1, dbnos: 2, longestKill: 110, timeSurvived: 410 },
  ];

  // 4 clan members winning m1 = 1 unique squad win, NOT 4!
  const wins = computeUniqueSquadWins(rows);
  assert.equal(wins.total, 1);
  assert.equal(wins.squadWins, 1);
  assert.equal(wins.soloClanWins, 0);

  const maps = computeMapStats(rows);
  assert.equal(maps.length, 2);
  assert.equal(maps[0].mapName, 'Erangel');
  assert.equal(maps[0].wins, 1);
  assert.equal(maps[0].winPct, 100);
  assert.equal(maps[1].earlyDeaths, 1);

  const lineups = computeBestLineups(rows);
  assert.equal(lineups.squads4.length, 1);
  assert.equal(lineups.bestSquad4.winPct, 100);

  const aim = computePlayerAimStats(rows);
  assert.ok(aim.get('aaronjdmx').aimScore > aim.get('carlosgtzmx').aimScore);
  assert.equal(aim.get('aaronjdmx').longestKill, 245.5);

  const hl = computeMatchHighlights(rows);
  assert.equal(hl.longestKill.gamertag, 'aaronjdmx');
  assert.equal(hl.bestMatch.gamertag, 'aaronjdmx');
  assert.equal(hl.parachutist.gamertag, 'Carlosgtzmx');
  assert.equal(hl.parachutist.earlyDeaths, 1);
});

test('snapshot_activity_fallback_and_partidas_route_roundtrip', () => {
  const activity = detectSnapshotActivity(
    [
      { gamertag: 'aaronjdmx', hasComparison: true, deltaRounds: 5, deltaWins: 1, deltaRp: 80, deltaKills: 10 },
      { gamertag: 'BubuSavage24', hasComparison: true, deltaRounds: 3, deltaWins: 0, deltaRp: 20, deltaKills: 3 },
      { gamertag: 'Carlosgtzmx', hasComparison: true, deltaRounds: 0, deltaWins: 0, deltaRp: 0, deltaKills: 0 },
    ],
    ROSTER,
    '2026-12-31 13:27'
  );
  assert.equal(activity.hasMatches, false);
  assert.equal(activity.hasActivity, true);
  assert.equal(activity.active.length, 2);
  assert.equal(activity.inactive.length, 5);

  const route = parseRoute('#stats/partidas', ROSTER);
  assert.deepEqual(route, { view: 'stats', subTab: 'partidas' });
  assert.equal(buildRouteHash(route), '#stats/partidas');

  const normalized = normalizePayload({ resumenActual: [{ gamertag: 'aaronjdmx', rp: 2400 }], partidas: [] });
  assert.deepEqual(normalized.partidas, []);
});
