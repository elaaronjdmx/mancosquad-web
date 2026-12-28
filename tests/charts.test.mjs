import test from 'node:test';
import assert from 'node:assert/strict';

import { FALLBACK_DATA } from '../js/fallback-data.js';
import {
  computeCarryRanking,
  computePlayerProfileAnalytics,
  computePlayerRating,
  computeTeamAverages,
  normalizePayload,
} from '../js/data.js';
import {
  buildDamageKillsScatterSvg,
  buildDuelRadarSvg,
  buildPersonalHistorySvg,
} from '../js/charts.js';

const baseData = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });

test('personal_history_svg_renders_player_and_team_lines', () => {
  const profile = computePlayerProfileAnalytics('aaronjdmx', baseData, null);
  const svg = buildPersonalHistorySvg({
    player: { ...profile.player, nickname: '<script>Aarón</script>' },
    historySeries: profile.historySeries,
    teamAvgSeries: profile.teamAvgSeries,
    metricKey: 'rp',
  });
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes('<title'));
  assert.equal((svg.match(/<path /g) || []).length >= 2, true);
  assert.ok(svg.includes('stroke-dasharray'));
  assert.equal(svg.includes('<script>'), false);
  assert.ok(svg.includes('&lt;script&gt;'));
  assert.equal(svg.includes('NaN'), false);
});

test('duel_radar_svg_has_six_axes_and_two_polygons', () => {
  const a = baseData.resumenActual[0];
  const b = baseData.resumenActual[1];
  const svg = buildDuelRadarSvg({
    playerA: a,
    playerB: b,
    ratingA: computePlayerRating(a),
    ratingB: computePlayerRating(b),
  });
  assert.ok(svg.includes('<svg'));
  for (const label of ['COM', 'DMG', 'SUR', 'SUP', 'WIN', 'RNK']) {
    assert.ok(svg.includes(label), `Missing radar axis ${label}`);
  }
  assert.ok(svg.includes('#f43f5e'));
  assert.ok(svg.includes('#38bdf8'));
  const polygons = svg.match(/<polygon /g) || [];
  assert.ok(polygons.length >= 6); // 4 grid rings + 2 players
  assert.equal(svg.includes('NaN'), false);
});

test('scatter_svg_renders_four_quadrants_and_profile_links', () => {
  const carry = computeCarryRanking(baseData.resumenActual);
  const avg = computeTeamAverages(baseData.resumenActual);
  const svg = buildDamageKillsScatterSvg({
    players: carry.map((c) => ({ ...c.player, kpr: c.kpr })),
    avgDamage: avg.avgDamage,
    avgKpr: avg.kpr,
  });
  assert.ok(svg.includes('<svg'));
  for (const q of ['Carreador letal', 'Soporte eficiente', 'Agresivo', 'En calentamiento']) {
    assert.ok(svg.includes(q), `Missing quadrant ${q}`);
  }
  assert.equal((svg.match(/data-open-profile="/g) || []).length, 7);
  assert.equal(svg.includes('NaN'), false);
});

test('charts_handle_empty_and_zero_inputs', () => {
  const pEmpty = buildPersonalHistorySvg({
    player: { nickname: 'Vacio', gamertag: 'vacio', chartColor: '#38bdf8' },
    historySeries: [],
    teamAvgSeries: [],
    metricKey: 'rp',
  });
  assert.equal(pEmpty.includes('NaN'), false);
  assert.equal(pEmpty.includes('Infinity'), false);

  const rZero = buildDuelRadarSvg({
    playerA: { nickname: 'A' },
    playerB: { nickname: 'B' },
    ratingA: { attrs: { COM: 0, DMG: 0, SUR: 0, SUP: 0, WIN: 0, RNK: 0 } },
    ratingB: { attrs: { COM: 0, DMG: 0, SUR: 0, SUP: 0, WIN: 0, RNK: 0 } },
  });
  assert.ok(rZero.includes('<svg'));
  assert.equal(rZero.includes('NaN'), false);
  assert.equal(rZero.includes('Infinity'), false);

  const sEmpty = buildDamageKillsScatterSvg({ players: [], avgDamage: 0, avgKpr: 0 });
  assert.equal(sEmpty.includes('NaN'), false);
  assert.equal(sEmpty.includes('Infinity'), false);
});
