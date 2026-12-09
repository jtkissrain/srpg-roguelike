// ============================================================================
// PixiJS v8 Side-View 2D Auto-Battle Theater (Unicorn Overlord Presentation)
// Features:
// - 3x3 left (player) vs 3x3 right (enemy, horizontally flipped scale.x = -1)
// - Depth perspective scaling & ground foot shadows
// - Idle breathing easing, forward lunge, optional portraitAttack swap
// - Guard Intercept dash, slash arcs, arrow volleys, magic bursts & particles
// - Impact hit-stop (顿帧), white flash, damped shake, realistic floating damage
// - Supports 1x / 2x playback speed & instant Skip
// ============================================================================

import { Application, Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type {
  BattleResult,
  CombatEvent,
  CombatUnitSnapshot,
  SkillVfxSpec,
} from '../engine/types';
import { STATUS_METADATA } from '../engine/statCalculator';
import {
  disposeAppTextures,
  getBattleBackgroundTexture,
  getClassPortraitTexture,
} from './textureLoader';
import { soundEngine } from '../audio/soundEngine';

interface UnitActor {
  snapshot: CombatUnitSnapshot;
  container: Container;
  sprite: Sprite;
  flashOverlay: Graphics;
  shadow: Graphics;
  hud: Container;
  hpFill: Graphics;
  shieldFill: Graphics;
  pointsText: Text;
  idleTex: Sprite['texture'];
  attackTex: Sprite['texture'];
  baseX: number;
  baseY: number;
  baseScale: number;
  facingSign: 1 | -1;
  breathPhase: number;
  shakeTimer: number;
  shakeAmp: number;
  flashTimer: number;
  dead: boolean;
}

interface ActiveParticle {
  gfx: Graphics;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
}

interface FloatingNumber {
  text: Text;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface TransientEffect {
  gfx: Graphics;
  life: number;
  maxLife: number;
  onUpdate: (t: number, gfx: Graphics) => void;
}

interface ActiveTween {
  elapsed: number;
  duration: number;
  onUpdate: (t: number) => void;
  onComplete?: () => void;
}

export interface BattleStageCallbacks {
  onBannerChange: (banner: { title: string; subtitle: string; color: string } | null) => void;
  onLogLine: (line: string) => void;
  onPlaybackComplete: () => void;
}

export class BattleStageScene {
  private app: Application;
  private result: BattleResult;
  private callbacks: BattleStageCallbacks;

  private stageContainer = new Container();
  private bgLayer = new Container();
  private ambientLayer = new Container();
  private unitsLayer = new Container();
  private vfxLayer = new Container();
  private floatTextLayer = new Container();

  private actors = new Map<string, UnitActor>();
  private particles: ActiveParticle[] = [];
  private ambientEmbers: Array<{ gfx: Graphics; vx: number; vy: number; phase: number }> = [];
  private floatingNumbers: FloatingNumber[] = [];
  private transientEffects: TransientEffect[] = [];
  private tweens: ActiveTween[] = [];

  private speedMultiplier: 1 | 2 = 1;
  private hitStopRemainingMs = 0;
  private cameraShakeTimer = 0;
  private cameraShakeAmp = 0;
  private globalTime = 0;
  private destroyed = false;
  private skipped = false;
  private completed = false;

  private eventIndex = 0;
  private waitTimerMs = 450;

  constructor(app: Application, result: BattleResult, callbacks: BattleStageCallbacks) {
    this.app = app;
    this.result = result;
    this.callbacks = callbacks;

    this.stageContainer.addChild(this.bgLayer);
    this.stageContainer.addChild(this.ambientLayer);
    this.stageContainer.addChild(this.unitsLayer);
    this.stageContainer.addChild(this.vfxLayer);
    this.stageContainer.addChild(this.floatTextLayer);
    this.app.stage.addChild(this.stageContainer);

    void this.initializeScene();
  }

  public setSpeed(speed: 1 | 2): void {
    this.speedMultiplier = speed;
  }

  public skipToEnd(): void {
    if (this.completed || this.destroyed) return;
    this.skipped = true;
    this.completed = true;
    this.callbacks.onBannerChange(null);
    this.callbacks.onPlaybackComplete();
  }

  private async initializeScene(): Promise<void> {
    this.app.resize();
    const W = this.app.screen.width || window.innerWidth;
    const H = this.app.screen.height || window.innerHeight;

    // 1. Background image (or procedural dark-fantasy vista), isolated to this Application
    const bgTex = await getBattleBackgroundTexture(this.result.backgroundId, this.app);
    if (this.destroyed) return;

    const bgSpr = new Sprite(bgTex);
    const scaleX = W / Math.max(1, bgTex.width);
    const scaleY = H / Math.max(1, bgTex.height);
    const cover = Math.max(scaleX, scaleY);
    bgSpr.scale.set(cover);
    bgSpr.anchor.set(0.5);
    bgSpr.x = W / 2;
    bgSpr.y = H / 2;
    this.bgLayer.addChild(bgSpr);

    // Subtle ground clash line indicator
    const groundAccent = new Graphics();
    groundAccent.ellipse(W * 0.5, H * 0.72, W * 0.42, H * 0.14);
    groundAccent.fill({ color: 0x000000, alpha: 0.2 });
    this.bgLayer.addChild(groundAccent);

    // Ambient drifting medieval embers
    for (let i = 0; i < 26; i++) {
      const g = new Graphics();
      g.circle(0, 0, 1.5 + Math.random() * 2.2);
      g.fill({ color: i % 3 === 0 ? 0xfbbf24 : 0xea580c, alpha: 0.45 });
      g.x = Math.random() * W;
      g.y = Math.random() * H;
      this.ambientLayer.addChild(g);
      this.ambientEmbers.push({
        gfx: g,
        vx: -10 + Math.random() * 24,
        vy: -(12 + Math.random() * 22),
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 2. Load all unit portraits (strictly isolated by faction so enemies load enemy PNGs)
    const loaded = await Promise.all(
      this.result.initialUnits.map(async (u) => {
        const idle = await getClassPortraitTexture(u.classId, 'idle', this.app, u.faction);
        const atk = await getClassPortraitTexture(u.classId, 'attack', this.app, u.faction);
        return { unit: u, idleTex: idle.texture, atkTex: atk.texture };
      })
    );

    if (this.destroyed) return;

    // Sort by row (0 = top/back drawn first, 2 = bottom/foreground drawn last)
    loaded.sort((a, b) => a.unit.row - b.unit.row || a.unit.col - b.unit.col);

    for (const item of loaded) {
      const actor = this.createUnitActor(item.unit, item.idleTex, item.atkTex, W, H);
      this.actors.set(item.unit.unitId, actor);
      this.unitsLayer.addChild(actor.container);
    }

    this.app.ticker.add(this.onTick);
  }

  private getSlotPosition(
    faction: 'player' | 'enemy',
    row: number,
    col: number,
    W: number,
    H: number
  ): { x: number; y: number; depthScale: number } {
    // Perspective rows: row 0 (far/top), row 1 (mid), row 2 (near/bottom)
    const rowYNorm = [0.59, 0.72, 0.86][row] ?? 0.72;
    const depthScale = [0.85, 0.96, 1.07][row] ?? 0.96;

    // Relative col: 0 = backline, 1 = midline, 2 = frontline (closest to center)
    const playerColX = [0.13, 0.24, 0.36][col] ?? 0.24;
    const enemyColX = [0.87, 0.76, 0.64][col] ?? 0.76;

    // Slight horizontal perspective stagger so overlapping standees stay clearly readable
    const rowStagger = (row - 1) * 0.018;
    const xNorm =
      faction === 'player' ? playerColX + rowStagger : enemyColX - rowStagger;

    return {
      x: Math.round(W * xNorm),
      y: Math.round(H * rowYNorm),
      depthScale,
    };
  }

  private createUnitActor(
    snap: CombatUnitSnapshot,
    idleTex: Sprite['texture'],
    attackTex: Sprite['texture'],
    W: number,
    H: number
  ): UnitActor {
    const pos = this.getSlotPosition(snap.faction, snap.row, snap.col, W, H);
    const container = new Container();
    container.x = pos.x;
    container.y = pos.y;
    container.zIndex = snap.row * 10 + snap.col;

    // Target visual standee height proportional to canvas height (~28% of screen height)
    const targetH = Math.min(235, Math.max(135, H * 0.31)) * pos.depthScale;
    const baseScale = targetH / Math.max(1, idleTex.height);
    const facingSign: 1 | -1 = snap.faction === 'player' ? 1 : -1;

    // Grounded elliptical foot shadow
    const shadow = new Graphics();
    shadow.ellipse(0, 0, targetH * 0.27, targetH * 0.075);
    shadow.fill({ color: 0x000000, alpha: 0.56 });
    container.addChild(shadow);

    // Character Portrait Sprite (512x768 transparent PNG or procedural metallic standee)
    // Default faces right; enemies automatically mirror via scale.x = -baseScale!
    const sprite = new Sprite(idleTex);
    sprite.anchor.set(0.5, 0.95);
    sprite.scale.set(baseScale * facingSign, baseScale);
    container.addChild(sprite);

    // White impact flash silhouette overlay
    const flashOverlay = new Graphics();
    flashOverlay.roundRect(-targetH * 0.28, -targetH * 0.92, targetH * 0.56, targetH * 0.9, 14);
    flashOverlay.fill({ color: 0xffffff, alpha: 0.72 });
    flashOverlay.visible = false;
    container.addChild(flashOverlay);

    // Compact tactical unit HUD (HP bar + Shield + AP/PP pips)
    const hud = new Container();
    hud.y = 10;

    const barW = Math.round(targetH * 0.52);
    const barBg = new Graphics();
    barBg.roundRect(-barW / 2, 0, barW, 8, 2);
    barBg.fill({ color: 0x0d0b0a, alpha: 0.9 });
    barBg.stroke({ color: 0x9b7e48, width: 1, alpha: 0.75 });
    hud.addChild(barBg);

    const hpFill = new Graphics();
    hud.addChild(hpFill);

    const shieldFill = new Graphics();
    hud.addChild(shieldFill);

    const pointsText = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: 'Cinzel, Noto Serif SC, serif',
        fontSize: 10,
        fontWeight: 'bold',
        fill: '#efe4cc',
        dropShadow: { color: 0x000000, blur: 3, distance: 1 },
      }),
    });
    pointsText.anchor.set(0.5, 0);
    pointsText.y = 10;
    hud.addChild(pointsText);

    container.addChild(hud);

    const actor: UnitActor = {
      snapshot: { ...snap, statuses: snap.statuses.map((s) => ({ ...s })) },
      container,
      sprite,
      flashOverlay,
      shadow,
      hud,
      hpFill,
      shieldFill,
      pointsText,
      idleTex,
      attackTex,
      baseX: pos.x,
      baseY: pos.y,
      baseScale,
      facingSign,
      breathPhase: Math.random() * Math.PI * 2,
      shakeTimer: 0,
      shakeAmp: 0,
      flashTimer: 0,
      dead: !snap.alive,
    };

    this.refreshActorHud(actor);
    return actor;
  }

  private refreshActorHud(actor: UnitActor): void {
    const snap = actor.snapshot;
    const targetH = actor.baseScale * Math.max(1, actor.idleTex.height);
    const barW = Math.round(targetH * 0.52);
    const pct = Math.max(0, Math.min(1, snap.hp / Math.max(1, snap.maxHp)));

    actor.hpFill.clear();
    if (pct > 0) {
      actor.hpFill.roundRect(-barW / 2 + 1, 1, Math.max(2, (barW - 2) * pct), 6, 1.5);
      actor.hpFill.fill({
        color: snap.faction === 'player' ? 0x22c55e : 0xdc2626,
      });
    }

    actor.shieldFill.clear();
    if (snap.shield > 0) {
      const spct = Math.min(1, snap.shield / Math.max(1, snap.maxHp));
      actor.shieldFill.roundRect(-barW / 2 + 1, 1, Math.max(3, (barW - 2) * spct), 3, 1);
      actor.shieldFill.fill({ color: 0x38bdf8, alpha: 0.92 });
    }

    const apDots = '◆'.repeat(Math.max(0, snap.ap));
    const ppDots = '◇'.repeat(Math.max(0, snap.pp));
    actor.pointsText.text = `${snap.name}  ${apDots}${ppDots}`;
  }

  private addTween(durationMs: number, onUpdate: (t: number) => void, onComplete?: () => void) {
    this.tweens.push({
      elapsed: 0,
      duration: Math.max(16, durationMs),
      onUpdate,
      onComplete,
    });
  }

  private onTick = (ticker: { deltaMS: number }) => {
    if (this.destroyed || this.skipped) return;

    const rawDt = Math.min(50, ticker.deltaMS);
    const dt = rawDt * this.speedMultiplier;

    // Hit-stop freeze frames (顿帧): freeze action & particles briefly while vibrating camera/target!
    if (this.hitStopRemainingMs > 0) {
      this.hitStopRemainingMs -= rawDt;
      this.updateShakes(rawDt);
      return;
    }

    this.globalTime += dt * 0.001;

    // Update ambient embers
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    for (const e of this.ambientEmbers) {
      e.gfx.x += (e.vx + Math.sin(this.globalTime * 1.4 + e.phase) * 12) * (dt * 0.001);
      e.gfx.y += e.vy * (dt * 0.001);
      if (e.gfx.y < -10) {
        e.gfx.y = H + 10;
        e.gfx.x = Math.random() * W;
      }
    }

    // Idle breathing easing + hit flash decay
    for (const actor of this.actors.values()) {
      if (!actor.dead) {
        const breath = Math.sin(this.globalTime * 2.8 + actor.breathPhase) * 0.018;
        actor.sprite.scale.y = actor.baseScale * (1 + breath);
        actor.sprite.scale.x = actor.baseScale * actor.facingSign * (1 - breath * 0.35);
      }

      if (actor.flashTimer > 0) {
        actor.flashTimer -= dt;
        actor.flashOverlay.visible = actor.flashTimer > 0;
        actor.sprite.tint = actor.flashTimer > 0 ? 0xffffff : 0xffffff;
      }
    }

    this.updateShakes(dt);
    this.updateTweens(dt);
    this.updateParticles(dt);
    this.updateTransientEffects(dt);
    this.updateFloatingNumbers(dt);

    // Event timeline sequencer
    if (!this.completed) {
      this.waitTimerMs -= dt;
      if (this.waitTimerMs <= 0) {
        this.processNextEvent();
      }
    }
  };

  private updateShakes(dt: number): void {
    // Camera shake
    if (this.cameraShakeTimer > 0) {
      this.cameraShakeTimer -= dt;
      const decay = Math.max(0, this.cameraShakeTimer / 260);
      this.stageContainer.x = (Math.random() - 0.5) * 2 * this.cameraShakeAmp * decay;
      this.stageContainer.y = (Math.random() - 0.5) * 2 * this.cameraShakeAmp * decay;
    } else {
      this.stageContainer.x = 0;
      this.stageContainer.y = 0;
    }

    // Per-unit impact shake
    for (const actor of this.actors.values()) {
      if (actor.shakeTimer > 0) {
        actor.shakeTimer -= dt;
        const decay = Math.max(0, actor.shakeTimer / 240);
        actor.sprite.x = (Math.random() - 0.5) * 2 * actor.shakeAmp * decay;
      } else {
        actor.sprite.x = 0;
      }
    }
  }

  private updateTweens(dt: number): void {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.elapsed += dt;
      const t = Math.min(1, tw.elapsed / tw.duration);
      tw.onUpdate(t);
      if (t >= 1) {
        tw.onComplete?.();
        this.tweens.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    const sec = dt * 0.001;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.gfx.destroy();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * sec;
      p.gfx.x += p.vx * sec;
      p.gfx.y += p.vy * sec;
      p.gfx.rotation += p.rotSpeed * sec;
      p.gfx.alpha = 1 - p.life / p.maxLife;
    }
  }

  private updateTransientEffects(dt: number): void {
    for (let i = this.transientEffects.length - 1; i >= 0; i--) {
      const fx = this.transientEffects[i];
      fx.life += dt;
      const t = Math.min(1, fx.life / fx.maxLife);
      fx.onUpdate(t, fx.gfx);
      if (t >= 1) {
        fx.gfx.destroy();
        this.transientEffects.splice(i, 1);
      }
    }
  }

  private updateFloatingNumbers(dt: number): void {
    const sec = dt * 0.001;
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.floatingNumbers[i];
      fn.life += dt;
      if (fn.life >= fn.maxLife) {
        fn.text.destroy();
        this.floatingNumbers.splice(i, 1);
        continue;
      }
      fn.vy += 260 * sec;
      fn.text.x += fn.vx * sec;
      fn.text.y += fn.vy * sec;
      const ratio = fn.life / fn.maxLife;
      fn.text.alpha = ratio > 0.65 ? 1 - (ratio - 0.65) / 0.35 : 1;
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    label: string,
    color: string,
    fontSize = 26
  ): void {
    const text = new Text({
      text: label,
      style: new TextStyle({
        fontFamily: 'Cinzel, Noto Serif SC, Georgia, serif',
        fontSize,
        fontWeight: 'bold',
        fill: color,
        stroke: { color: '#0c0908', width: 4 },
        dropShadow: { color: 0x000000, blur: 6, distance: 2 },
      }),
    });
    text.anchor.set(0.5);
    text.x = x + (Math.random() - 0.5) * 26;
    text.y = y - 65;
    this.floatTextLayer.addChild(text);

    this.floatingNumbers.push({
      text,
      vx: (Math.random() - 0.5) * 48,
      vy: -135 - Math.random() * 45,
      life: 0,
      maxLife: 920,
    });
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    colorHex: string,
    count = 14,
    speed = 210
  ): void {
    const color = parseInt(colorHex.replace('#', ''), 16) || 0xf59e0b;
    for (let i = 0; i < count; i++) {
      const g = new Graphics();
      const size = 2.5 + Math.random() * 4.5;
      g.rect(-size / 2, -size / 2, size, size * 1.6);
      g.fill({ color });
      g.x = x;
      g.y = y;
      this.vfxLayer.addChild(g);

      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.85);
      this.particles.push({
        gfx: g,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        gravity: 340,
        life: 0,
        maxLife: 340 + Math.random() * 260,
        rotSpeed: (Math.random() - 0.5) * 14,
      });
    }
  }

  private playSkillVfx(actor: UnitActor, targets: UnitActor[], vfx: SkillVfxSpec): void {
    const primaryColor = parseInt(vfx.color.replace('#', ''), 16) || 0xf59e0b;
    const secondaryColor =
      parseInt((vfx.secondaryColor ?? vfx.color).replace('#', ''), 16) || primaryColor;

    // Lunge animation + optional portraitAttack texture swap
    if (vfx.lunge && targets.length > 0) {
      const target = targets[0];
      const clashX =
        actor.baseX + (target.baseX - actor.baseX) * 0.62 - actor.facingSign * 42;
      const clashY = actor.baseY + (target.baseY - actor.baseY) * 0.35;

      actor.sprite.texture = actor.attackTex;

      // Dash forward
      this.addTween(
        180,
        (t) => {
          const ease = 1 - Math.pow(1 - t, 3);
          actor.container.x = actor.baseX + (clashX - actor.baseX) * ease;
          actor.container.y = actor.baseY + (clashY - actor.baseY) * ease;
          actor.sprite.rotation = actor.facingSign * 0.08 * ease;
        },
        () => {
          // Hold slightly then return smoothly
          this.addTween(
            260,
            (t) => {
              const ease = t * t;
              actor.container.x = clashX + (actor.baseX - clashX) * ease;
              actor.container.y = clashY + (actor.baseY - clashY) * ease;
              actor.sprite.rotation = actor.facingSign * 0.08 * (1 - ease);
            },
            () => {
              actor.sprite.texture = actor.idleTex;
              actor.sprite.rotation = 0;
            }
          );
        }
      );
    } else {
      // Ranged / Caster attack pose pulse
      actor.sprite.texture = actor.attackTex;
      this.addTween(
        280,
        (t) => {
          const lift = Math.sin(t * Math.PI) * 10;
          actor.container.y = actor.baseY - lift;
        },
        () => {
          actor.container.y = actor.baseY;
          actor.sprite.texture = actor.idleTex;
        }
      );
    }

    // Visual VFX shapes based on declarative vfx.style
    for (const tgt of targets) {
      const sx = actor.baseX + actor.facingSign * 28;
      const sy = actor.baseY - 95;
      const tx = tgt.baseX;
      const ty = tgt.baseY - 90;

      if (vfx.style === 'melee_slash' || vfx.style === 'heavy_cleave') {
        const gfx = new Graphics();
        this.vfxLayer.addChild(gfx);
        const arcR = vfx.style === 'heavy_cleave' ? 92 : 68;
        this.transientEffects.push({
          gfx,
          life: 0,
          maxLife: 280,
          onUpdate: (t, g) => {
            g.clear();
            const startAng = -Math.PI * 0.72 + t * 0.4;
            const endAng = startAng + Math.PI * 0.92;
            g.arc(tx, ty, arcR * (0.75 + t * 0.35), startAng, endAng);
            g.stroke({ color: primaryColor, width: 12 * (1 - t * 0.65), alpha: 1 - t });
            g.arc(tx, ty, arcR * (0.62 + t * 0.35), startAng + 0.15, endAng - 0.1);
            g.stroke({ color: secondaryColor, width: 5 * (1 - t * 0.5), alpha: 1 - t });
          },
        });
        this.spawnBurstParticles(tx, ty, vfx.color, vfx.style === 'heavy_cleave' ? 18 : 11, 240);
      } else if (vfx.style === 'pierce_thrust') {
        const gfx = new Graphics();
        this.vfxLayer.addChild(gfx);
        this.transientEffects.push({
          gfx,
          life: 0,
          maxLife: 290,
          onUpdate: (t, g) => {
            g.clear();
            const curX = sx + (tx - sx) * Math.min(1, t * 1.45);
            g.moveTo(sx, sy);
            g.lineTo(curX, ty);
            g.stroke({ color: primaryColor, width: 9 * (1 - t * 0.5), alpha: 1 - t });
            g.circle(curX, ty, 14 + t * 34);
            g.stroke({ color: secondaryColor, width: 3, alpha: 1 - t });
          },
        });
        this.spawnBurstParticles(tx, ty, vfx.color, 14, 260);
      } else if (vfx.style === 'arrow_shot' || vfx.style === 'arrow_volley') {
        const count = vfx.style === 'arrow_volley' ? 4 : 1;
        for (let k = 0; k < count; k++) {
          const gfx = new Graphics();
          this.vfxLayer.addChild(gfx);
          const offY = (k - (count - 1) / 2) * 18;
          this.transientEffects.push({
            gfx,
            life: -k * 35,
            maxLife: 260,
            onUpdate: (t, g) => {
              g.clear();
              if (t < 0) return;
              const px = sx + (tx - sx) * t;
              const arcHeight = -85 * Math.sin(t * Math.PI);
              const py = sy + (ty + offY - sy) * t + arcHeight;
              const prevT = Math.max(0, t - 0.14);
              const ppx = sx + (tx - sx) * prevT;
              const ppy = sy + (ty + offY - sy) * prevT - 85 * Math.sin(prevT * Math.PI);
              g.moveTo(ppx, ppy);
              g.lineTo(px, py);
              g.stroke({ color: primaryColor, width: 4, alpha: 1 - t * 0.25 });
              g.circle(px, py, 4);
              g.fill({ color: secondaryColor });
            },
          });
        }
        this.spawnBurstParticles(tx, ty, vfx.color, 10, 190);
      } else if (vfx.style === 'fire_orb' || vfx.style === 'dark_hex') {
        const gfx = new Graphics();
        this.vfxLayer.addChild(gfx);
        this.transientEffects.push({
          gfx,
          life: 0,
          maxLife: 340,
          onUpdate: (t, g) => {
            g.clear();
            if (t < 0.55) {
              const pt = t / 0.55;
              const px = sx + (tx - sx) * pt;
              const py = sy + (ty - sy) * pt - Math.sin(pt * Math.PI) * 55;
              g.circle(px, py, 16);
              g.fill({ color: primaryColor, alpha: 0.85 });
              g.circle(px, py, 8);
              g.fill({ color: secondaryColor });
            } else {
              const et = (t - 0.55) / 0.45;
              g.circle(tx, ty, 20 + et * 76);
              g.fill({ color: primaryColor, alpha: (1 - et) * 0.45 });
              g.stroke({ color: secondaryColor, width: 4, alpha: 1 - et });
            }
          },
        });
        this.spawnBurstParticles(tx, ty, vfx.color, 18, 220);
      } else if (vfx.style === 'holy_light' || vfx.style === 'warcry_aura' || vfx.style === 'shield_guard') {
        const gfx = new Graphics();
        this.vfxLayer.addChild(gfx);
        this.transientEffects.push({
          gfx,
          life: 0,
          maxLife: 380,
          onUpdate: (t, g) => {
            g.clear();
            g.rect(tx - 32 * (1 - t * 0.3), ty - 180, 64 * (1 - t * 0.3), 260);
            g.fill({ color: primaryColor, alpha: (1 - t) * 0.32 });
            g.ellipse(tx, tgt.baseY, 34 + t * 55, 12 + t * 18);
            g.stroke({ color: secondaryColor, width: 3.5, alpha: 1 - t });
          },
        });
        this.spawnBurstParticles(tx, ty, vfx.color, 12, 140);
      }
    }
  }

  private processNextEvent(): void {
    if (this.eventIndex >= this.result.events.length) {
      if (!this.completed) {
        this.completed = true;
        this.callbacks.onBannerChange(null);
        this.callbacks.onPlaybackComplete();
      }
      return;
    }

    const ev: CombatEvent = this.result.events[this.eventIndex++];

    switch (ev.type) {
      case 'battle_start': {
        this.callbacks.onBannerChange({
          title: `${ev.attackerSquadName}  VS  ${ev.defenderSquadName}`,
          subtitle: '交锋开始 · 3×3 战阵演武',
          color: '#d4af37',
        });
        this.callbacks.onLogLine(`【交战】${ev.attackerSquadName} 与 ${ev.defenderSquadName} 展开阵战！`);
        this.waitTimerMs = 680;
        break;
      }

      case 'round_start': {
        this.callbacks.onBannerChange({
          title: `第 ${ev.round} 回合交锋`,
          subtitle: '按速度顺序发动主动技与被动连携',
          color: '#e5dcc8',
        });
        this.callbacks.onLogLine(`── 第 ${ev.round} 回合 ──`);
        this.waitTimerMs = 420;
        break;
      }

      case 'skill_activate': {
        const actor = this.actors.get(ev.actorId);
        const targets = ev.targetIds
          .map((id) => this.actors.get(id))
          .filter((a): a is UnitActor => Boolean(a));

        if (actor) {
          actor.snapshot.ap = ev.actorApAfter;
          actor.snapshot.pp = ev.actorPpAfter;
          this.refreshActorHud(actor);
          this.playSkillVfx(actor, targets, ev.vfx);
        }

        // Trigger matching combat SFX
        const s = ev.vfx.style;
        if (s === 'arrow_shot' || s === 'arrow_volley') soundEngine.playSfx('arrow');
        else if (s === 'fire_orb' || s === 'dark_hex') soundEngine.playSfx('spell');
        else if (s === 'holy_light') soundEngine.playSfx('heal');
        else if (s === 'shield_guard' || s === 'warcry_aura') soundEngine.playSfx('guard');
        else if (s === 'heavy_cleave') soundEngine.playSfx('heavy_impact');
        else soundEngine.playSfx('slash');

        const tag = ev.kind === 'passive' ? `被动 ${ev.cost}PP` : `主动 ${ev.cost}AP`;
        this.callbacks.onBannerChange({
          title: `${actor?.snapshot.name ?? ''} · ${ev.skillName}`,
          subtitle: tag,
          color: ev.kind === 'passive' ? '#38bdf8' : '#f59e0b',
        });
        this.callbacks.onLogLine(
          `${actor?.snapshot.name ?? ''} 发动【${ev.skillName}】(${tag})`
        );

        // Wait shortly for projectile/lunge to reach impact before processing damage event
        this.waitTimerMs = 260;
        break;
      }

      case 'guard_intercept': {
        const guardian = this.actors.get(ev.guardianId);
        const protectedUnit = this.actors.get(ev.protectedId);
        if (guardian && protectedUnit) {
          guardian.snapshot.pp = ev.guardianPpAfter;
          this.refreshActorHud(guardian);

          const gx = protectedUnit.baseX + guardian.facingSign * 36;
          const gy = protectedUnit.baseY + 4;
          this.addTween(
            140,
            (t) => {
              guardian.container.x = guardian.baseX + (gx - guardian.baseX) * t;
              guardian.container.y = guardian.baseY + (gy - guardian.baseY) * t;
            },
            () => {
              this.addTween(320, (t) => {
                if (t > 0.5) {
                  const rt = (t - 0.5) * 2;
                  guardian.container.x = gx + (guardian.baseX - gx) * rt;
                  guardian.container.y = gy + (guardian.baseY - gy) * rt;
                }
              });
            }
          );

          this.spawnFloatingText(
            protectedUnit.baseX,
            protectedUnit.baseY - 30,
            `🛡 ${ev.skillName}`,
            '#60a5fa',
            20
          );
          this.spawnBurstParticles(gx, gy - 80, '#60a5fa', 12, 150);
          soundEngine.playSfx('guard');
          this.callbacks.onLogLine(
            `🛡 ${guardian.snapshot.name} 触发【${ev.skillName}】为 ${protectedUnit.snapshot.name} 挡下攻击！`
          );
        }
        this.waitTimerMs = 240;
        break;
      }

      case 'damage': {
        const target = this.actors.get(ev.targetId);
        if (target) {
          target.snapshot.hp = ev.targetHpAfter;
          target.snapshot.shield = ev.targetShieldAfter;
          this.refreshActorHud(target);

          if (ev.isMiss) {
            this.spawnFloatingText(target.baseX, target.baseY, 'MISS', '#a8a29e', 22);
          } else {
            soundEngine.playSfx(ev.isCrit ? 'heavy_impact' : ev.isGuarded ? 'guard' : 'slash');
            // Impact Hit-stop (顿帧) + White Flash + Shake!
            this.hitStopRemainingMs = ev.isCrit ? 110 : ev.isGuarded ? 65 : 75;
            target.flashTimer = 140;
            target.flashOverlay.visible = true;
            target.shakeTimer = 240;
            target.shakeAmp = ev.isCrit ? 15 : 9;
            this.cameraShakeTimer = 220;
            this.cameraShakeAmp = ev.isCrit ? 10 : 5;

            const total = ev.amount + ev.shieldAbsorbed;
            const prefix = ev.isCrit ? '暴击! ' : ev.isGuarded ? '格挡 ' : '';
            const color = ev.isCrit
              ? '#fbbf24'
              : ev.damageType === 'magical'
              ? '#c084fc'
              : '#ef4444';
            this.spawnFloatingText(
              target.baseX,
              target.baseY,
              `${prefix}-${total}`,
              color,
              ev.isCrit ? 32 : 25
            );
            this.spawnBurstParticles(
              target.baseX,
              target.baseY - 85,
              color,
              ev.isCrit ? 18 : 10,
              210
            );
            this.callbacks.onLogLine(
              `  → ${target.snapshot.name} 受到 ${total} 点${ev.isCrit ? '暴击' : ''}伤害${ev.isGuarded ? '（援护减伤）' : ''}`
            );
          }
        }
        this.waitTimerMs = 210;
        break;
      }

      case 'heal': {
        const target = this.actors.get(ev.targetId);
        if (target) {
          target.snapshot.hp = ev.targetHpAfter;
          this.refreshActorHud(target);
          this.spawnFloatingText(target.baseX, target.baseY, `+${ev.amount}`, '#34d399', 24);
          this.spawnBurstParticles(target.baseX, target.baseY - 70, '#34d399', 8, 110);
          soundEngine.playSfx('heal');
          this.callbacks.onLogLine(`  → ${target.snapshot.name} 回复了 ${ev.amount} 点生命`);
        }
        this.waitTimerMs = 170;
        break;
      }

      case 'shield_gain': {
        const target = this.actors.get(ev.targetId);
        if (target) {
          target.snapshot.shield = ev.targetShieldAfter;
          this.refreshActorHud(target);
          this.spawnFloatingText(target.baseX, target.baseY - 15, `护盾 +${ev.amount}`, '#38bdf8', 19);
        }
        this.waitTimerMs = 120;
        break;
      }

      case 'status_apply': {
        const target = this.actors.get(ev.targetId);
        if (target) {
          const meta = STATUS_METADATA[ev.statusId];
          this.spawnFloatingText(target.baseX, target.baseY - 25, `[${meta.name}]`, meta.color, 18);
        }
        this.waitTimerMs = 110;
        break;
      }

      case 'status_tick': {
        const target = this.actors.get(ev.targetId);
        if (target) {
          target.snapshot.hp = ev.targetHpAfter;
          this.refreshActorHud(target);
          const meta = STATUS_METADATA[ev.statusId];
          const label = ev.deltaHp >= 0 ? `${meta.name} +${ev.deltaHp}` : `${meta.name} ${ev.deltaHp}`;
          this.spawnFloatingText(target.baseX, target.baseY, label, meta.color, 20);
        }
        this.waitTimerMs = 160;
        break;
      }

      case 'points_change': {
        const target = this.actors.get(ev.targetId);
        if (target) {
          if (ev.pointType === 'AP') target.snapshot.ap = ev.valueAfter;
          else target.snapshot.pp = ev.valueAfter;
          this.refreshActorHud(target);
        }
        this.waitTimerMs = 80;
        break;
      }

      case 'unit_death': {
        const victim = this.actors.get(ev.unitId);
        if (victim) {
          victim.dead = true;
          victim.snapshot.alive = false;
          soundEngine.playSfx('death');
          this.spawnBurstParticles(victim.baseX, victim.baseY - 80, '#7f1d1d', 22, 180);
          this.addTween(360, (t) => {
            victim.sprite.alpha = 1 - t * 0.78;
            victim.sprite.tint = 0x4b423c;
            victim.sprite.rotation = -victim.facingSign * 0.28 * t;
            victim.hud.alpha = 1 - t;
          });
          this.callbacks.onLogLine(`☠ ${victim.snapshot.name} 战死倒下！`);
        }
        this.waitTimerMs = 260;
        break;
      }

      case 'battle_end': {
        const winText =
          ev.winner === 'player'
            ? '我方小队获胜'
            : ev.winner === 'enemy'
            ? '敌方占据上风'
            : '势均力敌 · 双方撤整';
        this.callbacks.onBannerChange({
          title: winText,
          subtitle: `累计输出 ${ev.attackerTotalDamage} : ${ev.defenderTotalDamage}`,
          color: ev.winner === 'player' ? '#fbbf24' : '#ef4444',
        });
        this.callbacks.onLogLine(`【交战结束】${winText}`);
        this.waitTimerMs = 900;
        break;
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.app.ticker.remove(this.onTick);
    this.stageContainer.destroy({ children: true });
    disposeAppTextures(this.app);
  }
}
