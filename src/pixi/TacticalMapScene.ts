// ============================================================================
// PixiJS v8 Japanese SRPG Big-Map Renderer (Symphony of War Style)
// Camera Pan & Zoom | Smooth Marching Animation | Path Arrows | 13 Layered Terrains
// ============================================================================

import { Application, Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { Squad, TacticalMapState, TerrainType, UnitInstance } from '../engine/types';
import { getSquadHpSummary } from '../engine/rosterManager';
import { coordKey, GridCoord } from '../engine/tacticalEngine';
import {
  disposeAppTextures,
  getClassPortraitTexture,
  getOptionalTerrainTileTexture,
} from './textureLoader';

export interface CameraViewportInfo {
  viewX: number; // in tile units
  viewY: number;
  viewW: number;
  viewH: number;
  zoom: number;
}

export interface TacticalMapRenderProps {
  map: TacticalMapState;
  playerSquads: Squad[];
  allUnitsById: Record<string, UnitInstance>;
  playerRelicIds: string[];
  selectedSquadId: string | null;
  reachableKeys: Set<string>;
  attackableSquadIds: Set<string>;
  ballistaTargetSquadIds?: Set<string>;
  hoveredTile: { x: number; y: number } | null;
  previewPath: GridCoord[];
  cameraFocusTarget: { x: number; y: number; seq: number } | null;
  onTileClick: (x: number, y: number) => void;
  onTileHover: (tile: { x: number; y: number } | null) => void;
  onRightClick?: () => void;
  onCameraChange?: (vp: CameraViewportInfo) => void;
}

const TILE_SIZE = 64;

const TERRAIN_PALETTE: Record<
  TerrainType,
  { fill: number; fillAlt: number; accent: number; border: number }
> = {
  plains: { fill: 0x303927, fillAlt: 0x36402c, accent: 0x48563a, border: 0x262d1f },
  road: { fill: 0x5c503e, fillAlt: 0x665945, accent: 0x7a6b54, border: 0x463c2e },
  forest: { fill: 0x1e2f20, fillAlt: 0x223624, accent: 0x314d33, border: 0x162418 },
  hill: { fill: 0x4a4134, fillAlt: 0x524839, accent: 0x6b5d4b, border: 0x362f26 },
  ruins: { fill: 0x3a373a, fillAlt: 0x434043, accent: 0x66605c, border: 0x2b292b },
  fort: { fill: 0x4e4438, fillAlt: 0x564b3e, accent: 0xb3904f, border: 0xc9a55d },
  bridge: { fill: 0x67533b, fillAlt: 0x735d42, accent: 0x917654, border: 0x4a3b29 },
  water: { fill: 0x172b3b, fillAlt: 0x1a3245, accent: 0x2a4f6b, border: 0x122230 },
  mountain: { fill: 0x2a272a, fillAlt: 0x312d31, accent: 0x4d474b, border: 0x1c1a1c },
  village: { fill: 0x3d3b29, fillAlt: 0x44422e, accent: 0xc99c52, border: 0x695a38 },
  stronghold: { fill: 0x3a2024, fillAlt: 0x45262b, accent: 0xd4af37, border: 0xdc2626 },
  swamp: { fill: 0x232d22, fillAlt: 0x283424, accent: 0x465c36, border: 0x1b221a },
  snow: { fill: 0x5d6975, fillAlt: 0x687684, accent: 0x94a3b8, border: 0x47525e },
};

function tileHash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

interface TokenVisualEntry {
  container: Container;
  faction: 'player' | 'enemy';
  visualX: number;
  visualY: number;
  targetX: number;
  targetY: number;
}

export class TacticalMapScene {
  private app: Application;
  private root = new Container();
  private boardContainer = new Container();
  private terrainLayer = new Container();
  private terrainTextureLayer = new Container();
  private landmarkLayer = new Container();
  private overlayLayer = new Container();
  private tokenLayer = new Container();

  private props: TacticalMapRenderProps | null = null;
  private overlayGraphics = new Graphics();
  private pulseTime = 0;
  private destroyed = false;

  // Camera state (world pixel offset & zoom)
  private camX = 0;
  private camY = 0;
  private zoom = 1;
  private targetCamX: number | null = null;
  private targetCamY: number | null = null;
  private lastMapId = '';
  private lastTileOwnerSig = '';
  private lastTokensSig = '';
  private lastFocusSeq = -1;

  // Drag-to-pan state
  private isDragging = false;
  private didDrag = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartCamX = 0;
  private dragStartCamY = 0;

  // Smooth squad marching positions
  private tokenPositions = new Map<string, { x: number; y: number }>();
  private activeTokenEntries = new Map<string, TokenVisualEntry>();
  private renderTokenCounter = 0;
  private renderTerrainCounter = 0;
  private lastViewportEmit = 0;

  constructor(app: Application) {
    this.app = app;
    this.root.addChild(this.boardContainer);
    this.boardContainer.addChild(this.terrainLayer);
    this.boardContainer.addChild(this.terrainTextureLayer);
    this.boardContainer.addChild(this.landmarkLayer);
    this.boardContainer.addChild(this.overlayLayer);
    this.boardContainer.addChild(this.tokenLayer);
    this.overlayLayer.addChild(this.overlayGraphics);
    this.app.stage.addChild(this.root);

    this.attachPointerListeners();
    this.app.ticker.add(this.onTick);
  }

  private attachPointerListeners(): void {
    const canvas = this.app.canvas;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private detachPointerListeners(): void {
    const canvas = this.app.canvas;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: MouseEvent) => {
    if (this.destroyed || !this.props) return;
    e.preventDefault();
    this.props.onRightClick?.();
  };

  private screenToTile(clientX: number, clientY: number): { x: number; y: number } | null {
    if (!this.props) return null;
    const rect = this.app.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - this.boardContainer.x) / this.zoom;
    const wy = (sy - this.boardContainer.y) / this.zoom;
    const gx = Math.floor(wx / TILE_SIZE);
    const gy = Math.floor(wy / TILE_SIZE);
    if (gx >= 0 && gx < this.props.map.width && gy >= 0 && gy < this.props.map.height) {
      return { x: gx, y: gy };
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (this.destroyed || !this.props) return;
    this.isDragging = true;
    this.didDrag = false;
    this.targetCamX = null;
    this.targetCamY = null;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragStartCamX = this.camX;
    this.dragStartCamY = this.camY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.destroyed || !this.props) return;
    if (this.isDragging) {
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (Math.hypot(dx, dy) > 6) {
        this.didDrag = true;
      }
      if (this.didDrag) {
        this.camX = this.dragStartCamX + dx;
        this.camY = this.dragStartCamY + dy;
        this.clampCamera();
        this.applyCamera();
      }
      return;
    }

    const tile = this.screenToTile(e.clientX, e.clientY);
    if (tile) {
      if (
        !this.props.hoveredTile ||
        this.props.hoveredTile.x !== tile.x ||
        this.props.hoveredTile.y !== tile.y
      ) {
        this.props.onTileHover(tile);
      }
    } else if (this.props.hoveredTile !== null) {
      this.props.onTileHover(null);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.destroyed || !this.props) return;
    const wasDrag = this.didDrag;
    const wasDown = this.isDragging;
    this.isDragging = false;
    this.didDrag = false;

    if (wasDown && !wasDrag && e.button === 0) {
      const tile = this.screenToTile(e.clientX, e.clientY);
      if (tile) {
        this.props.onTileClick(tile.x, tile.y);
      }
    }
  };

  private onPointerLeave = () => {
    if (!this.isDragging) {
      this.props?.onTileHover(null);
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.destroyed || !this.props) return;
    e.preventDefault();
    const rect = this.app.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    this.zoomAt(this.zoom * factor, mx, my);
  };

  public zoomBy(delta: number): void {
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;
    this.zoomAt(this.zoom + delta, viewW / 2, viewH / 2);
  }

  public panToTile(gx: number, gy: number, instant = false): void {
    if (!this.props) return;
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;
    const tx = viewW / 2 - (gx + 0.5) * TILE_SIZE * this.zoom;
    const ty = viewH / 2 - (gy + 0.5) * TILE_SIZE * this.zoom;
    if (instant) {
      this.camX = tx;
      this.camY = ty;
      this.targetCamX = null;
      this.targetCamY = null;
      this.clampCamera();
      this.applyCamera();
    } else {
      this.targetCamX = tx;
      this.targetCamY = ty;
    }
  }

  public resetCamera(): void {
    if (!this.props) return;
    const { width, height } = this.props.map;
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;
    const fitZoom = Math.min(
      1.1,
      Math.max(0.55, Math.min((viewW - 40) / (width * TILE_SIZE), (viewH - 40) / (height * TILE_SIZE)))
    );
    this.zoom = Math.max(0.55, Math.min(1.45, Math.max(fitZoom, 0.72)));
    this.camX = Math.round((viewW - width * TILE_SIZE * this.zoom) / 2);
    this.camY = Math.round((viewH - height * TILE_SIZE * this.zoom) / 2);
    this.targetCamX = null;
    this.targetCamY = null;
    this.clampCamera();
    this.applyCamera();
  }

  private zoomAt(nextZoom: number, screenX: number, screenY: number): void {
    const clamped = Math.max(0.5, Math.min(1.55, nextZoom));
    const wx = (screenX - this.camX) / this.zoom;
    const wy = (screenY - this.camY) / this.zoom;
    this.zoom = clamped;
    this.camX = screenX - wx * this.zoom;
    this.camY = screenY - wy * this.zoom;
    this.targetCamX = null;
    this.targetCamY = null;
    this.clampCamera();
    this.applyCamera();
  }

  private clampCamera(): void {
    if (!this.props) return;
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;
    const boardW = this.props.map.width * TILE_SIZE * this.zoom;
    const boardH = this.props.map.height * TILE_SIZE * this.zoom;
    const margin = 80;

    if (boardW <= viewW - 24) {
      this.camX = Math.round((viewW - boardW) / 2);
    } else {
      const minX = viewW - boardW - margin;
      const maxX = margin;
      this.camX = Math.max(minX, Math.min(maxX, this.camX));
    }

    if (boardH <= viewH - 24) {
      this.camY = Math.round((viewH - boardH) / 2);
    } else {
      const minY = viewH - boardH - margin;
      const maxY = margin;
      this.camY = Math.max(minY, Math.min(maxY, this.camY));
    }
  }

  private applyCamera(): void {
    this.boardContainer.x = Math.round(this.camX);
    this.boardContainer.y = Math.round(this.camY);
    this.boardContainer.scale.set(this.zoom);
    this.emitViewport();
  }

  private emitViewport(force = false): void {
    if (!this.props?.onCameraChange) return;
    const now = performance.now();
    if (!force && now - this.lastViewportEmit < 40) return;
    this.lastViewportEmit = now;
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;
    this.props.onCameraChange({
      viewX: -this.camX / (TILE_SIZE * this.zoom),
      viewY: -this.camY / (TILE_SIZE * this.zoom),
      viewW: viewW / (TILE_SIZE * this.zoom),
      viewH: viewH / (TILE_SIZE * this.zoom),
      zoom: this.zoom,
    });
  }

  private onTick = (ticker: { deltaMS: number }) => {
    if (this.destroyed || !this.props) return;
    const dt = Math.min(40, ticker.deltaMS);
    this.pulseTime += dt * 0.0045;

    // Smooth camera pan interpolation
    if (this.targetCamX !== null && this.targetCamY !== null) {
      const lerp = 1 - Math.exp(-dt * 0.012);
      this.camX += (this.targetCamX - this.camX) * lerp;
      this.camY += (this.targetCamY - this.camY) * lerp;
      if (Math.hypot(this.targetCamX - this.camX, this.targetCamY - this.camY) < 1.5) {
        this.camX = this.targetCamX;
        this.camY = this.targetCamY;
        this.targetCamX = null;
        this.targetCamY = null;
      }
      this.clampCamera();
      this.applyCamera();
    }

    // Smooth squad token marching interpolation (slightly gentler for enemy squads so players clearly see their march!)
    const playerMoveLerp = 1 - Math.exp(-dt * 0.015);
    const enemyMoveLerp = 1 - Math.exp(-dt * 0.0085);
    for (const [sqId, entry] of this.activeTokenEntries) {
      const dx = entry.targetX - entry.visualX;
      const dy = entry.targetY - entry.visualY;
      const moveLerp = entry.faction === 'enemy' ? enemyMoveLerp : playerMoveLerp;
      if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
        entry.visualX += dx * moveLerp;
        entry.visualY += dy * moveLerp;
        // Subtle marching bob while gliding
        const bob = Math.sin(this.pulseTime * 4) * 2.5;
        entry.container.x = entry.visualX;
        entry.container.y = entry.visualY - Math.abs(bob);
      } else {
        entry.visualX = entry.targetX;
        entry.visualY = entry.targetY;
        entry.container.x = entry.visualX;
        entry.container.y = entry.visualY;
      }
      this.tokenPositions.set(sqId, { x: entry.visualX, y: entry.visualY });
    }

    this.drawOverlays();
  };

  public update(props: TacticalMapRenderProps): void {
    if (this.destroyed) return;
    this.props = props;

    const mapChanged = props.map.id !== this.lastMapId;
    const featSig = (props.map.features ?? [])
      .map((f) => `${f.id}:${f.owner}:${f.opened ? 1 : 0}:${f.destroyed ? 1 : 0}:${f.usedThisTurn ? 1 : 0}`)
      .join('|');
    const ownerSig =
      props.map.tiles
        .flatMap((row) => row.filter((t) => t.owner).map((t) => `${t.x},${t.y}:${t.owner}`))
        .join('|') +
      '||' +
      featSig;

    if (mapChanged) {
      this.lastMapId = props.map.id;
      this.lastTokensSig = '';
      this.tokenPositions.clear();
      this.drawTerrain();
      void this.drawOptionalTerrainSprites();
      this.resetCamera();
      if (props.map.deploymentZones[0]) {
        this.panToTile(props.map.deploymentZones[0].x + 3, props.map.deploymentZones[0].y, true);
      }
    }

    if (mapChanged || ownerSig !== this.lastTileOwnerSig) {
      this.lastTileOwnerSig = ownerSig;
      this.drawLandmarksAndFlags();
    }

    if (props.cameraFocusTarget && props.cameraFocusTarget.seq !== this.lastFocusSeq) {
      this.lastFocusSeq = props.cameraFocusTarget.seq;
      this.panToTile(props.cameraFocusTarget.x, props.cameraFocusTarget.y, false);
    }

    this.clampCamera();
    this.applyCamera();
    this.drawOverlays();

    // Only rebuild squad tokens when actual squad state changes (never on mouse hover or camera pan!)
    const deployedPlayers = props.playerSquads.filter((s) =>
      props.map.playerSquadsDeployed.includes(s.id)
    );
    const tokensSig = [
      props.map.id,
      props.map.phase,
      props.selectedSquadId ?? '',
      ...[...deployedPlayers, ...props.map.enemySquads].map((sq) => {
        const hp = getSquadHpSummary(sq, props.allUnitsById, props.playerRelicIds);
        const ldr = props.allUnitsById[sq.leaderUnitId];
        return `${sq.id}:${sq.mapX},${sq.mapY}:${hp.aliveCount}/${hp.pct}:${sq.hasActed ? 1 : 0}:${ldr?.classId ?? ''}`;
      }),
    ].join('|');

    if (mapChanged || tokensSig !== this.lastTokensSig) {
      this.lastTokensSig = tokensSig;
      void this.drawSquadTokens();
    }
  }

  private drawTerrain(): void {
    if (!this.props) return;
    this.terrainLayer.removeChildren().forEach((c) => c.destroy());

    const { map } = this.props;
    const ts = TILE_SIZE;
    const boardW = map.width * ts;
    const boardH = map.height * ts;

    // Ornate forged-iron & parchment map table bezel
    const frame = new Graphics();
    frame.roundRect(-14, -14, boardW + 28, boardH + 28, 10);
    frame.fill({ color: 0x100d0b, alpha: 0.98 });
    frame.stroke({ color: 0xb08f4d, width: 2.5, alpha: 0.75 });
    frame.roundRect(-6, -6, boardW + 12, boardH + 12, 6);
    frame.stroke({ color: 0x5c4727, width: 1, alpha: 0.85 });
    this.terrainLayer.addChild(frame);

    const g = new Graphics();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        const pal = TERRAIN_PALETTE[tile.terrain];
        const px = x * ts;
        const py = y * ts;
        const h = tileHash(x, y);

        // Organic alternating base tile shading
        g.rect(px, py, ts, ts);
        g.fill({ color: h > 0.5 ? pal.fill : pal.fillAlt });

        // Subtle dark bevel grid
        g.rect(px + 0.5, py + 0.5, ts - 1, ts - 1);
        g.stroke({ color: pal.border, width: 0.9, alpha: 0.55 });

        switch (tile.terrain) {
          case 'plains': {
            // Subtle grass blades & pebble speckle
            const gx1 = px + 10 + h * 18;
            const gy1 = py + 14 + tileHash(x + 3, y) * 26;
            g.moveTo(gx1, gy1).lineTo(gx1 - 2, gy1 - 6).moveTo(gx1 + 3, gy1).lineTo(gx1 + 5, gy1 - 5);
            g.stroke({ color: pal.accent, width: 1.4, alpha: 0.55 });
            if (h > 0.65) {
              g.circle(px + ts * 0.72, py + ts * 0.68, 2.2).fill({ color: 0x505941, alpha: 0.45 });
            }
            break;
          }
          case 'snow': {
            // Wind-swept snow drifts & crystalline glints
            g.ellipse(px + ts * 0.45, py + ts * 0.62, ts * 0.34, ts * 0.14);
            g.fill({ color: 0x8fa1b3, alpha: 0.32 });
            if (h > 0.5) {
              g.circle(px + ts * 0.7, py + ts * 0.3, 2).fill({ color: 0xe2e8f0, alpha: 0.45 });
            }
            break;
          }
          case 'road': {
            // Paved medieval cobblestone trail
            g.roundRect(px + 5, py + 5, ts - 10, ts - 10, 6);
            g.fill({ color: 0x6b5d47, alpha: 0.65 });
            for (let i = 0; i < 4; i++) {
              const cx = px + 12 + ((i * 15 + Math.floor(h * 11)) % (ts - 22));
              const cy = py + 12 + ((i * 19 + Math.floor(h * 7)) % (ts - 22));
              g.roundRect(cx, cy, 7, 5, 1.5).fill({ color: 0x87775c, alpha: 0.4 });
            }
            break;
          }
          case 'forest': {
            // Multi-layered dark pine canopy (3D depth!)
            const trees: Array<[number, number, number]> = [
              [0.3, 0.45, 0.24],
              [0.68, 0.38, 0.22],
              [0.5, 0.72, 0.27],
            ];
            for (const [tx, ty, r] of trees) {
              const cx = px + ts * tx;
              const cy = py + ts * ty;
              // Shadow under pine
              g.ellipse(cx + 2, cy + ts * r * 0.48, ts * r * 0.85, ts * r * 0.38);
              g.fill({ color: 0x09110a, alpha: 0.55 });
              // Dark pine silhouette triangle + crown
              g.poly([cx, cy - ts * r * 1.15, cx - ts * r, cy + ts * r * 0.35, cx + ts * r, cy + ts * r * 0.35]);
              g.fill({ color: 0x132416, alpha: 0.96 });
              g.poly([cx, cy - ts * r * 1.1, cx - ts * r * 0.75, cy - ts * r * 0.05, cx + ts * r * 0.75, cy - ts * r * 0.05]);
              g.fill({ color: 0x2c4a30, alpha: 0.85 });
            }
            break;
          }
          case 'hill': {
            // Layered rocky ridge with directional lighting
            g.ellipse(px + ts * 0.52, py + ts * 0.7, ts * 0.42, ts * 0.22);
            g.fill({ color: 0x241e18, alpha: 0.55 });
            g.poly([
              px + ts * 0.1, py + ts * 0.76,
              px + ts * 0.42, py + ts * 0.26,
              px + ts * 0.7, py + ts * 0.42,
              px + ts * 0.9, py + ts * 0.76,
            ]);
            g.fill({ color: 0x5c4f3f, alpha: 0.95 });
            g.poly([
              px + ts * 0.42, py + ts * 0.26,
              px + ts * 0.62, py + ts * 0.46,
              px + ts * 0.32, py + ts * 0.65,
            ]);
            g.fill({ color: 0x7c6c57, alpha: 0.5 });
            break;
          }
          case 'mountain': {
            // Imposing jagged crags with snow-dusted peaks
            g.poly([px + 2, py + ts - 4, px + ts * 0.36, py + 12, px + ts * 0.68, py + ts - 4]);
            g.fill({ color: 0x1e1b1e });
            g.poly([px + ts * 0.34, py + ts - 4, px + ts * 0.68, py + 6, px + ts - 2, py + ts - 4]);
            g.fill({ color: 0x3b3539 });
            // Highlight ridges
            g.poly([px + ts * 0.68, py + 6, px + ts * 0.56, py + 24, px + ts * 0.78, py + 24]);
            g.fill({ color: 0x9ca3af, alpha: 0.45 });
            g.poly([px + ts * 0.36, py + 12, px + ts * 0.28, py + 24, px + ts * 0.44, py + 24]);
            g.fill({ color: 0x6b7280, alpha: 0.35 });
            break;
          }
          case 'water': {
            // Deep medieval river with wave highlights
            g.moveTo(px + 6, py + ts * 0.32)
              .bezierCurveTo(px + ts * 0.33, py + ts * 0.22, px + ts * 0.66, py + ts * 0.42, px + ts - 6, py + ts * 0.32);
            g.moveTo(px + 8, py + ts * 0.68)
              .bezierCurveTo(px + ts * 0.36, py + ts * 0.58, px + ts * 0.64, py + ts * 0.78, px + ts - 8, py + ts * 0.68);
            g.stroke({ color: 0x3b6e91, width: 1.8, alpha: 0.55 });
            break;
          }
          case 'swamp': {
            // Murky moss & bubbling bog pools
            g.ellipse(px + ts * 0.46, py + ts * 0.52, ts * 0.34, ts * 0.2);
            g.fill({ color: 0x142117, alpha: 0.78 });
            g.ellipse(px + ts * 0.46, py + ts * 0.52, ts * 0.22, ts * 0.12);
            g.fill({ color: 0x4d7c0f, alpha: 0.38 });
            g.circle(px + ts * 0.38, py + ts * 0.48, 2.5).stroke({ color: 0x84cc16, width: 1, alpha: 0.5 });
            break;
          }
          case 'bridge': {
            // Stone-and-timber arched medieval bridge over river
            g.rect(px, py, ts, ts).fill({ color: 0x172b3b });
            g.rect(px, py + 7, ts, ts - 14).fill({ color: 0x6e573d });
            g.rect(px, py + 5, ts, 4).fill({ color: 0x99805d });
            g.rect(px, py + ts - 9, ts, 4).fill({ color: 0x99805d });
            for (let i = 1; i <= 5; i++) {
              g.moveTo(px + (ts * i) / 6, py + 9).lineTo(px + (ts * i) / 6, py + ts - 9);
            }
            g.stroke({ color: 0x3d2e1d, width: 1.5, alpha: 0.8 });
            break;
          }
          case 'ruins': {
            // Broken gothic walls & mossy stones
            g.rect(px + 10, py + 12, 14, 10).fill({ color: 0x69625d });
            g.rect(px + ts - 22, py + 10, 12, 18).fill({ color: 0x57504c });
            g.rect(px + 12, py + ts - 20, 22, 9).fill({ color: 0x4f4945 });
            g.rect(px + 10, py + 12, 14, 3).fill({ color: 0x8a827b, alpha: 0.6 });
            break;
          }
          default:
            break;
        }
      }
    }

    this.terrainLayer.addChild(g);
  }

  /** Draws 3D-style Villages, Forts, Strongholds & live Faction Flags */
  private drawLandmarksAndFlags(): void {
    if (!this.props) return;
    this.landmarkLayer.removeChildren().forEach((c) => c.destroy());
    const { map } = this.props;
    const ts = TILE_SIZE;
    const g = new Graphics();

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        if (tile.terrain !== 'village' && tile.terrain !== 'fort' && tile.terrain !== 'stronghold') {
          continue;
        }
        const px = x * ts;
        const py = y * ts;
        const flagColor =
          tile.owner === 'player' ? 0x3b82f6 : tile.owner === 'enemy' ? 0xdc2626 : 0xca8a04;

        if (tile.terrain === 'village') {
          // Medieval thatched cottage + chimney + pennant
          g.ellipse(px + ts * 0.5, py + ts * 0.78, ts * 0.36, ts * 0.14).fill({ color: 0x0b0907, alpha: 0.5 });
          g.rect(px + 14, py + 30, 32, 20).fill({ color: 0x8c7a61 }).stroke({ color: 0x3f3324, width: 1.5 });
          g.poly([px + 10, py + 32, px + 30, py + 14, px + 50, py + 32]).fill({ color: 0x994d32 }).stroke({ color: 0x4a2216, width: 1.5 });
          // Glowing warm doorway
          g.rect(px + 26, py + 38, 8, 12).fill({ color: 0xf59e0b, alpha: 0.7 });
          // Ownership pennant
          g.moveTo(px + 50, py + 48).lineTo(px + 50, py + 14).stroke({ color: 0xe5dcc8, width: 2 });
          g.poly([px + 50, py + 14, px + 61, py + 19, px + 50, py + 24]).fill({ color: flagColor });
        } else if (tile.terrain === 'fort') {
          // Crenellated stone bastion
          g.ellipse(px + ts * 0.5, py + ts * 0.82, ts * 0.42, ts * 0.15).fill({ color: 0x0b0907, alpha: 0.55 });
          g.rect(px + 10, py + 18, 44, 34).fill({ color: 0x62584c }).stroke({ color: 0xc29e58, width: 1.8 });
          // Battlements
          g.rect(px + 10, py + 12, 10, 8).fill({ color: 0x7c7060 });
          g.rect(px + 27, py + 12, 10, 8).fill({ color: 0x7c7060 });
          g.rect(px + 44, py + 12, 10, 8).fill({ color: 0x7c7060 });
          g.roundRect(px + 24, py + 34, 16, 18, 6).fill({ color: 0x1c1714 });
          // Faction flag
          g.moveTo(px + 32, py + 20).lineTo(px + 32, py + 4).stroke({ color: 0xfde68a, width: 2 });
          g.poly([px + 32, py + 4, px + 46, py + 9, px + 32, py + 14]).fill({ color: flagColor });
        } else if (tile.terrain === 'stronghold') {
          // Grand Gothic Castle Keep (Objective!)
          g.ellipse(px + ts * 0.5, py + ts * 0.84, ts * 0.46, ts * 0.16).fill({ color: 0x090707, alpha: 0.7 });
          g.rect(px + 8, py + 16, 48, 38).fill({ color: 0x452b30 }).stroke({ color: 0xfbbf24, width: 2.2 });
          g.poly([px + 8, py + 16, px + 16, py + 4, px + 24, py + 16]).fill({ color: 0x7f1d1d });
          g.poly([px + 40, py + 16, px + 48, py + 4, px + 56, py + 16]).fill({ color: 0x7f1d1d });
          g.rect(px + 24, py + 32, 16, 22).fill({ color: 0x180e10 });
          // Grand fluttering stronghold banner
          g.moveTo(px + 32, py + 24).lineTo(px + 32, py + 2).stroke({ color: 0xfde047, width: 2.4 });
          g.poly([px + 32, py + 2, px + 50, py + 8, px + 32, py + 14]).fill({ color: flagColor });
        }
      }
    }

    // Draw Interactive Zero-Timer Tactical Map Features (Chests, Enemy Barracks, Ballista Towers)
    for (const feat of map.features ?? []) {
      const px = feat.x * ts;
      const py = feat.y * ts;
      if (feat.type === 'treasure_chest') {
        if (feat.opened) {
          g.roundRect(px + 18, py + 30, 28, 18, 3)
            .fill({ color: 0x3b2e22, alpha: 0.7 })
            .stroke({ color: 0x7a6548, width: 1.4 });
        } else {
          // Glowing gilded war chest
          g.ellipse(px + ts * 0.5, py + ts * 0.78, 18, 7).fill({ color: 0x090706, alpha: 0.55 });
          g.roundRect(px + 16, py + 24, 32, 22, 4)
            .fill({ color: 0x6e431f })
            .stroke({ color: 0xfbbf24, width: 2.2 });
          g.rect(px + 16, py + 31, 32, 4).fill({ color: 0xd4af37 });
          g.roundRect(px + 29, py + 29, 6, 9, 1.5).fill({ color: 0xfef08a });
        }
      } else if (feat.type === 'enemy_barracks') {
        if (feat.destroyed) {
          g.poly([px + 14, py + 48, px + 32, py + 32, px + 50, py + 48]).fill({
            color: 0x2a2422,
            alpha: 0.65,
          });
        } else {
          // Dark iron war-camp barracks with crimson banner
          g.ellipse(px + ts * 0.5, py + ts * 0.82, 24, 9).fill({ color: 0x090707, alpha: 0.65 });
          g.poly([px + 10, py + 48, px + 32, py + 14, px + 54, py + 48])
            .fill({ color: 0x4a1919 })
            .stroke({ color: 0xef4444, width: 2 });
          g.rect(px + 25, py + 34, 14, 14).fill({ color: 0x160a0a });
          g.moveTo(px + 32, py + 14).lineTo(px + 32, py + 3).stroke({ color: 0xfca5a5, width: 2 });
          g.poly([px + 32, py + 3, px + 46, py + 8, px + 32, py + 13]).fill({ color: 0xdc2626 });
        }
      } else if (feat.type === 'ballista_tower') {
        const towerColor =
          feat.owner === 'player' ? 0x3b82f6 : feat.owner === 'enemy' ? 0xdc2626 : 0xf59e0b;
        g.ellipse(px + ts * 0.5, py + ts * 0.82, 20, 8).fill({ color: 0x090707, alpha: 0.6 });
        g.roundRect(px + 14, py + 26, 36, 22, 4)
          .fill({ color: 0x4b3d30 })
          .stroke({ color: towerColor, width: 2 });
        g.moveTo(px + 18, py + 22)
          .quadraticCurveTo(px + 32, py + 10, px + 46, py + 22)
          .stroke({ color: 0xd4af37, width: 3 });
        g.moveTo(px + 18, py + 22)
          .lineTo(px + 32, py + 30)
          .lineTo(px + 46, py + 22)
          .stroke({ color: 0xe5dcc8, width: 1.4 });
        g.moveTo(px + 32, py + 36)
          .lineTo(px + 32, py + 11)
          .stroke({ color: feat.usedThisTurn ? 0x64748b : 0xfef08a, width: 2.5 });
      }
    }

    this.landmarkLayer.addChild(g);
  }

  private async drawOptionalTerrainSprites(): Promise<void> {
    if (!this.props || this.destroyed) return;
    const renderId = ++this.renderTerrainCounter;
    const { map } = this.props;
    const ts = TILE_SIZE;
    const uniqueTerrains = Array.from(
      new Set(map.tiles.flatMap((row) => row.map((t) => t.terrain)))
    );
    const loaded = new Map<TerrainType, Awaited<ReturnType<typeof getOptionalTerrainTileTexture>>>();
    await Promise.all(
      uniqueTerrains.map(async (t) => {
        const tex = await getOptionalTerrainTileTexture(t, this.app);
        if (tex) loaded.set(t, tex);
      })
    );
    if (this.destroyed || renderId !== this.renderTerrainCounter || !this.props) return;

    this.terrainTextureLayer.removeChildren().forEach((c) => c.destroy());
    if (loaded.size === 0) return;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tex = loaded.get(map.tiles[y][x].terrain);
        if (!tex) continue;
        const sp = new Sprite(tex);
        sp.x = x * ts;
        sp.y = y * ts;
        sp.width = ts;
        sp.height = ts;
        this.terrainTextureLayer.addChild(sp);
      }
    }
  }

  private drawOverlays(): void {
    if (!this.props) return;
    const g = this.overlayGraphics;
    g.clear();

    const { map, reachableKeys, attackableSquadIds, hoveredTile, previewPath } = this.props;
    const ts = TILE_SIZE;
    const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 2.4);

    // 1. Pre-Battle Deployment Zones (pulsing royal azure tiles)
    if (map.phase === 'deploy') {
      for (const z of map.deploymentZones) {
        g.rect(z.x * ts + 2, z.y * ts + 2, ts - 4, ts - 4);
        g.fill({ color: 0x2563eb, alpha: 0.24 + pulse * 0.16 });
        g.stroke({ color: 0x60a5fa, width: 2, alpha: 0.85 });
      }
    }

    // 2. Objective Stronghold pulsing ring
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.tiles[y][x];
        if (t.isObjective && t.owner !== 'player') {
          g.rect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
          g.stroke({ color: 0xfbbf24, width: 2.5 + pulse * 1.2, alpha: 0.75 + pulse * 0.25 });
        }
      }
    }

    // 3. Reachable movement tiles (SRPG cobalt blue)
    for (const key of reachableKeys) {
      const [xs, ys] = key.split(',');
      const x = Number(xs);
      const y = Number(ys);
      g.rect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
      g.fill({ color: 0x2563eb, alpha: 0.24 + pulse * 0.1 });
      g.stroke({ color: 0x60a5fa, width: 1.5, alpha: 0.75 });
    }

    // 4. Attackable enemy tiles (pulsing crimson)
    for (const enemy of map.enemySquads) {
      if (!attackableSquadIds.has(enemy.id)) continue;
      g.rect(enemy.mapX * ts + 2, enemy.mapY * ts + 2, ts - 4, ts - 4);
      g.fill({ color: 0xdc2626, alpha: 0.28 + pulse * 0.18 });
      g.stroke({ color: 0xf87171, width: 2.6, alpha: 0.95 });
    }

    // 5. Japanese SRPG Golden Movement Path Arrow!
    if (previewPath.length >= 2) {
      g.moveTo((previewPath[0].x + 0.5) * ts, (previewPath[0].y + 0.5) * ts);
      for (let i = 1; i < previewPath.length; i++) {
        g.lineTo((previewPath[i].x + 0.5) * ts, (previewPath[i].y + 0.5) * ts);
      }
      g.stroke({ color: 0xfbbf24, width: 6, alpha: 0.88, cap: 'round', join: 'round' });

      // Arrowhead at final tile
      const last = previewPath[previewPath.length - 1];
      const prev = previewPath[previewPath.length - 2];
      const dx = last.x - prev.x;
      const dy = last.y - prev.y;
      const cx = (last.x + 0.5) * ts;
      const cy = (last.y + 0.5) * ts;
      const tipX = cx + dx * 12;
      const tipY = cy + dy * 12;
      const perpX = -dy * 10;
      const perpY = dx * 10;
      g.poly([tipX, tipY, cx - dx * 6 + perpX, cy - dy * 6 + perpY, cx - dx * 6 - perpX, cy - dy * 6 - perpY]);
      g.fill({ color: 0xfde047, alpha: 0.96 });
    }

    // 6. Ballista Artillery Target Rings (amber-gold crosshair pulse when standing on owned Ballista Tower)
    if (this.props.ballistaTargetSquadIds && this.props.ballistaTargetSquadIds.size > 0) {
      for (const e of map.enemySquads) {
        if (!this.props.ballistaTargetSquadIds.has(e.id)) continue;
        const cx = e.mapX * ts + ts / 2;
        const cy = e.mapY * ts + ts / 2;
        g.circle(cx, cy, ts * 0.44)
          .fill({ color: 0xf59e0b, alpha: 0.16 + pulse * 0.14 })
          .stroke({ color: 0xfbbf24, width: 2.6, alpha: 0.92 });
        g.moveTo(cx - 12, cy).lineTo(cx + 12, cy).moveTo(cx, cy - 12).lineTo(cx, cy + 12);
        g.stroke({ color: 0xfef08a, width: 1.8, alpha: 0.85 });
      }
    }

    // 7. Interactive Chest / Barracks subtle beacon pulse
    for (const feat of map.features ?? []) {
      if (feat.type === 'treasure_chest' && !feat.opened) {
        g.circle(feat.x * ts + ts / 2, feat.y * ts + ts / 2, ts * 0.36).stroke({
          color: 0xfde047,
          width: 1.8,
          alpha: 0.35 + pulse * 0.45,
        });
      } else if (feat.type === 'enemy_barracks' && !feat.destroyed) {
        g.rect(feat.x * ts + 4, feat.y * ts + 4, ts - 8, ts - 8).stroke({
          color: 0xef4444,
          width: 1.6,
          alpha: 0.3 + pulse * 0.4,
        });
      }
    }

    // 8. Hovered tile crisp cursor reticle (classic Fire Emblem / SRPG corners!)
    if (hoveredTile) {
      const px = hoveredTile.x * ts;
      const py = hoveredTile.y * ts;
      const corner = 12;
      const pad = 2;
      g.rect(px + pad, py + pad, ts - pad * 2, ts - pad * 2);
      g.stroke({ color: 0xfde68a, width: 1.2, alpha: 0.45 });
      // Corner brackets
      g.moveTo(px + pad, py + pad + corner).lineTo(px + pad, py + pad).lineTo(px + pad + corner, py + pad);
      g.moveTo(px + ts - pad - corner, py + pad).lineTo(px + ts - pad, py + pad).lineTo(px + ts - pad, py + pad + corner);
      g.moveTo(px + pad, py + ts - pad - corner).lineTo(px + pad, py + ts - pad).lineTo(px + pad + corner, py + ts - pad);
      g.moveTo(px + ts - pad - corner, py + ts - pad).lineTo(px + ts - pad, py + ts - pad).lineTo(px + ts - pad, py + ts - pad - corner);
      g.stroke({ color: 0xfde047, width: 2.5, alpha: 0.95 });
    }
  }

  private async drawSquadTokens(): Promise<void> {
    if (!this.props || this.destroyed) return;
    const renderId = ++this.renderTokenCounter;

    const { map, playerSquads, allUnitsById, playerRelicIds, selectedSquadId } = this.props;
    const deployedPlayers = playerSquads.filter((s) => map.playerSquadsDeployed.includes(s.id));
    const allSquads = [...deployedPlayers, ...map.enemySquads];

    const aliveSquadEntries = allSquads
      .map((sq) => ({
        sq,
        hp: getSquadHpSummary(sq, allUnitsById, playerRelicIds),
      }))
      .filter((item) => item.hp.aliveCount > 0);

    // Load all squad leader portrait textures IN PARALLEL (prevents sequential multi-second lag in Act 2+)
    const prepared = await Promise.all(
      aliveSquadEntries.map(async ({ sq, hp }) => {
        const leader =
          allUnitsById[sq.leaderUnitId] ??
          sq.unitIds.map((id) => allUnitsById[id]).find((u) => u && u.currentHp > 0);
        const texResult = leader
          ? await getClassPortraitTexture(leader.classId, 'idle', this.app, sq.faction)
          : null;
        return { sq, hp, tex: texResult?.texture ?? null };
      })
    );
    if (this.destroyed || renderId !== this.renderTokenCounter) return;

    this.tokenLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.activeTokenEntries.clear();

    const ts = TILE_SIZE;

    for (const { sq, hp, tex } of prepared) {
      const targetX = sq.mapX * ts + ts / 2;
      const targetY = sq.mapY * ts + ts / 2;
      const prev = this.tokenPositions.get(sq.id) ?? { x: targetX, y: targetY };

      const container = new Container();
      container.x = prev.x;
      container.y = prev.y;

      const isPlayer = sq.faction === 'player';
      const isSelected = sq.id === selectedSquadId;
      const isBoss = map.bossSquadId === sq.id;
      const acted = isPlayer && sq.hasActed && map.phase !== 'deploy';
      const r = ts * 0.39;

      // Ground drop shadow
      const shadow = new Graphics();
      shadow.ellipse(0, r * 0.85, r * 0.95, r * 0.34).fill({ color: 0x000000, alpha: 0.62 });
      container.addChild(shadow);

      // Metallic war-medallion rim
      const medal = new Graphics();
      if (isSelected) {
        medal.circle(0, -3, r + 5.5).stroke({ color: 0xfde047, width: 3.2, alpha: 0.98 });
      }
      medal.circle(0, -3, r);
      medal.fill({
        color: isPlayer ? (acted ? 0x252d36 : 0x163659) : isBoss ? 0x7f1d1d : 0x4f1717,
      });
      medal.stroke({
        color: isBoss ? 0xfbbf24 : isPlayer ? (acted ? 0x64748b : 0x60a5fa) : 0xf87171,
        width: isBoss ? 3.2 : 2.4,
      });
      container.addChild(medal);

      // Leader portrait clipped inside circular medallion
      if (tex) {
        const sprite = new Sprite(tex);
        sprite.anchor.set(0.5, 0.3);
        const scale = (r * 1.8) / Math.max(1, tex.width);
        sprite.scale.set(isPlayer ? scale : -scale, scale);
        sprite.y = -2;
        if (acted) sprite.alpha = 0.5;
        const mask = new Graphics();
        mask.circle(0, -3, r - 2).fill({ color: 0xffffff });
        container.addChild(mask);
        sprite.mask = mask;
        container.addChild(sprite);
      }

      // Boss crown badge or unit-count badge (top-right of medallion)
      const countBadge = new Graphics();
      countBadge.circle(r * 0.78, -r * 0.72, 9);
      countBadge.fill({ color: isBoss ? 0x991b1b : isPlayer ? 0x1e3a5f : 0x3f1212 });
      countBadge.stroke({ color: isBoss ? 0xfde047 : 0xd4af37, width: 1.4 });
      container.addChild(countBadge);

      const countTxt = new Text({
        text: `${hp.aliveCount}`,
        style: new TextStyle({
          fontFamily: 'Cinzel, serif',
          fontSize: 10,
          fontWeight: '700',
          fill: isBoss ? 0xfde047 : 0xf6ebd4,
        }),
      });
      countTxt.anchor.set(0.5);
      countTxt.x = r * 0.78;
      countTxt.y = -r * 0.72;
      container.addChild(countTxt);

      // Crisp HP bar below token
      const barW = ts * 0.78;
      const barH = 5.5;
      const bar = new Graphics();
      bar.roundRect(-barW / 2, r - 2, barW, barH, 2).fill({ color: 0x0b0908, alpha: 0.92 });
      const fillRatio = Math.max(0.06, hp.pct / 100);
      bar.roundRect(-barW / 2 + 1, r - 1, (barW - 2) * fillRatio, barH - 2, 1.5).fill({
        color: isPlayer ? (hp.pct > 35 ? 0x22c55e : 0xf59e0b) : 0xef4444,
      });
      container.addChild(bar);

      // Mini AI role / Boss tag
      if (isBoss) {
        const bossTag = new Text({
          text: 'BOSS',
          style: new TextStyle({
            fontFamily: 'Cinzel, serif',
            fontSize: 9,
            fontWeight: '700',
            fill: 0xfde047,
            stroke: { color: 0x000000, width: 2.5 },
          }),
        });
        bossTag.anchor.set(0.5);
        bossTag.y = -r - 8;
        container.addChild(bossTag);
      }

      if (acted) container.alpha = 0.72;
      this.tokenLayer.addChild(container);
      this.activeTokenEntries.set(sq.id, {
        container,
        faction: sq.faction,
        visualX: prev.x,
        visualY: prev.y,
        targetX,
        targetY,
      });
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.detachPointerListeners();
    this.app.ticker.remove(this.onTick);
    disposeAppTextures(this.app);
    this.root.destroy({ children: true });
  }
}
