/**
 * Capa de datos, normalización, cálculo de respaldo KDA, evolución semanal y destacados.
 */

import { CLAN_CONFIG, getMemberByGamertag } from './config.js';
import { normalizeMatchRows } from './matches.js';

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

  const isValidRawRow = (r) =>
    Boolean(r && typeof r === 'object' && String(r.gamertag ?? r.Gamertag ?? '').trim().length > 0);

  const resumenActual = summaryRaw
    .filter(isValidRawRow)
    .map(normalizePlayerRow)
    .sort((a, b) => b.rp - a.rp);
  const currentByTag = new Map(
    resumenActual.map((r) => [r.gamertag.toLowerCase(), r])
  );

  const seenHistoryKey = new Set();
  const historialRawSorted = historyRaw
    .filter(isValidRawRow)
    .map(normalizeHistoryRow)
    .filter((r) => Boolean(r.date) && Boolean(r.gamertag))
    .sort((a, b) => a.date.localeCompare(b.date) || b.rp - a.rp)
    .filter((r) => {
      const k = `${r.date}|${r.gamertag.toLowerCase()}`;
      if (seenHistoryKey.has(k)) return false;
      seenHistoryKey.add(k);
      return true;
    });

  // Regla general cronológica anti-falsos cambios de rango:
  // si Δ RP === 0 && Δ Partidas === 0 respecto al corte previo del jugador,
  // conserva el rango anterior; si coincide en RP y partidas con resumenActual, prevalece este.
  const prevByTag = new Map();
  const historialSemanal = historialRawSorted.map((row) => {
    const key = row.gamertag.toLowerCase();
    const prev = prevByTag.get(key);
    let next = row;

    if (prev && prev.rp === row.rp && prev.rounds === row.rounds) {
      next = {
        ...next,
        rank: prev.rank,
        rankTier: prev.rankTier,
        rankSubTier: prev.rankSubTier,
        rankOrder: prev.rankOrder,
      };
    }

    const official = currentByTag.get(key);
    if (official && official.rp === row.rp && official.rounds === row.rounds) {
      next = {
        ...next,
        rank: official.rank,
        rankTier: official.rankTier,
        rankSubTier: official.rankSubTier,
        rankOrder: official.rankOrder,
      };
    }

    prevByTag.set(key, next);
    return next;
  });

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
    partidas: normalizeMatchRows(rawPayload?.partidas || rawPayload?.matches || []),
  };
}

function parseUtcDateMs(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/**
 * Resuelve un preset de periodo ('last_cut' | '7d' | 'season') sobre las fechas de snapshots.
 */
export function resolvePeriodPreset(snapshots, preset = '7d') {
  const sorted = Array.isArray(snapshots) ? [...snapshots].filter(Boolean).sort() : [];
  if (sorted.length === 0) {
    return { preset, fromDate: '', toDate: '' };
  }

  const toDate = sorted[sorted.length - 1];
  if (sorted.length === 1) {
    return { preset, fromDate: toDate, toDate };
  }

  if (preset === 'last_cut') {
    return { preset, fromDate: sorted[sorted.length - 2], toDate };
  }
  if (preset === 'season') {
    return { preset, fromDate: sorted[0], toDate };
  }

  // Use the earliest recorded cut inside the requested window.
  const toMs = parseUtcDateMs(toDate);
  const targetMs = toMs - 7 * 24 * 60 * 60 * 1000;
  let candidate = toDate;
  if (Number.isFinite(targetMs)) {
    for (let i = 0; i < sorted.length - 1; i++) {
      const ms = parseUtcDateMs(sorted[i]);
      if (Number.isFinite(ms) && ms >= targetMs) {
        candidate = sorted[i];
        break;
      }
    }
  }
  return { preset: '7d', fromDate: candidate, toDate };
}

function getSafeStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Lee el último snapshot REAL cacheado en localStorage.
 * Devuelve null ante JSON corrupto, payload demo, resumen vacío o storage bloqueado.
 */
export function readCachedPayload(storage) {
  try {
    const store = getSafeStorage(storage);
    if (!store || typeof store.getItem !== 'function') return null;
    const raw = store.getItem(CLAN_CONFIG.storageKeys.cachedPayload);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.ok === false ||
      parsed.isDemoFallback === true ||
      parsed.isDemoFallback === 'true'
    ) {
      return null;
    }
    const rawSummary = parsed.resumenActual ?? parsed.summary;
    if (!Array.isArray(rawSummary) || rawSummary.length === 0) {
      return null;
    }
    const normalized = normalizePayload(parsed, { isDemoFallback: false });
    if (!Array.isArray(normalized.resumenActual) || normalized.resumenActual.length === 0) {
      return null;
    }
    return normalized;
  } catch {
    return null;
  }
}

/**
 * Guarda en localStorage un snapshot REAL (nunca guarda fallbacks demo).
 */
export function writeCachedPayload(payload, storage) {
  try {
    if (
      !payload ||
      typeof payload !== 'object' ||
      payload.ok === false ||
      payload.isDemoFallback === true ||
      payload.isDemoFallback === 'true'
    ) {
      return false;
    }
    const rawSummary = payload.resumenActual ?? payload.summary;
    if (!Array.isArray(rawSummary) || rawSummary.length === 0) {
      return false;
    }
    const normalized = normalizePayload(payload, { isDemoFallback: false });
    if (!Array.isArray(normalized.resumenActual) || normalized.resumenActual.length === 0) {
      return false;
    }
    const store = getSafeStorage(storage);
    if (!store || typeof store.setItem !== 'function') return false;
    store.setItem(CLAN_CONFIG.storageKeys.cachedPayload, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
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
    if (fromDate && fromDate !== toDate && row.date === fromDate) {
      fromMap.set(key, row);
    }
    if (row.date === toDate) {
      toMap.set(key, row);
    }
  });

  const rows = [];
  toMap.forEach((currRaw, key) => {
    const prev = fromDate && fromDate === toDate ? null : fromMap.get(key) || null;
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

function clamp(val, lo, hi) {
  return Math.min(hi, Math.max(lo, Number.isFinite(val) ? val : lo));
}

/* ==========================================================================
 * Ultimate Team: OVR (0–99), 6 atributos y categorías
 * ========================================================================== */

export const OVR_CATEGORIES = [
  { min: 95, max: 99, id: 'inmortal', label: 'Inmortal', emoji: '🪐' },
  { min: 90, max: 94, id: 'legendaria', label: 'Legendaria', emoji: '💎' },
  { min: 85, max: 89, id: 'mitica', label: 'Mítica', emoji: '🔴' },
  { min: 80, max: 84, id: 'epica', label: 'Épica', emoji: '🟣' },
  { min: 70, max: 79, id: 'especial', label: 'Especial', emoji: '🔵' },
  { min: 60, max: 69, id: 'veterano', label: 'Veterano', emoji: '🟢' },
  { min: 0, max: 59, id: 'manco', label: 'Manco certificado', emoji: '🥔' },
];

export function getOvrCategory(ovr) {
  const n = clamp(Math.round(Number(ovr) || 0), 0, 99);
  return OVR_CATEGORIES.find((cat) => n >= cat.min) || OVR_CATEGORIES[OVR_CATEGORIES.length - 1];
}

export function computePlayerRating(player) {
  const rounds = Number(player?.rounds) || 0;
  if (rounds <= 0) {
    return {
      ovr: 0,
      category: getOvrCategory(0),
      attrs: { COM: 0, DMG: 0, SUR: 0, SUP: 0, WIN: 0, RNK: 0 },
    };
  }

  const kills = Number(player?.kills) || 0;
  const deaths = Number(player?.deaths) || 0;
  const assists = Number(player?.assists) || 0;
  const wins = Number(player?.wins) || 0;
  const avgDamage = Number(player?.avgDamage) || 0;
  const rp = Number(player?.rp) || 0;
  const kda = computeKda(kills, assists, deaths, player?.kda);
  const winPct = computeWinPct(wins, rounds);

  const kpr = kills / rounds;
  const apr = assists / rounds;
  const dpr = deaths / rounds;
  const adjWr = ((wins + 1.5) / (rounds + 10)) * 100;

  const COM = clamp(Math.round(30 + 69 * Math.min(1, 0.65 * (kda / 2.8) + 0.35 * (kpr / 1.9))), 25, 99);
  const DMG = clamp(Math.round(28 + 71 * Math.min(1, avgDamage / 300)), 25, 99);
  const SUR = clamp(
    Math.round(36 + 63 * (0.65 * clamp((1.25 - dpr) / 0.45, 0, 1) + 0.35 * Math.min(1, winPct / 25))),
    30,
    99
  );
  const SUP = clamp(Math.round(32 + 67 * Math.min(1, apr / 0.95)), 30, 99);
  const WIN = wins === 0 ? 35 : clamp(Math.round(35 + 64 * Math.min(1, adjWr / 24)), 35, 99);
  const RNK = clamp(Math.round(32 + 67 * clamp((rp - 900) / 1950, 0, 1)), 30, 99);

  const ovr = clamp(
    Math.round(0.24 * COM + 0.22 * DMG + 0.14 * SUR + 0.12 * SUP + 0.14 * WIN + 0.14 * RNK),
    0,
    99
  );

  return {
    ovr,
    category: getOvrCategory(ovr),
    attrs: { COM, DMG, SUR, SUP, WIN, RNK },
  };
}

/* ==========================================================================
 * Escalera oficial de RP Ranked PUBG Console (verificada con 34/35 filas reales)
 * ========================================================================== */

export const PUBG_RP_LADDER = [
  { tier: 'Bronze', floor: 1000, ceiling: 1399, subTiers: [1000, 1100, 1200, 1300] },
  { tier: 'Silver', floor: 1400, ceiling: 1799, subTiers: [1400, 1500, 1600, 1700] },
  { tier: 'Gold', floor: 1800, ceiling: 2199, subTiers: [1800, 1900, 2000, 2100] },
  { tier: 'Platinum', floor: 2200, ceiling: 2599, subTiers: [2200, 2300, 2400, 2500] },
  { tier: 'Diamond', floor: 2600, ceiling: 2999, subTiers: [2600, 2700, 2800, 2900] },
  { tier: 'Master', floor: 3000, ceiling: Infinity, subTiers: [3000] },
];

export function computeRankProjection(rpInput, deltaRp = 0) {
  const rp = Math.round(Number(rpInput) || 0);
  const delta = Number(deltaRp) || 0;

  if (rp >= 3000) {
    return {
      currentLabel: 'Master',
      currentFloor: 3000,
      nextSubTier: 'Master',
      rpToNextSubTier: 0,
      nextMainTier: 'Master',
      rpToNextMainTier: 0,
      subTierProgressPct: 100,
      isMaster: true,
      estimatedCuts: null,
    };
  }

  if (rp < 1000) {
    const gap = Math.max(0, 1000 - rp);
    return {
      currentLabel: 'Bronze 4',
      currentFloor: 0,
      nextSubTier: 'Bronze 4',
      rpToNextSubTier: gap,
      nextMainTier: 'Silver 4',
      rpToNextMainTier: Math.max(0, 1400 - rp),
      subTierProgressPct: clamp(Math.round((rp / 1000) * 100), 0, 100),
      isMaster: false,
      estimatedCuts: delta > 0 ? Math.ceil(gap / delta) : null,
    };
  }

  const tierIdx = Math.floor((rp - 1000) / 400);
  const tierDef = PUBG_RP_LADDER[tierIdx];
  const subIdx = Math.floor(((rp - 1000) % 400) / 100); // 0..3 -> 4..1
  const subNum = 4 - subIdx;
  const currentFloor = tierDef.floor + subIdx * 100;
  const nextSubFloor = currentFloor + 100;
  const rpToNextSubTier = Math.max(0, nextSubFloor - rp);

  let nextSubTier;
  if (subNum > 1) {
    nextSubTier = `${tierDef.tier} ${subNum - 1}`;
  } else {
    const nextTierDef = PUBG_RP_LADDER[tierIdx + 1];
    nextSubTier = nextTierDef.tier === 'Master' ? 'Master' : `${nextTierDef.tier} 4`;
  }

  const nextMainDef = PUBG_RP_LADDER[tierIdx + 1];
  const nextMainTier = nextMainDef.tier === 'Master' ? 'Master' : `${nextMainDef.tier} 4`;
  const rpToNextMainTier = Math.max(0, nextMainDef.floor - rp);

  return {
    currentLabel: `${tierDef.tier} ${subNum}`,
    currentFloor,
    nextSubTier,
    rpToNextSubTier,
    nextMainTier,
    rpToNextMainTier,
    subTierProgressPct: clamp(Math.round(((rp - currentFloor) / 100) * 100), 0, 100),
    isMaster: false,
    estimatedCuts: delta > 0 ? Math.ceil(rpToNextSubTier / delta) : null,
  };
}

/* ==========================================================================
 * Promedios del equipo, Carry Index y Contribución %
 * ========================================================================== */

export function computeTeamAverages(players) {
  const list = Array.isArray(players) ? players : [];
  if (list.length === 0) {
    return { rp: 0, kda: 0, avgDamage: 0, winPct: 0, kpr: 0, apr: 0 };
  }

  const n = list.length;
  const rp = list.reduce((s, p) => s + (Number(p.rp) || 0), 0) / n;
  const kda = list.reduce((s, p) => s + (Number(p.kda) || 0), 0) / n;
  const avgDamage = list.reduce((s, p) => s + (Number(p.avgDamage) || 0), 0) / n;
  const winPct = list.reduce((s, p) => s + (Number(p.winPct) || 0), 0) / n;
  const kpr =
    list.reduce((s, p) => s + (p.rounds > 0 ? (Number(p.kills) || 0) / p.rounds : 0), 0) / n;
  const apr =
    list.reduce((s, p) => s + (p.rounds > 0 ? (Number(p.assists) || 0) / p.rounds : 0), 0) / n;

  return {
    rp: Math.round(rp),
    kda: Number(kda.toFixed(2)),
    avgDamage: Number(avgDamage.toFixed(1)),
    winPct: Number(winPct.toFixed(1)),
    kpr: Number(kpr.toFixed(2)),
    apr: Number(apr.toFixed(2)),
  };
}

export function computeCarryRanking(players) {
  const list = Array.isArray(players) ? players : [];
  if (list.length === 0) return [];

  const enriched = list.map((p) => {
    const rounds = Number(p.rounds) || 0;
    const kpr = rounds > 0 ? (Number(p.kills) || 0) / rounds : 0;
    const apr = rounds > 0 ? (Number(p.assists) || 0) / rounds : 0;
    const totalDamage = (Number(p.avgDamage) || 0) * rounds;
    const kda = computeKda(p.kills, p.assists, p.deaths, p.kda);
    const winPct = Number(p.winPct ?? computeWinPct(p.wins, rounds)) || 0;
    return { player: p, kpr, apr, totalDamage, kda, winPct };
  });

  const maxDmg = Math.max(0.01, ...enriched.map((e) => Number(e.player.avgDamage) || 0));
  const maxKda = Math.max(0.01, ...enriched.map((e) => e.kda));
  const maxKpr = Math.max(0.01, ...enriched.map((e) => e.kpr));
  const maxApr = Math.max(0.01, ...enriched.map((e) => e.apr));
  const maxWinPct = Math.max(0.01, ...enriched.map((e) => e.winPct));

  const sumKills = Math.max(0.01, enriched.reduce((s, e) => s + (Number(e.player.kills) || 0), 0));
  const sumDmg = Math.max(0.01, enriched.reduce((s, e) => s + e.totalDamage, 0));
  const sumAssists = Math.max(0.01, enriched.reduce((s, e) => s + (Number(e.player.assists) || 0), 0));
  const sumWins = Math.max(0.01, enriched.reduce((s, e) => s + (Number(e.player.wins) || 0), 0));

  return enriched
    .map((e) => {
      const carryScore =
        0.3 * ((Number(e.player.avgDamage) || 0) / maxDmg) +
        0.3 * (e.kda / maxKda) +
        0.2 * (e.kpr / maxKpr) +
        0.1 * (e.apr / maxApr) +
        0.1 * (e.winPct / maxWinPct);
      const contrib =
        0.35 * ((Number(e.player.kills) || 0) / sumKills) +
        0.35 * (e.totalDamage / sumDmg) +
        0.15 * ((Number(e.player.assists) || 0) / sumAssists) +
        0.15 * ((Number(e.player.wins) || 0) / sumWins);

      return {
        player: e.player,
        carryIndex: clamp(Math.round(carryScore * 100), 0, 100),
        contributionPct: Math.round(contrib * 1000) / 10,
        kpr: Number(e.kpr.toFixed(2)),
        apr: Number(e.apr.toFixed(2)),
        totalDamage: Math.round(e.totalDamage),
      };
    })
    .sort((a, b) => b.carryIndex - a.carryIndex || b.contributionPct - a.contributionPct);
}

/* ==========================================================================
 * Premios Semanales (13: 7 competitivos + 6 de carrilla) y Botín Destacado
 * ========================================================================== */

export function computeSquadAwards(currentPlayers, evolutionRows = []) {
  const players = Array.isArray(currentPlayers) ? currentPlayers : [];
  const evos = Array.isArray(evolutionRows) ? evolutionRows : [];
  const evoByTag = new Map(evos.map((e) => [String(e.gamertag || '').toLowerCase(), e]));
  const hasDeltas = evos.some(
    (e) =>
      e.hasComparison &&
      (e.deltaRp !== 0 || e.deltaRounds !== 0 || e.deltaKda !== 0 || e.deltaDamage !== 0 || e.deltaWins !== 0)
  );

  // 1. 👑 MVP (sin exclusión sniper-primero; Δ Partidas >= 1 en periodo o respaldo por mayor OVR)
  let mvpAward = null;
  if (hasDeltas) {
    const activeEvos = evos.filter((e) => e.hasComparison && e.deltaRounds >= 1 && e.curr);
    if (activeEvos.length > 0) {
      const maxRp = Math.max(1, ...activeEvos.map((e) => Math.max(0, e.deltaRp)));
      const maxKda = Math.max(0.01, ...activeEvos.map((e) => Math.max(0, e.deltaKda)));
      const maxDmg = Math.max(0.1, ...activeEvos.map((e) => Math.max(0, e.deltaDamage)));
      const maxWins = Math.max(1, ...activeEvos.map((e) => Math.max(0, e.deltaWins)));

      const best = activeEvos
        .map((e) => {
          const score =
            (Math.max(0, e.deltaRp) / maxRp) * 0.38 +
            (Math.max(0, e.deltaKda) / maxKda) * 0.25 +
            (Math.max(0, e.deltaDamage) / maxDmg) * 0.2 +
            (Math.max(0, e.deltaWins) / maxWins) * 0.17;
          return { evo: e, score: Math.round(score * 100) };
        })
        .sort((a, b) => b.score - a.score || b.evo.deltaRp - a.evo.deltaRp)[0];

      if (best && best.score > 0) {
        mvpAward = {
          id: 'mvp',
          group: 'competitive',
          emoji: '👑',
          title: 'MVP',
          player: best.evo.curr,
          metricValue: best.score,
          primaryValue: `${best.score} pts`,
          primaryLabel: 'Índice de progreso del periodo',
          detail: `${formatSignedInt(best.evo.deltaRp)} RP · ${formatSignedFixed(best.evo.deltaKda, 2)} KDA · ${formatSignedFixed(best.evo.deltaDamage, 1)} Daño`,
          deltaBadge:
            best.evo.deltaWins > 0
              ? `${formatSignedInt(best.evo.deltaWins)} Win`
              : `${formatSignedInt(best.evo.deltaRp)} RP`,
        };
      }
    }
  }
  if (!mvpAward && players.length > 0) {
    const rated = players
      .map((p) => ({ player: p, ovr: computePlayerRating(p).ovr }))
      .filter((x) => x.ovr > 0)
      .sort((a, b) => b.ovr - a.ovr || b.player.rp - a.player.rp)[0];
    if (rated) {
      mvpAward = {
        id: 'mvp',
        group: 'competitive',
        emoji: '👑',
        title: 'Líder OVR',
        player: rated.player,
        metricValue: rated.ovr,
        primaryValue: `${rated.ovr} OVR`,
        primaryLabel: 'Mejor valoración general',
        detail: `${rated.player.rank} · ${rated.player.rp.toLocaleString('es-MX')} RP · ${rated.player.kda.toFixed(2)} KDA`,
        deltaBadge: 'Líder OVR',
      };
    }
  }

  // 2. 🎯 Terminator (Δ Kills > 0 en periodo o respaldo kills de temporada)
  const deltaKillsLeader = hasDeltas
    ? evos.filter((e) => e.hasComparison && e.deltaKills > 0).sort((a, b) => b.deltaKills - a.deltaKills)[0]
    : null;
  const seasonKillsLeader = players
    .filter((p) => p.kills > 0)
    .sort((a, b) => b.kills - a.kills || b.avgDamage - a.avgDamage)[0];
  const terminatorAward = deltaKillsLeader
    ? {
        id: 'terminator',
        group: 'competitive',
        emoji: '🎯',
        title: 'Terminator',
        player: deltaKillsLeader.curr,
        metricValue: deltaKillsLeader.deltaKills,
        primaryValue: `+${deltaKillsLeader.deltaKills}`,
        primaryLabel: 'Kills en el periodo',
        detail: `${deltaKillsLeader.curr.kills} kills totales · ${deltaKillsLeader.deltaRounds} partidas`,
        deltaBadge: 'Cazador activo',
      }
    : seasonKillsLeader
      ? {
          id: 'terminator',
          group: 'competitive',
          emoji: '🎯',
          title: 'Terminator',
          player: seasonKillsLeader,
          metricValue: seasonKillsLeader.kills,
          primaryValue: `${seasonKillsLeader.kills}`,
          primaryLabel: 'Kills de temporada',
          detail: `${seasonKillsLeader.rounds} partidas · ${(seasonKillsLeader.kills / Math.max(1, seasonKillsLeader.rounds)).toFixed(2)} kills/p`,
          deltaBadge: 'Temporada',
        }
      : null;

  // 3. 💥 Destructor (mayor daño promedio)
  const destructorPlayer = players
    .filter((p) => p.avgDamage > 0)
    .sort((a, b) => b.avgDamage - a.avgDamage || b.kills - a.kills)[0];
  const destEvo = destructorPlayer ? evoByTag.get(destructorPlayer.gamertag.toLowerCase()) : null;
  const destructorAward = destructorPlayer
    ? {
        id: 'destructor',
        group: 'competitive',
        emoji: '💥',
        title: 'Destructor',
        player: destructorPlayer,
        metricValue: destructorPlayer.avgDamage,
        primaryValue: `${destructorPlayer.avgDamage.toFixed(1)}`,
        primaryLabel: 'Daño promedio por partida',
        detail: `${destructorPlayer.kills} kills en ${destructorPlayer.rounds} partidas`,
        deltaBadge:
          destEvo && destEvo.hasComparison && destEvo.deltaDamage !== 0
            ? `${formatSignedFixed(destEvo.deltaDamage, 1)} dmg`
            : `${destructorPlayer.kda.toFixed(2)} KDA`,
      }
    : null;

  // 4. 🩹 Médico de guerra (Δ Assists > 0 o respaldo assists temporada)
  const deltaAssistsLeader = hasDeltas
    ? evos.filter((e) => e.hasComparison && e.deltaAssists > 0).sort((a, b) => b.deltaAssists - a.deltaAssists)[0]
    : null;
  const seasonAssistsLeader = players
    .filter((p) => p.assists > 0)
    .sort((a, b) => b.assists - a.assists || b.wins - a.wins)[0];
  const medicoAward = deltaAssistsLeader
    ? {
        id: 'medico',
        group: 'competitive',
        emoji: '🩹',
        title: 'Médico de guerra',
        player: deltaAssistsLeader.curr,
        metricValue: deltaAssistsLeader.deltaAssists,
        primaryValue: `+${deltaAssistsLeader.deltaAssists}`,
        primaryLabel: 'Asistencias en el periodo',
        detail: `${deltaAssistsLeader.curr.assists} assists totales · ${deltaAssistsLeader.curr.rank}`,
        deltaBadge: 'Soporte real',
      }
    : seasonAssistsLeader
      ? {
          id: 'medico',
          group: 'competitive',
          emoji: '🩹',
          title: 'Médico de guerra',
          player: seasonAssistsLeader,
          metricValue: seasonAssistsLeader.assists,
          primaryValue: `${seasonAssistsLeader.assists}`,
          primaryLabel: 'Asistencias de temporada',
          detail: `${seasonAssistsLeader.rounds} partidas · ${seasonAssistsLeader.wins} wins`,
          deltaBadge: 'Temporada',
        }
      : null;

  // 5. 🐔 Rey del pollo (Δ Wins > 0 o respaldo wins de temporada)
  const deltaWinsLeader = hasDeltas
    ? evos
        .filter((e) => e.hasComparison && e.deltaWins > 0)
        .sort((a, b) => b.deltaWins - a.deltaWins || b.deltaRp - a.deltaRp)[0]
    : null;
  const seasonWinsLeader = players
    .filter((p) => p.wins > 0)
    .sort((a, b) => b.wins - a.wins || b.winPct - a.winPct)[0];
  const reyPolloAward = deltaWinsLeader
    ? {
        id: 'rey_pollo',
        group: 'competitive',
        emoji: '🐔',
        title: 'Rey del pollo',
        player: deltaWinsLeader.curr,
        metricValue: deltaWinsLeader.deltaWins,
        primaryValue: `+${deltaWinsLeader.deltaWins}`,
        primaryLabel: deltaWinsLeader.deltaWins === 1 ? 'Victoria en el periodo' : 'Victorias en el periodo',
        detail: `${deltaWinsLeader.curr.wins} wins totales · ${deltaWinsLeader.curr.winPct.toFixed(1)}% Win Rate`,
        deltaBadge: 'Chicken Dinner',
      }
    : seasonWinsLeader
      ? {
          id: 'rey_pollo',
          group: 'competitive',
          emoji: '🐔',
          title: 'Rey del pollo',
          player: seasonWinsLeader,
          metricValue: seasonWinsLeader.wins,
          primaryValue: `${seasonWinsLeader.wins}`,
          primaryLabel: 'Wins individuales totales',
          detail: `${seasonWinsLeader.winPct.toFixed(1)}% en ${seasonWinsLeader.rounds} partidas`,
          deltaBadge: 'Temporada',
        }
      : null;

  // 6. 🚀 Revelación (mayor crecimiento Δ RP > 0)
  const revelacionEvo = hasDeltas
    ? evos.filter((e) => e.hasComparison && e.deltaRp > 0).sort((a, b) => b.deltaRp - a.deltaRp)[0]
    : null;
  const revelacionAward = revelacionEvo
    ? {
        id: 'revelacion',
        group: 'competitive',
        emoji: '🚀',
        title: 'Revelación',
        player: revelacionEvo.curr,
        metricValue: revelacionEvo.deltaRp,
        primaryValue: `+${revelacionEvo.deltaRp}`,
        primaryLabel: 'RP ganados en el periodo',
        detail: revelacionEvo.rankChanged
          ? `${revelacionEvo.prevRank} → ${revelacionEvo.currRank}`
          : `${revelacionEvo.currRank} · ${revelacionEvo.deltaRounds} partidas`,
        deltaBadge: revelacionEvo.rankChanged ? 'Ascenso' : 'En subida',
      }
    : null;

  // 7. 🛡️ Inmortal (menor Deaths/partida con rounds >= 5; desempate mayor Win %)
  const inmortalPlayer = players
    .filter((p) => p.rounds >= 5)
    .sort((a, b) => a.deaths / a.rounds - b.deaths / b.rounds || b.winPct - a.winPct)[0];
  const inmortalAward = inmortalPlayer
    ? {
        id: 'inmortal',
        group: 'competitive',
        emoji: '🛡️',
        title: 'Inmortal',
        player: inmortalPlayer,
        metricValue: Number((inmortalPlayer.deaths / inmortalPlayer.rounds).toFixed(2)),
        primaryValue: `${(inmortalPlayer.deaths / inmortalPlayer.rounds).toFixed(2)}`,
        primaryLabel: 'Muertes por partida',
        detail: `${inmortalPlayer.deaths} deaths en ${inmortalPlayer.rounds} partidas · ${inmortalPlayer.winPct.toFixed(1)}% Win`,
        deltaBadge: 'Difícil de bajar',
      }
    : null;

  // ---- 6 Premios de Carrilla ----

  // 8. 🥔 Manco de oro (menor KDA con rounds > 0 && deaths > 0)
  const mancoPlayer = players
    .filter((p) => p.rounds > 0 && p.deaths > 0)
    .sort((a, b) => a.kda - b.kda || a.avgDamage - b.avgDamage)[0];
  const mancoAward = mancoPlayer
    ? {
        id: 'manco_oro',
        group: 'roast',
        emoji: '🥔',
        title: 'Manco de oro',
        player: mancoPlayer,
        metricValue: Math.max(0.01, mancoPlayer.deaths),
        primaryValue: `${mancoPlayer.kda.toFixed(2)}`,
        primaryLabel: 'KDA · Escudo humano oficial',
        detail: `${mancoPlayer.deaths} deaths en ${mancoPlayer.rounds} partidas — alguien tiene que atraer el plomo 😄`,
        deltaBadge: 'Con cariño, bro',
      }
    : null;

  // 9. 📦 Caja de loot (más muertes por partida)
  const cajaPlayer = players
    .filter((p) => p.rounds > 0 && p.deaths > 0)
    .sort((a, b) => b.deaths / b.rounds - a.deaths / a.rounds || b.deaths - a.deaths)[0];
  const cajaAward = cajaPlayer
    ? {
        id: 'caja_loot',
        group: 'roast',
        emoji: '📦',
        title: 'Caja de loot',
        player: cajaPlayer,
        metricValue: Number((cajaPlayer.deaths / cajaPlayer.rounds).toFixed(2)),
        primaryValue: `${(cajaPlayer.deaths / cajaPlayer.rounds).toFixed(2)}`,
        primaryLabel: 'Muertes por partida',
        detail: `${cajaPlayer.deaths} veces mandado al lobby en ${cajaPlayer.rounds} partidas`,
        deltaBadge: 'Donador oficial',
      }
    : null;

  // 10. 🧳 Turista de Erangel (menor daño promedio)
  const turistaPlayer = players
    .filter((p) => p.rounds > 0)
    .sort((a, b) => a.avgDamage - b.avgDamage || a.kills - b.kills)[0];
  const turistaAward = turistaPlayer
    ? {
        id: 'turista',
        group: 'roast',
        emoji: '🧳',
        title: 'Turista de Erangel',
        player: turistaPlayer,
        metricValue: Math.max(0.01, turistaPlayer.avgDamage),
        primaryValue: `${turistaPlayer.avgDamage.toFixed(1)}`,
        primaryLabel: 'Daño promedio por partida',
        detail: `${turistaPlayer.kills} kills en ${turistaPlayer.rounds} partidas — admirando el paisaje`,
        deltaBadge: 'Paseo táctico',
      }
    : null;

  // 11. 🎒 Mochila del equipo (wins > 0 && rounds >= 5, mayor winPct / max(1, avgDmg/100 + kpr))
  const mochilaCandidate = players
    .filter((p) => p.wins > 0 && p.rounds >= 5)
    .map((p) => {
      const kpr = p.kills / p.rounds;
      const denom = Math.max(1, p.avgDamage / 100 + kpr);
      const index = p.winPct / denom;
      return { player: p, index: Number(index.toFixed(2)) };
    })
    .sort((a, b) => b.index - a.index)[0];
  const mochilaAward = mochilaCandidate
    ? {
        id: 'mochila',
        group: 'roast',
        emoji: '🎒',
        title: 'Mochila del equipo',
        player: mochilaCandidate.player,
        metricValue: mochilaCandidate.index,
        primaryValue: `${mochilaCandidate.player.winPct.toFixed(1)}%`,
        primaryLabel: 'Win Rate con menor daño/kills',
        detail: `${mochilaCandidate.player.wins} wins con ${mochilaCandidate.player.avgDamage.toFixed(1)} dmg prom.`,
        deltaBadge: 'Se subió al carro',
      }
    : null;

  // 12. 📉 Inversionista (mayor pérdida de RP; se omite si nadie perdió RP)
  const inversionistaEvo = hasDeltas
    ? evos.filter((e) => e.hasComparison && e.deltaRp < 0).sort((a, b) => a.deltaRp - b.deltaRp)[0]
    : null;
  const inversionistaAward = inversionistaEvo
    ? {
        id: 'inversionista',
        group: 'roast',
        emoji: '📉',
        title: 'Inversionista',
        player: inversionistaEvo.curr,
        metricValue: Math.abs(inversionistaEvo.deltaRp),
        primaryValue: `${inversionistaEvo.deltaRp}`,
        primaryLabel: 'RP perdidos en el periodo',
        detail: `Comprando alto y vendiendo bajo en ${inversionistaEvo.currRank}`,
        deltaBadge: 'Pérdida neta',
      }
    : null;

  // 13. 👻 Desaparecido (menos partidas nuevas en periodo o menos partidas de temporada)
  const desEvo =
    evos.length > 0 && evos.some((e) => e.hasComparison)
      ? evos
          .filter((e) => e.hasComparison)
          .sort((a, b) => a.deltaRounds - b.deltaRounds || a.curr.rounds - b.curr.rounds)[0]
      : null;
  const desPlayer = !desEvo
    ? players.slice().sort((a, b) => a.rounds - b.rounds)[0]
    : null;
  const desaparecidoAward = desEvo
    ? {
        id: 'desaparecido',
        group: 'roast',
        emoji: '👻',
        title: 'Desaparecido',
        player: desEvo.curr,
        metricValue: Math.max(0.01, desEvo.curr.rounds),
        primaryValue: `${desEvo.deltaRounds}`,
        primaryLabel: 'Partidas nuevas en el periodo',
        detail:
          desEvo.deltaRounds === 0
            ? `Cero actividad registrada desde ${formatShortDate(desEvo.fromDate)}`
            : `${desEvo.curr.rounds} partidas en temporada`,
        deltaBadge: desEvo.deltaRounds === 0 ? 'Sin señales' : 'Poco juego',
      }
    : desPlayer
      ? {
          id: 'desaparecido',
          group: 'roast',
          emoji: '👻',
          title: 'Desaparecido',
          player: desPlayer,
          metricValue: Math.max(0.01, desPlayer.rounds),
          primaryValue: `${desPlayer.rounds}`,
          primaryLabel: 'Partidas en temporada',
          detail: 'Se busca para completar el escuadrón',
          deltaBadge: 'Poca presencia',
        }
      : null;

  const competitive = [
    mvpAward,
    terminatorAward,
    destructorAward,
    medicoAward,
    reyPolloAward,
    revelacionAward,
    inmortalAward,
  ].filter(Boolean);

  const roast = [
    mancoAward,
    cajaAward,
    turistaAward,
    mochilaAward,
    inversionistaAward,
    desaparecidoAward,
  ].filter(Boolean);

  const all = [...competitive, ...roast];
  const featuredIds = ['mvp', 'destructor', 'rey_pollo', 'medico', 'manco_oro'];
  const featured = featuredIds
    .map((id) => all.find((a) => a.id === id))
    .filter(Boolean);

  return {
    all,
    competitive,
    roast,
    featured,
    mvpGamertag: mvpAward?.primaryValue.includes('pts') ? mvpAward.player.gamertag : null,
  };
}

/**
 * Alias de compatibilidad hacia v1.
 */
export function computeAirdropAwards(currentPlayers, evolutionRows) {
  return computeSquadAwards(currentPlayers, evolutionRows).featured;
}

export function computeWeeklyHighlights(currentPlayers, evolutionRows) {
  return computeAirdropAwards(currentPlayers, evolutionRows);
}

/* ==========================================================================
 * Expediente individual del jugador (#jugador/<gamertag>)
 * ========================================================================== */

export function computePlayerProfileAnalytics(gamertag, data, awardsObj = null) {
  const cleanKey = String(gamertag || '').trim().toLowerCase();
  if (!cleanKey || !data || !Array.isArray(data.resumenActual)) return null;

  const player = data.resumenActual.find((p) => p.gamertag.toLowerCase() === cleanKey);
  if (!player) return null;

  const rating = computePlayerRating(player);
  const snapshots = Array.isArray(data.snapshots) ? data.snapshots : [];
  const history = (Array.isArray(data.historialSemanal) ? data.historialSemanal : [])
    .filter((h) => h.gamertag.toLowerCase() === cleanKey)
    .sort((a, b) => a.date.localeCompare(b.date));

  const teamAvg = computeTeamAverages(data.resumenActual);

  // Serie personal + serie promedio del equipo en cada fecha
  const historySeries = snapshots
    .map((date) => {
      const row = history.find((h) => h.date === date);
      return row ? { date, rp: row.rp, kda: row.kda, avgDamage: row.avgDamage, wins: row.wins, rank: row.rank } : null;
    })
    .filter(Boolean);

  const teamAvgSeries = snapshots
    .map((date) => {
      const rowsAtDate = (Array.isArray(data.historialSemanal) ? data.historialSemanal : []).filter(
        (h) => h.date === date
      );
      if (rowsAtDate.length === 0) return null;
      const avg = computeTeamAverages(rowsAtDate);
      const avgWins = rowsAtDate.reduce((s, r) => s + (Number(r.wins) || 0), 0) / rowsAtDate.length;
      return {
        date,
        rp: avg.rp,
        kda: avg.kda,
        avgDamage: avg.avgDamage,
        wins: Number(avgWins.toFixed(1)),
      };
    })
    .filter(Boolean);

  // Mejor corte consecutivo con actividad positiva (mayor Δ RP, desempate Δ Wins y Δ KDA)
  let bestCut = null;
  let maxRpJump = null;
  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1];
    const curr = history[i];
    const deltaRp = curr.rp - prev.rp;
    const deltaWins = curr.wins - prev.wins;
    const deltaKda = Number((curr.kda - prev.kda).toFixed(2));
    const deltaDmg = Number((curr.avgDamage - prev.avgDamage).toFixed(1));
    const deltaRounds = curr.rounds - prev.rounds;
    const cut = { fromDate: prev.date, toDate: curr.date, deltaRp, deltaWins, deltaKda, deltaDmg, deltaRounds };
    if (
      (deltaRp > 0 || deltaWins > 0) &&
      (!bestCut ||
        cut.deltaRp > bestCut.deltaRp ||
        (cut.deltaRp === bestCut.deltaRp && cut.deltaWins > bestCut.deltaWins) ||
        (cut.deltaRp === bestCut.deltaRp && cut.deltaWins === bestCut.deltaWins && cut.deltaKda > bestCut.deltaKda))
    ) {
      bestCut = cut;
    }
    if (maxRpJump === null || deltaRp > maxRpJump) {
      maxRpJump = deltaRp;
    }
  }

  const latestDeltaRp =
    history.length >= 2 ? history[history.length - 1].rp - history[history.length - 2].rp : 0;
  const projection = computeRankProjection(player.rp, latestDeltaRp);

  // Posición actual en el clan (#1–#7)
  const rankOf = (key) => {
    const sorted = data.resumenActual
      .slice()
      .sort((a, b) => (Number(b[key]) || 0) - (Number(a[key]) || 0) || b.rp - a.rp);
    return sorted.findIndex((p) => p.gamertag.toLowerCase() === cleanKey) + 1;
  };
  const clanRanks = {
    rp: rankOf('rp'),
    kda: rankOf('kda'),
    avgDamage: rankOf('avgDamage'),
    wins: rankOf('wins'),
  };

  // Récords personales históricos
  const peakPool = [...history, player];
  const records = {
    peakRp: Math.max(...peakPool.map((r) => Number(r.rp) || 0)),
    peakKda: Number(Math.max(...peakPool.map((r) => Number(r.kda) || 0)).toFixed(2)),
    peakAvgDamage: Number(Math.max(...peakPool.map((r) => Number(r.avgDamage) || 0)).toFixed(1)),
    maxRpJump: maxRpJump !== null && maxRpJump > 0 ? maxRpJump : 0,
  };

  // Línea de tiempo de rangos (regla cronológica ya aplicada en normalizePayload)
  const rankTimeline = history.map((row, idx) => {
    const prev = idx > 0 ? history[idx - 1] : null;
    const rankChanged = Boolean(prev && prev.rank !== row.rank);
    return {
      date: row.date,
      rank: row.rank,
      rankTier: row.rankTier,
      rp: row.rp,
      rounds: row.rounds,
      rankChanged,
      prevRank: prev ? prev.rank : null,
    };
  });

  // Comparativa vs promedio del equipo
  const kpr = player.rounds > 0 ? player.kills / player.rounds : 0;
  const apr = player.rounds > 0 ? player.assists / player.rounds : 0;
  const buildVs = (key, label, pVal, tVal, fmt) => {
    const diffPct = tVal > 0 ? Math.round(((pVal - tVal) / tVal) * 100) : 0;
    return { key, label, playerVal: pVal, teamAvg: tVal, diffPct, fmt };
  };
  const vsTeamAvg = [
    buildVs('rp', 'RP', player.rp, teamAvg.rp, (v) => Math.round(v).toLocaleString('es-MX')),
    buildVs('kda', 'KDA', player.kda, teamAvg.kda, (v) => Number(v).toFixed(2)),
    buildVs('avgDamage', 'Daño prom.', player.avgDamage, teamAvg.avgDamage, (v) => Number(v).toFixed(1)),
    buildVs('winPct', 'Win %', player.winPct, teamAvg.winPct, (v) => `${Number(v).toFixed(1)}%`),
    buildVs('kpr', 'Kills / p.', Number(kpr.toFixed(2)), teamAvg.kpr, (v) => Number(v).toFixed(2)),
    buildVs('apr', 'Assists / p.', Number(apr.toFixed(2)), teamAvg.apr, (v) => Number(v).toFixed(2)),
  ];

  const allAwards = Array.isArray(awardsObj?.all) ? awardsObj.all : Array.isArray(awardsObj) ? awardsObj : [];
  const medals = allAwards.filter((a) => a && a.player && a.player.gamertag.toLowerCase() === cleanKey);

  return {
    player,
    rating,
    projection,
    clanRanks,
    historySeries,
    teamAvgSeries,
    bestCut,
    records,
    rankTimeline,
    vsTeamAvg,
    medals,
  };
}

/* ==========================================================================
 * Duelo 1 vs 1: Superioridad ponderada + veredicto oficial
 * ========================================================================== */

const DUEL_WEIGHTS = [
  { key: 'rp', label: 'RP', weight: 0.18, fmt: (v) => Math.round(v).toLocaleString('es-MX') },
  { key: 'kda', label: 'KDA', weight: 0.2, fmt: (v) => Number(v).toFixed(2) },
  { key: 'avgDamage', label: 'Daño prom.', weight: 0.2, fmt: (v) => Number(v).toFixed(1) },
  { key: 'wins', label: 'Wins', weight: 0.12, fmt: (v) => String(Math.round(v)) },
  { key: 'winPct', label: 'Win %', weight: 0.1, fmt: (v) => `${Number(v).toFixed(1)}%` },
  { key: 'kills', label: 'Kills', weight: 0.1, fmt: (v) => String(Math.round(v)) },
  { key: 'assists', label: 'Assists', weight: 0.1, fmt: (v) => String(Math.round(v)) },
];

export function computeDuelAnalysis(playerA, playerB) {
  const a = playerA || {};
  const b = playerB || {};
  const ratingA = computePlayerRating(a);
  const ratingB = computePlayerRating(b);

  let scoreA = 0;
  let scoreB = 0;
  let weightedA = 0;

  const stats = DUEL_WEIGHTS.map((m) => {
    const va = Number(a[m.key]) || 0;
    const vb = Number(b[m.key]) || 0;
    if (va > vb) scoreA++;
    else if (vb > va) scoreB++;

    const posA = Math.max(0, va);
    const posB = Math.max(0, vb);
    const share = posA + posB <= 0 ? 0.5 : posA / (posA + posB);
    weightedA += m.weight * share;
    return { key: m.key, label: m.label, va, vb, fmt: m.fmt };
  });

  const pctA = clamp(Math.round(weightedA * 100), 0, 100);
  const pctB = 100 - pctA;

  let winner = 'tie';
  if (pctA > pctB) winner = 'a';
  else if (pctB > pctA) winner = 'b';
  else if (scoreA > scoreB) winner = 'a';
  else if (scoreB > scoreA) winner = 'b';

  return {
    playerA: a,
    playerB: b,
    ratingA,
    ratingB,
    stats,
    scoreA,
    scoreB,
    pctA,
    pctB,
    winner,
    marginPct: Math.abs(pctA - pctB),
  };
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
