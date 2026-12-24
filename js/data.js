/**
 * Capa de datos, normalización, cálculo de respaldo KDA, evolución semanal y destacados.
 */

import { CLAN_CONFIG, getMemberByGamertag } from './config.js';

export const TIER_ORDER = ['Master', 'Diamond', 'Platinum', 'Gold', 'Silver', 'Bronze', 'Unranked'];
export const CORE_TIERS = ['Platinum', 'Gold', 'Silver', 'Bronze'];

export const TIER_META = {
  Master: { label: 'Master', color: '#f43f5e', accent: '#fda4af', order: 0 },
  Diamond: { label: 'Diamond', color: '#60a5fa', accent: '#bfdbfe', order: 1 },
  Platinum: { label: 'Platinum', color: '#38bdf8', accent: '#bae6fd', order: 2 },
  Gold: { label: 'Gold', color: '#eab308', accent: '#fef08a', order: 3 },
  Silver: { label: 'Silver', color: '#94a3b8', accent: '#e2e8f0', order: 4 },
  Bronze: { label: 'Bronze', color: '#d97706', accent: '#fdba74', order: 5 },
  Unranked: { label: 'Unranked', color: '#64748b', accent: '#cbd5e1', order: 6 },
};

/**
 * Convierte cadenas numéricas con formato US/ES ("1,034", "0,00", "254.3") a número.
 * @param {unknown} val
 * @returns {number}
 */
export function parseNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  const str = String(val ?? '').trim();
  if (!str) {
    return 0;
  }

  let cleaned = str.replace(/[^0-9,.-]/g, '');
  if (!cleaned) {
    return 0;
  }

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(',', '.');
    }
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Fórmula oficial de KDA del clan: (Kills + Assists) / Deaths (con respaldo 0 si deaths <= 0).
 * Si la hoja entrega KDA > 0 se respeta; si llega en 0 / 0,00 / nulo se calcula como respaldo.
 */
export function computeKda(kills, assists, deaths, rawKda = 0) {
  const parsedRaw = parseNumber(rawKda);
  if (parsedRaw > 0 && Number.isFinite(parsedRaw)) {
    return parsedRaw;
  }
  const k = parseNumber(kills);
  const a = parseNumber(assists);
  const d = parseNumber(deaths);
  return d > 0 ? (k + a) / d : 0;
}

/**
 * Calcula porcentaje de victorias (0–100).
 */
export function computeWinPct(wins, rounds) {
  const w = parseNumber(wins);
  const r = parseNumber(rounds);
  return r > 0 ? (w / r) * 100 : 0;
}

/**
 * Extrae división y sub-tier oficial reportado por la hoja/API sin alterarlo.
 * Ej: "Bronze 4" -> { tier: "Bronze", subTier: "4", label: "Bronze 4", order: 5 }
 * @param {string} rankStr
 */
export function parseRankTier(rankStr) {
  const raw = String(rankStr || '').trim();
  if (!raw || /^(unranked|sin datos|no encontrado)$/i.test(raw)) {
    return {
      tier: 'Unranked',
      subTier: '',
      label: raw || 'Unranked',
      order: TIER_META.Unranked.order,
    };
  }

  const normalized = raw.toLowerCase();
  const matchedTier = TIER_ORDER.find((t) => normalized.startsWith(t.toLowerCase())) || 'Unranked';
  const subMatch = raw.match(/\b([1-5IVX]+)\b/i);
  const subTier = subMatch ? subMatch[1] : '';
  const meta = TIER_META[matchedTier] || TIER_META.Unranked;

  return {
    tier: matchedTier,
    subTier,
    label: subTier ? `${matchedTier} ${subTier}` : matchedTier,
    order: meta.order,
  };
}

/**
 * Normaliza un registro de jugador proveniente de JSON o respaldo local.
 */
export function normalizePlayerRow(row) {
  const gamertag = String(row?.gamertag || row?.Gamertag || '').trim();
  const member = getMemberByGamertag(gamertag);
  const rank = String(row?.rank || row?.['Rango actual'] || 'Unranked').trim() || 'Unranked';
  const rankInfo = parseRankTier(rank);
  const rp = Math.round(parseNumber(row?.rp ?? row?.RP));
  const rounds = Math.round(parseNumber(row?.rounds ?? row?.Partidas));
  const kills = Math.round(parseNumber(row?.kills ?? row?.Kills));
  const deaths = Math.round(parseNumber(row?.deaths ?? row?.Deaths));
  const assists = Math.round(parseNumber(row?.assists ?? row?.Assists));
  const wins = Math.round(parseNumber(row?.wins ?? row?.Wins));
  const avgDamage = Number(parseNumber(row?.avgDamage ?? row?.['Daño promedio']).toFixed(1));
  const rawKda = parseNumber(row?.kda ?? row?.KDA);
  const kdaCalculated = !(rawKda > 0) && deaths > 0;
  const kda = Number(computeKda(kills, assists, deaths, rawKda).toFixed(2));
  const winPct = Number(computeWinPct(wins, rounds).toFixed(1));

  return {
    gamertag: member.gamertag === gamertag ? gamertag : member.gamertag,
    nickname: member.nickname,
    initials: member.initials,
    chartColor: member.chartColor,
    dash: member.dash,
    marker: member.marker,
    photoIndex: member.photoIndex,
    rank: rankInfo.label,
    rankTier: rankInfo.tier,
    rankSubTier: rankInfo.subTier,
    rankOrder: rankInfo.order,
    rp,
    rounds,
    kills,
    deaths,
    assists,
    wins,
    avgDamage,
    kda,
    kdaCalculated,
    winPct,
  };
}

/**
 * Normaliza un registro de historial semanal.
 */
export function normalizeHistoryRow(row) {
  const base = normalizePlayerRow(row);
  const date = String(row?.date || row?.Fecha || '').trim().slice(0, 10);
  const season = String(row?.season || row?.Temporada || CLAN_CONFIG.defaultSeasonId).trim();
  return {
    ...base,
    date,
    season,
  };
}

/**
 * Normaliza el payload completo del endpoint Apps Script o de FALLBACK_DATA.
 */
export function normalizePayload(rawPayload, { isDemoFallback = false } = {}) {
  const summaryRaw = Array.isArray(rawPayload?.resumenActual)
    ? rawPayload.resumenActual
    : Array.isArray(rawPayload?.summary)
      ? rawPayload.summary
      : [];
  const historyRaw = Array.isArray(rawPayload?.historialSemanal)
    ? rawPayload.historialSemanal
    : Array.isArray(rawPayload?.history)
      ? rawPayload.history
      : [];

  const resumenActual = summaryRaw.map(normalizePlayerRow).sort((a, b) => b.rp - a.rp);
  const historialSemanal = historyRaw
    .map(normalizeHistoryRow)
    .filter((r) => Boolean(r.date) && Boolean(r.gamertag))
    .sort((a, b) => a.date.localeCompare(b.date) || b.rp - a.rp);

  const snapshotSet = new Set(
    Array.isArray(rawPayload?.snapshots) ? rawPayload.snapshots.map((d) => String(d).slice(0, 10)) : []
  );
  historialSemanal.forEach((r) => snapshotSet.add(r.date));
  const snapshots = [...snapshotSet].filter(Boolean).sort();

  const seasonId = String(rawPayload?.seasonId || CLAN_CONFIG.defaultSeasonId).trim();
  const seasonMatch = seasonId.match(/(\d+)$/);
  const seasonLabel =
    String(rawPayload?.seasonLabel || '').trim() ||
    (seasonMatch ? `Temporada ${seasonMatch[1]}` : CLAN_CONFIG.defaultSeasonLabel);

  return {
    ok: true,
    isDemoFallback: Boolean(rawPayload?.isDemoFallback || isDemoFallback),
    clan: String(rawPayload?.clan || CLAN_CONFIG.name),
    platform: String(rawPayload?.platform || CLAN_CONFIG.platform),
    mode: String(rawPayload?.mode || 'Squad TPP'),
    seasonId,
    seasonLabel,
    lastUpdated: String(rawPayload?.lastUpdated || snapshots[snapshots.length - 1] || ''),
    generatedAt: String(rawPayload?.generatedAt || new Date().toISOString()),
    snapshots,
    resumenActual,
    historialSemanal,
  };
}

/**
 * Consulta el endpoint público de Google Apps Script SIN headers personalizados
 * para evitar preflight CORS (Google Apps Script redirige con 302 hacia script.googleusercontent.com).
 */
export async function fetchClanData(endpointUrl) {
  const cleanUrl = String(endpointUrl || '').trim();
  if (!cleanUrl) {
    throw new Error('No hay una URL de Google Apps Script configurada.');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(cleanUrl);
  } catch {
    throw new Error('La URL del endpoint no es válida.');
  }

  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('La URL debe comenzar con https://');
  }

  // Cache-buster por query param (no genera preflight OPTIONS)
  parsedUrl.searchParams.set('t', String(Date.now()));

  const response = await fetch(parsedUrl.toString(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`El servidor respondió HTTP ${response.status}`);
  }

  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      'La respuesta no es JSON válido. Verifica que la implementación web sea "Cualquier persona" y la URL termine en /exec.'
    );
  }

  if (json && json.ok === false) {
    throw new Error(json.error || 'El endpoint reportó un error al leer Google Sheets.');
  }

  const normalized = normalizePayload(json, { isDemoFallback: false });
  if (normalized.resumenActual.length === 0) {
    throw new Error('La pestaña "Resumen Actual" llegó vacía o sin encabezados esperados.');
  }

  return normalized;
}

/**
 * Agrupa los jugadores en divisiones Ranked (siempre incluye Platinum, Gold, Silver y Bronze).
 * Ordena los integrantes dentro de cada división por RP descendente.
 */
export function groupByTier(players) {
  const map = new Map();
  CORE_TIERS.forEach((tier) => map.set(tier, []));

  players.forEach((player) => {
    const tier = TIER_META[player.rankTier] ? player.rankTier : 'Unranked';
    if (!map.has(tier)) {
      map.set(tier, []);
    }
    map.get(tier).push(player);
  });

  return TIER_ORDER.filter((tier) => map.has(tier)).map((tier) => ({
    tier,
    meta: TIER_META[tier],
    players: map.get(tier).slice().sort((a, b) => b.rp - a.rp),
  }));
}

/**
 * Calcula estadísticas globales del escuadrón para el Hero.
 */
export function computeSquadSummary(players) {
  const totalRounds = players.reduce((sum, p) => sum + p.rounds, 0);
  const totalKills = players.reduce((sum, p) => sum + p.kills, 0);
  const totalDeaths = players.reduce((sum, p) => sum + p.deaths, 0);
  const totalAssists = players.reduce((sum, p) => sum + p.assists, 0);
  const totalWins = players.reduce((sum, p) => sum + p.wins, 0);
  const weightedDamage = players.reduce((sum, p) => sum + p.avgDamage * p.rounds, 0);

  return {
    playerCount: players.length,
    totalRounds,
    totalKills,
    totalDeaths,
    totalAssists,
    totalWins,
    avgDamage: totalRounds > 0 ? weightedDamage / totalRounds : 0,
    squadKda: totalDeaths > 0 ? (totalKills + totalAssists) / totalDeaths : 0,
    squadWinPct: totalRounds > 0 ? (totalWins / totalRounds) * 100 : 0,
    avgRp:
      players.length > 0
        ? Math.round(players.reduce((sum, p) => sum + p.rp, 0) / players.length)
        : 0,
  };
}

/**
 * Calcula la evolución semanal (deltas) entre dos fechas del historial.
 * Si un jugador no tuvo cambios en RP ni en partidas, evita falsas transiciones de rango
 * y sincroniza con su rango oficial de `currentPlayers` (Resumen Actual) cuando coinciden RP y partidas.
 */
export function computeWeeklyEvolution(history, fromDate, toDate, currentPlayers = []) {
  if (!toDate) {
    return [];
  }

  const fromMap = new Map();
  const toMap = new Map();
  const currentMap = new Map();

  currentPlayers.forEach((p) => {
    if (p && p.gamertag) {
      currentMap.set(p.gamertag.toLowerCase(), p);
    }
  });

  history.forEach((row) => {
    const key = row.gamertag.toLowerCase();
    if (fromDate && row.date === fromDate) {
      fromMap.set(key, row);
    }
    if (row.date === toDate) {
      toMap.set(key, row);
    }
  });

  const rows = [];
  toMap.forEach((currRaw, key) => {
    const prev = fromMap.get(key) || null;
    const deltaRp = prev ? currRaw.rp - prev.rp : 0;
    const deltaRounds = prev ? currRaw.rounds - prev.rounds : 0;
    const deltaKills = prev ? currRaw.kills - prev.kills : 0;
    const deltaDeaths = prev ? currRaw.deaths - prev.deaths : 0;
    const deltaAssists = prev ? currRaw.assists - prev.assists : 0;
    const deltaWins = prev ? currRaw.wins - prev.wins : 0;
    const deltaDamage = prev ? Number((currRaw.avgDamage - prev.avgDamage).toFixed(1)) : 0;
    const deltaKda = prev ? Number((currRaw.kda - prev.kda).toFixed(2)) : 0;

    let curr = currRaw;
    let rankChanged = Boolean(prev && prev.rank !== currRaw.rank);

    // Si no hubo actividad real (Δ RP === 0 y Δ Partidas === 0), no reportar falso cambio de rango
    // y alinear con Resumen Actual si sus RP y partidas coinciden (ej. Carlosgtzmx: Bronze 4 vs celda Bronze 2 en historial).
    if (deltaRp === 0 && deltaRounds === 0) {
      rankChanged = false;
      const official = currentMap.get(key);
      if (official && official.rp === currRaw.rp && official.rounds === currRaw.rounds) {
        curr = {
          ...currRaw,
          rank: official.rank,
          rankTier: official.rankTier,
          rankSubTier: official.rankSubTier,
          rankOrder: official.rankOrder,
        };
      }
    }

    rows.push({
      gamertag: curr.gamertag,
      nickname: curr.nickname,
      initials: curr.initials,
      chartColor: curr.chartColor,
      fromDate: prev ? prev.date : null,
      toDate: curr.date,
      prev,
      curr,
      hasComparison: Boolean(prev),
      rankChanged,
      prevRank: prev ? (rankChanged ? prev.rank : curr.rank) : null,
      currRank: curr.rank,
      deltaRp,
      deltaRounds,
      deltaKills,
      deltaDeaths,
      deltaAssists,
      deltaWins,
      deltaDamage,
      deltaKda,
    });
  });

  return rows.sort((a, b) => b.deltaRp - a.deltaRp || b.deltaKda - a.deltaKda || b.curr.rp - a.curr.rp);
}

/**
 * Calcula los 4 Destacados de la Semana:
 *   1. MVP de Progreso
 *   2. Mayor Subida de RP
 *   3. Líder de Daño
 *   4. Mejor Win %
 * Omite automáticamente cualquier premio cuyo valor real sea 0.
 */
export function computeWeeklyHighlights(currentPlayers, evolutionRows) {
  const evoByTag = new Map(evolutionRows.map((e) => [e.gamertag.toLowerCase(), e]));
  const hasDeltas = evolutionRows.some(
    (e) => e.hasComparison && (e.deltaRp !== 0 || e.deltaRounds !== 0 || e.deltaKda !== 0 || e.deltaDamage !== 0)
  );

  // 1. MVP de Progreso (puntuación ponderada normalizada de Δ RP, Δ KDA, Δ Daño, Δ Wins)
  let mvpCard = null;
  if (hasDeltas) {
    const maxRp = Math.max(1, ...evolutionRows.map((e) => Math.max(0, e.deltaRp)));
    const maxKda = Math.max(0.01, ...evolutionRows.map((e) => Math.max(0, e.deltaKda)));
    const maxDmg = Math.max(0.1, ...evolutionRows.map((e) => Math.max(0, e.deltaDamage)));
    const maxWins = Math.max(1, ...evolutionRows.map((e) => Math.max(0, e.deltaWins)));

    const scored = evolutionRows
      .filter((e) => e.hasComparison && e.deltaRounds >= 0)
      .map((e) => {
        const score =
          (Math.max(0, e.deltaRp) / maxRp) * 0.38 +
          (Math.max(0, e.deltaKda) / maxKda) * 0.25 +
          (Math.max(0, e.deltaDamage) / maxDmg) * 0.2 +
          (Math.max(0, e.deltaWins) / maxWins) * 0.17;
        return { evo: e, score: Math.round(score * 100) };
      })
      .sort((a, b) => b.score - a.score);

    const best = scored[0];
    if (best && best.score > 0) {
      mvpCard = {
        id: 'mvp',
        eyebrow: 'MVP de Progreso',
        player: best.evo.curr,
        metricValue: best.score,
        primaryValue: `${best.score} pts`,
        primaryLabel: 'Índice semanal',
        detail: `${formatSignedInt(best.evo.deltaRp)} RP · ${formatSignedFixed(best.evo.deltaKda, 2)} KDA · ${formatSignedFixed(best.evo.deltaDamage, 1)} Daño`,
        deltaBadge: best.evo.rankChanged
          ? `${best.evo.prevRank} → ${best.evo.currRank}`
          : best.evo.deltaWins > 0
            ? `${formatSignedInt(best.evo.deltaWins)} Wins`
            : `${formatSignedInt(best.evo.deltaRounds)} partidas`,
      };
    }
  } else if (currentPlayers.length > 0) {
    const leader = currentPlayers.slice().sort((a, b) => b.rp - a.rp || b.kda - a.kda)[0];
    if (leader && leader.rp > 0) {
      mvpCard = {
        id: 'mvp',
        eyebrow: 'MVP del Escuadrón',
        player: leader,
        metricValue: leader.rp,
        primaryValue: `${leader.rp.toLocaleString('es-MX')} RP`,
        primaryLabel: leader.rank,
        detail: `${leader.kda.toFixed(2)} KDA · ${leader.avgDamage.toFixed(1)} Daño prom.`,
        deltaBadge: leader.wins > 0 ? `${leader.wins} Wins` : leader.rank,
      };
    }
  }

  // 2. Mayor Subida de RP (solo si alguien realmente subió RP > 0)
  let rpCard = null;
  if (hasDeltas) {
    const topRp = evolutionRows.slice().sort((a, b) => b.deltaRp - a.deltaRp)[0];
    if (topRp && topRp.deltaRp > 0) {
      rpCard = {
        id: 'rp',
        eyebrow: 'Mayor Subida de RP',
        player: topRp.curr,
        metricValue: topRp.deltaRp,
        primaryValue: `${formatSignedInt(topRp.deltaRp)} RP`,
        primaryLabel: `${topRp.prev ? topRp.prev.rp.toLocaleString('es-MX') : topRp.curr.rp.toLocaleString('es-MX')} → ${topRp.curr.rp.toLocaleString('es-MX')}`,
        detail: `${topRp.curr.rank} · ${formatSignedInt(topRp.deltaRounds)} partidas jugadas`,
        deltaBadge: topRp.rankChanged ? `Subió a ${topRp.currRank}` : 'Racha positiva',
      };
    }
  } else if (currentPlayers.length > 0) {
    const topRpPlayer = currentPlayers.slice().sort((a, b) => b.rp - a.rp)[0];
    if (topRpPlayer && topRpPlayer.rp > 0) {
      rpCard = {
        id: 'rp',
        eyebrow: 'Líder en RP',
        player: topRpPlayer,
        metricValue: topRpPlayer.rp,
        primaryValue: `${topRpPlayer.rp.toLocaleString('es-MX')} RP`,
        primaryLabel: topRpPlayer.rank,
        detail: `${topRpPlayer.rounds} partidas esta temporada`,
        deltaBadge: 'Rango actual',
      };
    }
  }

  // 3. Líder de Daño (solo si daño promedio > 0)
  const topDmgPlayer = currentPlayers.slice().sort((a, b) => b.avgDamage - a.avgDamage)[0];
  const dmgEvo = topDmgPlayer ? evoByTag.get(topDmgPlayer.gamertag.toLowerCase()) : null;
  const dmgCard =
    topDmgPlayer && topDmgPlayer.avgDamage > 0
      ? {
          id: 'damage',
          eyebrow: 'Líder de Daño',
          player: topDmgPlayer,
          metricValue: topDmgPlayer.avgDamage,
          primaryValue: `${topDmgPlayer.avgDamage.toFixed(1)}`,
          primaryLabel: 'Daño promedio por partida',
          detail: `${topDmgPlayer.kills} kills · ${topDmgPlayer.assists} assists`,
          deltaBadge:
            dmgEvo && dmgEvo.hasComparison && dmgEvo.deltaDamage !== 0
              ? `${formatSignedFixed(dmgEvo.deltaDamage, 1)} vs corte ant.`
              : `${topDmgPlayer.rounds} partidas`,
        }
      : null;

  // 4. Mejor Win % (solo si tiene wins > 0 y winPct > 0)
  const eligibleWin = currentPlayers.filter((p) => p.rounds > 0 && p.wins > 0 && p.winPct > 0);
  const topWinPlayer = eligibleWin
    .slice()
    .sort((a, b) => b.winPct - a.winPct || b.wins - a.wins)[0];
  const winEvo = topWinPlayer ? evoByTag.get(topWinPlayer.gamertag.toLowerCase()) : null;
  const winCard = topWinPlayer
    ? {
        id: 'winpct',
        eyebrow: 'Mejor Win %',
        player: topWinPlayer,
        metricValue: topWinPlayer.winPct,
        primaryValue: `${topWinPlayer.winPct.toFixed(1)}%`,
        primaryLabel: `${topWinPlayer.wins} victorias en ${topWinPlayer.rounds} partidas`,
        detail: `Rango ${topWinPlayer.rank} · ${topWinPlayer.kda.toFixed(2)} KDA`,
        deltaBadge:
          winEvo && winEvo.hasComparison && winEvo.deltaWins > 0
            ? `${formatSignedInt(winEvo.deltaWins)} wins semana`
            : 'Chicken Dinner',
      }
    : null;

  return [mvpCard, rpCard, dmgCard, winCard].filter((card) => card && Number(card.metricValue) > 0);
}

/**
 * Devuelve los jugadores reales que sumaron al menos +1 Win en el corte semanal.
 */
export function getWeeklyWinGainers(evolutionRows) {
  return (evolutionRows || [])
    .filter((e) => e && e.hasComparison && e.deltaWins > 0)
    .sort((a, b) => b.deltaWins - a.deltaWins || b.deltaRp - a.deltaRp);
}

/**
 * Calcula los premios del Airdrop Semanal con datos 100% reales:
 *   - `mvp`: MVP (mayor progreso semanal si hay deltas, o líder de RP)
 *   - `sniper`: Francotirador (mayor daño promedio > 0)
 *   - `support`: Mejor apoyo (más assists > 0)
 *   - `manco`: Manco de la semana (humor amistoso sin ofender; menor KDA entre quienes jugaron y tuvieron deaths)
 * Omite automáticamente cualquier premio con valor <= 0.
 */
export function computeAirdropAwards(currentPlayers, evolutionRows) {
  const evoByTag = new Map((evolutionRows || []).map((e) => [e.gamertag.toLowerCase(), e]));
  const hasDeltas = (evolutionRows || []).some(
    (e) => e.hasComparison && (e.deltaRp !== 0 || e.deltaRounds !== 0 || e.deltaKda !== 0 || e.deltaDamage !== 0)
  );

  // 1. MVP
  let mvpAward = null;
  if (hasDeltas) {
    const maxRp = Math.max(1, ...evolutionRows.map((e) => Math.max(0, e.deltaRp)));
    const maxKda = Math.max(0.01, ...evolutionRows.map((e) => Math.max(0, e.deltaKda)));
    const maxDmg = Math.max(0.1, ...evolutionRows.map((e) => Math.max(0, e.deltaDamage)));
    const maxWins = Math.max(1, ...evolutionRows.map((e) => Math.max(0, e.deltaWins)));

    const scored = evolutionRows
      .filter((e) => e.hasComparison && e.deltaRounds >= 0)
      .map((e) => {
        const score =
          (Math.max(0, e.deltaRp) / maxRp) * 0.38 +
          (Math.max(0, e.deltaKda) / maxKda) * 0.25 +
          (Math.max(0, e.deltaDamage) / maxDmg) * 0.2 +
          (Math.max(0, e.deltaWins) / maxWins) * 0.17;
        return { evo: e, score: Math.round(score * 100) };
      })
      .sort((a, b) => b.score - a.score);

    const best = scored[0];
    if (best && best.score > 0) {
      mvpAward = {
        id: 'mvp',
        eyebrow: 'MVP de la semana',
        player: best.evo.curr,
        metricValue: best.score,
        primaryValue: `${best.score} pts`,
        primaryLabel: 'Índice semanal de progreso',
        detail: `${formatSignedInt(best.evo.deltaRp)} RP · ${formatSignedFixed(best.evo.deltaKda, 2)} KDA · ${formatSignedFixed(best.evo.deltaDamage, 1)} Daño`,
        deltaBadge: best.evo.deltaWins > 0 ? `${formatSignedInt(best.evo.deltaWins)} Win semana` : `${formatSignedInt(best.evo.deltaRp)} RP`,
      };
    }
  } else if (currentPlayers.length > 0) {
    const leader = currentPlayers.slice().sort((a, b) => b.rp - a.rp || b.kda - a.kda)[0];
    if (leader && leader.rp > 0) {
      mvpAward = {
        id: 'mvp',
        eyebrow: 'MVP del escuadrón',
        player: leader,
        metricValue: leader.rp,
        primaryValue: `${leader.rp.toLocaleString('es-MX')} RP`,
        primaryLabel: leader.rank,
        detail: `${leader.kda.toFixed(2)} KDA · ${leader.avgDamage.toFixed(1)} Daño prom.`,
        deltaBadge: leader.wins > 0 ? `${leader.wins} Wins` : leader.rank,
      };
    }
  }

  // 2. Francotirador (más daño promedio)
  const topSniper = currentPlayers.slice().sort((a, b) => b.avgDamage - a.avgDamage || b.kills - a.kills)[0];
  const sniperEvo = topSniper ? evoByTag.get(topSniper.gamertag.toLowerCase()) : null;
  const sniperAward =
    topSniper && topSniper.avgDamage > 0
      ? {
          id: 'sniper',
          eyebrow: 'Francotirador',
          player: topSniper,
          metricValue: topSniper.avgDamage,
          primaryValue: `${topSniper.avgDamage.toFixed(1)}`,
          primaryLabel: 'Daño promedio por partida',
          detail: `${topSniper.kills} kills en ${topSniper.rounds} partidas · ${topSniper.kda.toFixed(2)} KDA`,
          deltaBadge:
            sniperEvo && sniperEvo.hasComparison && sniperEvo.deltaDamage !== 0
              ? `${formatSignedFixed(sniperEvo.deltaDamage, 1)} vs corte ant.`
              : `${topSniper.kills} Kills`,
        }
      : null;

  // 3. Mejor apoyo (más assists)
  const topSupport = currentPlayers.slice().sort((a, b) => b.assists - a.assists || b.wins - a.wins)[0];
  const supportEvo = topSupport ? evoByTag.get(topSupport.gamertag.toLowerCase()) : null;
  const supportAward =
    topSupport && topSupport.assists > 0
      ? {
          id: 'support',
          eyebrow: 'Mejor apoyo',
          player: topSupport,
          metricValue: topSupport.assists,
          primaryValue: `${topSupport.assists}`,
          primaryLabel: 'Asistencias totales de temporada',
          detail: `${topSupport.kills} kills · ${topSupport.wins} wins · ${topSupport.rank}`,
          deltaBadge:
            supportEvo && supportEvo.hasComparison && supportEvo.deltaAssists > 0
              ? `${formatSignedInt(supportEvo.deltaAssists)} assists semana`
              : 'Trabajo en equipo',
        }
      : null;

  // 4. Manco de la semana (humor amistoso sin ofender, basado estrictamente en stats reales)
  const activeWithDeaths = currentPlayers.filter((p) => p.rounds > 0 && p.deaths > 0);
  const mancoCandidate = activeWithDeaths
    .slice()
    .sort((a, b) => a.kda - b.kda || a.avgDamage - b.avgDamage)[0];
  const mancoAward = mancoCandidate
    ? {
        id: 'manco',
        eyebrow: 'Manco de la semana',
        player: mancoCandidate,
        metricValue: mancoCandidate.deaths,
        primaryValue: `${mancoCandidate.kda.toFixed(2)}`,
        primaryLabel: 'KDA · Escudo humano oficial',
        detail: `${mancoCandidate.deaths} deaths en ${mancoCandidate.rounds} partidas — alguien tiene que atraer el plomo 😄`,
        deltaBadge: 'Con cariño, bro',
      }
    : null;

  return [mvpAward, sniperAward, supportAward, mancoAward].filter(
    (card) => card && Number(card.metricValue) > 0
  );
}

/**
 * Formatea un entero con signo explícito (+83 / -12 / 0).
 */
export function formatSignedInt(val) {
  const n = Math.round(Number(val) || 0);
  if (n > 0) return `+${n.toLocaleString('es-MX')}`;
  if (n < 0) return n.toLocaleString('es-MX');
  return '0';
}

/**
 * Formatea un decimal con signo explícito (+9.2 / -0.15 / 0.0).
 */
export function formatSignedFixed(val, decimals = 1) {
  const n = Number(val) || 0;
  if (n > 0) return `+${n.toFixed(decimals)}`;
  if (n < 0) return n.toFixed(decimals);
  return (0).toFixed(decimals);
}

/**
 * Convierte 'YYYY-MM-DD' a etiqueta corta en español (ej. "16 dic").
 */
export function formatShortDate(dateStr) {
  const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(dateStr || '');
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  return `${Number(match[3])} ${months[monthIdx]}`;
}
