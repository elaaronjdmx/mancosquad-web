/**
 * Motor determinístico de redacción deportiva y carrilla sana para MANCOSQUAD 2.0:
 *   1. `generateClanNews` -> Noticiero semanal MANCOSQUAD NEWS + texto para WhatsApp.
 *   2. `generateDuelCommentary` -> Veredicto humorístico automático del Duelo 1 vs 1.
 *
 * 100% basado en reglas y datos reales (cero IA externa, cero datos inventados).
 */

import { formatShortDate, formatSignedFixed, formatSignedInt } from './data.js';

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
  return list[seed % list.length];
}

/**
 * Genera el resumen automático `MANCOSQUAD NEWS` para el periodo activo.
 */
export function generateClanNews({ data, evolutionRows = [], awards = null, fromDate = '', toDate = '' } = {}) {
  const players = Array.isArray(data?.resumenActual) ? data.resumenActual : [];
  const evos = Array.isArray(evolutionRows) ? evolutionRows : [];
  const allAwards = Array.isArray(awards?.all) ? awards.all : [];
  const byId = (id) => allAwards.find((a) => a.id === id) || null;

  const hasRange = Boolean(fromDate && toDate && fromDate !== toDate);
  const periodLabel = hasRange
    ? `${formatShortDate(fromDate)} → ${formatShortDate(toDate)}`
    : toDate
      ? `Corte ${formatShortDate(toDate)}`
      : data?.seasonLabel || 'Temporada actual';

  const seed = stableHash(`${fromDate}|${toDate}|${players.map((p) => p.rp).join(',')}`);
  const mvp = byId('mvp')?.primaryValue.includes('pts') ? byId('mvp') : null;
  const destructor = byId('destructor');
  const medico = byId('medico');
  const manco = byId('manco_oro');
  const inversionista = byId('inversionista');
  const desaparecido = byId('desaparecido');

  const topRp = players.slice().sort((a, b) => b.rp - a.rp)[0] || null;
  const totalNewWins = evos.reduce((sum, e) => sum + (e.hasComparison && e.deltaWins > 0 ? e.deltaWins : 0), 0);
  const ascensos = evos.filter((e) => e.hasComparison && e.rankChanged && e.deltaRp > 0);

  let headline = 'MANCOSQUAD sigue firme en la pelea rumbo al último círculo.';
  if (mvp && hasRange && mvp.primaryValue.includes('pts')) {
    headline = pick(
      [
        `${mvp.player.nickname} se roba el micrófono como MVP del periodo (${mvp.primaryValue}).`,
        `Portada del clan: ${mvp.player.nickname} comanda el periodo con ${mvp.primaryValue}.`,
      ],
      seed
    );
  } else if (topRp) {
    headline = `${topRp.nickname} lidera la tabla general con ${topRp.rp.toLocaleString('es-MX')} RP en ${topRp.rank}.`;
  }

  const items = [];

  // Nota 1: Liderato / MVP
  if (mvp && topRp) {
    if (mvp.player.gamertag.toLowerCase() === topRp.gamertag.toLowerCase()) {
      items.push({
        category: 'Liderato',
        emoji: '👑',
        text: `${topRp.nickname} no suelta la cima (${topRp.rank}, ${topRp.rp.toLocaleString('es-MX')} RP) y además cierra como MVP (${mvp.primaryValue}).`,
      });
    } else {
      items.push({
        category: 'MVP',
        emoji: '👑',
        text: `${mvp.player.nickname} levanta la mano como MVP (${mvp.primaryValue}) mientras ${topRp.nickname} resguarda el liderato en ${topRp.rank}.`,
      });
    }
  } else if (topRp) {
    items.push({
      category: 'Liderato',
      emoji: '🏆',
      text: `${topRp.nickname} encabeza a MANCOSQUAD en ${topRp.rank} con ${topRp.rp.toLocaleString('es-MX')} RP.`,
    });
  }

  // Nota 2: Ascensos reales o Chicken Dinners
  let destructorEmitted = false;
  if (ascensos.length > 0) {
    const names = ascensos.slice(0, 2).map((a) => `${a.nickname} (${a.prevRank} → ${a.currRank})`).join(' y ');
    items.push({
      category: 'Ascensos',
      emoji: '🚀',
      text: `Subida oficial de rango en el radar: ${names}. Se nota el grind cuando no se duermen en Pochinki.`,
    });
  } else if (totalNewWins > 0) {
    const topWinEvo = evos.filter((e) => e.deltaWins > 0).sort((a, b) => b.deltaWins - a.deltaWins)[0];
    const winUnit = topWinEvo && topWinEvo.deltaWins === 1 ? 'Win' : 'Wins';
    items.push({
      category: 'Victorias',
      emoji: '🐔',
      text: topWinEvo
        ? `${topWinEvo.nickname} aporta ${formatSignedInt(topWinEvo.deltaWins)} ${winUnit} en el periodo (${totalNewWins} victorias individuales sumadas en el clan).`
        : `El escuadrón celebró ${totalNewWins} nuevas victorias individuales en el periodo.`,
    });
  } else if (destructor) {
    destructorEmitted = true;
    items.push({
      category: 'Fuego',
      emoji: '💥',
      text: `${destructor.player.nickname} mantiene el cañón caliente con ${destructor.primaryValue} de daño promedio por partida.`,
    });
  }

  // Nota 3: Apoyo o Daño (evita repetir Destructor)
  const medTag = String(medico?.player?.gamertag || '').toLowerCase();
  const destTag = String(destructor?.player?.gamertag || '').toLowerCase();
  if (medico && (!destructor || medTag !== destTag)) {
    items.push({
      category: 'Apoyo',
      emoji: '🩹',
      text: `${medico.player.nickname} sostiene al equipo con ${medico.primaryValue} en ${medico.primaryLabel.toLowerCase()}: alguien tiene que rematar o salvar el día.`,
    });
  } else if (destructor && !destructorEmitted) {
    destructorEmitted = true;
    items.push({
      category: 'Daño',
      emoji: '💥',
      text: `${destructor.player.nickname} domina el intercambio con ${destructor.primaryValue} de daño prom. y ${destructor.player.kills} kills de temporada.`,
    });
  }

  // Nota 4: Carrilla sana (real, sin inventar)
  if (inversionista) {
    items.push({
      category: 'Carrilla',
      emoji: '📉',
      text: `${inversionista.player.nickname} lidera el índice de riesgo con ${inversionista.primaryValue} RP en el periodo; urge una sesión de recuperación.`,
    });
  } else if (desaparecido && desaparecido.primaryValue === '0' && hasRange) {
    items.push({
      category: 'Carrilla',
      emoji: '👻',
      text: `${desaparecido.player.nickname} no registró partidas nuevas en ${periodLabel}. Ya hasta el paracaídas pregunta por él.`,
    });
  } else if (manco) {
    items.push({
      category: 'Carrilla',
      emoji: '🥔',
      text: pick(
        [
          `${manco.player.nickname} conserva el honor de Manco de oro (${manco.primaryValue} KDA) — experto en explorar el lobby antes que nadie.`,
          `Por su parte, ${manco.player.nickname} (${manco.primaryValue} KDA) sigue atrayendo el plomo enemigo para que el resto respire.`,
        ],
        seed
      ),
    });
  }

  const finalItems = items.slice(0, 4);
  const whatsappLines = [
    `📰 *MANCOSQUAD NEWS* (${periodLabel})`,
    '',
    `*${headline}*`,
    '',
    ...finalItems.map((it) => `${it.emoji} *${it.category}:* ${it.text}`),
    '',
    `🔥 _${data?.clan || 'MANCOSQUAD'} — Hasta el último círculo_`,
  ];

  return {
    headline,
    items: finalItems,
    periodLabel,
    whatsappText: whatsappLines.join('\n'),
  };
}

/**
 * Genera el comentario humorístico determinístico del Duelo 1 vs 1.
 */
export function generateDuelCommentary(duelAnalysis, dateKey = '') {
  if (!duelAnalysis || !duelAnalysis.playerA || !duelAnalysis.playerB) {
    return {
      tone: 'neutral',
      headline: 'Duelo listo para arrancar',
      body: 'Selecciona a dos integrantes del clan para analizar quién manda.',
    };
  }

  const { playerA: a, playerB: b, ratingA, ratingB, scoreA, scoreB, pctA, pctB, winner, marginPct } = duelAnalysis;
  const seed = stableHash(`${a.gamertag}|${b.gamertag}|${dateKey}`);

  const winPlayer = winner === 'b' ? b : a;
  const losePlayer = winner === 'b' ? a : b;
  const winPct = winner === 'b' ? pctB : pctA;
  const losePct = winner === 'b' ? pctA : pctB;
  const winRating = winner === 'b' ? ratingB : ratingA;
  const loseRating = winner === 'b' ? ratingA : ratingB;

  if (winner === 'tie') {
    return {
      tone: 'tie',
      headline: 'Empate técnico en la Zona Azul',
      body: pick(
        [
          `${a.nickname} y ${b.nickname} calcan sus números al 50% / 50%. Esto solo se desempata en Pochinki.`,
          `Ni la balanza táctica pudo separarlos: ${a.nickname} y ${b.nickname} quedan mano a mano.`,
        ],
        seed
      ),
    };
  }

  // Caso especial: 50% / 50% desempatado por marcador de categorías
  if (marginPct === 0) {
    return {
      tone: 'tiebreak',
      headline: `Desempate por categorías: ${winPlayer.nickname} (${scoreA}–${scoreB})`,
      body: `Empataron 50% / 50% en superioridad ponderada, pero ${winPlayer.nickname} se lleva el triunfo gracias a dominar más categorías individuales (${scoreA}–${scoreB}).`,
    };
  }

  // Caso especial carrilla cariñosa cuando juega Monito (Carlosgtzmx)
  const involvesMonito =
    String(a.gamertag || '').toLowerCase() === 'carlosgtzmx' ||
    String(b.gamertag || '').toLowerCase() === 'carlosgtzmx';
  if (involvesMonito && marginPct >= 14) {
    return {
      tone: 'blowout',
      headline: `${winPlayer.nickname} impone respeto (${winPct}% vs ${losePct}%)`,
      body: pick(
        [
          `${winPlayer.nickname} se lleva el duelo con claridad, pero ${losePlayer.nickname} aporta carisma, valor moral y cobertura desde el modo espectador.`,
          `Diferencia contundente para ${winPlayer.nickname}. ${losePlayer.nickname} prometió que la próxima sí cae con chaleco nivel 3.`,
        ],
        seed
      ),
    };
  }

  if (marginPct >= 20) {
    const kdaDiff = winPlayer.kda - losePlayer.kda;
    const blowoutTemplates = [
      `${winPlayer.nickname} domina casi toda la tabla frente a ${losePlayer.nickname}. Alguien tendrá que pagar los Chicken Dinners de esta semana.`,
    ];
    if (kdaDiff > 0) {
      blowoutTemplates.push(
        `Superioridad clara de ${winPlayer.nickname}: con ${formatSignedFixed(kdaDiff, 2)} de diferencia en KDA, no dejó espacio para dudas.`
      );
    }
    return {
      tone: 'blowout',
      headline: `Paliza táctica de ${winPlayer.nickname} (${winPct}% vs ${losePct}%)`,
      body: pick(blowoutTemplates, seed),
    };
  }

  // Combate vs Apoyo
  if (
    winRating?.attrs?.COM > loseRating?.attrs?.COM &&
    loseRating?.attrs?.SUP > winRating?.attrs?.SUP
  ) {
    return {
      tone: 'contrast',
      headline: `Duelo de estilos: ${winPlayer.nickname} vs ${losePlayer.nickname}`,
      body: `${winPlayer.nickname} domina el combate, pero ${losePlayer.nickname} demuestra que todavía sabe ayudar al equipo. Se recomienda revisar quién está cargando a quién.`,
    };
  }

  // Más victorias con menor daño
  if (losePlayer.wins > winPlayer.wins && winPlayer.avgDamage > losePlayer.avgDamage) {
    return {
      tone: 'ironic',
      headline: `${winPlayer.nickname} pega más, ${losePlayer.nickname} cena pollo`,
      body: `${winPlayer.nickname} gana la métrica general (${winPct}%), aunque ${losePlayer.nickname} presume más Chicken Dinners. Eficiencia misteriosa en Xbox.`,
    };
  }

  if (marginPct <= 4) {
    return {
      tone: 'close',
      headline: `Foto-finish entre ${a.nickname} y ${b.nickname}`,
      body: pick(
        [
          `Apenas ${marginPct}% separa a ${winPlayer.nickname} (${winPct}%) de ${losePlayer.nickname} (${losePct}%). Un buen drop cambia este resultado.`,
          `Duelo parejísimo: ${winPlayer.nickname} saca la ventaja mínima, pero ${losePlayer.nickname} viene pisándole los talones.`,
        ],
        seed
      ),
    };
  }

  return {
    tone: 'standard',
    headline: `${winPlayer.nickname} lleva la delantera (${winPct}% vs ${losePct}%)`,
    body: pick(
      [
        `${winPlayer.nickname} inclina el radar a su favor ante ${losePlayer.nickname}. Buen pique interno para calentar motores en Ranked.`,
        `Ventaja sólida para ${winPlayer.nickname} en este cruce, aunque ${losePlayer.nickname} todavía puede darle la vuelta en la siguiente sesión.`,
      ],
      seed
    ),
  };
}
