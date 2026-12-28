import { computePlayerRating } from './data.js';

const key = (p) => p.gamertag.toLowerCase();
export const metrics = {
  kills: 'Bajas',
  assists: 'Asistencias',
  wins: 'Victorias',
  rp: 'RP ganados',
  kda: 'KDA',
  ovr: 'Subida de OVR',
};
export const plusDays = (date, n) => new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export function price(p) {
  if (!p?.rounds) return null;
  // Millions of fictional credits, scaled from the same snapshot as the card.
  return (
    Math.round((computePlayerRating(p).ovr * 0.65 + p.rp / 100 + p.avgDamage / 25 + p.kda * 2) * 10) / 10
  );
}
export function market(members, byDate, dates, base = dates.at(-2)) {
  return [...members.values()]
    .map(({ p }) => {
      const history = dates
        .map((date) => ({ date, value: price(byDate.get(date)?.get(key(p))) }))
        .filter((x) => x.value !== null);
      const value = price(p);
      const prev = history.find((x) => x.date === base);
      const change = prev?.value && value !== null ? Math.round((value / prev.value - 1) * 1000) / 10 : null;
      return { p, history, value, change, prev };
    })
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
}
export function interval(byDate, tag, start, end) {
  const a = byDate.get(start)?.get(tag),
    b = byDate.get(end)?.get(tag);
  if (!a || !b) return null;
  const d = {};
  for (const k of ['rounds', 'kills', 'assists', 'wins', 'deaths', 'rp']) {
    d[k] = b[k] - a[k];
    if (!Number.isFinite(d[k]) || (k !== 'rp' && d[k] < 0)) return null;
  }
  d.ovr = computePlayerRating(b).ovr - computePlayerRating(a).ovr;
  d.kda = d.rounds ? Number(((d.kills + d.assists) / Math.max(1, d.deaths)).toFixed(2)) : null;
  return d;
}

const personal = [
  ['kills', 10, 100, 'Manos de vuelta', '10 bajas', 'El control sí traía gatillo.'],
  ['wins', 2, 200, 'Combo familiar', '2 victorias', 'Hoy sí se come con cubiertos.'],
  ['assists', 6, 100, 'Te lo dejé a una', '6 asistencias', 'La propina se la llevó otro.'],
  ['rp', 75, 150, 'Adiós al sótano', 'Gana 75 RP', 'Ya te dejan subir en el elevador.'],
  ['rounds', 5, 50, 'Pase de lista', '5 partidas', 'Milagro. Se conectó el desaparecido.'],
];
const team = [
  [
    'kills',
    50,
    100,
    'Limpieza de Erangel',
    '50 bajas entre todos',
    'Hasta los bots pidieron cambio de servidor.',
  ],
  [
    'assists',
    25,
    75,
    'Todos ponen',
    '25 asistencias del clan',
    'Por fin usaron el micrófono para coordinarse.',
  ],
];
function tasks(defs, d) {
  return defs.map(([field, goal, xp, title, label, joke]) => {
    const value = d?.[field] ?? null;
    return { field, goal, xp, title, label, joke, value, complete: value !== null && value >= goal };
  });
}
export function missionRound(members, byDate, start, end, closed) {
  const rows = new Map([...members.keys()].map((tag) => [tag, interval(byDate, tag, start, end)]));
  const total = { kills: 0, assists: 0 };
  for (const d of rows.values())
    if (d?.rounds) {
      total.kills += d.kills;
      total.assists += d.assists;
    }
  const group = tasks(team, total);
  const players = new Map();
  for (const [tag, d] of rows) {
    const individual = tasks(personal, d);
    const active = d?.rounds > 0;
    const xp = active ? [...individual, ...group].reduce((sum, t) => sum + (t.complete ? t.xp : 0), 0) : 0;
    players.set(tag, { individual, active, xp });
  }
  return { start, end, closed, group, players };
}

export function challenge(book, { a, b, metric, start, length }) {
  if (
    a === b ||
    !book.members.has(a) ||
    !book.members.has(b) ||
    !Object.hasOwn(metrics, metric) ||
    !book.dates.includes(start) ||
    ![7, 14].includes(length)
  )
    return null;
  const deadline = plusDays(start, length);
  const end = book.dates.find((date) => date >= deadline) || book.dates.at(-1);
  const closed = end >= deadline;
  const left = interval(book.byDate, a, start, end),
    right = interval(book.byDate, b, start, end);
  const result =
    !left || !right
      ? 'missing'
      : !left.rounds || !right.rounds
        ? 'waiting'
        : left[metric] === right[metric]
          ? 'tie'
          : left[metric] > right[metric]
            ? 'a'
            : 'b';
  return { a, b, metric, start, length, end, deadline, closed, left, right, result };
}

const drills = {
  COM: [
    'Combate',
    'En las próximas 5 partidas busca 5 bajas. Marca al rival y dispara desde cobertura.',
    'El gatillo también funciona sin silenciador.',
  ],
  DMG: [
    'Daño',
    'Busca 150 de daño en cada una de las próximas 3 partidas. Abre fuego con el equipo y cambia de ángulo.',
    'Los árboles ya recibieron suficiente daño.',
  ],
  SUR: [
    'Supervivencia',
    'Intenta terminar 2 de las próximas 5 partidas sin morir. Rota antes del cierre y guarda humo para salir.',
    'El lobby va a tener que aprender a vivir sin ti.',
  ],
  SUP: [
    'Apoyo',
    'Consigue 3 asistencias en 5 partidas. Dispara al mismo objetivo que tu compañero.',
    'Decir «ahí está» sin marcar no da asistencia.',
  ],
  WIN: [
    'Victorias',
    'Busca un pollo en las próximas 10 partidas. En el último círculo prioriza la posición sobre el loot.',
    'El pollo no viene en el airdrop.',
  ],
  RNK: [
    'Rango',
    'Busca 30 RP netos en las próximas 5 partidas. Evita caer lejos de tu escuadra.',
    'El paracaídas no es un Uber individual.',
  ],
};
export function coach(player, book) {
  if (!player.rounds) return null;
  const attrs = computePlayerRating(player).attrs;
  const sorted = Object.keys(attrs).sort((a, b) => attrs[b] - attrs[a]);
  const skill = (k) => ({
    name: drills[k][0],
    score: attrs[k],
    plan:
      k === 'DMG'
        ? 'Intenta superar ' +
          (Math.ceil(player.avgDamage / 10) * 10 + 10) +
          ' de daño en 3 partidas. Dispara en pareja y cambia de ángulo.'
        : k === 'SUP'
          ? 'Busca ' +
            (Math.ceil((player.assists * 5) / player.rounds) + 1) +
            ' asistencias en 5 partidas. Concentra fuego con el compañero más cercano.'
          : k === 'COM'
            ? 'Busca ' +
              (Math.ceil((player.kills * 5) / player.rounds) + 1) +
              ' bajas en 5 partidas. Marca al rival y dispara desde cobertura.'
            : drills[k][1],
    joke: drills[k][2],
  });
  const d = book.dates;
  const recent = d.length > 1 ? interval(book.byDate, key(player), d.at(-2), d.at(-1)) : null;
  const peers = [...book.members.values()]
    .map((m) => m.p)
    .filter((p) => p.rounds > 0 && key(p) !== key(player));
  const compare = [
    ['Daño medio', (p) => p.avgDamage],
    ['Bajas / partida', (p) => p.kills / p.rounds],
    ['Asist. / partida', (p) => p.assists / p.rounds],
    ['Victorias %', (p) => (100 * p.wins) / p.rounds],
  ].map(([label, fn]) => ({
    label,
    value: fn(player),
    avg: peers.length ? peers.reduce((s, p) => s + fn(p), 0) / peers.length : null,
  }));
  return {
    best: skill(sorted[0]),
    focus: skill(sorted.at(-1)),
    second: skill(sorted.at(-2)),
    recent,
    compare,
  };
}
