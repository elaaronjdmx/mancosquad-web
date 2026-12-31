/**
 * PUBG Xbox Clan Ranked Stats - Google Apps Script (MANCOSQUAD)
 *
 * Automatiza dos pestañas en Google Sheets:
 *   1. "Resumen Actual"     -> Tabla al día (cada hora en Opción 2, o manual).
 *   2. "Historial Semanal"  -> Agrega una foto con fecha diario a las 4:00 AM
 *                              (solo si cambió la fecha y hubo partidas o RP nuevos).
 *
 * Y expone un endpoint JSON público de SOLO LECTURA mediante doGet(e) para la web del clan,
 * SIN exponer la PUBG_API_KEY ni las Propiedades del Script.
 *
 * Instalación / actualización rápida:
 *   1. En tu Google Sheet ve a: Extensiones > Apps Script.
 *   2. Reemplaza el contenido con todo este archivo y guarda (Ctrl+S).
 *   3. Para publicar el endpoint JSON:
 *        a) Haz clic en "Implementar" > "Nueva implementación".
 *        b) Tipo: "Aplicación web".
 *        c) Ejecutar como: "Yo" (tu cuenta).
 *        d) Quién tiene acceso: "Cualquier persona".
 *        e) Copia la URL que termina en /exec y pégala en la web (js/config.js o botón "Conectar Google Sheet").
 *   4. Nota: si actualizas este script después, usa "Implementar" > "Gestionar implementaciones" > editar > "Nueva versión".
 */

const PUBG_CONFIG = {
  SPREADSHEET_ID: '1AJQRzYs8SmO7CNsCCc8DQOHzAws4eGIbIl8g8s7LTxU',
  SHARD: 'xbox',
  MODE: 'squad',
  FALLBACK_MODE: 'squad-tpp',
  SUMMARY_SHEET: 'Resumen Actual',
  HISTORY_SHEET: 'Historial Semanal',
  MATCHES_SHEET: 'Partidas',
  TRIGGER_HANDLER: 'actualizarEstadisticasClan',
  SUMMARY_TRIGGER_HANDLER: 'actualizarSoloResumen',
  DAILY_HOUR: 4, // 4:00 AM diario (zona horaria de la hoja de cálculo)
  SUMMARY_INTERVAL_HOURS: 1, // Opción 2: refresco frecuente de "Resumen Actual"
  MONDAY_HOUR: 8, // 8:00 AM semanal (respaldo)
  MAX_MATCH_SCAN_PER_PLAYER: 15,
  MAX_NEW_MATCHES_PER_RUN: 12,
  MAX_NEW_MATCHES_MANUAL: 6,
  MAX_MATCH_ROWS_IN_API: 400,
  PLAYERS: [
    'Carlosgtzmx',
    'MickMars01',
    'JosoJaguar96',
    'Nady3',
    'aaronjdmx',
    'HECTORPE50',
    'BubuSavage24',
  ],
};

/**
 * Crea el menú personalizado "PUBG Clan" al abrir el Google Sheet.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PUBG Clan')
    .addItem('1. Configurar API Key', 'configurarApiKey')
    .addSeparator()
    .addItem('2. Actualizar ahora (Resumen + Historial)', 'actualizarEstadisticasClan')
    .addItem('Actualizar solo Resumen Actual', 'actualizarSoloResumen')
    .addItem('Actualizar partidas recientes (Fase 2)', 'actualizarPartidasRecientes')
    .addSeparator()
    .addItem('3. Activar Opción 2 (Resumen c/1h + Historial 4 AM)', 'instalarTriggersOpcion2')
    .addItem('Activar solo diario (4:00 AM)', 'instalarTriggerDiario')
    .addItem('Activar automático semanal (lunes 8:00 AM)', 'instalarTriggerLunes')
    .addItem('Desactivar automáticos', 'eliminarTriggersAutomaticos')
    .addToUi();
}

function safeUiAlert_(message) {
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (err) {
    Logger.log(message);
  }
}

/**
 * Guarda la API Key de forma privada en las Propiedades del Script
 * (no queda expuesta en ninguna celda de la hoja ni en doGet).
 */
function configurarApiKey() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt(
    'Configurar PUBG API Key',
    'Pega tu API Key personal de developer.pubg.com (Bearer token):',
    ui.ButtonSet.OK_CANCEL
  );

  if (response.getSelectedButton() !== ui.Button.OK) {
    return;
  }

  const apiKey = response.getResponseText().trim();
  if (!apiKey) {
    ui.alert('No se ingresó ninguna API Key.');
    return;
  }

  PropertiesService.getScriptProperties().setProperty('PUBG_API_KEY', apiKey);
  ui.alert('¡API Key guardada correctamente en Propiedades del Script!');
}

/**
 * Opción 2: instala DOS activadores automáticos:
 *   1. "Resumen Actual" cada hora (sin tocar el historial).
 *   2. "Resumen Actual" + "Historial Semanal" todos los días a las 4:00 AM
 *      (solo agrega corte si cambió la fecha y hubo partidas o RP nuevos).
 */
function instalarTriggersOpcion2() {
  eliminarTriggersAutomaticos_(false);

  ScriptApp.newTrigger(PUBG_CONFIG.TRIGGER_HANDLER)
    .timeBased()
    .everyDays(1)
    .atHour(PUBG_CONFIG.DAILY_HOUR)
    .create();

  ScriptApp.newTrigger(PUBG_CONFIG.SUMMARY_TRIGGER_HANDLER)
    .timeBased()
    .everyHours(PUBG_CONFIG.SUMMARY_INTERVAL_HOURS)
    .create();

  safeUiAlert_(
    `¡Opción 2 activada!\n\n` +
      `• Resumen Actual: se actualizará cada ${PUBG_CONFIG.SUMMARY_INTERVAL_HOURS} horas.\n` +
      `• Historial Semanal: corte diario alrededor de las ${PUBG_CONFIG.DAILY_HOUR}:00 AM (hora de tu hoja).\n\n` +
      `Solo agregará filas al historial si hubo al menos 1 partida nueva o cambio de RP.`
  );
}

/**
 * Instala un activador nativo de Google Apps Script para correr todos los días a las 4:00 AM.
 */
function instalarTriggerDiario() {
  eliminarTriggersAutomaticos_(false);

  ScriptApp.newTrigger(PUBG_CONFIG.TRIGGER_HANDLER)
    .timeBased()
    .everyDays(1)
    .atHour(PUBG_CONFIG.DAILY_HOUR)
    .create();

  safeUiAlert_(
    `¡Automatización diaria activada!\n\nSe ejecutará automáticamente todos los días alrededor de las ${PUBG_CONFIG.DAILY_HOUR}:00 AM (hora de tu hoja de cálculo).\n\nSolo agregará filas al historial si hubo al menos 1 partida nueva o cambio de RP.`
  );
}

/**
 * Instala un activador nativo de Google Apps Script para correr todos los lunes.
 */
function instalarTriggerLunes() {
  eliminarTriggersAutomaticos_(false);

  ScriptApp.newTrigger(PUBG_CONFIG.TRIGGER_HANDLER)
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(PUBG_CONFIG.MONDAY_HOUR)
    .create();

  safeUiAlert_(
    `¡Automatización activada!\n\nSe ejecutará automáticamente todos los lunes alrededor de las ${PUBG_CONFIG.MONDAY_HOUR}:00 AM (hora de tu hoja de cálculo).`
  );
}

/**
 * Elimina triggers automáticos previos (resumen frecuente, diario o semanal).
 */
function eliminarTriggersAutomaticos() {
  eliminarTriggersAutomaticos_(true);
}

/**
 * Alias de compatibilidad hacia atrás.
 */
function eliminarTriggersSemanales() {
  eliminarTriggersAutomaticos();
}

function eliminarTriggersAutomaticos_(showAlert) {
  const managedHandlers = [
    PUBG_CONFIG.TRIGGER_HANDLER,
    PUBG_CONFIG.SUMMARY_TRIGGER_HANDLER,
  ];
  const triggers = ScriptApp.getProjectTriggers();
  let removed = 0;
  triggers.forEach((trigger) => {
    if (managedHandlers.indexOf(trigger.getHandlerFunction()) !== -1) {
      ScriptApp.deleteTrigger(trigger);
      removed++;
    }
  });
  if (showAlert) {
    safeUiAlert_(
      removed > 0
        ? `Se eliminaron ${removed} activador(es) automático(s).`
        : 'No había activadores automáticos activos.'
    );
  }
}

/**
 * Función principal (usada por el menú y por el trigger de cada lunes).
 * Actualiza "Resumen Actual" y agrega una foto con fecha en "Historial Semanal".
 */
function actualizarEstadisticasClan() {
  ejecutarActualizacion_(true);
}

/**
 * Actualiza únicamente la pestaña "Resumen Actual" sin agregar filas al historial.
 */
function actualizarSoloResumen() {
  ejecutarActualizacion_(false);
}

/**
 * Sincroniza únicamente la pestaña "Partidas" (Fase 2: quién jugó junto, mapas, AIM, Paracaidista).
 */
function actualizarPartidasRecientes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    safeUiAlert_('Ya hay otra actualización en curso. Intenta de nuevo en un momento.');
    return;
  }
  try {
    const apiKey = PropertiesService.getScriptProperties().getProperty('PUBG_API_KEY');
    if (!apiKey) {
      throw new Error('Falta PUBG_API_KEY. Ve al menú "PUBG Clan > 1. Configurar API Key" primero.');
    }
    const ss = getTargetSpreadsheet_();
    const batch = fetchPlayersBatchWithMatches_(apiKey, PUBG_CONFIG.PLAYERS);
    const result = syncMatchesSheet_(ss, apiKey, batch, PUBG_CONFIG.MAX_NEW_MATCHES_PER_RUN);
    SpreadsheetApp.flush();
    safeUiAlert_(
      `Partidas sincronizadas (Fase 2)\n\n` +
        `• Partidas nuevas consultadas: ${result.fetched}\n` +
        `• Partidas oficiales guardadas: ${result.savedMatches}\n` +
        `• Filas agregadas: ${result.addedRows}\n` +
        `• Ya registradas (omitidas): ${result.skippedExisting}`
    );
  } finally {
    lock.releaseLock();
  }
}

// Actualización privada desde la Central. Las consultas públicas siguen en doGet.
function doPost(e) {
  const reply = data => buildJsonOutput_(data, '');
  try {
    if (!e.postData || e.postData.contents.length > 400) return reply({error:'auth'});
    const input = JSON.parse(e.postData.contents);
    if (input.action !== 'refresh' || !PUBG_CONFIG.PLAYERS.includes(input.id) ||
        typeof input.token !== 'string' || !/^[a-f0-9-]{72}$/i.test(input.token)) {
      return reply({error:'auth'});
    }
    const session = UrlFetchApp.fetch('https://script.google.com/macros/s/AKfycbymqH-782_SjqvJXcALgqgKXc25PwUBkfKneHe_p-3TVxJnbHnAc6_CCP5taDD-z02XDg/exec', {
      method:'post', contentType:'text/plain',
      payload:JSON.stringify({action:'sync', id:input.id, token:input.token})
    });
    const member = JSON.parse(session.getContentText());
    if (member.error || member.id !== input.id || !Array.isArray(member.people)) {
      return reply({error:'auth'});
    }
    return reply(ejecutarActualizacion_(false, true));
  } catch (_) {
    return reply({error:'unavailable'});
  }
}

function ejecutarActualizacion_(appendHistory, manual = false) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(manual ? 0 : 30000)) {
    if (manual) return {error:'busy'};
    throw new Error('Otra actualización está en curso.');
  }
  try {
    const props = PropertiesService.getScriptProperties();
    const previous = Number(props.getProperty('PUBG_LAST_ATTEMPT') || 0);
    const remaining = 300000 - (Date.now() - previous);
    if (manual && remaining > 0) return {error:'wait', seconds:Math.ceil(remaining/1000)};
    props.setProperty('PUBG_LAST_ATTEMPT', String(Date.now()));
    actualizarDatosPubg_(appendHistory, manual);
    SpreadsheetApp.flush();
    return {ok:true};
  } finally {
    lock.releaseLock();
  }
}

function actualizarDatosPubg_(appendHistory, manual = false) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('PUBG_API_KEY');
  if (!apiKey) {
    throw new Error(
      'Falta PUBG_API_KEY. Ve al menú "PUBG Clan > 1. Configurar API Key" primero.'
    );
  }

  const ss = getTargetSpreadsheet_();
  const tz = ss.getSpreadsheetTimeZone();
  const now = new Date();
  const timestampStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm');
  const dateStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd');

  // 1. Obtener accountIds + IDs de partidas recientes en 1 solo lote
  const playerBatch = fetchPlayersBatchWithMatches_(apiKey, PUBG_CONFIG.PLAYERS);
  const playerMap = playerBatch.accounts;

  // 2. Obtener temporada actual (isCurrentSeason === true)
  const seasonId = fetchCurrentSeason_(apiKey);

  // 3. Consultar estadísticas Ranked de cada jugador
  const rows = PUBG_CONFIG.PLAYERS.map((gamertag) => {
    const accountId = playerMap[gamertag] || playerMap[gamertag.toLowerCase()] || null;
    if (!accountId) {
      return {
        gamertag,
        rank: 'No encontrado',
        rp: 0,
        rounds: 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        wins: 0,
        avgDamage: 0,
        kda: 0,
      };
    }

    const rankedPayload = fetchPlayerRanked_(apiKey, accountId, seasonId);
    return parseRankedStats_(gamertag, rankedPayload);
  });

  if (rows.some(row => row.rank === 'No encontrado' || row.rank === 'Sin datos')) {
    throw new Error('PUBG devolvió datos incompletos. Se conserva el resumen anterior.');
  }
  // Ordenar el Resumen Actual por RP descendente (tabla de posiciones del clan)
  const summaryRows = rows.slice().sort((a, b) => b.rp - a.rp);

  writeSummarySheet_(ss, seasonId, timestampStr, summaryRows);

  if (appendHistory) {
    appendHistorySheet_(ss, dateStr, seasonId, rows);
  }

  // 4. Fase 2: cachear partidas nuevas en "Partidas" sin arriesgar Resumen ni Historial
  try {
    const maxNew = manual ? PUBG_CONFIG.MAX_NEW_MATCHES_MANUAL : PUBG_CONFIG.MAX_NEW_MATCHES_PER_RUN;
    syncMatchesSheet_(ss, apiKey, playerBatch, maxNew);
  } catch (err) {
    Logger.log(`syncMatchesSheet_ error: ${err && err.message ? err.message : err}`);
  }
}

function pubgGet_(apiKey, url) {
  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const response = UrlFetchApp.fetch(url, {
      method: 'get',
      muteHttpExceptions: true,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/vnd.api+json',
      },
    });

    const code = response.getResponseCode();
    if (code === 429 && attempt < maxRetries) {
      const headers = response.getAllHeaders();
      const resetHeader = headers['X-RateLimit-Reset'] || headers['x-ratelimit-reset'];
      let waitMs = 15000;
      if (resetHeader) {
        const deltaSec = Math.ceil(Number(resetHeader) - Date.now() / 1000) + 1;
        if (deltaSec >= 1 && deltaSec <= 120) {
          waitMs = deltaSec * 1000;
        }
      }
      Utilities.sleep(waitMs);
      continue;
    }

    if (code < 200 || code >= 300) {
      const snippet = response.getContentText().slice(0, 300);
      throw new Error(`PUBG API HTTP ${code} en ${url}: ${snippet}`);
    }

    return JSON.parse(response.getContentText());
  }

  throw new Error(`PUBG API excedió reintentos por rate limit en ${url}`);
}

function fetchPlayersBatchWithMatches_(apiKey, playerNames) {
  const encoded = playerNames.map((n) => encodeURIComponent(n)).join(',');
  const url = `https://api.pubg.com/shards/${PUBG_CONFIG.SHARD}/players?filter[playerNames]=${encoded}`;
  const json = pubgGet_(apiKey, url);

  const accounts = {};
  const recentMatchesByPlayer = {};
  const matchMeta = {};
  const scanLimit = PUBG_CONFIG.MAX_MATCH_SCAN_PER_PLAYER || 15;

  (json.data || []).forEach((item) => {
    const id = item.id;
    const name = item.attributes && item.attributes.name;
    if (id && name) {
      accounts[name] = id;
      accounts[name.toLowerCase()] = id;
    }
    const relMatches =
      item && item.relationships && item.relationships.matches && Array.isArray(item.relationships.matches.data)
        ? item.relationships.matches.data
        : [];
    const ids = relMatches
      .slice(0, scanLimit)
      .map((m) => String((m && m.id) || '').trim())
      .filter(Boolean);
    if (name) {
      recentMatchesByPlayer[name.toLowerCase()] = ids;
    }
    ids.forEach((matchId, idx) => {
      if (!matchMeta[matchId]) {
        matchMeta[matchId] = { matchId, count: 0, bestIndex: idx };
      }
      matchMeta[matchId].count += 1;
      if (idx < matchMeta[matchId].bestIndex) {
        matchMeta[matchId].bestIndex = idx;
      }
    });
  });

  // Priorizar partidas donde aparecieron >= 2 integrantes y luego las más recientes
  const candidateMatchIds = Object.keys(matchMeta)
    .map((id) => matchMeta[id])
    .sort((a, b) => {
      const aShared = a.count >= 2 ? 1 : 0;
      const bShared = b.count >= 2 ? 1 : 0;
      if (bShared !== aShared) return bShared - aShared;
      if (b.count !== a.count) return b.count - a.count;
      return a.bestIndex - b.bestIndex;
    })
    .map((x) => x.matchId);

  return {
    accounts,
    recentMatchesByPlayer,
    candidateMatchIds,
  };
}

function fetchPlayersBatch_(apiKey, playerNames) {
  return fetchPlayersBatchWithMatches_(apiKey, playerNames).accounts;
}

const MAP_CODE_TO_NAME_ = {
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

function mapCodeToName_(code) {
  const raw = String(code || '').trim();
  if (!raw) return 'Desconocido';
  return MAP_CODE_TO_NAME_[raw] || raw.replace(/_Main$/i, '').replace(/_/g, ' ');
}

function fetchMatchDetail_(apiKey, matchId) {
  const url = `https://api.pubg.com/shards/${PUBG_CONFIG.SHARD}/matches/${encodeURIComponent(matchId)}`;
  return pubgGet_(apiKey, url);
}

function parseMatchForClan_(matchPayload, clanPlayers, accountMap) {
  const data = matchPayload && matchPayload.data;
  const attrs = (data && data.attributes) || {};
  const matchId = String((data && data.id) || '').trim();
  if (!matchId) return [];

  const matchType = String(attrs.matchType || 'official').trim().toLowerCase();
  const gameMode = String(attrs.gameMode || '').trim().toLowerCase();
  const rejectedTypes = ['arcade', 'training', 'custom', 'event', 'airoyale', 'tdm'];
  if (rejectedTypes.indexOf(matchType) !== -1) return [];
  if (matchType !== 'competitive' && gameMode.indexOf('squad') !== 0) return [];

  const createdAt = String(attrs.createdAt || '').trim();
  const mapName = mapCodeToName_(attrs.mapName);
  const included = Array.isArray(matchPayload.included) ? matchPayload.included : [];

  const rosterByParticipantId = {};
  included.forEach((obj) => {
    if (!obj || obj.type !== 'roster') return;
    const rosterId = String(obj.id || '').trim();
    const rStats = (obj.attributes && obj.attributes.stats) || {};
    const rank = Math.round(Number(rStats.rank || 0));
    const parts =
      obj.relationships && obj.relationships.participants && Array.isArray(obj.relationships.participants.data)
        ? obj.relationships.participants.data
        : [];
    parts.forEach((p) => {
      if (p && p.id) {
        rosterByParticipantId[p.id] = { rosterId, rank };
      }
    });
  });

  const canonicalByTag = {};
  const canonicalByAccount = {};
  (clanPlayers || []).forEach((tag) => {
    const clean = String(tag || '').trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    canonicalByTag[lower] = clean;
    const accId = accountMap && (accountMap[clean] || accountMap[lower]);
    if (accId) {
      canonicalByAccount[accId] = clean;
    }
  });

  const rows = [];
  included.forEach((obj) => {
    if (!obj || obj.type !== 'participant') return;
    const stats = (obj.attributes && obj.attributes.stats) || {};
    const pName = String(stats.name || '').trim();
    const pAccount = String(stats.playerId || '').trim();
    const canonical =
      (pAccount && canonicalByAccount[pAccount]) || (pName && canonicalByTag[pName.toLowerCase()]) || '';
    if (!canonical) return;

    const rInfo = rosterByParticipantId[obj.id] || { rosterId: '', rank: 0 };
    const winPlace = Math.round(Number(stats.winPlace || rInfo.rank || 0));
    const deathType = String(stats.deathType || '').trim().toLowerCase();
    const deaths = deathType === 'alive' || winPlace === 1 ? 0 : 1;

    rows.push({
      matchId,
      createdAt,
      mapName,
      gameMode: gameMode || 'squad',
      matchType: matchType || 'official',
      rosterId: rInfo.rosterId,
      gamertag: canonical,
      winPlace,
      kills: Math.round(Number(stats.kills || 0)),
      assists: Math.round(Number(stats.assists || 0)),
      deaths,
      damageDealt: Number(Number(stats.damageDealt || 0).toFixed(1)),
      headshotKills: Math.round(Number(stats.headshotKills || 0)),
      dbnos: Math.round(Number(stats.DBNOs || 0)),
      longestKill: Number(Number(stats.longestKill || 0).toFixed(1)),
      timeSurvived: Math.round(Number(stats.timeSurvived || 0)),
    });
  });

  return rows;
}

function syncMatchesSheet_(ss, apiKey, playerBatch, maxNew) {
  const sheetName = PUBG_CONFIG.MATCHES_SHEET || 'Partidas';
  const headers = [
    'Match ID',
    'Fecha UTC',
    'Mapa',
    'Modo',
    'Tipo',
    'Roster ID',
    'Gamertag',
    'Posición',
    'Kills',
    'Assists',
    'Deaths',
    'Daño',
    'Headshots',
    'DBNOs',
    'Tiro más largo (m)',
    'Tiempo vivo (s)',
  ];

  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setFontWeight('bold').setBackground('#1F2937').setFontColor('#FFFFFF').setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
  }

  const existingIds = {};
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const idValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    idValues.forEach((r) => {
      const id = String((r && r[0]) || '').trim();
      if (id) existingIds[id] = true;
    });
  }

  const candidates = (playerBatch && Array.isArray(playerBatch.candidateMatchIds))
    ? playerBatch.candidateMatchIds
    : [];
  let skippedExisting = 0;
  const toFetch = [];
  for (let i = 0; i < candidates.length; i++) {
    const id = candidates[i];
    if (existingIds[id]) {
      skippedExisting++;
      continue;
    }
    toFetch.push(id);
    if (toFetch.length >= (maxNew || PUBG_CONFIG.MAX_NEW_MATCHES_PER_RUN || 12)) {
      break;
    }
  }

  const newRows = [];
  let fetched = 0;
  let savedMatches = 0;
  for (let j = 0; j < toFetch.length; j++) {
    const matchId = toFetch[j];
    try {
      const detail = fetchMatchDetail_(apiKey, matchId);
      fetched++;
      const parsed = parseMatchForClan_(detail, PUBG_CONFIG.PLAYERS, playerBatch.accounts);
      if (parsed.length > 0) {
        savedMatches++;
        parsed.forEach((r) => {
          newRows.push([
            r.matchId,
            r.createdAt,
            r.mapName,
            r.gameMode,
            r.matchType,
            r.rosterId,
            r.gamertag,
            r.winPlace,
            r.kills,
            r.assists,
            r.deaths,
            r.damageDealt,
            r.headshotKills,
            r.dbnos,
            r.longestKill,
            r.timeSurvived,
          ]);
        });
      }
    } catch (err) {
      Logger.log(`Error al consultar partida ${matchId}: ${err && err.message ? err.message : err}`);
    }
  }

  if (newRows.length > 0) {
    const startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, newRows.length, headers.length).setValues(newRows);
    sheet.getRange(startRow, 8, newRows.length, 4).setNumberFormat('#,##0');
    sheet.getRange(startRow, 12, newRows.length, 1).setNumberFormat('#,##0.0');
    sheet.getRange(startRow, 13, newRows.length, 2).setNumberFormat('#,##0');
    sheet.getRange(startRow, 15, newRows.length, 1).setNumberFormat('#,##0.0');
    sheet.getRange(startRow, 16, newRows.length, 1).setNumberFormat('#,##0');
    sheet.autoResizeColumns(1, headers.length);
  }

  return {
    fetched,
    savedMatches,
    addedRows: newRows.length,
    skippedExisting,
  };
}

function readMatchesSheet_(ss, tz) {
  const sheet = ss.getSheetByName(PUBG_CONFIG.MATCHES_SHEET || 'Partidas');
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) return [];

  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const matchId = String((row && row[0]) || '').trim();
    const gamertag = String((row && row[6]) || '').trim();
    if (!matchId || !gamertag) continue;

    const rawDate = row[1];
    const createdAt =
      rawDate instanceof Date && !isNaN(rawDate.getTime())
        ? rawDate.toISOString()
        : String(rawDate || '').trim();

    rows.push({
      matchId,
      createdAt,
      mapName: String(row[2] || 'Desconocido').trim() || 'Desconocido',
      gameMode: String(row[3] || 'squad').trim() || 'squad',
      matchType: String(row[4] || 'official').trim() || 'official',
      rosterId: String(row[5] || '').trim(),
      gamertag,
      winPlace: Math.round(parseSheetNumber_(row[7])),
      kills: Math.round(parseSheetNumber_(row[8])),
      assists: Math.round(parseSheetNumber_(row[9])),
      deaths: Math.round(parseSheetNumber_(row[10])),
      damageDealt: Number(parseSheetNumber_(row[11]).toFixed(1)),
      headshotKills: Math.round(parseSheetNumber_(row[12])),
      dbnos: Math.round(parseSheetNumber_(row[13])),
      longestKill: Number(parseSheetNumber_(row[14]).toFixed(1)),
      timeSurvived: Math.round(parseSheetNumber_(row[15])),
    });
  }

  rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const limit = PUBG_CONFIG.MAX_MATCH_ROWS_IN_API || 400;
  return rows.slice(0, limit);
}

function fetchCurrentSeason_(apiKey) {
  const url = `https://api.pubg.com/shards/${PUBG_CONFIG.SHARD}/seasons`;
  const json = pubgGet_(apiKey, url);
  const current = (json.data || []).find(
    (season) => season.attributes && season.attributes.isCurrentSeason === true
  );
  if (!current) {
    throw new Error(`No se encontró temporada con isCurrentSeason=true en shard ${PUBG_CONFIG.SHARD}.`);
  }
  return current.id;
}

function fetchPlayerRanked_(apiKey, accountId, seasonId) {
  const url = `https://api.pubg.com/shards/${PUBG_CONFIG.SHARD}/players/${encodeURIComponent(accountId)}/seasons/${encodeURIComponent(seasonId)}/ranked`;
  return pubgGet_(apiKey, url);
}

function parseRankedStats_(gamertag, payload) {
  const modes =
    (payload &&
      payload.data &&
      payload.data.attributes &&
      payload.data.attributes.rankedGameModeStats) ||
    {};

  const stats = modes[PUBG_CONFIG.MODE] || modes[PUBG_CONFIG.FALLBACK_MODE] || null;
  if (!stats || Object.keys(stats).length === 0) {
    return {
      gamertag,
      rank: 'Sin datos',
      rp: 0,
      rounds: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      wins: 0,
      avgDamage: 0,
      kda: 0,
    };
  }

  const tierObj = stats.currentTier || {};
  const tier = (tierObj.tier || '').trim();
  const subTier = (tierObj.subTier || '').trim();
  const rankLabel = !tier || tier.toLowerCase() === 'unranked'
    ? 'Unranked'
    : subTier
      ? `${tier} ${subTier}`
      : tier;

  const rp = Number(stats.currentRankPoint || 0);
  const rounds = Number(stats.roundsPlayed || 0);
  const kills = Number(stats.kills || 0);
  const deaths = Number(stats.deaths || 0);
  const assists = Number(stats.assists || 0);
  const wins = Number(stats.wins || 0);
  const totalDamage = Number(stats.damageDealt || 0);
  const avgDamage = rounds > 0 ? totalDamage / rounds : 0;

  // Fórmula oficial del clan: (Kills + Assists) / Deaths (IFERROR(..., 0)).
  // Nota: La API de PUBG para consola suele devolver stats.kda === 0.
  const kda = deaths > 0 ? (kills + assists) / deaths : 0;

  return {
    gamertag,
    rank: rankLabel,
    rp,
    rounds,
    kills,
    deaths,
    assists,
    wins,
    avgDamage,
    kda,
  };
}

function writeSummarySheet_(ss, seasonId, timestampStr, rows) {
  let sheet = ss.getSheetByName(PUBG_CONFIG.SUMMARY_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(PUBG_CONFIG.SUMMARY_SHEET);
  }
  // Mantener visible el último resumen mientras se escribe el nuevo.

  // Encabezado informativo
  sheet.getRange('A1').setValue(`PUBG Xbox Ranked Clan - Temporada: ${seasonId}`);
  sheet.getRange('A1:J1').merge().setFontWeight('bold').setFontSize(13).setBackground('#111827').setFontColor('#FFFFFF');

  sheet.getRange('A2').setValue(`Última actualización: ${timestampStr} | Modo: Squad TPP`);
  sheet.getRange('A2:J2').merge().setFontStyle('italic').setFontSize(10).setBackground('#F3F4F6').setFontColor('#374151');

  const headers = [
    'Gamertag',
    'Rango actual',
    'RP',
    'Partidas',
    'Kills',
    'Deaths',
    'Assists',
    'Wins',
    'Daño promedio',
    'KDA',
  ];

  const headerRange = sheet.getRange(4, 1, 1, headers.length);
  headerRange.setValues([headers]);
  headerRange.setFontWeight('bold').setBackground('#1F2937').setFontColor('#FFFFFF').setHorizontalAlignment('center');

  const values = rows.map((r) => [
    r.gamertag,
    r.rank,
    r.rp,
    r.rounds,
    r.kills,
    r.deaths,
    r.assists,
    r.wins,
    r.avgDamage,
    r.kda,
  ]);

  if (values.length > 0) {
    const dataRange = sheet.getRange(5, 1, values.length, headers.length);
    dataRange.setValues(values);

    // Formatos numéricos
    sheet.getRange(5, 3, values.length, 6).setNumberFormat('#,##0');
    sheet.getRange(5, 9, values.length, 1).setNumberFormat('#,##0.0');
    sheet.getRange(5, 10, values.length, 1).setNumberFormat('0.00');

    // Sombreo alternado para legibilidad
    for (let i = 0; i < values.length; i++) {
      if (i % 2 === 1) {
        sheet.getRange(5 + i, 1, 1, headers.length).setBackground('#F9FAFB');
      }
    }
  }

  sheet.setFrozenRows(4);
  sheet.autoResizeColumns(1, headers.length);
}

function shouldAppendHistory_(sheet, tz, dateStr, rows) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return true;
  }

  const allValues = sheet.getDataRange().getValues();
  if (!allValues || allValues.length <= 1) {
    return true;
  }

  // Encontrar la última fecha registrada en el historial
  let latestDate = '';
  for (let i = 1; i < allValues.length; i++) {
    const d = formatSheetDate_(allValues[i] && allValues[i][0], tz);
    if (d && d > latestDate) {
      latestDate = d;
    }
  }

  // Nunca duplicar el mismo día
  if (latestDate === dateStr) {
    Logger.log(`Ya existe corte para ${dateStr}; se omite duplicado en historial.`);
    return false;
  }

  if (!latestDate) {
    return true;
  }

  // Mapear RP y Partidas del último corte por gamertag
  const prevByPlayer = {};
  for (let i = 1; i < allValues.length; i++) {
    const row = allValues[i];
    const d = formatSheetDate_(row && row[0], tz);
    if (d !== latestDate) continue;
    const tag = String((row && row[2]) || '').trim().toLowerCase();
    if (!tag) continue;
    prevByPlayer[tag] = {
      rp: Math.round(parseSheetNumber_(row[4])),
      rounds: Math.round(parseSheetNumber_(row[5])),
    };
  }

  // Solo agregar filas nuevas si al menos un jugador jugó partidas nuevas o cambió RP
  const hasChanges = rows.some((r) => {
    const prev = prevByPlayer[String(r.gamertag || '').trim().toLowerCase()];
    if (!prev) return true;
    return Math.round(r.rounds) !== prev.rounds || Math.round(r.rp) !== prev.rp;
  });

  if (!hasChanges) {
    Logger.log('Sin partidas nuevas desde el último corte; se actualizó Resumen Actual sin agregar filas idénticas al historial.');
  }

  return hasChanges;
}

function appendHistorySheet_(ss, dateStr, seasonId, rows) {
  let sheet = ss.getSheetByName(PUBG_CONFIG.HISTORY_SHEET);
  const headers = [
    'Fecha',
    'Temporada',
    'Gamertag',
    'Rango actual',
    'RP',
    'Partidas',
    'Kills',
    'Deaths',
    'Assists',
    'Wins',
    'Daño promedio',
    'KDA',
  ];

  if (!sheet) {
    sheet = ss.insertSheet(PUBG_CONFIG.HISTORY_SHEET);
  }

  if (sheet.getLastRow() === 0) {
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setFontWeight('bold').setBackground('#1F2937').setFontColor('#FFFFFF').setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
  }

  const tz = ss.getSpreadsheetTimeZone();
  if (!shouldAppendHistory_(sheet, tz, dateStr, rows)) {
    return;
  }

  const values = rows.map((r) => [
    dateStr,
    seasonId,
    r.gamertag,
    r.rank,
    r.rp,
    r.rounds,
    r.kills,
    r.deaths,
    r.assists,
    r.wins,
    r.avgDamage,
    r.kda,
  ]);

  const startRow = sheet.getLastRow() + 1;
  const dataRange = sheet.getRange(startRow, 1, values.length, headers.length);
  dataRange.setValues(values);

  sheet.getRange(startRow, 5, values.length, 6).setNumberFormat('#,##0');
  sheet.getRange(startRow, 11, values.length, 1).setNumberFormat('#,##0.0');
  sheet.getRange(startRow, 12, values.length, 1).setNumberFormat('0.00');
  sheet.autoResizeColumns(1, headers.length);
}

/* ==========================================================================
 * ENDPOINT PÚBLICO DE SOLO LECTURA (JSON / JSONP opcional)
 * Nunca accede a PropertiesService ni expone PUBG_API_KEY.
 * ========================================================================== */

/**
 * Expone "Resumen Actual" e "Historial Semanal" en formato JSON de solo lectura.
 * @param {GoogleAppsScript.Events.DoGet} e
 */
function doGet(e) {
  const callbackParam = e && e.parameter ? String(e.parameter.callback || '').trim() : '';

  try {
    const ss = getTargetSpreadsheet_();
    const tz = ss.getSpreadsheetTimeZone();

    const summary = readSummarySheet_(ss, tz);
    const history = readHistorySheet_(ss, tz);
    const matches = readMatchesSheet_(ss, tz);

    const snapshotSet = {};
    history.forEach((row) => {
      if (row.date) {
        snapshotSet[row.date] = true;
      }
    });
    const snapshots = Object.keys(snapshotSet).sort();

    const lastHistorySeason = history.length > 0 ? history[history.length - 1].season : '';
    const seasonId = summary.seasonId || lastHistorySeason || '';
    const seasonLabel = extractSeasonLabel_(seasonId);

    const payload = {
      ok: true,
      clan: 'MANCOSQUAD',
      platform: 'xbox',
      mode: summary.mode || 'Squad TPP',
      seasonId,
      seasonLabel,
      lastUpdated: summary.lastUpdated || (snapshots.length > 0 ? snapshots[snapshots.length - 1] : ''),
      generatedAt: new Date().toISOString(),
      snapshots,
      resumenActual: summary.rows,
      historialSemanal: history,
      partidas: matches,
    };

    return buildJsonOutput_(payload, callbackParam);
  } catch (err) {
    return buildJsonOutput_(
      {
        ok: false,
        error: err && err.message ? err.message : String(err),
      },
      callbackParam
    );
  }
}

function getTargetSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  return SpreadsheetApp.openById(PUBG_CONFIG.SPREADSHEET_ID);
}

function readSummarySheet_(ss, tz) {
  const sheet = ss.getSheetByName(PUBG_CONFIG.SUMMARY_SHEET);
  if (!sheet) {
    return { seasonId: '', lastUpdated: '', mode: 'Squad TPP', rows: [] };
  }

  const values = sheet.getDataRange().getValues();
  if (!values || values.length === 0) {
    return { seasonId: '', lastUpdated: '', mode: 'Squad TPP', rows: [] };
  }

  const banner1 = String((values[0] && values[0][0]) || '');
  const banner2 = String((values[1] && values[1][0]) || '');

  const seasonMatch = banner1.match(/Temporada:\s*([^\s|]+)/i);
  const updatedMatch = banner2.match(/Última actualización:\s*([^|]+)/i);
  const modeMatch = banner2.match(/Modo:\s*([^|]+)/i);

  // Detectar dinámicamente la fila de encabezados buscando "Gamertag" en la columna A
  let headerRowIdx = 3; // fila 4 por defecto
  for (let i = 0; i < Math.min(values.length, 10); i++) {
    if (String((values[i] && values[i][0]) || '').trim().toLowerCase() === 'gamertag') {
      headerRowIdx = i;
      break;
    }
  }

  const rows = [];
  for (let r = headerRowIdx + 1; r < values.length; r++) {
    const row = values[r];
    const gamertag = String((row && row[0]) || '').trim();
    if (!gamertag) {
      continue;
    }

    const rank = String(row[1] || 'Unranked').trim() || 'Unranked';
    const rp = parseSheetNumber_(row[2]);
    const rounds = Math.round(parseSheetNumber_(row[3]));
    const kills = Math.round(parseSheetNumber_(row[4]));
    const deaths = Math.round(parseSheetNumber_(row[5]));
    const assists = Math.round(parseSheetNumber_(row[6]));
    const wins = Math.round(parseSheetNumber_(row[7]));
    const avgDamage = Number(parseSheetNumber_(row[8]).toFixed(1));
    const rawKda = parseSheetNumber_(row[9]);
    const kda = Number(computeKda_(kills, assists, deaths, rawKda).toFixed(2));

    rows.push({
      gamertag,
      rank,
      rp: Math.round(rp),
      rounds,
      kills,
      deaths,
      assists,
      wins,
      avgDamage,
      kda,
    });
  }

  const rawUpdated = updatedMatch ? updatedMatch[1].trim() : '';
  const lastUpdated =
    values[1] && values[1][0] instanceof Date
      ? Utilities.formatDate(values[1][0], tz, 'yyyy-MM-dd HH:mm')
      : rawUpdated;

  return {
    seasonId: seasonMatch ? seasonMatch[1].trim() : '',
    lastUpdated,
    mode: modeMatch ? modeMatch[1].trim() : 'Squad TPP',
    rows,
  };
}

function readHistorySheet_(ss, tz) {
  const sheet = ss.getSheetByName(PUBG_CONFIG.HISTORY_SHEET);
  if (!sheet) {
    return [];
  }

  const values = sheet.getDataRange().getValues();
  if (!values || values.length === 0) {
    return [];
  }

  // Detectar fila de encabezados buscando "Fecha" en la columna A
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(values.length, 5); i++) {
    if (String((values[i] && values[i][0]) || '').trim().toLowerCase() === 'fecha') {
      headerRowIdx = i;
      break;
    }
  }

  const rows = [];
  for (let r = headerRowIdx + 1; r < values.length; r++) {
    const row = values[r];
    const date = formatSheetDate_(row && row[0], tz);
    const gamertag = String((row && row[2]) || '').trim();
    if (!date || !gamertag) {
      continue;
    }

    const season = String(row[1] || '').trim();
    const rank = String(row[3] || 'Unranked').trim() || 'Unranked';
    const rp = parseSheetNumber_(row[4]);
    const rounds = Math.round(parseSheetNumber_(row[5]));
    const kills = Math.round(parseSheetNumber_(row[6]));
    const deaths = Math.round(parseSheetNumber_(row[7]));
    const assists = Math.round(parseSheetNumber_(row[8]));
    const wins = Math.round(parseSheetNumber_(row[9]));
    const avgDamage = Number(parseSheetNumber_(row[10]).toFixed(1));
    const rawKda = parseSheetNumber_(row[11]);
    const kda = Number(computeKda_(kills, assists, deaths, rawKda).toFixed(2));

    rows.push({
      date,
      season,
      gamertag,
      rank,
      rp: Math.round(rp),
      rounds,
      kills,
      deaths,
      assists,
      wins,
      avgDamage,
      kda,
    });
  }

  return rows;
}

function parseSheetNumber_(val) {
  if (typeof val === 'number' && !isNaN(val)) {
    return val;
  }
  const str = String(val === null || val === undefined ? '' : val).trim();
  if (!str) {
    return 0;
  }

  // Quitar espacios y símbolos no numéricos salvo . , -
  let cleaned = str.replace(/[^0-9,.-]/g, '');
  if (!cleaned) {
    return 0;
  }

  const hasComma = cleaned.indexOf(',') !== -1;
  const hasDot = cleaned.indexOf('.') !== -1;

  if (hasComma && hasDot) {
    // El último separador se considera decimal
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    // Si tiene patrón de miles (ej. 1,034) quitar comas; si no, es decimal (ej. 0,00)
    if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(',', '.');
    }
  }

  const num = Number(cleaned);
  return isNaN(num) ? 0 : num;
}

function computeKda_(kills, assists, deaths, rawKda) {
  if (typeof rawKda === 'number' && rawKda > 0 && isFinite(rawKda)) {
    return rawKda;
  }
  return deaths > 0 ? (kills + assists) / deaths : 0;
}

function formatSheetDate_(val, tz) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  const str = String(val === null || val === undefined ? '' : val).trim();
  if (!str) {
    return '';
  }
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const mm = ('0' + isoMatch[2]).slice(-2);
    const dd = ('0' + isoMatch[3]).slice(-2);
    return `${isoMatch[1]}-${mm}-${dd}`;
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, tz, 'yyyy-MM-dd');
  }
  return str;
}

function extractSeasonLabel_(seasonId) {
  if (!seasonId) {
    return 'Temporada Actual';
  }
  const match = String(seasonId).match(/(\d+)$/);
  return match ? `Temporada ${match[1]}` : String(seasonId);
}

function buildJsonOutput_(payload, callbackParam) {
  const jsonText = JSON.stringify(payload);
  const safeCallback = /^[a-zA-Z_$][0-9a-zA-Z_$.]*$/.test(callbackParam) ? callbackParam : '';

  if (safeCallback) {
    return ContentService.createTextOutput(`${safeCallback}(${jsonText});`).setMimeType(
      ContentService.MimeType.JAVASCRIPT
    );
  }

  return ContentService.createTextOutput(jsonText).setMimeType(ContentService.MimeType.JSON);
}
