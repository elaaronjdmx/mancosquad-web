/**
 * Configuración global del clan MANCOSQUAD y mapeo de integrantes.
 *
 * Para conectar permanentemente el endpoint de Google Apps Script:
 * pega la URL terminada en `/exec` en `CLAN_CONFIG.appsScriptUrl`.
 * También puedes configurarla directamente desde el botón "Conectar Google Sheet" en la web.
 */

export const CLAN_CONFIG = {
  name: 'MANCOSQUAD',
  motto: 'Hasta el último círculo',
  game: 'PUBG: BATTLEGROUNDS',
  platform: 'Xbox',
  mode: 'Ranked Squad TPP',
  defaultSeasonId: 'division.bro.official.console-44',
  defaultSeasonLabel: 'Temporada 44',
  sheetUrl:
    'https://docs.google.com/spreadsheets/d/1AJQRzYs8SmO7CNsCCc8DQOHzAws4eGIbIl8g8s7LTxU/edit',
  // Pega aquí tu URL de Google Apps Script publicada como Aplicación web (termina en /exec)
  appsScriptUrl:
    'https://script.google.com/macros/s/AKfycbwEipumIOidUbLmjXFQYReZaJQapRf3NtBknBn8E4TQBK9Wrja5XpRcNp-LSdyz-DDRtw/exec',
  storageKeys: {
    endpointUrl: 'mancosquad_endpoint_url',
    avatarCrops: 'mancosquad_avatar_crops',
    groupPhotoDataUrl: 'mancosquad_group_photo_data_url',
    cachedPayload: 'mancosquad_cached_payload_v1',
    duelHistory: 'mancosquad_duel_history_v1',
  },
  groupPhotoPath: 'assets/squad-photo.jpg',
  logoPath: 'assets/mancosquad-logo.png',
  heroBackdropPath: 'assets/hero-battlefield.jpg',
};

/**
 * Orden exacto de izquierda a derecha en la foto grupal oficial:
 * Monito, Nady, Aarón, MickMars, Bubu, Joso, Jeketor
 */
export const ROSTER = [
  {
    gamertag: 'Carlosgtzmx',
    nickname: 'Monito',
    photoIndex: 0,
    avatarPath: 'assets/avatars/carlosgtzmx.jpg',
    defaultCrop: { x: 7, y: 38, zoom: 2.8 },
    initials: 'MO',
    chartColor: '#f59e0b',
    dash: '',
    marker: 'circle',
  },
  {
    gamertag: 'Nady3',
    nickname: 'Nady',
    photoIndex: 1,
    avatarPath: 'assets/avatars/nady3.jpg',
    defaultCrop: { x: 21, y: 38, zoom: 2.8 },
    initials: 'NA',
    chartColor: '#38bdf8',
    dash: '6 3',
    marker: 'diamond',
  },
  {
    gamertag: 'aaronjdmx',
    nickname: 'Aarón',
    photoIndex: 2,
    avatarPath: 'assets/avatars/aaronjdmx.jpg',
    defaultCrop: { x: 36, y: 38, zoom: 2.8 },
    initials: 'AA',
    chartColor: '#eab308',
    dash: '',
    marker: 'square',
  },
  {
    gamertag: 'MickMars01',
    nickname: 'MickMars',
    photoIndex: 3,
    avatarPath: 'assets/avatars/mickmars01.jpg',
    defaultCrop: { x: 50, y: 38, zoom: 2.8 },
    initials: 'MM',
    chartColor: '#a78bfa',
    dash: '2 3',
    marker: 'triangle',
  },
  {
    gamertag: 'BubuSavage24',
    nickname: 'Bubu',
    photoIndex: 4,
    avatarPath: 'assets/avatars/bubusavage24.jpg',
    defaultCrop: { x: 64, y: 38, zoom: 2.8 },
    initials: 'BU',
    chartColor: '#34d399',
    dash: '8 3 2 3',
    marker: 'circle',
  },
  {
    gamertag: 'JosoJaguar96',
    nickname: 'Joso',
    photoIndex: 5,
    avatarPath: 'assets/avatars/josojaguar96.jpg',
    defaultCrop: { x: 79, y: 38, zoom: 2.8 },
    initials: 'JO',
    chartColor: '#fb7185',
    dash: '4 4',
    marker: 'diamond',
  },
  {
    gamertag: 'HECTORPE50',
    nickname: 'Jeketor',
    photoIndex: 6,
    avatarPath: 'assets/avatars/hectorpe50.jpg',
    defaultCrop: { x: 93, y: 38, zoom: 2.8 },
    initials: 'JK',
    chartColor: '#22d3ee',
    dash: '10 3',
    marker: 'triangle',
  },
];

const ROSTER_MAP = new Map(ROSTER.map((member) => [member.gamertag.toLowerCase(), member]));

/**
 * Busca un integrante del clan por gamertag (sin distinguir mayúsculas/minúsculas).
 * @param {string} gamertag
 */
export function getMemberByGamertag(gamertag) {
  const key = String(gamertag || '').trim().toLowerCase();
  if (ROSTER_MAP.has(key)) {
    return ROSTER_MAP.get(key);
  }
  const clean = String(gamertag || '').trim() || 'Jugador';
  return {
    gamertag: clean,
    nickname: clean,
    photoIndex: 99,
    defaultCrop: { x: 50, y: 40, zoom: 2.5 },
    initials: clean.slice(0, 2).toUpperCase(),
    chartColor: '#94a3b8',
    dash: '',
    marker: 'circle',
  };
}

/**
 * Devuelve los integrantes en el orden exacto de la foto grupal (izquierda → derecha).
 */
export function getRosterInPhotoOrder() {
  return ROSTER.slice().sort((a, b) => a.photoIndex - b.photoIndex);
}

/**
 * Obtiene la URL activa del endpoint (prioridad: localStorage > config.js).
 */
export function getActiveEndpointUrl() {
  try {
    const saved = window.localStorage.getItem(CLAN_CONFIG.storageKeys.endpointUrl);
    if (saved && saved.trim()) {
      return saved.trim();
    }
  } catch {
    // localStorage no disponible
  }
  return (CLAN_CONFIG.appsScriptUrl || '').trim();
}
