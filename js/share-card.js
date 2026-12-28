/**
 * Generador de tarjetas PNG (1080×1350) para compartir por WhatsApp:
 *   1. `sharePlayerCard` — Tarjeta Ultimate Team + expediente con OVR, 6 atributos y MVP.
 *   2. `shareDuelCard` — Arena dividida Rojo vs Azul con radar hexagonal y comentario.
 */

import { CLAN_CONFIG, getMemberByGamertag } from './config.js';
import {
  computePlayerRating,
  formatSignedFixed,
  formatSignedInt,
  TIER_META,
} from './data.js';

const CATEGORY_COLORS = {
  inmortal: { main: '#f2cf66', glow: '#d4af37', bgTop: '#161106' },
  legendaria: { main: '#60a5fa', glow: '#38bdf8', bgTop: '#0b1e3d' },
  mitica: { main: '#fb7185', glow: '#e11d48', bgTop: '#2a0b19' },
  epica: { main: '#c084fc', glow: '#9333ea', bgTop: '#1e1036' },
  especial: { main: '#38bdf8', glow: '#0284c7', bgTop: '#091f36' },
  veterano: { main: '#34d399', glow: '#059669', bgTop: '#07241c' },
  manco: { main: '#d97706', glow: '#92400e', bgTop: '#1f150a' },
};

const RADAR_AXES = ['COM', 'DMG', 'SUR', 'SUP', 'WIN', 'RNK'];

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function slugify(str) {
  return String(str || 'jugador')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCircularAvatar(ctx, img, cx, cy, r, ringColor, initials = 'MS') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
  ctx.fillStyle = ringColor;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = '#14223a';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(r * 0.72)}px "Barlow Condensed", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(initials, cx, cy + Math.round(r * 0.24));
  }
  ctx.restore();
}

async function shareOrDownloadCanvas(canvas, filename, title, text) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No se pudo exportar la imagen PNG.');

  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, text });
      return { mode: 'share', filename };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { mode: 'cancelled', filename };
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { mode: 'download', filename };
}

/**
 * Genera tarjeta PNG 1080×1350 estilo Ultimate Team para un jugador.
 */
export async function sharePlayerCard(player, evo = null, meta = {}) {
  const member = getMemberByGamertag(player.gamertag);
  const tierMeta = TIER_META[player.rankTier] || TIER_META.Silver;
  const rating = meta.rating || computePlayerRating(player);
  const catStyle = CATEGORY_COLORS[rating.category.id] || CATEGORY_COLORS.especial;
  const isMvp = Boolean(meta.isMvp);
  const frameColor = isMvp ? '#f2cf66' : catStyle.main;

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el canvas para la imagen.');

  // Fondo táctico degradado según categoría UT
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, catStyle.bgTop);
  bg.addColorStop(0.45, '#0b1426');
  bg.addColorStop(1, '#060c17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Cuadrícula sutil
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 90; gx < W; gx += 90) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 90; gy < H; gy += 90) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Halo radial
  const glow = ctx.createRadialGradient(W / 2, 390, 30, W / 2, 390, 440);
  glow.addColorStop(0, `${isMvp ? '#d4af37' : catStyle.glow}55`);
  glow.addColorStop(1, 'rgba(6, 12, 23, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Marco metálico
  drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 38);
  ctx.lineWidth = isMvp ? 8 : 6;
  ctx.strokeStyle = frameColor;
  ctx.stroke();

  drawRoundedRect(ctx, 58, 58, W - 116, H - 116, 28);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  ctx.stroke();

  // Logo + header
  const [logoImg, avatarImg] = await Promise.all([
    loadImage(CLAN_CONFIG.logoPath),
    loadImage(member.avatarPath),
  ]);
  if (logoImg) {
    ctx.drawImage(logoImg, 88, 86, 92, 92);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2cf66';
  ctx.font = '800 50px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(CLAN_CONFIG.name, logoImg ? 196 : 92, 134);
  ctx.fillStyle = '#bac9de';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  const seasonLabel = meta.seasonLabel || CLAN_CONFIG.defaultSeasonLabel;
  ctx.fillText(`${seasonLabel.toUpperCase()} · SQUAD TPP · XBOX`, logoImg ? 196 : 92, 168);

  // Insignia OVR grande derecha
  drawRoundedRect(ctx, W - 244, 84, 156, 146, 24);
  ctx.fillStyle = 'rgba(11, 20, 38, 0.85)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = frameColor;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = frameColor;
  ctx.font = '800 76px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(String(rating.ovr), W - 166, 166);
  ctx.fillStyle = '#dce6f4';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('OVR', W - 166, 202);

  // Chip MVP si aplica
  if (isMvp) {
    drawRoundedRect(ctx, W / 2 - 148, 212, 296, 44, 22);
    ctx.fillStyle = '#d4af37';
    ctx.fill();
    ctx.fillStyle = '#060c17';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText('👑 MVP DEL PERIODO', W / 2, 242);
  }

  // Avatar circular
  drawCircularAvatar(ctx, avatarImg, W / 2, 410, 128, tierMeta.color, player.initials || 'MS');

  // Rango + Categoría UT
  drawRoundedRect(ctx, W / 2 - 260, 560, 520, 52, 26);
  ctx.fillStyle = `${catStyle.main}28`;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = frameColor;
  ctx.stroke();
  ctx.fillStyle = '#f4f7fb';
  ctx.font = '700 23px "JetBrains Mono", monospace';
  ctx.fillText(
    `${rating.category.emoji} ${rating.category.label.toUpperCase()} · ${player.rank.toUpperCase()}`,
    W / 2,
    594
  );

  // Apodo y gamertag
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 70px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(player.nickname.toUpperCase(), W / 2, 680);
  ctx.fillStyle = '#bac9de';
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillText(player.gamertag, W / 2, 720);

  // Banda de 6 atributos UT
  const attrList = RADAR_AXES.map((k) => ({ key: k, val: rating.attrs[k] ?? 0 }));
  const attrW = 142;
  const attrGap = 14;
  const attrStartX = (W - (attrW * 6 + attrGap * 5)) / 2;
  attrList.forEach((a, idx) => {
    const x = attrStartX + idx * (attrW + attrGap);
    drawRoundedRect(ctx, x, 756, attrW, 108, 16);
    ctx.fillStyle = '#111e36';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `${frameColor}77`;
    ctx.stroke();
    ctx.fillStyle = '#bac9de';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(a.key, x + attrW / 2, 792);
    ctx.fillStyle = '#f4f7fb';
    ctx.font = '800 44px "Barlow Condensed", Arial, sans-serif';
    ctx.fillText(String(a.val), x + attrW / 2, 842);
  });

  // 6 estadísticas reales
  const stats = [
    { label: 'RP ACTUAL', value: player.rp.toLocaleString('es-MX'), accent: '#f2cf66' },
    { label: 'KDA', value: player.kda.toFixed(2), accent: '#38bdf8' },
    { label: 'DAÑO PROM.', value: player.avgDamage.toFixed(1), accent: '#f4f7fb' },
    { label: 'WINS INDIV.', value: String(player.wins), accent: '#f2cf66' },
    { label: 'WIN %', value: `${player.winPct.toFixed(1)}%`, accent: '#34d399' },
    { label: 'K / A / D', value: `${player.kills}/${player.assists}/${player.deaths}`, accent: '#f4f7fb' },
  ];

  const cardW = 294;
  const cardH = 122;
  const gapX = 20;
  const gapY = 18;
  const startX = (W - (cardW * 3 + gapX * 2)) / 2;
  const startY = 890;

  stats.forEach((stat, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    drawRoundedRect(ctx, x, y, cardW, cardH, 18);
    ctx.fillStyle = '#101c33';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#293e63';
    ctx.stroke();

    ctx.fillStyle = '#bac9de';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(stat.label, x + cardW / 2, y + 40);

    ctx.fillStyle = stat.accent;
    ctx.font = '700 38px "JetBrains Mono", monospace';
    ctx.fillText(stat.value, x + cardW / 2, y + 92);
  });

  if (evo && evo.hasComparison) {
    drawRoundedRect(ctx, startX, 1170, cardW * 3 + gapX * 2, 56, 14);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 21px "JetBrains Mono", monospace';
    ctx.fillText(
      `PERIODO: ${formatSignedInt(evo.deltaRp)} RP · ${formatSignedFixed(evo.deltaKda, 2)} KDA · ${formatSignedInt(evo.deltaWins)} Wins`,
      W / 2,
      1206
    );
  }

  // Pie
  ctx.fillStyle = '#f2cf66';
  ctx.font = 'italic 600 24px "Inter", Arial, sans-serif';
  ctx.fillText(`“${CLAN_CONFIG.motto}”`, W / 2, 1262);
  if (meta.lastUpdated) {
    ctx.fillStyle = '#bac9de';
    ctx.font = '500 19px "JetBrains Mono", monospace';
    ctx.fillText(`Corte real: ${meta.lastUpdated}`, W / 2, 1294);
  }

  const filename = `mancosquad-ut-${slugify(player.nickname)}.png`;
  return shareOrDownloadCanvas(
    canvas,
    filename,
    `${player.nickname} (${rating.ovr} OVR) · MANCOSQUAD`,
    `${player.nickname} — ${rating.ovr} OVR (${rating.category.label}) · ${player.rank} · ${player.kda.toFixed(2)} KDA`
  );
}

/**
 * Genera tarjeta PNG 1080×1350 dividida Rojo vs Azul con radar hexagonal para Duelo 1 vs 1.
 */
export async function shareDuelCard(duelAnalysis, commentary = null, meta = {}) {
  const { playerA: a, playerB: b, ratingA, ratingB, scoreA, scoreB, pctA, pctB, winner } = duelAnalysis;
  const memberA = getMemberByGamertag(a.gamertag);
  const memberB = getMemberByGamertag(b.gamertag);

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el canvas para la imagen del duelo.');

  // Fondo dividido rojo (izquierda) y azul (derecha)
  const bgL = ctx.createLinearGradient(0, 0, W / 2, H);
  bgL.addColorStop(0, '#2a0b19');
  bgL.addColorStop(0.55, '#0b1426');
  bgL.addColorStop(1, '#060c17');
  ctx.fillStyle = bgL;
  ctx.fillRect(0, 0, W / 2, H);

  const bgR = ctx.createLinearGradient(W, 0, W / 2, H);
  bgR.addColorStop(0, '#07223a');
  bgR.addColorStop(0.55, '#0b1426');
  bgR.addColorStop(1, '#060c17');
  ctx.fillStyle = bgR;
  ctx.fillRect(W / 2, 0, W / 2, H);

  // Línea divisoria sutil dorada
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2, 42);
  ctx.lineTo(W / 2, H - 42);
  ctx.stroke();

  // Marco exterior
  drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 34);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#d4af37';
  ctx.stroke();

  const [logoImg, imgA, imgB] = await Promise.all([
    loadImage(CLAN_CONFIG.logoPath),
    loadImage(memberA.avatarPath),
    loadImage(memberB.avatarPath),
  ]);

  if (logoImg) {
    ctx.drawImage(logoImg, W / 2 - 42, 66, 84, 84);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2cf66';
  ctx.font = '800 40px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText('MANCOSQUAD · DUELO 1 VS 1', W / 2, 188);

  // Avatares
  const ax = 250;
  const bx = W - 250;
  const ay = 330;

  if (winner === 'a') {
    ctx.font = '46px Arial, sans-serif';
    ctx.fillText('👑', ax, 214);
  } else if (winner === 'b') {
    ctx.font = '46px Arial, sans-serif';
    ctx.fillText('👑', bx, 214);
  }

  drawCircularAvatar(ctx, imgA, ax, ay, 92, '#f43f5e', a.initials || 'A');
  drawCircularAvatar(ctx, imgB, bx, ay, 92, '#38bdf8', b.initials || 'B');

  // Marcador central
  ctx.fillStyle = '#f43f5e';
  ctx.font = '800 72px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(String(scoreA), W / 2 - 64, 348);
  ctx.fillStyle = '#f2cf66';
  ctx.font = '800 32px "JetBrains Mono", monospace';
  ctx.fillText('VS', W / 2, 342);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 72px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(String(scoreB), W / 2 + 64, 348);

  // Nombres y OVR
  ctx.fillStyle = '#f4f7fb';
  ctx.font = '800 46px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(a.nickname.toUpperCase(), ax, 472);
  ctx.fillText(b.nickname.toUpperCase(), bx, 472);
  ctx.fillStyle = '#bac9de';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(`${a.rank} · ${ratingA.ovr} OVR`, ax, 506);
  ctx.fillText(`${b.rank} · ${ratingB.ovr} OVR`, bx, 506);

  // Barra de superioridad
  const barX = 96;
  const barY = 538;
  const barW = W - 192;
  const barH = 38;
  drawRoundedRect(ctx, barX, barY, barW, barH, 19);
  ctx.fillStyle = '#101c33';
  ctx.fill();
  const splitW = Math.round((barW * pctA) / 100);
  ctx.save();
  drawRoundedRect(ctx, barX, barY, barW, barH, 19);
  ctx.clip();
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(barX, barY, splitW, barH);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(barX + splitW, barY, barW - splitW, barH);
  ctx.restore();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${pctA}%`, barX + 18, barY + 27);
  ctx.textAlign = 'right';
  ctx.fillText(`${pctB}%`, barX + barW - 18, barY + 27);

  // Radar hexagonal en canvas
  const rcx = W / 2;
  const rcy = 812;
  const rad = 166;
  const pt = (idx, val) => {
    const ang = (Math.PI * 2 * idx) / RADAR_AXES.length - Math.PI / 2;
    const ratio = Math.max(0, Math.min(1, (Number(val) || 0) / 100));
    return [rcx + Math.cos(ang) * rad * ratio, rcy + Math.sin(ang) * rad * ratio];
  };

  [25, 50, 75, 100].forEach((pct) => {
    ctx.beginPath();
    RADAR_AXES.forEach((_, i) => {
      const [x, y] = pt(i, pct);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(186, 201, 222, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  RADAR_AXES.forEach((lbl, i) => {
    const [ex, ey] = pt(i, 100);
    const [tx, ty] = pt(i, 118);
    ctx.beginPath();
    ctx.moveTo(rcx, rcy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = 'rgba(186, 201, 222, 0.22)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f7fb';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(lbl, tx, ty + 6);
  });

  const drawPoly = (attrs, stroke, fill) => {
    ctx.beginPath();
    RADAR_AXES.forEach((lbl, i) => {
      const [x, y] = pt(i, attrs[lbl]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  };
  drawPoly(ratingA.attrs, '#f43f5e', 'rgba(244, 63, 94, 0.28)');
  drawPoly(ratingB.attrs, '#38bdf8', 'rgba(56, 189, 248, 0.26)');

  // Caja de comentario humorístico
  drawRoundedRect(ctx, 84, 1044, W - 168, 178, 22);
  ctx.fillStyle = 'rgba(16, 28, 51, 0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
  ctx.stroke();

  ctx.textAlign = 'center';
  if (commentary) {
    ctx.fillStyle = '#f2cf66';
    ctx.font = '800 30px "Barlow Condensed", Arial, sans-serif';
    ctx.fillText(commentary.headline, W / 2, 1094);
    ctx.fillStyle = '#dce6f4';
    ctx.font = '500 22px "Inter", Arial, sans-serif';
    const lines = wrapCanvasText(ctx, commentary.body, W - 230).slice(0, 3);
    lines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, 1134 + idx * 30);
    });
  }

  ctx.fillStyle = '#bac9de';
  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.fillText(
    `“${CLAN_CONFIG.motto}”${meta.lastUpdated ? ` · ${meta.lastUpdated}` : ''}`,
    W / 2,
    1278
  );

  const filename = `mancosquad-duelo-${slugify(a.nickname)}-vs-${slugify(b.nickname)}.png`;
  return shareOrDownloadCanvas(
    canvas,
    filename,
    `${a.nickname} vs ${b.nickname} · MANCOSQUAD`,
    `${a.nickname} (${pctA}%) vs ${b.nickname} (${pctB}%) — ${commentary?.headline || 'Duelo 1 vs 1'}`
  );
}
