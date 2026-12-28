import test from 'node:test';
import assert from 'node:assert/strict';
import { market, price, missionRound, challenge, coach, interval } from '../js/league-data.js';
import { buildLedger, progression } from '../js/ledger.js';
import { parseRoute, buildRouteHash } from '../js/router.js';
import { normalizePayload } from '../js/data.js';
import { FALLBACK_DATA } from '../js/fallback-data.js';

const data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
const book = buildLedger(data);
const [a, b] = [...book.members.keys()];
const opts = { a, b, metric: 'kills', start: book.dates[0], length: 7 };
test('market uses the selected baseline and sorted fictional values', () => {
  const prices = market(book.members, book.byDate, book.dates, opts.start);
  assert.ok(prices.every((p, i) => !i || prices[i - 1].value >= p.value));
  for (const x of prices) {
    assert.equal(x.prev.date, opts.start);
    assert.equal(x.value, price(x.p));
  }
  assert.equal(price({ rounds: 0 }), null);
  assert.equal(market(book.members, new Map(), [])[0].change, null);
});
test('coach uses the two weakest attributes and compares to peers', () => {
  const p = book.members.get(a);
  const c = coach(p.p, book);
  assert.equal(c.focus.score, Math.min(...Object.values(p.rating.attrs)));
  assert.ok(c.best.score >= c.second.score);
  assert.ok(c.compare.every((x) => Number.isFinite(x.avg)));
  assert.equal(coach({ rounds: 0 }, book), null);
});
test('challenge closes at the first cut on or after day seven, never the newest by default', () => {
  const c = challenge(book, opts);
  assert.equal(c.closed, true);
  assert.equal(c.end, '2026-12-24');
  assert.equal(challenge(book, { ...opts, length: 14 }).closed, false);
  assert.equal(challenge(book, { ...opts, b: a }), null);
  assert.equal(challenge(book, { ...opts, metric: 'toString' }), null);
  assert.equal(challenge(book, { ...opts, start: '2030-12-01' }), null);
  assert.equal(challenge(book, { ...opts, start: book.dates.at(-1) }).result, 'waiting');
});
test('links keep rivals, scoring, duration and start across reloads', () => {
  const url = ['#liga', 'retos', a, b, 'rp', '14', opts.start].join('/');
  assert.equal(buildRouteHash(parseRoute(url)), url);
});
test('closed mission XP awarded once regardless of duplicate rows or refresh', () => {
  const duplicate = buildLedger({
    ...data,
    historialSemanal: data.historialSemanal.concat(data.historialSemanal),
  });
  let total = 0;
  for (const [tag, m] of book.members) {
    const closed = book.missions.filter((r) => r.closed).reduce((s, r) => s + r.players.get(tag).xp, 0);
    assert.equal(m.xp, progression(m.p, m.medals, m.promotions).xp + closed);
    assert.equal(duplicate.members.get(tag).xp, m.xp);
    total += closed;
  }
  assert.ok(total > 0);
  assert.equal(book.missions.at(-1).closed, false);
});
test('team mission pays only active players, handles counters going backwards', () => {
  const base = { kills: 0, assists: 0, rounds: 0, deaths: 0, rp: 0, wins: 0 };
  const cuts = new Map([
    [
      'x',
      new Map([
        [a, base],
        [b, base],
      ]),
    ],
    [
      'y',
      new Map([
        [a, { ...base, kills: 50, rounds: 3 }],
        [b, base],
      ]),
    ],
  ]);
  const r = missionRound(book.members, cuts, 'x', 'y', true);
  assert.equal(r.players.get(a).xp, 200);
  assert.equal(r.players.get(b).xp, 0);
  assert.equal(interval(cuts, a, 'y', 'x'), null);
  assert.equal(interval(cuts, b, 'x', 'z'), null);
});
test('no history yields no win, mission, or fabricated bonus', () => {
  const empty = buildLedger({ ...data, historialSemanal: [] });
  assert.equal(empty.missions.length, 0);
  assert.equal(empty.members.get(a).missionXp, 0);
  assert.equal(challenge(empty, opts), null);
});
