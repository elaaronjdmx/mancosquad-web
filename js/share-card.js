/**
 * Generador de tarjetas coleccionables en PNG (1080×1350) para compartir en WhatsApp.
 * Usa únicamente datos reales del jugador y su avatar local (`assets/avatars/*.jpg`).
 */

import { CLAN_CONFIG, getMemberByGamertag } from './config.js';
import { formatSignedFixed, formatSignedInt, TIER_META } from './data.js';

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

/**
 * Genera el PNG 1080×1350 del jugador y lo comparte (WhatsApp/móvil) o descarga (escritorio).
 */
export async function sharePlayerCard(player, evo = null, meta = {}) {
  const member = getMemberByGamertag(player.gamertag);
  const tierMeta = TIER_META[player.rankTier] || TIER_META.Silver;
  const W = 1080;
  const H = 1350;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el canvas para la imagen.');

  // Fondo táctico azul marino
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070e1d');
  bg.addColorStop(0.5, '#0b1426');
  bg.addColorStop(1, '#060b16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Cuadrícula sutil de mapa
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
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

  // Halo radial del color del rango
  const glow = ctx.createRadialGradient(W / 2, 390, 40, W / 2, 390, 440);
  glow.addColorStop(0, `${tierMeta.color}44`);
  glow.addColorStop(1, 'rgba(11, 20, 38, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Marco metálico exterior según división
  drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 38);
  ctx.lineWidth = 6;
  ctx.strokeStyle = tierMeta.color;
  ctx.stroke();

  drawRoundedRect(ctx, 58, 58, W - 116, H - 116, 28);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  ctx.stroke();

  // Encabezado MANCOSQUAD
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2cf66';
  ctx.font = '800 58px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(CLAN_CONFIG.name, W / 2, 146);

  ctx.fillStyle = '#a8b9d0';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  const seasonLabel = meta.seasonLabel || CLAN_CONFIG.defaultSeasonLabel;
  ctx.fillText(`${seasonLabel.toUpperCase()} · SQUAD TPP · XBOX`, W / 2, 190);

  // Avatar circular
  const avatarX = W / 2;
  const avatarY = 390;
  const avatarR = 148;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarR + 12, 0, Math.PI * 2);
  ctx.fillStyle = tierMeta.color;
  ctx.fill();
  ctx.restore();

  const img = await loadImage(member.avatarPath);
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
  } else {
    ctx.fillStyle = '#14223a';
    ctx.fillRect(avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '800 110px "Barlow Condensed", Arial, sans-serif';
    ctx.fillText(player.initials || 'MS', avatarX, avatarY + 36);
  }
  ctx.restore();

  // Chip de rango oficial
  const rankText = player.rank.toUpperCase();
  drawRoundedRect(ctx, W / 2 - 150, 565, 300, 56, 28);
  ctx.fillStyle = `${tierMeta.color}33`;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = tierMeta.color;
  ctx.stroke();
  ctx.fillStyle = tierMeta.accent || '#f8fafc';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText(rankText, W / 2, 602);

  // Apodo y Gamertag
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 72px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(player.nickname.toUpperCase(), W / 2, 694);

  ctx.fillStyle = '#a8b9d0';
  ctx.font = '500 28px "JetBrains Mono", monospace';
  ctx.fillText(player.gamertag, W / 2, 738);

  // Cuadrícula de 6 estadísticas reales
  const stats = [
    { label: 'RP ACTUAL', value: player.rp.toLocaleString('es-MX'), accent: '#f2cf66' },
    { label: 'KDA', value: player.kda.toFixed(2), accent: '#38bdf8' },
    { label: 'DAÑO PROM.', value: player.avgDamage.toFixed(1), accent: '#f8fafc' },
    { label: 'WINS', value: String(player.wins), accent: '#f2cf66' },
    { label: 'WIN %', value: `${player.winPct.toFixed(1)}%`, accent: '#34d399' },
    { label: 'K / A / D', value: `${player.kills}/${player.assists}/${player.deaths}`, accent: '#f8fafc' },
  ];

  const cardW = 286;
  const cardH = 152;
  const gapX = 24;
  const gapY = 24;
  const startX = (W - (cardW * 3 + gapX * 2)) / 2;
  const startY = 790;

  stats.forEach((stat, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    drawRoundedRect(ctx, x, y, cardW, cardH, 20);
    ctx.fillStyle = '#111e36';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#293e63';
    ctx.stroke();

    ctx.fillStyle = '#a8b9d0';
    ctx.font = '600 21px "JetBrains Mono", monospace';
    ctx.fillText(stat.label, x + cardW / 2, y + 48);

    ctx.fillStyle = stat.accent;
    ctx.font = '700 46px "JetBrains Mono", monospace';
    ctx.fillText(stat.value, x + cardW / 2, y + 112);
  });

  // Banda de variación semanal si existe
  if (evo && evo.hasComparison) {
    drawRoundedRect(ctx, startX, 1148, cardW * 3 + gapX * 2, 66, 16);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(
      `SEMANA: ${formatSignedInt(evo.deltaRp)} RP · ${formatSignedFixed(evo.deltaKda, 2)} KDA · ${formatSignedInt(evo.deltaWins)} Wins`,
      W / 2,
      1189
    );
  }

  // Pie de tarjeta
  ctx.fillStyle = '#f2cf66';
  ctx.font = 'italic 600 26px "Inter", Arial, sans-serif';
  ctx.fillText(`“${CLAN_CONFIG.motto}”`, W / 2, 1262);

  if (meta.lastUpdated) {
    ctx.fillStyle = '#a8b9d0';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText(`Actualizado: ${meta.lastUpdated}`, W / 2, 1296);
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No se pudo exportar la imagen PNG.');

  const slug = player.nickname
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `mancosquad-${slug || 'jugador'}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  // Móvil / navegadores con Web Share Level 2 (directo a WhatsApp)
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `${player.nickname} · MANCOSQUAD`,
        text: `${player.nickname} (${player.rank} · ${player.rp.toLocaleString('es-MX')} RP · ${player.kda.toFixed(2)} KDA) — MANCOSQUAD`,
      });
      return { mode: 'share', filename };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { mode: 'cancelled', filename };
      }
      // Si falla share, cae a descarga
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
