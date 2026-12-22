import type { SpriteConfig } from '@/types';

export const TILE = 48;

export type Dir = 'down' | 'up' | 'left' | 'right';

const OUTLINE = '#7c8ba1';

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cfg: SpriteConfig,
  dir: Dir,
  walkFrame: number,
  scale = 2,
) {
  const u = scale;
  const bob = walkFrame === 1 ? -0.5 * u : walkFrame === 2 ? -0.2 * u : 0;
  const px = cx - 8 * u;
  const py = cy - 20 * u + bob;

  const skin = cfg.skin;
  const hair = cfg.hair;
  const top = cfg.top;
  const bottom = cfg.bottom ?? '#5b6470';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, 0.7 * u);

  // shadow stays on the ground
  ctx.save();
  ctx.strokeStyle = 'transparent';
  ctx.fillStyle = 'rgba(100,116,139,0.16)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 0.6 * u, 6.5 * u, 2.2 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // legs (skirt for female)
  ctx.fillStyle = bottom;
  if (cfg.gender === 'f') {
    rr(ctx, px + 4 * u, py + 14 * u, 8 * u, 4.6 * u, 2 * u);
    ctx.fill();
    ctx.stroke();
  } else {
    rr(ctx, px + 4.8 * u, py + 14.4 * u, 2.6 * u, 5.6 * u, 1.3 * u);
    ctx.fill();
    ctx.stroke();
    rr(ctx, px + 8.6 * u, py + 14.4 * u, 2.6 * u, 5.6 * u, 1.3 * u);
    ctx.fill();
    ctx.stroke();
  }

  // shoes
  ctx.fillStyle = '#5b6e83';
  rr(ctx, px + 4.3 * u, py + 19.3 * u, 3.6 * u, 1.9 * u, 0.95 * u);
  ctx.fill();
  ctx.stroke();
  rr(ctx, px + 8.1 * u, py + 19.3 * u, 3.6 * u, 1.9 * u, 0.95 * u);
  ctx.fill();
  ctx.stroke();

  // body
  ctx.fillStyle = top;
  rr(ctx, px + 3.8 * u, py + 7.5 * u, 8.4 * u, 8 * u, 2.8 * u);
  ctx.fill();
  ctx.stroke();

  // coat placket
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(1, 0.5 * u);
  ctx.beginPath();
  ctx.moveTo(cx, py + 8.6 * u);
  ctx.lineTo(cx, py + 14.6 * u);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, 0.7 * u);

  // arms
  const swing = walkFrame === 1 ? 0.9 * u : walkFrame === 2 ? -0.9 * u : 0;
  ctx.fillStyle = top;
  rr(ctx, px + 1.6 * u, py + 8 * u + swing, 2.2 * u, 6.2 * u, 1.1 * u);
  ctx.fill();
  ctx.stroke();
  rr(ctx, px + 12.2 * u, py + 8 * u - swing, 2.2 * u, 6.2 * u, 1.1 * u);
  ctx.fill();
  ctx.stroke();

  // hands
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(px + 2.7 * u, py + 14.6 * u, 1.35 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + 13.3 * u, py + 14.6 * u, 1.35 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(cx, py + 4.6 * u, 4.4 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // hair
  ctx.fillStyle = hair;
  if (cfg.gender === 'f' && dir === 'down') {
    ctx.beginPath();
    ctx.arc(cx, py + 4.2 * u, 5.3 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(cx, py + 5.2 * u, 4.1 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (dir === 'up') {
    ctx.beginPath();
    ctx.arc(cx, py + 4.2 * u, 4.5 * u, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx, py + 4.2 * u, 4.5 * u, Math.PI, Math.PI * 2);
    ctx.fill();
    rr(ctx, px + 3.7 * u, py + 3.1 * u, 8.6 * u, 1.7 * u, 0.85 * u);
    ctx.fill();
    if (dir !== 'down') {
      const patchX = dir === 'left' ? px + 3.7 * u : px + 9.7 * u;
      rr(ctx, patchX, py + 1.4 * u, 2.9 * u, 3.4 * u, 1.4 * u);
      ctx.fill();
    }
  }

  // face
  ctx.fillStyle = '#3b4a5c';
  if (dir === 'down') {
    ctx.beginPath();
    ctx.arc(cx - 1.7 * u, py + 5.3 * u, 0.55 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 1.7 * u, py + 5.3 * u, 0.55 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b4a5c';
    ctx.lineWidth = Math.max(1, 0.45 * u);
    ctx.beginPath();
    ctx.arc(cx, py + 5.6 * u, 1.5 * u, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // blush
    ctx.fillStyle = 'rgba(244,114,182,0.3)';
    ctx.beginPath();
    ctx.arc(cx - 3 * u, py + 6.3 * u, 0.95 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 3 * u, py + 6.3 * u, 0.95 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (dir !== 'up') {
    const ex = dir === 'left' ? cx - 2.1 * u : cx + 2.1 * u;
    ctx.beginPath();
    ctx.arc(ex, py + 5.3 * u, 0.55 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawFurniture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: string,
) {
  const px = x * TILE;
  const py = y * TILE;
  const pw = w * TILE;
  const ph = h * TILE;
  const pad = 4;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a8b8c8';
  ctx.lineWidth = 2;

  if (kind === 'desk') {
    ctx.fillStyle = '#e9cd9e';
    rr(ctx, px + pad, py + pad, pw - 2 * pad, ph - 2 * pad, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f6e4c2';
    rr(ctx, px + pad + 5, py + pad + 4, pw - 2 * pad - 10, 9, 5);
    ctx.fill();
  } else if (kind === 'chair') {
    ctx.fillStyle = '#a9c6da';
    rr(ctx, px + 8, py + 8, pw - 16, ph - 16, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c6dbe9';
    rr(ctx, px + 8, py + 8, pw - 16, 11, 8);
    ctx.fill();
  } else if (kind === 'bed') {
    ctx.fillStyle = '#ffffff';
    rr(ctx, px + pad, py + pad, pw - 2 * pad, ph - 2 * pad, 14);
    ctx.fill();
    ctx.stroke();
    const tall = ph > 60;
    ctx.fillStyle = '#bfe0f5';
    rr(ctx, px + pad + 5, py + pad + (tall ? 20 : 12), pw - 2 * pad - 10, ph - 2 * pad - (tall ? 25 : 17), 10);
    ctx.fill();
    ctx.fillStyle = '#eef6fb';
    rr(ctx, px + pad + 5, py + pad + 5, pw - 2 * pad - 10, 13, 7);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'cabinet') {
    ctx.fillStyle = '#d3e5f0';
    rr(ctx, px + pad, py + pad, pw - 2 * pad, ph - 2 * pad, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#a5bfd2';
    ctx.beginPath();
    ctx.moveTo(px + pw / 2, py + pad + 4);
    ctx.lineTo(px + pw / 2, py + ph - pad - 4);
    ctx.stroke();
    ctx.fillStyle = '#7d9ab0';
    rr(ctx, px + pw / 2 - 8, py + ph / 2 - 2, 5, 4, 2);
    ctx.fill();
    rr(ctx, px + pw / 2 + 3, py + ph / 2 - 2, 5, 4, 2);
    ctx.fill();
  } else if (kind === 'plant') {
    ctx.fillStyle = '#e29578';
    rr(ctx, px + pw / 2 - 10, py + ph - 22, 20, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#66bb6a';
    ctx.beginPath();
    ctx.arc(px + pw / 2 - 11, py + ph - 36, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + pw / 2 + 11, py + ph - 36, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#84cc7e';
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + ph - 50, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'sink') {
    ctx.fillStyle = '#f8fbff';
    rr(ctx, px + pad, py + pad, pw - 2 * pad, ph - 2 * pad, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cfe4f7';
    rr(ctx, px + 11, py + ph / 3, pw - 22, ph / 3, 9);
    ctx.fill();
  }

  ctx.restore();
}

export function drawBalloon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  text: string,
) {
  ctx.save();
  ctx.font = '700 13px Nunito, "Baloo 2", ui-rounded, sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 24;
  const bh = 30;
  const bx = cx - bw / 2;
  const by = topY - bh - 12;

  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#8fa3b8';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(255,255,255,0.97)';

  ctx.beginPath();
  const r = 14;
  ctx.moveTo(bx + r, by);
  ctx.arcTo(bx + bw, by, bx + bw, by + bh, r);
  ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
  ctx.lineTo(cx + 7, by + bh - 1);
  ctx.lineTo(cx, by + bh + 11);
  ctx.lineTo(cx - 7, by + bh - 1);
  ctx.arcTo(bx, by + bh, bx, by, r);
  ctx.arcTo(bx, by, bx + bw, by, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3b4a5c';
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, by + 20);
  ctx.restore();
}
