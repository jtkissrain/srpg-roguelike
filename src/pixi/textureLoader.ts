// ============================================================================
// PixiJS v8 Smart Texture Loader + Realistic Metallic 2:3 Standee Fallback
// Zero errors when PNGs are missing; hot-loads real 512x768 PNGs when present.
// ============================================================================

import { Application, Texture } from 'pixi.js';
import type { ClassDef, Faction, TerrainType } from '../engine/types';
import { classRegistry } from '../engine/registries';
import { BACKGROUND_ASSETS, PORTRAIT_DIMENSIONS, TILE_ASSETS } from '../data/assets';

export type AssetLoadStatus = 'loaded' | 'fallback';

type RawDrawable = HTMLImageElement | HTMLCanvasElement;

// Raw 2D sources (HTMLImageElement / HTMLCanvasElement) are GPU-independent and safe to cache globally
const rawSourceCache = new Map<string, RawDrawable>();
const pendingRawLoads = new Map<string, Promise<{ source: RawDrawable; isFallback: boolean }>>();
// GPU Textures are isolated per PixiJS Application so destroying one WebGL context never breaks another
const perAppTextureCache = new WeakMap<Application, Map<string, Texture>>();

const previewUrlCache = new Map<string, string>();
const assetStatusMap = new Map<string, AssetLoadStatus>();
const portraitVersionMap = new Map<string, number>();

function appendCacheBuster(path: string, version?: number): string {
  if (!version) return path;
  return `${path}${path.includes('?') ? '&' : '?'}v=${version}`;
}

/**
 * Clears cached images & preview URLs for a portrait after local disk upload/delete
 * so both React <img> elements and PixiJS canvases hot-reload the updated PNG immediately!
 */
export function invalidatePortraitCache(
  classId: string,
  faction: Faction,
  variant?: 'idle' | 'attack'
): void {
  const variants: Array<'idle' | 'attack'> = variant ? [variant] : ['idle', 'attack'];
  const stamp = Date.now();
  for (const v of variants) {
    const key = `portrait:${faction}:${classId}:${v}`;
    rawSourceCache.delete(key);
    pendingRawLoads.delete(key);
    previewUrlCache.delete(key);
    assetStatusMap.delete(key);
    portraitVersionMap.set(key, stamp);
  }
}

function getAppTextureMap(app: Application): Map<string, Texture> {
  let map = perAppTextureCache.get(app);
  if (!map) {
    map = new Map<string, Texture>();
    perAppTextureCache.set(app, map);
  }
  return map;
}

export function disposeAppTextures(app: Application): void {
  const map = perAppTextureCache.get(app);
  if (!map) return;
  for (const tex of map.values()) {
    if (tex !== Texture.WHITE && !tex.destroyed) {
      tex.destroy(true);
    }
  }
  map.clear();
  perAppTextureCache.delete(app);
}

function loadHtmlImage(src: string, timeoutMs = 5000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => finish(null), timeoutMs);
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish(img);
      } else {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function drawHeraldicEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: ClassDef['heraldry']['emblem'],
  cx: number,
  cy: number,
  r: number,
  color: string,
  accent: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = accent;
  ctx.fillStyle = color;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Subtle etched metallic medallion halo behind emblem
  const halo = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.15);
  halo.addColorStop(0, 'rgba(240, 200, 120, 0.22)');
  halo.addColorStop(0.65, 'rgba(20, 16, 12, 0.35)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.fillStyle = color;

  switch (emblem) {
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(r * 0.72, -r * 0.58);
      ctx.lineTo(r * 0.65, r * 0.12);
      ctx.quadraticCurveTo(r * 0.45, r * 0.65, 0, r * 0.92);
      ctx.quadraticCurveTo(-r * 0.45, r * 0.65, -r * 0.65, r * 0.12);
      ctx.lineTo(-r * 0.72, -r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center cross inlay
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.65);
      ctx.lineTo(0, r * 0.72);
      ctx.moveTo(-r * 0.46, -r * 0.12);
      ctx.lineTo(r * 0.46, -r * 0.12);
      ctx.stroke();
      break;
    }

    case 'sword': {
      // Longsword angled slightly right
      ctx.rotate(-0.22);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 0.14, -r * 0.62);
      ctx.lineTo(r * 0.1, r * 0.36);
      ctx.lineTo(-r * 0.1, r * 0.36);
      ctx.lineTo(-r * 0.14, -r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crossguard
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, r * 0.36);
      ctx.lineTo(r * 0.48, r * 0.36);
      ctx.lineWidth = 9;
      ctx.stroke();
      // Grip & pommel
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.38);
      ctx.lineTo(0, r * 0.78);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.84, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'halberd': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(0, r * 0.92);
      ctx.lineWidth = 7;
      ctx.stroke();
      // Axe blade
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.56);
      ctx.quadraticCurveTo(r * 0.68, -r * 0.45, r * 0.58, r * 0.08);
      ctx.quadraticCurveTo(r * 0.25, -r * 0.05, 0, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Back spike
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.35);
      ctx.lineTo(-r * 0.5, -r * 0.22);
      ctx.lineTo(0, -r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bow': {
      ctx.beginPath();
      ctx.arc(-r * 0.15, 0, r * 0.76, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.lineWidth = 7;
      ctx.stroke();
      // Bowstring
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.02, -r * 0.75);
      ctx.lineTo(-r * 0.38, 0);
      ctx.lineTo(-r * 0.02, r * 0.75);
      ctx.stroke();
      // Arrow pointing right
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, 0);
      ctx.lineTo(r * 0.82, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.88, 0);
      ctx.lineTo(r * 0.56, -r * 0.18);
      ctx.lineTo(r * 0.64, 0);
      ctx.lineTo(r * 0.56, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'flame': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.bezierCurveTo(r * 0.55, -r * 0.4, r * 0.7, r * 0.42, 0, r * 0.85);
      ctx.bezierCurveTo(-r * 0.7, r * 0.42, -r * 0.55, -r * 0.4, 0, -r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.32);
      ctx.bezierCurveTo(r * 0.28, 0, r * 0.28, r * 0.48, 0, r * 0.65);
      ctx.bezierCurveTo(-r * 0.28, r * 0.48, -r * 0.28, 0, 0, -r * 0.32);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'cross': {
      const w = r * 0.22;
      ctx.beginPath();
      ctx.moveTo(-w, -r * 0.85);
      ctx.lineTo(w, -r * 0.85);
      ctx.lineTo(w, -w);
      ctx.lineTo(r * 0.72, -w);
      ctx.lineTo(r * 0.72, w);
      ctx.lineTo(w, w);
      ctx.lineTo(w, r * 0.88);
      ctx.lineTo(-w, r * 0.88);
      ctx.lineTo(-w, w);
      ctx.lineTo(-r * 0.72, w);
      ctx.lineTo(-r * 0.72, -w);
      ctx.lineTo(-w, -w);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'lance': {
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 0.2, r * 0.45);
      ctx.lineTo(-r * 0.2, r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Pennant flag
      ctx.beginPath();
      ctx.moveTo(r * 0.08, -r * 0.48);
      ctx.lineTo(r * 0.65, -r * 0.32);
      ctx.lineTo(r * 0.14, -r * 0.08);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      break;
    }

    case 'skull': {
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.56, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.lineTo(r * 0.34, r * 0.52);
      ctx.lineTo(-r * 0.34, r * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0c0b0a';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.08, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.08, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crown': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.42);
      ctx.lineTo(-r * 0.8, -r * 0.38);
      ctx.lineTo(-r * 0.3, r * 0.02);
      ctx.lineTo(0, -r * 0.68);
      ctx.lineTo(r * 0.3, r * 0.02);
      ctx.lineTo(r * 0.8, -r * 0.38);
      ctx.lineTo(r * 0.7, r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-r * 0.7, r * 0.42, r * 1.4, r * 0.24);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'hex': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 2;
        const px = Math.cos(ang) * r * 0.78;
        const py = Math.sin(ang) * r * 0.78;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner arcane eye
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, 0);
      ctx.quadraticCurveTo(0, -r * 0.35, r * 0.45, 0);
      ctx.quadraticCurveTo(0, r * 0.35, -r * 0.45, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Generates a realistic dark-medieval forged metallic 2:3 standee (512x768)
 * with transparent edges, Gothic arch frame, engraved rivets, heraldry crest,
 * class name, English subtitle, and tier badge.
 */
export function createFallbackStandeeCanvas(cls: ClassDef): HTMLCanvasElement {
  const W = PORTRAIT_DIMENSIONS.width;
  const H = PORTRAIT_DIMENSIONS.height;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  const padX = 46;
  const topY = 38;
  const botY = H - 34;
  const innerW = W - padX * 2;
  const archR = innerW / 2;

  // Helper: Gothic pointed arch standee silhouette
  const traceGothicPlaque = (inset: number) => {
    const l = padX + inset;
    const r = W - padX - inset;
    const midX = W / 2;
    const shoulderY = topY + archR * 0.88 + inset * 0.6;
    const apexY = topY + inset;
    const bottom = botY - inset;

    ctx.beginPath();
    ctx.moveTo(midX, apexY);
    ctx.quadraticCurveTo(r + 8 - inset * 0.4, topY + 60 + inset, r, shoulderY);
    ctx.lineTo(r, bottom - 26);
    ctx.lineTo(r - 22, bottom);
    ctx.lineTo(l + 22, bottom);
    ctx.lineTo(l, bottom - 26);
    ctx.lineTo(l, shoulderY);
    ctx.quadraticCurveTo(l - 8 + inset * 0.4, topY + 60 + inset, midX, apexY);
    ctx.closePath();
  };

  // 1. Subtle drop shadow for standee plate
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;

  // Outer forged iron & bronze rim
  const rimGrad = ctx.createLinearGradient(0, topY, W, botY);
  rimGrad.addColorStop(0, '#5a4d3c');
  rimGrad.addColorStop(0.28, cls.heraldry.accentColor);
  rimGrad.addColorStop(0.55, '#3b332b');
  rimGrad.addColorStop(0.85, cls.heraldry.accentColor);
  rimGrad.addColorStop(1, '#26201a');

  traceGothicPlaque(0);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.restore();

  // 2. Inner dark slate/metallic body
  ctx.save();
  traceGothicPlaque(12);
  ctx.clip();

  const bodyGrad = ctx.createLinearGradient(0, topY, 0, botY);
  bodyGrad.addColorStop(0, cls.heraldry.primaryColor);
  bodyGrad.addColorStop(0.55, cls.heraldry.secondaryColor);
  bodyGrad.addColorStop(1, '#0e0c0b');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle metallic brushed diagonal sheen
  const sheen = ctx.createLinearGradient(0, topY, W, H * 0.65);
  sheen.addColorStop(0, 'rgba(255, 240, 210, 0.13)');
  sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(0.5, 'rgba(255, 224, 165, 0.08)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Subtle medieval stonework horizontal etching lines
  ctx.strokeStyle = 'rgba(255, 232, 184, 0.05)';
  ctx.lineWidth = 1;
  for (let y = topY + 60; y < botY; y += 28) {
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(W - padX, y);
    ctx.stroke();
  }

  // Right-facing directional chevron watermark (subtle reminder that default facing is Right)
  ctx.fillStyle = 'rgba(255, 230, 180, 0.055)';
  ctx.beginPath();
  ctx.moveTo(W * 0.62, H * 0.22);
  ctx.lineTo(W * 0.78, H * 0.42);
  ctx.lineTo(W * 0.62, H * 0.62);
  ctx.lineTo(W * 0.69, H * 0.42);
  ctx.closePath();
  ctx.fill();

  // Inner filigree border
  traceGothicPlaque(22);
  ctx.strokeStyle = 'rgba(225, 192, 126, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 3. Top Roman Tier Crest
  ctx.fillStyle = 'rgba(15, 13, 11, 0.85)';
  ctx.beginPath();
  ctx.arc(W / 2, topY + 78, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = cls.heraldry.accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8e7c2';
  ctx.font = 'bold 26px Cinzel, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cls.heraldry.romanTier, W / 2, topY + 79);

  // 4. Center Heraldic Emblem
  drawHeraldicEmblem(
    ctx,
    cls.heraldry.emblem,
    W / 2,
    H * 0.41,
    108,
    cls.heraldry.primaryColor,
    cls.heraldry.accentColor
  );

  // 5. Engraved Nameplate Banner (Bottom third)
  const plateY = H * 0.67;
  const plateH = 148;
  const plateGrad = ctx.createLinearGradient(0, plateY, 0, plateY + plateH);
  plateGrad.addColorStop(0, 'rgba(18, 15, 13, 0.92)');
  plateGrad.addColorStop(0.5, 'rgba(30, 24, 19, 0.96)');
  plateGrad.addColorStop(1, 'rgba(14, 11, 10, 0.96)');
  ctx.fillStyle = plateGrad;
  ctx.fillRect(padX + 14, plateY, innerW - 28, plateH);

  // Gold horizontal dividers
  ctx.strokeStyle = cls.heraldry.accentColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(padX + 24, plateY);
  ctx.lineTo(W - padX - 24, plateY);
  ctx.moveTo(padX + 24, plateY + plateH);
  ctx.lineTo(W - padX - 24, plateY + plateH);
  ctx.stroke();

  // Chinese Class Name
  ctx.fillStyle = '#f6ebd4';
  ctx.font = 'bold 42px "Noto Serif SC", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cls.name, W / 2, plateY + 52);

  // English Name
  ctx.fillStyle = cls.heraldry.accentColor;
  ctx.font = '600 20px Cinzel, Georgia, serif';
  ctx.fillText(cls.englishName.toUpperCase(), W / 2, plateY + 96);

  // Subtitle / Role tag
  ctx.fillStyle = '#a89b84';
  ctx.font = '600 18px "Noto Serif SC", serif';
  ctx.fillText(`◆ ${cls.title} ◆`, W / 2, plateY + 128);

  // Forged steel rivets on frame corners
  const rivets = [
    [padX + 34, botY - 52],
    [W - padX - 34, botY - 52],
    [padX + 34, topY + archR * 0.92],
    [W - padX - 34, topY + archR * 0.92],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#221c16';
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cls.heraldry.accentColor;
    ctx.beginPath();
    ctx.arc(rx - 1, ry - 1, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 6. Heavy metallic standee foot pedestal
  ctx.fillStyle = '#1b1714';
  ctx.strokeStyle = cls.heraldry.accentColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(padX + 12, botY - 12);
  ctx.lineTo(W - padX - 12, botY - 12);
  ctx.lineTo(W - padX + 10, botY + 14);
  ctx.lineTo(padX - 10, botY + 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return canvas;
}

/**
 * Generates a realistic dark medieval fantasy side-view battlefield background (1600x900)
 * when the corresponding image file is not yet placed in public/assets/backgrounds/.
 */
export function createFallbackBackgroundCanvas(backgroundId: string): HTMLCanvasElement {
  const spec = BACKGROUND_ASSETS[backgroundId] ?? BACKGROUND_ASSETS.bg_ashen_plains;
  const pal = spec.fallbackPalette;

  const W = 1600;
  const H = 900;
  const horizonY = Math.round(H * 0.48);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 1. Atmospheric Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.6, pal.skyMid);
  sky.addColorStop(1, pal.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY + 20);

  // Moon / Eclipse Glow
  const moonX = W * 0.5;
  const moonY = H * 0.22;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 280);
  moonGlow.addColorStop(0, 'rgba(255, 224, 175, 0.42)');
  moonGlow.addColorStop(0.3, `${pal.fogColor}55`);
  moonGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, W, horizonY + 40);

  ctx.fillStyle = pal.silhouetteStyle === 'cathedral' ? '#a62a2a' : '#d8c5a0';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
  ctx.fill();
  if (pal.silhouetteStyle === 'cathedral') {
    ctx.fillStyle = '#18090c';
    ctx.beginPath();
    ctx.arc(moonX - 10, moonY - 4, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Distant Mountains & Ruins Silhouette
  ctx.fillStyle = '#141112';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= W; x += 40) {
    const ridge =
      Math.sin(x * 0.0045) * 48 +
      Math.cos(x * 0.011) * 28 +
      Math.sin(x * 0.023) * 12;
    ctx.lineTo(x, horizonY - 38 - Math.abs(ridge));
  }
  ctx.lineTo(W, horizonY);
  ctx.closePath();
  ctx.fill();

  // Midground architectural silhouettes based on biome
  ctx.fillStyle = '#0d0b0c';
  if (pal.silhouetteStyle === 'citadel' || pal.silhouetteStyle === 'cathedral') {
    const towers = [160, 340, 620, 980, 1260, 1440];
    for (const tx of towers) {
      const th = 90 + ((tx * 17) % 110);
      const tw = 56 + ((tx * 7) % 36);
      ctx.fillRect(tx - tw / 2, horizonY - th, tw, th + 8);
      if (pal.silhouetteStyle === 'cathedral') {
        // Pointed Gothic spire
        ctx.beginPath();
        ctx.moveTo(tx - tw / 2, horizonY - th);
        ctx.lineTo(tx, horizonY - th - 72);
        ctx.lineTo(tx + tw / 2, horizonY - th);
        ctx.closePath();
        ctx.fill();
      } else {
        // Battlements
        for (let bx = tx - tw / 2; bx < tx + tw / 2; bx += 16) {
          ctx.fillRect(bx, horizonY - th - 12, 9, 12);
        }
      }
    }
  } else if (pal.silhouetteStyle === 'forest') {
    for (let x = 30; x < W; x += 68) {
      const h = 85 + ((x * 31) % 95);
      ctx.beginPath();
      ctx.moveTo(x, horizonY - h);
      ctx.lineTo(x + 36, horizonY + 5);
      ctx.lineTo(x - 36, horizonY + 5);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Ruined arches & broken banners
    const arches = [210, 520, 1080, 1380];
    for (const ax of arches) {
      ctx.fillRect(ax - 22, horizonY - 115, 16, 120);
      ctx.fillRect(ax + 34, horizonY - 90, 16, 95);
      ctx.fillRect(ax - 26, horizonY - 122, 78, 14);
    }
  }

  // 3. Perspective Ground Plane
  const ground = ctx.createLinearGradient(0, horizonY, 0, H);
  ground.addColorStop(0, pal.groundFar);
  ground.addColorStop(0.45, '#1c1713');
  ground.addColorStop(1, pal.groundNear);
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  // Perspective battlefield lines converging to horizon center
  ctx.strokeStyle = 'rgba(210, 178, 125, 0.08)';
  ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 32, horizonY);
    ctx.lineTo(W / 2 + i * 240, H);
    ctx.stroke();
  }

  // Horizontal perspective depth rings
  for (let i = 1; i <= 7; i++) {
    const t = Math.pow(i / 7, 1.7);
    const y = horizonY + t * (H - horizonY);
    ctx.strokeStyle = `rgba(210, 178, 125, ${0.035 + t * 0.05})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Horizon atmospheric mist band
  const mist = ctx.createLinearGradient(0, horizonY - 40, 0, horizonY + 95);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(0.45, `${pal.fogColor}44`);
  mist.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 40, W, 135);

  // Subtle dark vignette around edges
  const vig = ctx.createRadialGradient(W / 2, H * 0.54, W * 0.28, W / 2, H * 0.54, W * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5,4,4,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  return canvas;
}

async function loadPortraitRawSource(
  classId: string,
  variant: 'idle' | 'attack',
  faction: Faction = 'player'
): Promise<{ source: RawDrawable | null; isFallback: boolean }> {
  const key = `portrait:${faction}:${classId}:${variant}`;
  const cached = rawSourceCache.get(key);
  if (cached) {
    return { source: cached, isFallback: assetStatusMap.get(key) === 'fallback' };
  }

  const pending = pendingRawLoads.get(key);
  if (pending) return pending;

  const cls = classRegistry.get(classId);
  if (!cls) {
    return { source: null, isFallback: true };
  }

  const promise = (async (): Promise<{ source: RawDrawable; isFallback: boolean }> => {
    // Strictly separate player PNGs and enemy PNGs (never reuse player PNG for enemy units)
    const targetPath =
      faction === 'enemy'
        ? variant === 'attack'
          ? cls.portraitEnemyAttack
          : cls.portraitEnemyIdle
        : variant === 'attack'
        ? cls.portraitAttack
        : cls.portraitIdle;

    if (targetPath) {
      const ver = portraitVersionMap.get(key);
      const versionedPath = appendCacheBuster(targetPath, ver);
      const img = await loadHtmlImage(versionedPath);
      if (img) {
        rawSourceCache.set(key, img);
        assetStatusMap.set(key, 'loaded');
        previewUrlCache.set(key, versionedPath);
        return { source: img, isFallback: false };
      }
    }

    // If attack variant is missing, reuse SAME-FACTION idle portrait (real enemy/player PNG or fallback standee)
    if (variant === 'attack') {
      const idleRes = await loadPortraitRawSource(classId, 'idle', faction);
      if (idleRes.source) {
        rawSourceCache.set(key, idleRes.source);
        assetStatusMap.set(key, idleRes.isFallback ? 'fallback' : 'loaded');
        return { source: idleRes.source, isFallback: idleRes.isFallback };
      }
    }

    // Fallback: shared procedural 2:3 metallic standee card for this class
    const standeeCacheKey = `standee_canvas:${classId}`;
    let canvas = rawSourceCache.get(standeeCacheKey) as HTMLCanvasElement | undefined;
    if (!canvas) {
      canvas = createFallbackStandeeCanvas(cls);
      rawSourceCache.set(standeeCacheKey, canvas);
    }
    rawSourceCache.set(key, canvas);
    assetStatusMap.set(key, 'fallback');
    previewUrlCache.set(key, canvas.toDataURL('image/jpeg', 0.84));
    return { source: canvas, isFallback: true };
  })();

  pendingRawLoads.set(key, promise);
  const res = await promise;
  pendingRawLoads.delete(key);
  return res;
}

/**
 * Loads portrait texture for a class ('idle' or 'attack') scoped to faction & PixiJS Application.
 * - Player loads: /assets/portraits/<classId>_idle.png
 * - Enemy loads:  /assets/portraits/enemy/<classId>_idle.png (never shares player PNG!)
 * - Missing PNG gracefully falls back to the class's procedural 2:3 metallic standee.
 */
export async function getClassPortraitTexture(
  classId: string,
  variant: 'idle' | 'attack' = 'idle',
  app?: Application,
  faction: Faction = 'player'
): Promise<{ texture: Texture; isFallback: boolean }> {
  const key = `portrait:${faction}:${classId}:${variant}`;

  if (app) {
    const appMap = getAppTextureMap(app);
    const existing = appMap.get(key);
    if (existing && !existing.destroyed) {
      return { texture: existing, isFallback: assetStatusMap.get(key) === 'fallback' };
    }
  }

  const { source, isFallback } = await loadPortraitRawSource(classId, variant, faction);
  if (!source) {
    return { texture: Texture.WHITE, isFallback: true };
  }

  const tex = Texture.from(source, true);
  if (app) {
    getAppTextureMap(app).set(key, tex);
  }
  return { texture: tex, isFallback };
}

/** Optional terrain tile texture override (returns null if custom PNG is not present) */
const tileProbeCache = new Map<TerrainType, HTMLImageElement | null>();

export async function getOptionalTerrainTileTexture(
  terrain: TerrainType,
  app?: Application
): Promise<Texture | null> {
  const key = `tile:${terrain}`;
  if (app) {
    const existing = getAppTextureMap(app).get(key);
    if (existing && !existing.destroyed) return existing;
  }

  let img: HTMLImageElement | null;
  if (tileProbeCache.has(terrain)) {
    img = tileProbeCache.get(terrain) ?? null;
  } else {
    img = await loadHtmlImage(TILE_ASSETS[terrain]);
    tileProbeCache.set(terrain, img);
    assetStatusMap.set(key, img ? 'loaded' : 'fallback');
  }

  if (!img) return null;
  const tex = Texture.from(img, true);
  if (app) {
    getAppTextureMap(app).set(key, tex);
  }
  return tex;
}

async function loadBackgroundRawSource(
  backgroundId: string
): Promise<{ source: RawDrawable; isFallback: boolean }> {
  const key = `bg:${backgroundId}`;
  const cached = rawSourceCache.get(key);
  if (cached) {
    return { source: cached, isFallback: assetStatusMap.get(key) === 'fallback' };
  }

  const pending = pendingRawLoads.get(key);
  if (pending) return pending;

  const promise = (async (): Promise<{ source: RawDrawable; isFallback: boolean }> => {
    const spec = BACKGROUND_ASSETS[backgroundId] ?? BACKGROUND_ASSETS.bg_ashen_plains;
    const img = await loadHtmlImage(spec.path);
    if (img) {
      rawSourceCache.set(key, img);
      assetStatusMap.set(key, 'loaded');
      return { source: img, isFallback: false };
    }

    const canvas = createFallbackBackgroundCanvas(backgroundId);
    rawSourceCache.set(key, canvas);
    assetStatusMap.set(key, 'fallback');
    return { source: canvas, isFallback: true };
  })();

  pendingRawLoads.set(key, promise);
  const res = await promise;
  pendingRawLoads.delete(key);
  return res;
}

export async function getBattleBackgroundTexture(
  backgroundId: string,
  app?: Application
): Promise<Texture> {
  const key = `bg:${backgroundId}`;
  if (app) {
    const appMap = getAppTextureMap(app);
    const existing = appMap.get(key);
    if (existing && !existing.destroyed) return existing;
  }

  const { source } = await loadBackgroundRawSource(backgroundId);
  const tex = Texture.from(source, true);
  if (app) {
    getAppTextureMap(app).set(key, tex);
  }
  return tex;
}

/**
 * Synchronous / cached preview image URL for React UI components (Barracks, Cards, Codex).
 * Generates the realistic metallic 2:3 standee data URL immediately if real PNG hasn't loaded yet.
 */
export function getPortraitDataUrlSync(
  classId: string,
  faction: Faction = 'player'
): string {
  const key = `portrait:${faction}:${classId}:idle`;
  const cached = previewUrlCache.get(key);
  if (cached) return cached;

  const cls = classRegistry.get(classId);
  if (!cls) return '';
  const standeeCacheKey = `standee_canvas:${classId}`;
  let canvas = rawSourceCache.get(standeeCacheKey) as HTMLCanvasElement | undefined;
  if (!canvas) {
    canvas = createFallbackStandeeCanvas(cls);
    rawSourceCache.set(standeeCacheKey, canvas);
  }
  const url = canvas.toDataURL('image/jpeg', 0.84);
  previewUrlCache.set(key, url);
  // Probe real faction PNG asynchronously without allocating a WebGL texture
  void loadPortraitRawSource(classId, 'idle', faction);
  return url;
}

export function getAssetLoadStatus(
  classId: string,
  variant: 'idle' | 'attack' = 'idle',
  faction: Faction = 'player'
): AssetLoadStatus {
  return assetStatusMap.get(`portrait:${faction}:${classId}:${variant}`) ?? 'fallback';
}
