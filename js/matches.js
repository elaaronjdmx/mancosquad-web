/**
 * Analítica pura de Fase 2 (partidas individuales y escuadras reales).
 * Funciona con datos de la pestaña "Partidas" o en modo honesto por cortes cuando aún está vacía.
 */

import { ROSTER, getMemberByGamertag } from './config.js';

export const MAP_NAMES = {
  Baltic_Main: 'Erangel',
  Erangel_Main: 'Erangel',
  Desert_Main: 'Miramar',
  Tiger_Main: 'Taego',
  Kiki_Main: 'Deston',
  DihorOtok_Main: 'Vikendi',
  Neon_Main: 'Rondo',
  Savage_Main: 'Sanhok',
  Summerland_Main: 'Karakin',
  Chimera_Main: 'Paramo',
  Heaven_Main: 'Haven',
};

export function normalizeMapName(code) {
  const raw = String(code || '').trim();
  if (!raw) return 'Desconocido';
  if (MAP_NAMES[raw]) return MAP_NAMES[raw];
  const lower = raw.toLowerCase();
  const known = Object.values(MAP_NAMES).find((name) => name.toLowerCase() === lower);
  if (known) return known;
  return raw.replace(/_Main$/i, '').replace(/_/g, ' ');
}

function toNum(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const cleaned = String(value ?? '').replace(/[^0-9,.-]/g, '').replace(/,/g, '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function clamp(val, lo, hi) {
  return Math.min(hi, Math.max(lo, Number.isFinite(val) ? val : lo));
}

function stableHash(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function pick(list, seed) {
  if (!Array.isArray(list) || list.length === 0) return '';
  return list[seed % list.length];
}

function joinNames(list) {
  const names = (list || []).map((x) => (typeof x === 'string' ? x : x?.nickname || x?.gamertag || '')).filter(Boolean);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} y ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

export function normalizeMatchRow(row) {
  if (!row || typeof row !== 'object') return null;
  const matchId = String(row.matchId ?? row.match_id ?? row['Match ID'] ?? '').trim();
  const rawTag = String(row.gamertag ?? row.Gamertag ?? '').trim();
  if (!matchId || !rawTag) return null;

  const member = getMemberByGamertag(rawTag);
  const gamertag = member ? member.gamertag : rawTag;
  const nickname = member ? member.nickname : rawTag;
  const rawDate = String(row.createdAt ?? row.date ?? row.fecha ?? row['Fecha UTC'] ?? '').trim();
  const parsedMs = rawDate ? Date.parse(rawDate) : NaN;
  const createdAtMs = Number.isFinite(parsedMs) ? parsedMs : 0;
  const createdAt = createdAtMs > 0 ? new Date(createdAtMs).toISOString() : rawDate;

  const winPlace = Math.max(0, Math.round(toNum(row.winPlace ?? row.place ?? row.posicion ?? row['Posición'])));
  const kills = Math.max(0, Math.round(toNum(row.kills ?? row.Kills)));
  const assists = Math.max(0, Math.round(toNum(row.assists ?? row.Assists)));
  const rawDeaths = row.deaths ?? row.Deaths;
  const deaths =
    rawDeaths === undefined || rawDeaths === null || rawDeaths === ''
      ? winPlace === 1
        ? 0
        : 1
      : Math.max(0, Math.round(toNum(rawDeaths)));
  const damageDealt = Number(Math.max(0, toNum(row.damageDealt ?? row.damage ?? row.dano ?? row['Daño'])).toFixed(1));
  const headshotKills = Math.max(0, Math.round(toNum(row.headshotKills ?? row.headshots ?? row['Headshots'])));
  const dbnos = Math.max(0, Math.round(toNum(row.dbnos ?? row.DBNOs ?? row.knocks)));
  const longestKill = Number(
    Math.max(0, toNum(row.longestKill ?? row.longest_kill ?? row['Tiro más largo (m)'])).toFixed(1)
  );
  const timeSurvived = Math.max(
    0,
    Math.round(toNum(row.timeSurvived ?? row.time_survived ?? row['Tiempo vivo (s)']))
  );

  return {
    matchId,
    createdAt,
    createdAtMs,
    mapName: normalizeMapName(row.mapName ?? row.map ?? row.mapa ?? row['Mapa']),
    gameMode: String(row.gameMode ?? row.mode ?? row.modo ?? row['Modo'] ?? 'squad').trim() || 'squad',
    matchType: String(row.matchType ?? row.type ?? row.tipo ?? row['Tipo'] ?? 'competitive').trim() || 'competitive',
    rosterId: String(row.rosterId ?? row.roster_id ?? row['Roster ID'] ?? '').trim(),
    gamertag,
    nickname,
    winPlace,
    kills,
    assists,
    deaths,
    damageDealt,
    headshotKills,
    dbnos,
    longestKill,
    timeSurvived,
  };
}

export function normalizeMatchRows(rawRows) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) return [];
  const seen = new Set();
  const normalized = [];

  for (const raw of rawRows) {
    const row = normalizeMatchRow(raw);
    if (!row) continue;
    const dedupeKey = `${row.matchId}|${row.gamertag.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    normalized.push(row);
  }

  return normalized.sort(
    (a, b) => b.createdAtMs - a.createdAtMs || a.matchId.localeCompare(b.matchId) || a.gamertag.localeCompare(b.gamertag)
  );
}

/**
 * Agrupa filas por partida (`matchId`) y dentro de cada partida por equipo (`rosterId`).
 */
export function buildMatchGroups(matchRows) {
  const rows = normalizeMatchRows(matchRows);
  const byMatch = new Map();

  for (const row of rows) {
    let group = byMatch.get(row.matchId);
    if (!group) {
      group = {
        matchId: row.matchId,
        createdAt: row.createdAt,
        createdAtMs: row.createdAtMs,
        mapName: row.mapName,
        gameMode: row.gameMode,
        matchType: row.matchType,
        rosterMap: new Map(),
        allMembers: [],
      };
      byMatch.set(row.matchId, group);
    }

    const rKey = row.rosterId || `solo:${row.gamertag.toLowerCase()}`;
    let squad = group.rosterMap.get(rKey);
    if (!squad) {
      squad = {
        rosterId: rKey,
        winPlace: row.winPlace,
        members: [],
        totalKills: 0,
        totalDamage: 0,
        totalAssists: 0,
        isWin: row.winPlace === 1,
      };
      group.rosterMap.set(rKey, squad);
    }

    squad.members.push(row);
    squad.winPlace = squad.winPlace > 0 && row.winPlace > 0 ? Math.min(squad.winPlace, row.winPlace) : squad.winPlace || row.winPlace;
    squad.isWin = squad.winPlace === 1;
    squad.totalKills += row.kills;
    squad.totalAssists += row.assists;
    squad.totalDamage = Number((squad.totalDamage + row.damageDealt).toFixed(1));
    group.allMembers.push(row);
  }

  return [...byMatch.values()]
    .map((g) => {
      const squads = [...g.rosterMap.values()]
        .map((sq) => ({
          ...sq,
          size: sq.members.length,
          members: sq.members.slice().sort((a, b) => b.kills - a.kills || b.damageDealt - a.damageDealt),
        }))
        .sort((a, b) => b.size - a.size || (a.winPlace || 999) - (b.winPlace || 999));

      return {
        matchId: g.matchId,
        createdAt: g.createdAt,
        createdAtMs: g.createdAtMs,
        mapName: g.mapName,
        gameMode: g.gameMode,
        matchType: g.matchType,
        squads,
        allMembers: g.allMembers,
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs || a.matchId.localeCompare(b.matchId));
}

function summarizeSession(groups, roster) {
  const rosterList = Array.isArray(roster) && roster.length > 0 ? roster : ROSTER;
  const chrono = groups.slice().sort((a, b) => a.createdAtMs - b.createdAtMs);
  const startedAt = chrono[0]?.createdAt || '';
  const endedAt = chrono[chrono.length - 1]?.createdAt || '';
  const endedAtMs = chrono[chrono.length - 1]?.createdAtMs || 0;

  const participantMap = new Map();
  const mapCount = new Map();
  const uniqueSquadCombos = new Map();
  let bestPlace = Infinity;
  let wins = 0;
  let totalKills = 0;
  let totalDamage = 0;
  let largestSquad = 0;
  let largestSquadTags = [];
  let togetherMatchCount = 0;
  let firstVictim = null;

  for (const g of groups) {
    mapCount.set(g.mapName, (mapCount.get(g.mapName) || 0) + 1);
    const hasShared = g.squads.some((sq) => sq.size >= 2);
    if (hasShared) togetherMatchCount++;

    for (const sq of g.squads) {
      if (sq.winPlace > 0 && sq.winPlace < bestPlace) bestPlace = sq.winPlace;
      if (sq.isWin) wins++;
      const tags = sq.members.map((m) => m.gamertag.toLowerCase()).sort();
      const comboKey = tags.join('|');
      if (!uniqueSquadCombos.has(comboKey)) {
        uniqueSquadCombos.set(comboKey, {
          key: comboKey,
          size: tags.length,
          tags,
          nicknames: sq.members.map((m) => m.nickname),
        });
      }
      if (sq.size > largestSquad) {
        largestSquad = sq.size;
        largestSquadTags = tags;
      }
    }

    for (const m of g.allMembers) {
      const k = m.gamertag.toLowerCase();
      let entry = participantMap.get(k);
      if (!entry) {
        entry = {
          gamertag: m.gamertag,
          nickname: m.nickname,
          matches: 0,
          kills: 0,
          assists: 0,
          damageDealt: 0,
          wins: 0,
          headshotKills: 0,
          earlyDeaths: 0,
          bestPlace: Infinity,
        };
        participantMap.set(k, entry);
      }
      entry.matches++;
      entry.kills += m.kills;
      entry.assists += m.assists;
      entry.damageDealt = Number((entry.damageDealt + m.damageDealt).toFixed(1));
      if (m.winPlace === 1) entry.wins++;
      entry.headshotKills += m.headshotKills;
      if (m.winPlace > 0 && m.winPlace < entry.bestPlace) entry.bestPlace = m.winPlace;
      if (m.timeSurvived > 0 && m.timeSurvived < 180 && m.kills === 0) {
        entry.earlyDeaths++;
        if (!firstVictim || m.timeSurvived < firstVictim.timeSurvived) {
          firstVictim = { nickname: m.nickname, gamertag: m.gamertag, mapName: g.mapName, timeSurvived: m.timeSurvived };
        }
      }
      totalKills += m.kills;
      totalDamage += m.damageDealt;
    }
  }

  // Detecta si hubo dos escuadras totalmente disjuntas dentro de la misma sesión
  const comboList = [...uniqueSquadCombos.values()];
  let hasDisjointSplit = false;
  let splitSquads = [];
  for (let i = 0; i < comboList.length; i++) {
    for (let j = i + 1; j < comboList.length; j++) {
      const a = comboList[i];
      const b = comboList[j];
      if (!a.tags.some((t) => b.tags.includes(t))) {
        hasDisjointSplit = true;
        splitSquads = [a, b];
        break;
      }
    }
    if (hasDisjointSplit) break;
  }

  const participants = [...participantMap.values()]
    .map((p) => ({
      ...p,
      bestPlace: Number.isFinite(p.bestPlace) ? p.bestPlace : 0,
    }))
    .sort((a, b) => b.kills - a.kills || b.damageDealt - a.damageDealt);

  const participantSet = new Set(participants.map((p) => p.gamertag.toLowerCase()));
  const absentees = rosterList
    .filter((m) => !participantSet.has(m.gamertag.toLowerCase()))
    .map((m) => ({ gamertag: m.gamertag, nickname: m.nickname }));

  const maps = [...mapCount.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));

  let mode = 'solo';
  if (largestSquad >= 4) mode = 'full_squad';
  else if (hasDisjointSplit && participants.length >= 3) mode = 'split_clan';
  else if (largestSquad === 3) mode = 'trio';
  else if (largestSquad === 2) mode = 'duo';

  const topKiller = participants[0] || null;
  const absentNames = joinNames(absentees);
  const activeNames = joinNames(participants);
  const mainSquadMembers = participants.filter((p) => largestSquadTags.includes(p.gamertag.toLowerCase()));
  const mainSquadNames = joinNames(mainSquadMembers);
  const seed = stableHash(`${startedAt}|${endedAt}|${mode}|${groups.length}`);

  let badge = 'Solo';
  let headline = '';
  let commentary = '';

  if (mode === 'full_squad') {
    badge = 'Escuadra completa (4/4)';
    headline = pick(
      [
        `¡Escuadra llena! ${mainSquadNames} cayeron juntos sin pretextos.`,
        `4 mancos reunidos: ${mainSquadNames} armaron la última sesión.`,
      ],
      seed
    );
    commentary = absentees.length
      ? `Los demás (${absentNames}) quedaron en la banca viendo los toros desde la barrera.`
      : 'Por fin se juntaron todos sin excusas.';
  } else if (mode === 'split_clan') {
    badge = 'Clan partido';
    const sqA = joinNames(splitSquads[0].nicknames);
    const sqB = joinNames(splitSquads[1].nicknames);
    headline = `¡División interna! ${sqA} por un lado y ${sqB} por otro.`;
    commentary = `Jugaron a la misma hora sin juntarse. ¿Qué pasó con la hermandad del clan?${absentees.length ? ` Y ${absentNames} ni sus luces.` : ''}`;
  } else if (mode === 'trio') {
    badge = 'Trío táctico (3)';
    headline = `${mainSquadNames} salieron en trío porque faltó el 4.º manco.`;
    commentary =
      absentees.length === 1
        ? `${absentNames} aplicó la de culón y los dejó peleando en desventaja.`
        : absentees.length > 1
          ? `${absentNames} aplicaron la de culones y los dejaron peleando en desventaja.`
          : 'Les tocó completar con un random de fe dudosa.';
  } else if (mode === 'duo') {
    badge = 'Dúo improvisado (2)';
    headline = `Modo parejita táctica: ${mainSquadNames} cargaron la bandera solos.`;
    commentary =
      absentees.length === 1
        ? `${absentNames} prefirió cuidar su KD en la cama.`
        : absentees.length > 1
          ? `Los otros ${absentees.length} (${absentNames}) prefirieron cuidar su KD en la cama.`
          : 'No hubo quorum para el squad completo.';
  } else {
    badge = 'Llanero solitario';
    headline = `${activeNames} se aventó solo con randoms porque nadie entró.`;
    commentary = absentees.length
      ? `Cero solidaridad de ${absentNames}. Dejaron al compa rifándosela solo.`
      : 'Día tranquilo en el lobby.';
  }

  if (wins > 0) {
    commentary += ` Y aun así sacaron ${wins === 1 ? '1 Chicken Dinner 🐔' : `${wins} Chicken Dinners 🐔`}.`;
  } else if (firstVictim) {
    commentary += ` Mención honorífica a ${firstVictim.nickname}, que besó el piso en ${firstVictim.mapName} a los ${firstVictim.timeSurvived} s.`;
  } else if (topKiller && topKiller.kills > 0) {
    commentary += ` ${topKiller.nickname} lideró la sesión con ${topKiller.kills} ${topKiller.kills === 1 ? 'baja' : 'bajas'}.`;
  }

  const mapLine = maps.map((m) => (m.count > 1 ? `${m.name} (${m.count})` : m.name)).join(', ');
  const whatsappText = [
    `🪂 *ÚLTIMA SESIÓN MANCOSQUAD*`,
    `${badge} · ${groups.length} ${groups.length === 1 ? 'partida' : 'partidas'} (${mapLine || 'Mapas'})`,
    headline,
    commentary,
    topKiller ? `🔥 Top sesión: ${topKiller.nickname} (${topKiller.kills}K · ${Math.round(topKiller.damageDealt)} dmg)` : '',
    wins > 0 ? `🐔 Victorias: ${wins}` : bestPlace < Infinity ? `📍 Mejor puesto: #${bestPlace}` : '',
    absentees.length ? `🪑 En la banca: ${absentNames}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    startedAt,
    endedAt,
    endedAtMs,
    matchCount: groups.length,
    maps,
    bestPlace: Number.isFinite(bestPlace) ? bestPlace : 0,
    wins,
    totalKills,
    totalDamage: Number(totalDamage.toFixed(1)),
    participants,
    absentees,
    largestSquad,
    splitSquads,
    togetherMatchCount,
    playedTogether: togetherMatchCount > 0,
    mode,
    badge,
    headline,
    commentary,
    topKiller,
    firstVictim,
    whatsappText,
  };
}

/**
 * Agrupa partidas recientes en sesiones (hueco máx. `sessionGapMinutes`) y devuelve la más reciente + historial.
 */
export function detectRecentSession(matchRows, roster = ROSTER, { sessionGapMinutes = 90 } = {}) {
  const groups = buildMatchGroups(matchRows);
  if (groups.length === 0) {
    return { hasMatches: false, latest: null, recentSessions: [] };
  }

  const gapMs = Math.max(15, Number(sessionGapMinutes) || 90) * 60000;
  const clusters = [];

  for (const g of groups) {
    const current = clusters[clusters.length - 1];
    if (!current) {
      clusters.push([g]);
      continue;
    }
    const lastMs = current[current.length - 1].createdAtMs;
    if (lastMs > 0 && g.createdAtMs > 0 && Math.abs(lastMs - g.createdAtMs) <= gapMs) {
      current.push(g);
    } else {
      clusters.push([g]);
    }
  }

  const recentSessions = clusters.slice(0, 6).map((cluster) => summarizeSession(cluster, roster));
  return {
    hasMatches: true,
    latest: recentSessions[0] || null,
    recentSessions,
  };
}

/**
 * Respaldo honesto cuando aún no hay filas en la pestaña "Partidas":
 * reporta únicamente quién sumó partidas en el periodo activo sin inventar escuadras ni mapas.
 */
export function detectSnapshotActivity(evolutionRows, roster = ROSTER, lastUpdated = '') {
  const rosterList = Array.isArray(roster) && roster.length > 0 ? roster : ROSTER;
  const evos = Array.isArray(evolutionRows) ? evolutionRows : [];
  const active = [];
  const inactive = [];

  for (const member of rosterList) {
    const evo = evos.find((e) => String(e?.gamertag || '').toLowerCase() === member.gamertag.toLowerCase());
    if (evo && evo.hasComparison && evo.deltaRounds > 0) {
      active.push({
        gamertag: member.gamertag,
        nickname: member.nickname,
        deltaRounds: evo.deltaRounds,
        deltaWins: evo.deltaWins,
        deltaRp: evo.deltaRp,
        deltaKills: evo.deltaKills,
      });
    } else {
      inactive.push({ gamertag: member.gamertag, nickname: member.nickname });
    }
  }

  active.sort((a, b) => b.deltaRounds - a.deltaRounds || b.deltaRp - a.deltaRp);
  const inactiveNames = joinNames(inactive);
  const activeNames = joinNames(active);

  let badge = 'Actividad del periodo';
  let headline = 'Sin partidas nuevas registradas en el periodo seleccionado.';
  let commentary = 'En cuanto caigan partidas nuevas aparecerán aquí los activos y la carrilla para los ausentes.';

  if (active.length === 7) {
    badge = 'Todos activos (7/7)';
    headline = '¡Milagro en el lobby! Los 7 mancos sumaron partidas en este periodo.';
    commentary = 'Activa el historial de partidas en la hoja para confirmar exactamente quiénes cayeron juntos.';
  } else if (active.length >= 4) {
    badge = `${active.length}/7 jugaron`;
    headline = `${activeNames} sí se conectaron a meterle balas en el periodo.`;
    commentary =
      inactive.length === 1
        ? `${inactiveNames} se hizo pato y ni calentó el control.`
        : inactive.length > 1
          ? `${inactiveNames} se hicieron pato y ni calentaron el control.`
          : 'Escuadra completa activa.';
  } else if (active.length >= 2) {
    badge = `Solo ${active.length}/7 activos`;
    headline = `${activeNames} sostuvieron el orgullo del clan en este periodo.`;
    commentary =
      inactive.length === 1
        ? `${inactiveNames} aplicó la de culón.`
        : `Los otros ${inactive.length} (${inactiveNames}) aplicaron la de culones.`;
  } else if (active.length === 1) {
    badge = '1 llanero activo';
    headline = `${activeNames} cargó la cuenta solo mientras los demás brillaban por su ausencia.`;
    commentary = `Cero movimiento de ${inactiveNames}. ¿Ya desinstalaron el PUBG?`;
  }

  const whatsappText = [
    `📊 *ACTIVIDAD MANCOSQUAD*`,
    headline,
    commentary,
    active.length ? `🎮 Activos: ${active.map((p) => `${p.nickname} (+${p.deltaRounds})`).join(', ')}` : '',
    inactive.length ? `🪑 En la banca: ${inactiveNames}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    hasMatches: false,
    hasActivity: active.length > 0,
    badge,
    headline,
    commentary,
    active,
    inactive,
    lastUpdated,
    whatsappText,
  };
}

/**
 * Victorias únicas del escuadrón (evita contar x4 una misma partida ganada juntos).
 */
export function computeUniqueSquadWins(matchRows) {
  const groups = buildMatchGroups(matchRows);
  const winKeys = [];
  let squadWins = 0;
  let soloClanWins = 0;

  for (const g of groups) {
    for (const sq of g.squads) {
      if (!sq.isWin) continue;
      winKeys.push(`${g.matchId}|${sq.rosterId}`);
      if (sq.size >= 2) squadWins++;
      else soloClanWins++;
    }
  }

  return {
    total: winKeys.length,
    squadWins,
    soloClanWins,
    winKeys,
  };
}

export function computeMapStats(matchRows) {
  const groups = buildMatchGroups(matchRows);
  const byMap = new Map();

  for (const g of groups) {
    let entry = byMap.get(g.mapName);
    if (!entry) {
      entry = {
        mapName: g.mapName,
        matches: 0,
        wins: 0,
        placeSum: 0,
        placeCount: 0,
        totalKills: 0,
        damageSum: 0,
        playerRows: 0,
        earlyDeaths: 0,
      };
      byMap.set(g.mapName, entry);
    }

    entry.matches++;
    if (g.squads.some((sq) => sq.isWin)) entry.wins++;
    const places = g.squads.map((sq) => sq.winPlace).filter((p) => p > 0);
    if (places.length > 0) {
      entry.placeSum += Math.min(...places);
      entry.placeCount++;
    }
    for (const m of g.allMembers) {
      entry.totalKills += m.kills;
      entry.damageSum += m.damageDealt;
      entry.playerRows++;
      if (m.timeSurvived > 0 && m.timeSurvived < 180 && m.kills === 0) {
        entry.earlyDeaths++;
      }
    }
  }

  return [...byMap.values()]
    .map((m) => ({
      mapName: m.mapName,
      matches: m.matches,
      wins: m.wins,
      winPct: m.matches > 0 ? Number(((m.wins / m.matches) * 100).toFixed(1)) : 0,
      avgPlace: m.placeCount > 0 ? Number((m.placeSum / m.placeCount).toFixed(1)) : 0,
      totalKills: m.totalKills,
      avgDamage: m.playerRows > 0 ? Number((m.damageSum / m.playerRows).toFixed(1)) : 0,
      earlyDeaths: m.earlyDeaths,
    }))
    .sort((a, b) => b.matches - a.matches || b.winPct - a.winPct || a.avgPlace - b.avgPlace);
}

export function computeBestLineups(matchRows) {
  const groups = buildMatchGroups(matchRows);
  const comboMap = new Map();

  for (const g of groups) {
    for (const sq of g.squads) {
      if (sq.size < 2) continue;
      const members = sq.members
        .slice()
        .sort((a, b) => a.gamertag.toLowerCase().localeCompare(b.gamertag.toLowerCase()));
      const key = members.map((m) => m.gamertag.toLowerCase()).join('|');
      let entry = comboMap.get(key);
      if (!entry) {
        entry = {
          key,
          size: members.length,
          members: members.map((m) => ({ gamertag: m.gamertag, nickname: m.nickname })),
          nicknames: members.map((m) => m.nickname),
          matches: 0,
          wins: 0,
          top5: 0,
          placeSum: 0,
          placeCount: 0,
          killsSum: 0,
          damageSum: 0,
        };
        comboMap.set(key, entry);
      }

      entry.matches++;
      if (sq.isWin) entry.wins++;
      if (sq.winPlace > 0 && sq.winPlace <= 5) entry.top5++;
      if (sq.winPlace > 0) {
        entry.placeSum += sq.winPlace;
        entry.placeCount++;
      }
      entry.killsSum += sq.totalKills;
      entry.damageSum += sq.totalDamage;
    }
  }

  const allCombos = [...comboMap.values()]
    .map((c) => {
      const winPct = c.matches > 0 ? Number(((c.wins / c.matches) * 100).toFixed(1)) : 0;
      const top5Pct = c.matches > 0 ? Number(((c.top5 / c.matches) * 100).toFixed(1)) : 0;
      const avgPlace = c.placeCount > 0 ? Number((c.placeSum / c.placeCount).toFixed(1)) : 0;
      const avgSquadKills = c.matches > 0 ? Number((c.killsSum / c.matches).toFixed(1)) : 0;
      const avgSquadDamage = c.matches > 0 ? Number((c.damageSum / c.matches).toFixed(1)) : 0;
      const placeScore = avgPlace > 0 ? clamp(100 - (avgPlace - 1) * 4, 0, 100) : 0;
      const score = Math.round(winPct * 0.45 + top5Pct * 0.25 + placeScore * 0.3);
      return {
        key: c.key,
        size: c.size,
        members: c.members,
        nicknames: c.nicknames,
        matches: c.matches,
        wins: c.wins,
        winPct,
        top5Pct,
        avgPlace,
        avgSquadKills,
        avgSquadDamage,
        score,
      };
    })
    .sort((a, b) => b.winPct - a.winPct || a.avgPlace - b.avgPlace || b.matches - a.matches);

  const squads4 = allCombos.filter((c) => c.size === 4);
  return {
    squads4,
    allCombos,
    bestSquad4: squads4[0] || null,
    bestOverall: allCombos[0] || null,
  };
}

export function computePlayerAimStats(matchRows) {
  const rows = normalizeMatchRows(matchRows);
  const byTag = new Map();

  for (const r of rows) {
    const k = r.gamertag.toLowerCase();
    let e = byTag.get(k);
    if (!e) {
      e = {
        gamertag: r.gamertag,
        nickname: r.nickname,
        matches: 0,
        kills: 0,
        headshotKills: 0,
        dbnos: 0,
        longestKill: 0,
        survivedSum: 0,
        earlyDeaths: 0,
      };
      byTag.set(k, e);
    }
    e.matches++;
    e.kills += r.kills;
    e.headshotKills += r.headshotKills;
    e.dbnos += r.dbnos;
    if (r.longestKill > e.longestKill) e.longestKill = r.longestKill;
    e.survivedSum += r.timeSurvived;
    if (r.timeSurvived > 0 && r.timeSurvived < 180 && r.kills === 0) e.earlyDeaths++;
  }

  const out = new Map();
  for (const [k, e] of byTag.entries()) {
    const headshotPct = e.kills > 0 ? Number(((e.headshotKills / e.kills) * 100).toFixed(1)) : 0;
    const dbnosPerMatch = e.matches > 0 ? Number((e.dbnos / e.matches).toFixed(2)) : 0;
    const avgSurvivedSec = e.matches > 0 ? Math.round(e.survivedSum / e.matches) : 0;
    const hsFactor = Math.min(1, headshotPct / 45);
    const dbnoFactor = Math.min(1, dbnosPerMatch / 1.8);
    const rangeFactor = Math.min(1, e.longestKill / 220);
    const aimScore =
      e.matches > 0 ? clamp(Math.round(30 + 69 * (0.5 * hsFactor + 0.3 * dbnoFactor + 0.2 * rangeFactor)), 30, 99) : 0;

    out.set(k, {
      gamertag: e.gamertag,
      nickname: e.nickname,
      matches: e.matches,
      kills: e.kills,
      headshotKills: e.headshotKills,
      headshotPct,
      dbnos: e.dbnos,
      dbnosPerMatch,
      longestKill: Number(e.longestKill.toFixed(1)),
      avgSurvivedSec,
      earlyDeaths: e.earlyDeaths,
      aimScore,
    });
  }

  return out;
}

export function computeMatchHighlights(matchRows) {
  const rows = normalizeMatchRows(matchRows);
  const groups = buildMatchGroups(rows);
  const uniqueWins = computeUniqueSquadWins(rows);
  const aimMap = computePlayerAimStats(rows);

  if (rows.length === 0) {
    return {
      totalMatches: 0,
      uniqueWins,
      parachutist: null,
      longestKill: null,
      bestMatch: null,
    };
  }

  // Tiro más largo
  const longestRow = rows
    .filter((r) => r.longestKill > 0)
    .sort((a, b) => b.longestKill - a.longestKill || b.kills - a.kills)[0];
  const longestKill = longestRow
    ? {
        gamertag: longestRow.gamertag,
        nickname: longestRow.nickname,
        distance: longestRow.longestKill,
        mapName: longestRow.mapName,
        createdAt: longestRow.createdAt,
        matchId: longestRow.matchId,
      }
    : null;

  // Mejor partida individual
  const scoredRows = rows
    .map((r) => ({
      row: r,
      score: Math.round(
        r.kills * 12 + r.assists * 4 + r.damageDealt * 0.08 + (r.winPlace === 1 ? 25 : r.winPlace > 0 && r.winPlace <= 5 ? 10 : 0)
      ),
    }))
    .sort((a, b) => b.score - a.score || b.row.kills - a.row.kills);
  const bestRow = scoredRows[0]?.row;
  const bestMatch = bestRow
    ? {
        gamertag: bestRow.gamertag,
        nickname: bestRow.nickname,
        mapName: bestRow.mapName,
        winPlace: bestRow.winPlace,
        kills: bestRow.kills,
        assists: bestRow.assists,
        damageDealt: bestRow.damageDealt,
        createdAt: bestRow.createdAt,
        score: scoredRows[0].score,
      }
    : null;

  // Paracaidista profesional: más muertes tempranas (<180 s y 0 kills) o menor supervivencia media
  const earlyByPlayer = [...aimMap.values()].filter((p) => p.earlyDeaths > 0);
  let parachutist = null;
  if (earlyByPlayer.length > 0) {
    const winner = earlyByPlayer.sort((a, b) => b.earlyDeaths - a.earlyDeaths || a.avgSurvivedSec - b.avgSurvivedSec)[0];
    const worstDrop = rows
      .filter((r) => r.gamertag.toLowerCase() === winner.gamertag.toLowerCase() && r.timeSurvived > 0 && r.timeSurvived < 180 && r.kills === 0)
      .sort((a, b) => a.timeSurvived - b.timeSurvived)[0];
    parachutist = {
      gamertag: winner.gamertag,
      nickname: winner.nickname,
      earlyDeaths: winner.earlyDeaths,
      avgSurvivedSec: winner.avgSurvivedSec,
      worstDrop: worstDrop
        ? { mapName: worstDrop.mapName, timeSurvived: worstDrop.timeSurvived, createdAt: worstDrop.createdAt }
        : null,
      reason: `${winner.earlyDeaths} ${winner.earlyDeaths === 1 ? 'caída' : 'caídas'} < 3 min con 0 kills`,
    };
  } else {
    const eligible = [...aimMap.values()].filter((p) => p.matches >= 2 && p.avgSurvivedSec > 0);
    if (eligible.length > 0) {
      const winner = eligible.sort((a, b) => a.avgSurvivedSec - b.avgSurvivedSec)[0];
      const worstDrop = rows
        .filter((r) => r.gamertag.toLowerCase() === winner.gamertag.toLowerCase() && r.timeSurvived > 0)
        .sort((a, b) => a.timeSurvived - b.timeSurvived)[0];
      parachutist = {
        gamertag: winner.gamertag,
        nickname: winner.nickname,
        earlyDeaths: 0,
        avgSurvivedSec: winner.avgSurvivedSec,
        worstDrop: worstDrop
          ? { mapName: worstDrop.mapName, timeSurvived: worstDrop.timeSurvived, createdAt: worstDrop.createdAt }
          : null,
        reason: `Supervivencia media más corta (${Math.round(winner.avgSurvivedSec / 60)} min)`,
      };
    }
  }

  return {
    totalMatches: groups.length,
    uniqueWins,
    parachutist,
    longestKill,
    bestMatch,
  };
}
