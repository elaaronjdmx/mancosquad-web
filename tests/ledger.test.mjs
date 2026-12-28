import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLedger, progression, periodKda, nicknames } from '../js/ledger.js';
import { normalizePayload, resolvePeriodPreset } from '../js/data.js';
import { FALLBACK_DATA } from '../js/fallback-data.js';
import { parseRoute, buildRouteHash } from '../js/router.js';
const data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
test('XP: acumulado, ascenso, MVP y nivel máximo', () => {
  const p = { kills: 10, assists: 5, wins: 1, rounds: 10 };
  assert.deepEqual(progression(p), { xp: 215, level: 1, remaining: 35, rank: 'Recluta' });
  assert.equal(progression(p, [{ id: 'mvp' }, { id: 'rise' }], 1).xp, 765);
  assert.equal(progression({ ...p, rounds: 9999 }).level, 100);
});
test('KDA de partidas nuevas, inactividad y cero muertes', () => {
  const e = { hasComparison: true, deltaKills: 4, deltaAssists: 3, deltaDeaths: 2, deltaRounds: 3 };
  assert.equal(periodKda(e), '3.50');
  assert.equal(periodKda({ ...e, deltaRounds: 0 }), '—');
  assert.equal(periodKda({ ...e, deltaDeaths: 0 }), 'Sin muertes');
  assert.equal(periodKda({ ...e, deltaAssists: -1 }), '—');
});
test('rondas consolidadas independientes del orden y duplicados', () => {
  const l = buildLedger(data);
  assert.equal(l.rounds.length, 1);
  assert.equal(l.rounds[0].end, '2026-12-24');
  assert.ok(l.rounds[0].medals.length > 0);
  const copy = buildLedger({
    ...data,
    historialSemanal: [...data.historialSemanal, ...data.historialSemanal].reverse(),
  });
  const xp = (b) => [...b.members.values()].map((m) => m.xp);
  assert.deepEqual(xp(l), xp(copy));
  assert.equal(buildLedger({ ...data, historialSemanal: [] }).rounds.length, 0);
});
test('campero exige muestra suficiente y dos condiciones', () => {
  const p = { gamertag: 'T', rounds: 10, kills: 8, deaths: 8 };
  const earned = (x) =>
    nicknames([x])
      .get('t')
      .some((a) => a.title === 'Campero maestro');
  assert.ok(earned(p));
  assert.ok(!earned({ ...p, kills: 10 }));
  assert.ok(!earned({ ...p, deaths: 10 }));
  assert.ok(!earned({ ...p, rounds: 3, kills: 0, deaths: 0 }));
});
test('enlaces de duelo validados por plantilla', () => {
  const [a, b] = data.resumenActual.map((p) => p.gamertag);
  const route = { view: 'duelo', a, b };
  assert.deepEqual(parseRoute(buildRouteHash(route), data.resumenActual), route);
  assert.deepEqual(parseRoute('#duelo/' + a + '/' + a, data.resumenActual), { view: 'duelo' });
  assert.deepEqual(parseRoute('#duelo/foo/bar', data.resumenActual), { view: 'duelo' });
  assert.equal(parseRoute('#fama').view, 'fama');
});
test('ventana de siete días sin cortes intermedios', () => {
  assert.equal(resolvePeriodPreset(['2026-12-16', '2026-12-27'], '7d').fromDate, '2026-12-27');
  assert.equal(resolvePeriodPreset(['2026-12-20', '2026-12-27'], '7d').fromDate, '2026-12-20');
});
