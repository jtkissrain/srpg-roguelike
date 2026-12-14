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

/** Audio asset manifest (BGM & SFX in public/assets/audio/) */
export const AUDIO_ASSETS = {
  bgmTitle: '/assets/audio/bgm_title.ogg',
  bgmCampaign: '/assets/audio/bgm_campaign.ogg',
  bgmTactical: '/assets/audio/bgm_tactical.ogg',
  bgmBattle: '/assets/audio/bgm_battle.ogg',
  bgmBoss: '/assets/audio/bgm_boss.ogg',
  sfxSlash: '/assets/audio/sfx_slash.ogg',
  sfxHeavyImpact: '/assets/audio/sfx_heavy_impact.ogg',
  sfxArrow: '/assets/audio/sfx_arrow.ogg',
  sfxSpell: '/assets/audio/sfx_spell.ogg',
  sfxGuard: '/assets/audio/sfx_guard.ogg',
  sfxHeal: '/assets/audio/sfx_heal.ogg',
} as const;
