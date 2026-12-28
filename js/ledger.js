import { missionRound, market } from './league-data.js';
import { computePlayerRating, computeSquadAwards, computeWeeklyEvolution } from './data.js';

const ranks = [
  'Recluta',
  'Soldado',
  'Cabo',
  'Sargento',
  'Teniente',
  'Capitán',
  'Comandante',
  'Coronel',
  'General',
  'Leyenda',
  'Dios del MANCOSQUAD',
];
const key = (p) => p.gamertag.toLowerCase();
const day = 86400000;
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / day);

export function progression(p, medals = [], promotions = 0, missionXp = 0) {
  const xp =
    missionXp +
    promotions * 100 +
    p.rounds * 10 +
    p.kills * 5 +
    p.assists * 3 +
    p.wins * 50 +
    medals.reduce((sum, m) => sum + (m.id === 'mvp' ? 300 : 150), 0);
  const level = Math.min(100, 1 + Math.floor(xp / 250));
  return { xp, level, rank: ranks[Math.floor(level / 10)], remaining: level === 100 ? 0 : 250 - (xp % 250) };
}

export function periodKda(e) {
  if (
    !e?.hasComparison ||
    !(e.deltaRounds > 0) ||
    [e.deltaKills, e.deltaAssists, e.deltaDeaths].some((n) => !Number.isFinite(n) || n < 0)
  )
    return '—';
  return e.deltaDeaths === 0 ? 'Sin muertes' : ((e.deltaKills + e.deltaAssists) / e.deltaDeaths).toFixed(2);
}

export function nicknames(players) {
  const eligible = players.filter((p) => p.rounds >= 5);
  const names = new Map(players.map((p) => [key(p), []]));
  const award = (pool, score, title, joke, reason) => {
    if (!pool.length) return;
    const best = Math.max(...pool.map(score));
    pool
      .filter((p) => score(p) === best)
      .forEach((p) => names.get(key(p)).push({ title, joke, reason: reason(p) }));
  };
  if (eligible.length > 1 && new Set(eligible.map((p) => p.kda)).size > 1) {
    award(
      eligible,
      (p) => p.kda,
      'Menos manco',
      'Le tocó cargar al squad y ni mochila traía.',
      (p) => 'Mayor KDA · ' + p.kda.toFixed(2),
    );
    award(
      eligible,
      (p) => -p.kda,
      'Manco de honor',
      'El lobby ya le guarda su lugar.',
      (p) => 'Menor KDA · ' + p.kda.toFixed(2),
    );
  }
  award(
    eligible.filter((p) => p.deaths / p.rounds < 0.95 && p.kills / p.rounds < 1),
    (p) => -p.deaths / p.rounds,
    'Campero maestro',
    'Ya le pusieron predial al arbusto.',
    (p) =>
      (p.deaths / p.rounds).toFixed(2) +
      ' muertes y ' +
      (p.kills / p.rounds).toFixed(2) +
      ' bajas por partida',
  );
  award(
    eligible.filter((p) => p.assists > 0),
    (p) => p.assists / p.rounds,
    'Rey del «lo dejé a una»',
    'Hace la tarea y otro se lleva la kill.',
    (p) => (p.assists / p.rounds).toFixed(2) + ' asistencias por partida',
  );
  award(
    eligible.filter((p) => p.wins > 0),
    (p) => p.wins / p.rounds,
    'Pollero oficial',
    'Ya abrió sucursal en Erangel.',
    (p) => ((100 * p.wins) / p.rounds).toFixed(1) + ' % de victorias',
  );
  return names;
}

// Rebuild the ledger from dated snapshots. No browser-local grants on page reload.
export function buildLedger(data) {
  const players = data.resumenActual;
  const members = new Map(
    players.map((p) => [key(p), { p, medals: [], records: [], rating: computePlayerRating(p) }]),
  );
  const names = nicknames(players);
  const byDate = new Map();
  for (const p of data.historialSemanal || []) {
    if (!members.has(key(p)) || !Number.isFinite(Date.parse(p.date))) continue;
    if (!byDate.has(p.date)) byDate.set(p.date, new Map());
    byDate.get(p.date).set(key(p), p);
  }
  const dates = [...byDate.keys()].sort();
  const records = new Map();
  function record(title, value, tag, date, unit) {
    if (!Number.isFinite(value) || value <= 0) return;
    const old = records.get(title);
    if (!old || value > old.value) records.set(title, { title, value, unit, holders: [{ tag, date }] });
    else if (value === old.value && !old.holders.some((h) => h.tag === tag)) old.holders.push({ tag, date });
  }
  function peaks(p, date) {
    if (p.rounds < 5) return;
    record('Puntería de oro', p.kda, key(p), date, 'KDA');
    record('Demolición', p.avgDamage, key(p), date, 'daño');
    record('Máxima categoría', computePlayerRating(p).ovr, key(p), date, 'OVR');
    record('Cima del ranking', p.rp, key(p), date, 'RP');
    record('Ángel de la guarda', p.assists, key(p), date, 'asistencias');
    record('Rey del pollo', p.wins, key(p), date, 'victorias');
  }
  for (const [date, rows] of [...byDate].sort(([a], [b]) => a.localeCompare(b))) {
    for (const p of rows.values()) peaks(p, date);
  }
  for (const p of players) peaks(p, data.lastUpdated?.slice(0, 10) || 'Actual');
  // Close each round on the first measured cut at least seven days after the previous one.
  let start = dates[0];
  const rounds = [];
  for (const end of dates) {
    if (daysBetween(start, end) < 7) continue;
    const rows = [...byDate.get(start).values(), ...byDate.get(end).values()];
    const ev = computeWeeklyEvolution(rows, start, end).filter(
      (e) =>
        e.hasComparison &&
        e.deltaRounds > 0 &&
        [e.deltaKills, e.deltaAssists, e.deltaDeaths, e.deltaWins].every((n) => n >= 0),
    );
    const medals = [];
    const grant = (e, id, title, value) => {
      const medal = { id, title, value, start, end, tag: key(e) };
      members.get(key(e)).medals.push(medal);
      medals.push(medal);
    };
    if (ev.length >= 2) {
      const mvp = computeSquadAwards(
        ev.map((e) => e.curr),
        ev,
      ).all.find((a) => a.id === 'mvp' && a.primaryValue.includes('pts'));
      if (mvp) grant(mvp.player, 'mvp', 'MVP', mvp.primaryValue);
      for (const [field, id, title, unit] of [
        ['deltaRp', 'rise', 'Ascenso', ' RP'],
        ['deltaKills', 'kills', 'Terminator', ' bajas'],
        ['deltaAssists', 'support', 'Apoyo', ' asistencias'],
        ['deltaWins', 'wins', 'Pollero', ' victorias'],
      ]) {
        const max = Math.max(...ev.map((e) => e[field]));
        for (const e of ev.filter((e) => max > 0 && e[field] === max)) {
          grant(e, id, title, '+' + max + unit);
          if (id === 'rise') record('Mayor ascenso', max, key(e), end, 'RP ganados');
        }
      }
    }
    rounds.push({ start, end, medals });
    start = end;
  }
  const missions = rounds.map((r) => missionRound(members, byDate, r.start, r.end, true));
  if (start) missions.push(missionRound(members, byDate, start, dates.at(-1), false));
  for (const [tag, m] of members) {
    m.aliases = names.get(tag);
    // Only first-time main-tier gains count, not demotions followed by recovery.
    let best;
    m.promotions = 0;
    for (const d of dates) {
      const cut = byDate.get(d).get(tag);
      if (!cut || cut.rankTier === 'Unranked' || !Number.isFinite(cut.rankOrder)) continue;
      if (best && cut.rp > best.rp && cut.rounds > best.rounds && cut.rankOrder < best.rankOrder) {
        m.promotions += best.rankOrder - cut.rankOrder;
        best = cut;
      }
      best ??= cut;
    }
    m.missionXp = missions.reduce((sum, r) => sum + (r.closed ? r.players.get(tag).xp : 0), 0);
    Object.assign(m, progression(m.p, m.medals, m.promotions, m.missionXp));
    const crowns = m.medals.filter((a) => a.id === 'mvp');
    if (crowns.length) record('Rey del escuadrón', crowns.length, tag, crowns.at(-1).end, 'MVP');
  }
  for (const r of records.values()) for (const h of r.holders) members.get(h.tag).records.push(r);
  return {
    members,
    missions,
    byDate,
    market: market(members, byDate, dates),
    records: [...records.values()],
    rounds,
    dates,
    demo: data.isDemoFallback,
  };
}
