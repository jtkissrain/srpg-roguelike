// ============================================================================
// Centralized Asset Manifest (src/data/assets.ts)
// Drop real images/audio into public/assets/ to hot-swap automatically!
// ============================================================================

import type { TerrainType } from '../engine/types';

export interface PortraitAssetSpec {
  idle: string;
  attack?: string;
  enemyIdle: string;
  enemyAttack?: string;
  width: number;
  height: number;
  facing: 'right';
}

export interface BackgroundAssetSpec {
  id: string;
  name: string;
  path: string;
  /** Procedural atmospheric dark-fantasy palette fallback when image is absent */
  fallbackPalette: {
    skyTop: string;
    skyMid: string;
    horizon: string;
    groundNear: string;
    groundFar: string;
    fogColor: string;
    emberColor: string;
    silhouetteStyle: 'ruins' | 'forest' | 'citadel' | 'cathedral';
  };
}

export const PORTRAIT_DIMENSIONS = {
  width: 512,
  height: 768,
} as const;

/**
 * Generates independent Player and Enemy portrait paths for a class.
 * - Player portraits: public/assets/portraits/<classId>_idle.png & _attack.png
 * - Enemy portraits:  public/assets/portraits/enemy/<classId>_idle.png & _attack.png
 * Even when a class is shared between player and enemy, their PNG files never overlap!
 */
export function makePortraitSpec(classId: string, hasAttackVariant = true): PortraitAssetSpec {
  return {
    idle: `/assets/portraits/${classId}_idle.png`,
    attack: hasAttackVariant ? `/assets/portraits/${classId}_attack.png` : undefined,
    enemyIdle: `/assets/portraits/enemy/${classId}_idle.png`,
    enemyAttack: hasAttackVariant ? `/assets/portraits/enemy/${classId}_attack.png` : undefined,
    width: PORTRAIT_DIMENSIONS.width,
    height: PORTRAIT_DIMENSIONS.height,
    facing: 'right',
  };
}

export const BACKGROUND_ASSETS: Record<string, BackgroundAssetSpec> = {
  bg_ashen_plains: {
    id: 'bg_ashen_plains',
    name: '灰烬古战场',
    path: '/assets/backgrounds/bg_ashen_plains.jpg',
    fallbackPalette: {
      skyTop: '#141214',
      skyMid: '#2c221e',
      horizon: '#5b3c2a',
      groundFar: '#26201a',
      groundNear: '#15120f',
      fogColor: '#8c6244',
      emberColor: '#f59e0b',
      silhouetteStyle: 'ruins',
    },
  },
  bg_cursed_woods: {
    id: 'bg_cursed_woods',
    name: '枯骨密林',
    path: '/assets/backgrounds/bg_cursed_woods.jpg',
    fallbackPalette: {
      skyTop: '#0d1414',
      skyMid: '#182422',
      horizon: '#2d3f39',
      groundFar: '#1a231c',
      groundNear: '#0e1310',
      fogColor: '#4e6b62',
      emberColor: '#a3e635',
      silhouetteStyle: 'forest',
    },
  },
  bg_citadel_courtyard: {
    id: 'bg_citadel_courtyard',
    name: '铁誓要塞庭院',
    path: '/assets/backgrounds/bg_citadel_courtyard.jpg',
    fallbackPalette: {
      skyTop: '#11131a',
      skyMid: '#1f2533',
      horizon: '#453e4a',
      groundFar: '#272528',
      groundNear: '#161417',
      fogColor: '#6d697a',
      emberColor: '#fbbf24',
      silhouetteStyle: 'citadel',
    },
  },
  bg_cathedral_eclipse: {
    id: 'bg_cathedral_eclipse',
    name: '血月大教堂',
    path: '/assets/backgrounds/bg_cathedral_eclipse.jpg',
    fallbackPalette: {
      skyTop: '#16090c',
      skyMid: '#351117',
      horizon: '#6b1d24',
      groundFar: '#241416',
      groundNear: '#120a0b',
      fogColor: '#992b33',
      emberColor: '#f87171',
      silhouetteStyle: 'cathedral',
    },
  },
};

/** Optional tactical map terrain tile textures (128x128 or 256x256 PNG/WebP) */
export const TILE_ASSETS: Record<TerrainType, string> = {
  plains: '/assets/tiles/tile_plains.png',
  road: '/assets/tiles/tile_road.png',
  forest: '/assets/tiles/tile_forest.png',
  hill: '/assets/tiles/tile_hill.png',
  ruins: '/assets/tiles/tile_ruins.png',
  fort: '/assets/tiles/tile_fort.png',
  bridge: '/assets/tiles/tile_bridge.png',
  water: '/assets/tiles/tile_water.png',
  mountain: '/assets/tiles/tile_mountain.png',
  village: '/assets/tiles/tile_village.png',
  stronghold: '/assets/tiles/tile_stronghold.png',
  swamp: '/assets/tiles/tile_swamp.png',
  snow: '/assets/tiles/tile_snow.png',
};

/** Audio asset manifest (BGM & SFX in public/assets/audio/ — prefers .mp3, falls back to .ogg, then Web Audio synth) */
export const AUDIO_ASSETS = {
  bgmTitle: '/assets/audio/bgm_title.mp3',
  bgmCampaign: '/assets/audio/bgm_campaign.mp3',
  bgmTactical: '/assets/audio/bgm_tactical.mp3',
  bgmBattle: '/assets/audio/bgm_battle.mp3',
  bgmBoss: '/assets/audio/bgm_boss.mp3',
  sfxSlash: '/assets/audio/sfx_slash.mp3',
  sfxHeavyImpact: '/assets/audio/sfx_heavy_impact.mp3',
  sfxArrow: '/assets/audio/sfx_arrow.mp3',
  sfxSpell: '/assets/audio/sfx_spell.mp3',
  sfxGuard: '/assets/audio/sfx_guard.mp3',
  sfxHeal: '/assets/audio/sfx_heal.mp3',
} as const;

export interface AudioSlotSpec {
  slotId: string;
  kind: 'bgm' | 'sfx';
  engineKey: string;
  label: string;
  description: string;
  baseFilename: string; // e.g. 'bgm_title' -> bgm_title.mp3 / bgm_title.ogg
}

export const AUDIO_SLOT_SPECS: AudioSlotSpec[] = [
  { slotId: 'bgm_title', kind: 'bgm', engineKey: 'title', label: '主标题界面 BGM', description: '游戏主菜单与开篇界面背景音乐', baseFilename: 'bgm_title' },
  { slotId: 'bgm_campaign', kind: 'bgm', engineKey: 'campaign', label: '章节路线图 / 整备 BGM', description: '章节进度图、营地、商会与神殿界面音乐', baseFilename: 'bgm_campaign' },
  { slotId: 'bgm_tactical', kind: 'bgm', engineKey: 'tactical', label: '战棋大地图 BGM', description: '大地图战前部署与行军指挥阶段音乐', baseFilename: 'bgm_tactical' },
  { slotId: 'bgm_battle', kind: 'bgm', engineKey: 'battle', label: '3×3 横版接战 BGM', description: '小队横版战斗演出默认背景音乐', baseFilename: 'bgm_battle' },
  { slotId: 'bgm_boss', kind: 'bgm', engineKey: 'boss', label: '章节剧情 Boss 决战 BGM', description: '每章大型剧情决战专属史诗音乐', baseFilename: 'bgm_boss' },
  { slotId: 'sfx_slash', kind: 'sfx', engineKey: 'slash', label: '剑戟斩击音效', description: '近战物理普攻与挥砍音效', baseFilename: 'sfx_slash' },
  { slotId: 'sfx_heavy_impact', kind: 'sfx', engineKey: 'heavy_impact', label: '暴击重击音效', description: '重锤砸击与高伤暴击命中音效', baseFilename: 'sfx_heavy_impact' },
  { slotId: 'sfx_arrow', kind: 'sfx', engineKey: 'arrow', label: '弓弩齐射音效', description: '远程弓箭与弩矢发射音效', baseFilename: 'sfx_arrow' },
  { slotId: 'sfx_spell', kind: 'sfx', engineKey: 'spell', label: '奥术法术音效', description: '火焰、暗影与咒术施放音效', baseFilename: 'sfx_spell' },
  { slotId: 'sfx_guard', kind: 'sfx', engineKey: 'guard', label: '铁盾援护音效', description: '重甲盾卫拦截格挡的金属碰撞音', baseFilename: 'sfx_guard' },
  { slotId: 'sfx_heal', kind: 'sfx', engineKey: 'heal', label: '圣光治疗音效', description: '圣愈祈祷与治疗生效音效', baseFilename: 'sfx_heal' },
];
