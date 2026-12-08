// ============================================================================
// PixiJS v8 Tactical SRPG Overworld Map Renderer
// Realistic dark medieval terrain tiles + War Banner / Metallic Medallion Tokens
// ============================================================================

import { Application, Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { Squad, TacticalMapState, TerrainType, UnitInstance } from '../engine/types';
import { getSquadHpSummary } from '../engine/rosterManager';
import { coordKey } from '../engine/tacticalEngine';
import {
  disposeAppTextures,
  getClassPortraitTexture,
  getOptionalTerrainTileTexture,
} from './textureLoader';

export interface TacticalMapRenderProps {
  map: TacticalMapState;
  playerSquads: Squad[];
  allUnitsById: Record<string, UnitInstance>;
  playerRelicIds: string[];
  selectedSquadId: string | null;
  reachableKeys: Set<string>;
  attackableSquadIds: Set<string>;
  hoveredTile: { x: number; y: number } | null;
  onTileClick: (x: number, y: number) => void;
  onTileHover: (tile: { x: number; y: number } | null) => void;
}

const TERRAIN_PALETTE: Record<
  TerrainType,
  { fill: number; accent: number; border: number }
> = {
  plains: { fill: 0x2c3024, accent: 0x393f2d, border: 0x444032 },
  road: { fill: 0x4b4235, accent: 0x625644, border: 0x5c4f3d },
  forest: { fill: 0x1b291e, accent: 0x2a402d, border: 0x2e3f30 },
  hill: { fill: 0x3f372d, accent: 0x584c3e, border: 0x5a4e3f },
  ruins: { fill: 0x353234, accent: 0x544e4a, border: 0x5d5650 },
  fort: { fill: 0x453d34, accent: 0x9b7e48, border: 0xc29e58 },
  bridge: { fill: 0x5b4a36, accent: 0x7b654a, border: 0x8f7454 },
  water: { fill: 0x16242f, accent: 0x233b4c, border: 0x1e3445 },
  mountain: { fill: 0x232022, accent: 0x3e393c, border: 0x363133 },
};

export class TacticalMapScene {
  private app: Application;
  private root = new Container();
  private boardContainer = new Container();
  private terrainLayer = new Container();
  private overlayLayer = new Container();
  private tokenLayer = new Container();

  private props: TacticalMapRenderProps | null = null;
  private tileSize = 68;
  private pulseTime = 0;
  private overlayGraphics = new Graphics();
  private destroyed = false;
  private terrainTextureLayer = new Container();
  private renderTokenCounter = 0;
  private renderTerrainCounter = 0;

  constructor(app: Application) {
    this.app = app;
    this.root.addChild(this.boardContainer);
    this.boardContainer.addChild(this.terrainLayer);
    this.boardContainer.addChild(this.terrainTextureLayer);
    this.boardContainer.addChild(this.overlayLayer);
    this.boardContainer.addChild(this.tokenLayer);
    this.overlayLayer.addChild(this.overlayGraphics);
    this.app.stage.addChild(this.root);

    this.app.ticker.add(this.onTick);
  }

  private onTick = (ticker: { deltaMS: number }) => {
    if (this.destroyed || !this.props) return;
    this.pulseTime += ticker.deltaMS * 0.004;
    this.drawOverlays();
  };

  public update(props: TacticalMapRenderProps): void {
    if (this.destroyed) return;
    this.props = props;
    this.computeLayout();
    this.drawTerrain();
    void this.drawOptionalTerrainSprites();
    this.drawOverlays();
    void this.drawSquadTokens();
  }

  private computeLayout(): void {
    if (!this.props) return;
    const { width, height } = this.props.map;
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;

    const padX = 48;
    const padY = 48;
    const maxTileW = (viewW - padX * 2) / width;
    const maxTileH = (viewH - padY * 2) / height;
    this.tileSize = Math.max(44, Math.min(82, Math.floor(Math.min(maxTileW, maxTileH))));

    const boardW = this.tileSize * width;
    const boardH = this.tileSize * height;
    this.boardContainer.x = Math.round((viewW - boardW) / 2);
    this.boardContainer.y = Math.round((viewH - boardH) / 2);
  }

  private drawTerrain(): void {
    if (!this.props) return;
    this.terrainLayer.removeChildren().forEach((c) => c.destroy());

    const { map } = this.props;
    const ts = this.tileSize;
    const boardW = map.width * ts;
    const boardH = map.height * ts;

    // Ornate forged-iron board frame
    const frame = new Graphics();
    frame.roundRect(-10, -10, boardW + 20, boardH + 20, 8);
    frame.fill({ color: 0x120f0d, alpha: 0.95 });
    frame.stroke({ color: 0x9c7f48, width: 2.5, alpha: 0.72 });
    this.terrainLayer.addChild(frame);

    const g = new Graphics();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        const pal = TERRAIN_PALETTE[tile.terrain];
        const px = x * ts;
        const py = y * ts;

        g.rect(px + 1, py + 1, ts - 2, ts - 2);
        g.fill({ color: pal.fill });
        g.stroke({ color: pal.border, width: 1, alpha: 0.55 });

        // Procedural realistic tactical cartography details per terrain
        switch (tile.terrain) {
          case 'forest': {
            // Layered dark pine silhouettes
            const trees = [
              [0.3, 0.42, 0.16],
              [0.68, 0.36, 0.17],
              [0.5, 0.68, 0.19],
            ];
            for (const [tx, ty, tr] of trees) {
              g.poly([
                px + ts * tx,
                py + ts * (ty - tr),
                px + ts * (tx + tr),
                py + ts * (ty + tr * 0.85),
                px + ts * (tx - tr),
                py + ts * (ty + tr * 0.85),
              ]);
              g.fill({ color: pal.accent, alpha: 0.92 });
            }
            break;
          }

          case 'hill': {
            g.arc(px + ts * 0.5, py + ts * 0.74, ts * 0.34, Math.PI, 0);
            g.fill({ color: pal.accent, alpha: 0.7 });
            g.stroke({ color: 0x7b6b57, width: 1.5, alpha: 0.5 });
            break;
          }

          case 'mountain': {
            g.poly([
              px + ts * 0.14,
              py + ts * 0.84,
              px + ts * 0.48,
              py + ts * 0.18,
              px + ts * 0.86,
              py + ts * 0.84,
            ]);
            g.fill({ color: pal.accent });
            g.stroke({ color: 0x6b6360, width: 1.5 });
            // Ridge highlight
            g.poly([
              px + ts * 0.48,
              py + ts * 0.18,
              px + ts * 0.62,
              py + ts * 0.45,
              px + ts * 0.48,
              py + ts * 0.38,
              px + ts * 0.37,
              py + ts * 0.46,
            ]);
            g.fill({ color: 0x8f8782, alpha: 0.5 });
            break;
          }

          case 'water': {
            g.moveTo(px + ts * 0.18, py + ts * 0.38);
            g.lineTo(px + ts * 0.48, py + ts * 0.34);
            g.moveTo(px + ts * 0.42, py + ts * 0.64);
            g.lineTo(px + ts * 0.8, py + ts * 0.6);
            g.stroke({ color: 0x3b637d, width: 1.5, alpha: 0.55 });
            break;
          }

          case 'road': {
            // Flagstone pebbles
            g.roundRect(px + ts * 0.16, py + ts * 0.24, ts * 0.28, ts * 0.18, 2);
            g.roundRect(px + ts * 0.52, py + ts * 0.52, ts * 0.3, ts * 0.18, 2);
            g.fill({ color: pal.accent, alpha: 0.5 });
            break;
          }

          case 'bridge': {
            for (let i = 0; i < 4; i++) {
              g.rect(px + ts * (0.14 + i * 0.2), py + ts * 0.18, ts * 0.14, ts * 0.64);
            }
            g.fill({ color: pal.accent, alpha: 0.72 });
            g.stroke({ color: 0x3a2c1d, width: 1 });
            break;
          }

          case 'ruins': {
            g.rect(px + ts * 0.22, py + ts * 0.24, ts * 0.18, ts * 0.48);
            g.rect(px + ts * 0.58, py + ts * 0.38, ts * 0.18, ts * 0.34);
            g.fill({ color: pal.accent, alpha: 0.85 });
            break;
          }

          case 'fort': {
            // Medieval stone keep walls + battlements
            g.rect(px + ts * 0.16, py + ts * 0.26, ts * 0.68, ts * 0.56);
            g.fill({ color: 0x574c3f });
            g.stroke({ color: pal.accent, width: 2 });
            for (let i = 0; i < 3; i++) {
              g.rect(px + ts * (0.18 + i * 0.25), py + ts * 0.16, ts * 0.14, ts * 0.12);
            }
            g.fill({ color: 0x766754 });
            // Arch gate
            g.roundRect(px + ts * 0.4, py + ts * 0.54, ts * 0.2, ts * 0.28, 6);
            g.fill({ color: 0x16120f });
            break;
          }

          default: {
            // Subtle grass tuft / parchment grain
            if ((x + y * 3) % 3 === 0) {
              g.moveTo(px + ts * 0.35, py + ts * 0.62);
              g.lineTo(px + ts * 0.4, py + ts * 0.48);
              g.moveTo(px + ts * 0.42, py + ts * 0.62);
              g.lineTo(px + ts * 0.48, py + ts * 0.5);
              g.stroke({ color: pal.accent, width: 1.2, alpha: 0.6 });
            }
            break;
          }
        }
      }
    }
    this.terrainLayer.addChild(g);

    // Interactive invisible hit surface for crisp hover & click
    const hitArea = new Graphics();
    hitArea.rect(0, 0, boardW, boardH);
    hitArea.fill({ color: 0x000000, alpha: 0.001 });
    hitArea.eventMode = 'static';
    hitArea.cursor = 'pointer';

    hitArea.on('pointermove', (e) => {
      if (!this.props) return;
      const local = this.boardContainer.toLocal(e.global);
      const gx = Math.floor(local.x / this.tileSize);
      const gy = Math.floor(local.y / this.tileSize);
      if (gx >= 0 && gy >= 0 && gx < this.props.map.width && gy < this.props.map.height) {
        if (
          !this.props.hoveredTile ||
          this.props.hoveredTile.x !== gx ||
          this.props.hoveredTile.y !== gy
        ) {
          this.props.onTileHover({ x: gx, y: gy });
        }
      } else {
        this.props.onTileHover(null);
      }
    });

    hitArea.on('pointerleave', () => {
      this.props?.onTileHover(null);
    });

    hitArea.on('pointerdown', (e) => {
      if (!this.props) return;
      const local = this.boardContainer.toLocal(e.global);
      const gx = Math.floor(local.x / this.tileSize);
      const gy = Math.floor(local.y / this.tileSize);
      if (gx >= 0 && gy >= 0 && gx < this.props.map.width && gy < this.props.map.height) {
        this.props.onTileClick(gx, gy);
      }
    });

    this.terrainLayer.addChild(hitArea);
  }

  private drawOverlays(): void {
    if (!this.props) return;
    const g = this.overlayGraphics;
    g.clear();

    const ts = this.tileSize;
    const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 2.2);

    // Reachable movement range tiles
    for (const key of this.props.reachableKeys) {
      const [xs, ys] = key.split(',');
      const x = Number(xs);
      const y = Number(ys);
      g.rect(x * ts + 3, y * ts + 3, ts - 6, ts - 6);
      g.fill({ color: 0x3b82f6, alpha: 0.16 + pulse * 0.08 });
      g.stroke({ color: 0x93c5fd, width: 1.5, alpha: 0.55 });
    }

    // Attackable enemy squad tiles
    for (const enemy of this.props.map.enemySquads) {
      if (!this.props.attackableSquadIds.has(enemy.id)) continue;
      const px = enemy.mapX * ts;
      const py = enemy.mapY * ts;
      g.rect(px + 2, py + 2, ts - 4, ts - 4);
      g.fill({ color: 0xdc2626, alpha: 0.24 + pulse * 0.14 });
      g.stroke({ color: 0xf87171, width: 2.5, alpha: 0.85 });
    }

    // Selected squad tile glow
    if (this.props.selectedSquadId) {
      const all = [...this.props.playerSquads, ...this.props.map.enemySquads];
      const sel = all.find((s) => s.id === this.props!.selectedSquadId);
      if (sel) {
        g.rect(sel.mapX * ts + 2, sel.mapY * ts + 2, ts - 4, ts - 4);
        g.stroke({ color: 0xfbbf24, width: 3, alpha: 0.92 });
      }
    }

    // Hovered tile crisp gilded reticle
    if (this.props.hoveredTile) {
      const { x, y } = this.props.hoveredTile;
      g.rect(x * ts + 1.5, y * ts + 1.5, ts - 3, ts - 3);
      g.stroke({ color: 0xfef3c7, width: 2, alpha: 0.68 });
    }
  }

  private async drawOptionalTerrainSprites(): Promise<void> {
    if (!this.props) return;
    const renderId = ++this.renderTerrainCounter;
    const { map } = this.props;
    const ts = this.tileSize;

    const uniqueTerrains = Array.from(
      new Set(map.tiles.flat().map((t) => t.terrain))
    );
    const loaded = await Promise.all(
      uniqueTerrains.map(async (t) => ({
        terrain: t,
        tex: await getOptionalTerrainTileTexture(t, this.app),
      }))
    );

    if (this.destroyed || renderId !== this.renderTerrainCounter) return;
    this.terrainTextureLayer.removeChildren().forEach((c) => c.destroy());

    const texByTerrain = new Map(
      loaded.filter((x) => x.tex !== null).map((x) => [x.terrain, x.tex!])
    );
    if (texByTerrain.size === 0) return;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tex = texByTerrain.get(map.tiles[y][x].terrain);
        if (!tex) continue;
        const spr = new Sprite(tex);
        spr.x = x * ts + 1;
        spr.y = y * ts + 1;
        spr.width = ts - 2;
        spr.height = ts - 2;
        this.terrainTextureLayer.addChild(spr);
      }
    }
  }

  private async drawSquadTokens(): Promise<void> {
    if (!this.props) return;
    const renderId = ++this.renderTokenCounter;
    const props = this.props;
    const ts = this.tileSize;

    const allSquads = [...props.playerSquads, ...props.map.enemySquads];
    const tokenEntries: Array<{ squad: Squad; leaderClassId: string }> = [];

    for (const sq of allSquads) {
      const summary = getSquadHpSummary(sq, props.allUnitsById, props.playerRelicIds);
      if (summary.aliveCount === 0) continue;
      const leader =
        props.allUnitsById[sq.leaderUnitId] ??
        sq.unitIds.map((id) => props.allUnitsById[id]).find((u) => u && u.currentHp > 0);
      if (!leader) continue;
      tokenEntries.push({ squad: sq, leaderClassId: leader.classId });
    }

    // Preload all leader textures safely (strictly isolated by faction & Application)
    const textures = await Promise.all(
      tokenEntries.map((e) =>
        getClassPortraitTexture(e.leaderClassId, 'idle', this.app, e.squad.faction)
      )
    );

    if (this.destroyed || renderId !== this.renderTokenCounter) return;

    this.tokenLayer.removeChildren().forEach((c) => c.destroy({ children: true }));

    tokenEntries.forEach((entry, idx) => {
      const { squad } = entry;
      const summary = getSquadHpSummary(squad, props.allUnitsById, props.playerRelicIds);
      const isPlayer = squad.faction === 'player';
      const isBoss = props.map.bossSquadId === squad.id;
      const isActed = isPlayer && squad.hasActed;

      const cx = squad.mapX * ts + ts / 2;
      const cy = squad.mapY * ts + ts / 2;

      const token = new Container();
      token.x = cx;
      token.y = cy;
      token.alpha = isActed ? 0.62 : 1;

      const radius = ts * 0.34;

      // 1. Ground shadow
      const shadow = new Graphics();
      shadow.ellipse(0, radius * 0.85, radius * 0.9, radius * 0.34);
      shadow.fill({ color: 0x000000, alpha: 0.55 });
      token.addChild(shadow);

      // 2. Medieval War Banner Pennant behind medallion
      const banner = new Graphics();
      const bannerColor = isPlayer ? 0x1e3a5f : isBoss ? 0x991b1b : 0x7c2d12;
      const trimColor = isPlayer ? 0xd4af37 : isBoss ? 0xfbbf24 : 0xb45309;
      banner.moveTo(-radius * 0.72, -radius * 0.95);
      banner.lineTo(radius * 0.72, -radius * 0.95);
      banner.lineTo(radius * 0.62, radius * 0.95);
      banner.lineTo(0, radius * 0.65);
      banner.lineTo(-radius * 0.62, radius * 0.95);
      banner.closePath();
      banner.fill({ color: bannerColor, alpha: 0.92 });
      banner.stroke({ color: trimColor, width: 1.6 });
      token.addChild(banner);

      // 3. Leader Portrait Thumbnail clipped inside circular metallic medallion
      const mask = new Graphics();
      mask.circle(0, -radius * 0.08, radius * 0.82);
      mask.fill({ color: 0xffffff });
      token.addChild(mask);

      const spr = new Sprite(textures[idx].texture);
      spr.anchor.set(0.5, 0.34);
      const fitScale = (radius * 1.95) / Math.max(1, spr.texture.width);
      spr.scale.set(isPlayer ? fitScale : -fitScale, fitScale);
      spr.y = -radius * 0.04;
      spr.mask = mask;
      token.addChild(spr);

      // 4. Forged Metal Medallion Ring
      const ring = new Graphics();
      ring.circle(0, -radius * 0.08, radius * 0.85);
      ring.stroke({
        color: props.selectedSquadId === squad.id ? 0xfef08a : trimColor,
        width: isBoss ? 3.2 : 2.4,
      });
      token.addChild(ring);

      // 5. Squad HP Bar at bottom of tile
      const barW = ts * 0.76;
      const barH = 6;
      const barX = -barW / 2;
      const barY = radius * 0.86;
      const hpBar = new Graphics();
      hpBar.roundRect(barX, barY, barW, barH, 2);
      hpBar.fill({ color: 0x0c0a09, alpha: 0.92 });
      hpBar.roundRect(
        barX + 1,
        barY + 1,
        Math.max(2, (barW - 2) * (summary.pct / 100)),
        barH - 2,
        1.5
      );
      hpBar.fill({ color: isPlayer ? 0x22c55e : 0xdc2626 });
      hpBar.stroke({ color: 0x8c7344, width: 0.8, alpha: 0.7 });
      token.addChild(hpBar);

      // 6. Alive Unit Count Badge (top-right metal stud)
      const badge = new Graphics();
      badge.circle(radius * 0.72, -radius * 0.72, 9);
      badge.fill({ color: 0x16120f });
      badge.stroke({ color: trimColor, width: 1.5 });
      token.addChild(badge);

      const countTxt = new Text({
        text: `${summary.aliveCount}`,
        style: new TextStyle({
          fontFamily: 'Cinzel, Georgia, serif',
          fontSize: 10,
          fontWeight: 'bold',
          fill: '#f8ebd0',
        }),
      });
      countTxt.anchor.set(0.5);
      countTxt.x = radius * 0.72;
      countTxt.y = -radius * 0.72;
      token.addChild(countTxt);

      // Boss crown / Acted indicator
      if (isBoss) {
        const crown = new Text({
          text: '♛',
          style: new TextStyle({
            fontSize: 14,
            fill: '#fbbf24',
            dropShadow: { color: 0x000000, blur: 4, distance: 1 },
          }),
        });
        crown.anchor.set(0.5);
        crown.y = -radius * 1.15;
        token.addChild(crown);
      } else if (isActed) {
        const done = new Text({
          text: '已行',
          style: new TextStyle({
            fontFamily: 'Noto Serif SC, serif',
            fontSize: 9,
            fontWeight: 'bold',
            fill: '#d6cbb8',
          }),
        });
        done.anchor.set(0.5);
        done.y = -radius * 1.12;
        token.addChild(done);
      }

      this.tokenLayer.addChild(token);
    });
  }

  public destroy(): void {
    this.destroyed = true;
    this.app.ticker.remove(this.onTick);
    this.root.destroy({ children: true });
    disposeAppTextures(this.app);
  }
}
