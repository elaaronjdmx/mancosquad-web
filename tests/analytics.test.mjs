import test from 'node:test';
import assert from 'node:assert/strict';

import { FALLBACK_DATA } from '../js/fallback-data.js';
import {
  OVR_CATEGORIES,
  PUBG_RP_LADDER,
  computeCarryRanking,
  computeDuelAnalysis,
  computePlayerProfileAnalytics,
  computePlayerRating,
  computeRankProjection,
  computeSquadAwards,
  computeTeamAverages,
  computeWeeklyEvolution,
  getOvrCategory,
  normalizePayload,
} from '../js/data.js';

const baseData = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
const evo7d = computeWeeklyEvolution(
  baseData.historialSemanal,
  '2026-12-16',
  '2026-12-27',
  baseData.resumenActual
);

test('ovr_calibration_matches_spec_table', () => {
  assert.equal(OVR_CATEGORIES.length, 7);
  assert.equal(getOvrCategory(96).label, 'Inmortal');
  assert.equal(getOvrCategory(92).label, 'Legendaria');

  const byTag = (tag) => baseData.resumenActual.find((p) => p.gamertag === tag);

  const aaron = computePlayerRating(byTag('aaronjdmx'));
  assert.deepEqual(aaron.attrs, { COM: 92, DMG: 89, SUR: 79, SUP: 84, WIN: 83, RNK: 84 });
  assert.equal(aaron.ovr, 86);
  assert.equal(aaron.category.label, 'Mítica');

  const bubu = computePlayerRating(byTag('BubuSavage24'));
  assert.equal(bubu.ovr, 75);
  assert.equal(bubu.attrs.SUP, 90);
  assert.equal(bubu.category.label, 'Especial');

  const nady = computePlayerRating(byTag('Nady3'));
  assert.equal(nady.ovr, 74);
  assert.equal(nady.attrs.WIN, 87);
  assert.equal(nady.category.label, 'Especial');

  const joso = computePlayerRating(byTag('JosoJaguar96'));
  assert.equal(joso.ovr, 72);
  assert.equal(joso.category.label, 'Especial');

  const mick = computePlayerRating(byTag('MickMars01'));
  assert.equal(mick.ovr, 65);
  assert.equal(mick.category.label, 'Veterano');

  const jeketor = computePlayerRating(byTag('HECTORPE50'));
  assert.equal(jeketor.ovr, 62);
  assert.equal(jeketor.category.label, 'Veterano');

  const monito = computePlayerRating(byTag('Carlosgtzmx'));
  assert.equal(monito.ovr, 41);
  assert.equal(monito.category.label, 'Manco certificado');
});

test('zero_rounds_and_zero_deaths_never_nan', () => {
  const zeroRounds = {
    gamertag: 'Zero',
    nickname: 'Zero',
    rank: 'Bronze 4',
    rankTier: 'Bronze',
    rp: 1000,
    rounds: 0,
    kills: 0,
    deaths: 0,
    assists: 0,
    wins: 0,
    avgDamage: 0,
    kda: 0,
    winPct: 0,
  };
  const zeroDeaths = {
    ...zeroRounds,
    gamertag: 'Invicto',
    nickname: 'Invicto',
    rounds: 5,
    kills: 10,
    deaths: 0,
    assists: 4,
    wins: 2,
    avgDamage: 240,
    kda: 0,
    winPct: 40,
  };

  const rZero = computePlayerRating(zeroRounds);
  assert.equal(rZero.ovr, 0);
  assert.deepEqual(rZero.attrs, { COM: 0, DMG: 0, SUR: 0, SUP: 0, WIN: 0, RNK: 0 });

  const rInv = computePlayerRating(zeroDeaths);
  assert.ok(Number.isFinite(rInv.ovr) && rInv.ovr > 0);
  Object.values(rInv.attrs).forEach((v) => assert.ok(Number.isFinite(v)));

  const carry = computeCarryRanking([zeroRounds, zeroDeaths]);
  carry.forEach((row) => {
    assert.ok(Number.isFinite(row.carryIndex));
    assert.ok(Number.isFinite(row.contributionPct));
  });

  const awards = computeSquadAwards([zeroRounds, zeroDeaths], []);
  awards.all.forEach((a) => assert.ok(Number.isFinite(a.metricValue)));

  const duel = computeDuelAnalysis(zeroRounds, zeroDeaths);
  assert.ok(Number.isFinite(duel.pctA) && Number.isFinite(duel.pctB));
  assert.equal(duel.pctA + duel.pctB, 100);
});

test('rp_ladder_matches_real_data_and_aarons_projection', () => {
  assert.ok(PUBG_RP_LADDER.length >= 6);
  const allRows = [...baseData.resumenActual, ...baseData.historialSemanal];
  assert.equal(allRows.length, 35);
  for (const row of allRows) {
    assert.equal(computeRankProjection(row.rp).currentLabel, row.rank);
  }

  const aaron = computeRankProjection(2415, 180);
  assert.equal(aaron.currentLabel, 'Platinum 2');
  assert.equal(aaron.nextSubTier, 'Platinum 1');
  assert.equal(aaron.rpToNextSubTier, 85);
  assert.equal(aaron.nextMainTier, 'Diamond 4');
  assert.equal(aaron.rpToNextMainTier, 185);
  assert.equal(aaron.estimatedCuts, 1);
  assert.equal(aaron.isMaster, false);

  const master = computeRankProjection(3050, 120);
  assert.equal(master.currentLabel, 'Master');
  assert.equal(master.isMaster, true);
  assert.equal(master.rpToNextSubTier, 0);
  assert.equal(master.rpToNextMainTier, 0);
  assert.equal(master.estimatedCuts, null);

  const noGain = computeRankProjection(2415, 0);
  assert.equal(noGain.estimatedCuts, null);
});

test('carry_ranking_sorts_and_sums_contribution_to_approx_100', () => {
  const ranking = computeCarryRanking(baseData.resumenActual);
  assert.equal(ranking.length, 7);
  assert.equal(ranking[0].player.gamertag, 'aaronjdmx');
  const sum = ranking.reduce((acc, r) => acc + r.contributionPct, 0);
  assert.ok(sum >= 99.5 && sum <= 100.5, `Expected sum near 100, got ${sum}`);
  const avg = computeTeamAverages(baseData.resumenActual);
  assert.ok(avg.rp > 1500 && avg.avgDamage > 100);
});

test('squad_awards_13_real_and_mvp_without_sniper_exclusion', () => {
  const awards = computeSquadAwards(baseData.resumenActual, evo7d);
  assert.equal(awards.mvpGamertag, 'aaronjdmx');
  const mvp = awards.all.find((a) => a.id === 'mvp');
  assert.ok(mvp);
  assert.equal(mvp.primaryValue, '71 pts');
  assert.equal(awards.competitive.length, 7);
  assert.equal(awards.roast.some((a) => a.id === 'inversionista'), false);
  assert.deepEqual(
    awards.featured.map((a) => a.id),
    ['mvp', 'destructor', 'rey_pollo', 'medico', 'manco_oro']
  );

  // Verify inversionista appears when someone loses RP
  const evoWithLoss = evo7d.map((e, i) => (i === 3 ? { ...e, deltaRp: -45 } : e));
  const withLoss = computeSquadAwards(baseData.resumenActual, evoWithLoss);
  const inv = withLoss.roast.find((a) => a.id === 'inversionista');
  assert.ok(inv);
  assert.equal(inv.player.gamertag, evoWithLoss[3].gamertag);
});

test('squad_awards_single_cut_distinguishes_ovr_leader', () => {
  const awards = computeSquadAwards(baseData.resumenActual, []);
  assert.equal(awards.mvpGamertag, null);
  assert.equal(awards.all.find(a=>a.id==='mvp').title,'Líder OVR');
  assert.equal(awards.all.some((a) => a.id === 'revelacion'), false);
  assert.equal(awards.all.some((a) => a.id === 'inversionista'), false);
  assert.ok(awards.featured.length >= 4);
});

test('profile_analytics_handles_best_cut_and_single_cut', () => {
  const awards = computeSquadAwards(baseData.resumenActual, evo7d);
  const profile = computePlayerProfileAnalytics('AARONJDMX', baseData, awards);
  assert.ok(profile);
  assert.equal(profile.player.gamertag, 'aaronjdmx');
  assert.ok(profile.bestCut);
  assert.equal(profile.rankTimeline.length, 4);
  assert.equal(profile.historySeries.length, 4);
  assert.equal(profile.teamAvgSeries.length, 4);
  assert.ok(profile.medals.length >= 1);
  assert.equal(profile.clanRanks.rp, 1);

  const monito = computePlayerProfileAnalytics('Carlosgtzmx', baseData, awards);
  assert.ok(monito);
  assert.ok(monito.rankTimeline.every((t) => t.rank === 'Bronze 4'));
  assert.ok(monito.rankTimeline.every((t) => t.rankChanged === false));

  // Single-cut fallback
  const singleCutData = {
    ...baseData,
    snapshots: ['2026-12-27'],
    historialSemanal: baseData.historialSemanal.filter((r) => r.date === '2026-12-27'),
  };
  const singleProfile = computePlayerProfileAnalytics('aaronjdmx', singleCutData, awards);
  assert.ok(singleProfile);
  assert.equal(singleProfile.bestCut, null);

  // Unknown player
  assert.equal(computePlayerProfileAnalytics('NoExiste999', baseData, awards), null);
});

test('duel_analysis_honors_pct_over_score_and_handles_ties', () => {
  // A wins 4 narrow bars (rp, wins, winPct, kills, assists -> actually 5? Make A win 4: rp, wins, winPct, assists; B crushes kda, avgDamage, kills)
  const playerA = {
    gamertag: 'A',
    nickname: 'Alpha',
    rank: 'Gold 4',
    rankTier: 'Gold',
    rp: 1801,
    rounds: 10,
    kills: 5,
    deaths: 10,
    assists: 11,
    wins: 2,
    avgDamage: 50,
    kda: 0.5,
    winPct: 20.1,
  };
  const playerB = {
    gamertag: 'B',
    nickname: 'Bravo',
    rank: 'Gold 4',
    rankTier: 'Gold',
    rp: 1800,
    rounds: 10,
    kills: 40,
    deaths: 5,
    assists: 10,
    wins: 1,
    avgDamage: 400,
    kda: 8.0,
    winPct: 20.0,
  };

  const disagree = computeDuelAnalysis(playerA, playerB);
  assert.equal(disagree.scoreA, 4);
  assert.equal(disagree.scoreB, 3);
  assert.ok(disagree.pctB > disagree.pctA);
  assert.equal(disagree.winner, 'b');

  // Exact tie
  const tie = computeDuelAnalysis(playerA, { ...playerA, gamertag: 'A2' });
  assert.equal(tie.pctA, 50);
  assert.equal(tie.pctB, 50);
  assert.equal(tie.winner, 'tie');

  // All-zero tie without NaN
  const zero = {
    gamertag: 'Z',
    nickname: 'Zero',
    rank: 'Unranked',
    rankTier: 'Unranked',
    rp: 0,
    rounds: 0,
    kills: 0,
    deaths: 0,
    assists: 0,
    wins: 0,
    avgDamage: 0,
    kda: 0,
    winPct: 0,
  };
  const zeroTie = computeDuelAnalysis(zero, { ...zero, gamertag: 'Z2' });
  assert.equal(zeroTie.pctA, 50);
  assert.equal(zeroTie.pctB, 50);
  assert.equal(zeroTie.winner, 'tie');
  assert.equal(zeroTie.marginPct, 0);
});
