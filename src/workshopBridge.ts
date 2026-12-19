/// <reference types="vite/client" />
// ============================================================================
// Public Optional Bridge for Local-Only Data Workshop (src/workshopBridge.ts)
//
// How GitHub + Local Workshop Publishing works:
// - The editing UI lives in `src/local-workshop/` (in `.gitignore`, never pushed).
// - All saved data edits (Difficulty Curves, Custom Stages, Classes, Skills,
//   Relics, Starter Heroes) are written to Git-tracked `src/data/workshopOverrides.json`.
// - On GitHub / Vercel (where `src/local-workshop/` is absent), the game imports
//   `workshopOverrides.json` and applies every published modification automatically!
// ============================================================================

import type React from 'react';
import type {
  BaseStats,
  ClassDef,
  CustomDifficultyConfig,
  CustomStageDef,
  RelicDef,
  SkillDef,
  UnitGender,
} from './engine/types';
import {
  classRegistry,
  customStageRegistry,
  relicRegistry,
  setCustomDifficultyConfig,
  skillRegistry,
} from './engine/registries';
import { ALL_CLASSES } from './data/classes';
import { ALL_SKILLS } from './data/skills';
import { ALL_RELICS } from './data/relics';
import { ALL_CUSTOM_STAGES } from './data/stages';
import bakedOverridesRaw from './data/workshopOverrides.json';

export interface StarterHeroOverride {
  unitId: string;
  name: string;
  gender: UnitGender;
  bio: string;
  classId: string;
  level: number;
  bonusStats?: Partial<BaseStats>;
}

export interface PermanentModsData {
  version: 1;
  customStages: CustomStageDef[];
  customClasses: ClassDef[];
  customSkills: SkillDef[];
  customRelics: RelicDef[];
  starterHeroOverrides: Record<string, StarterHeroOverride>;
  customDifficulty?: CustomDifficultyConfig;
}

interface LocalWorkshopModule {
  DataWorkshopModal: React.FC;
  createEmptyPermanentMods: () => PermanentModsData;
  loadPermanentMods: (bakedDefault?: PermanentModsData) => PermanentModsData;
  savePermanentMods: (mods: PermanentModsData) => void;
  applyPermanentModsToRegistries: (mods: PermanentModsData) => void;
}

const localModules = import.meta.glob<LocalWorkshopModule>('./local-workshop/index.ts', {
  eager: true,
});

const localImpl: LocalWorkshopModule | null = Object.values(localModules)[0] ?? null;

export const isLocalWorkshopAvailable: boolean = Boolean(localImpl);

export const LocalWorkshopModal: React.FC | null = localImpl?.DataWorkshopModal ?? null;

function normalizeModsData(raw: Partial<PermanentModsData> | null | undefined): PermanentModsData {
  const parsed = raw ?? {};
  return {
    version: 1,
    customStages: Array.isArray(parsed.customStages) ? parsed.customStages : [],
    customClasses: Array.isArray(parsed.customClasses) ? parsed.customClasses : [],
    customSkills: Array.isArray(parsed.customSkills) ? parsed.customSkills : [],
    customRelics: Array.isArray(parsed.customRelics) ? parsed.customRelics : [],
    starterHeroOverrides:
      parsed.starterHeroOverrides && typeof parsed.starterHeroOverrides === 'object'
        ? parsed.starterHeroOverrides
        : {},
    ...(parsed.customDifficulty ? { customDifficulty: parsed.customDifficulty } : {}),
  };
}

export function getBakedWorkshopOverrides(): PermanentModsData {
  return normalizeModsData(bakedOverridesRaw as Partial<PermanentModsData>);
}

export function createEmptyPermanentMods(): PermanentModsData {
  if (localImpl) return localImpl.createEmptyPermanentMods();
  return {
    version: 1,
    customStages: [],
    customClasses: [],
    customSkills: [],
    customRelics: [],
    starterHeroOverrides: {},
  };
}

export function loadPermanentMods(): PermanentModsData {
  const baked = getBakedWorkshopOverrides();
  if (localImpl) return localImpl.loadPermanentMods(baked);
  return baked;
}

export function savePermanentMods(mods: PermanentModsData): void {
  if (localImpl) localImpl.savePermanentMods(mods);
}

export function applyPermanentModsToRegistries(mods: PermanentModsData): void {
  if (localImpl) {
    localImpl.applyPermanentModsToRegistries(mods);
    return;
  }
  // Public GitHub/Vercel runtime: still apply baked `src/data/workshopOverrides.json`!
  skillRegistry.clear();
  skillRegistry.registerMany(ALL_SKILLS);
  skillRegistry.registerMany(mods.customSkills);

  classRegistry.clear();
  classRegistry.registerMany(ALL_CLASSES);
  classRegistry.registerMany(mods.customClasses);

  relicRegistry.clear();
  relicRegistry.registerMany(ALL_RELICS);
  relicRegistry.registerMany(mods.customRelics);

  customStageRegistry.clear();
  customStageRegistry.registerMany(ALL_CUSTOM_STAGES);
  customStageRegistry.registerMany(mods.customStages);

  setCustomDifficultyConfig(mods.customDifficulty ?? null);
}
