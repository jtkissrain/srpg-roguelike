/// <reference types="vite/client" />
// ============================================================================
// Public Optional Bridge for Local-Only Data Workshop (src/workshopBridge.ts)
//
// How GitHub isolation works:
// - The local workshop lives in `src/local-workshop/` which is listed in `.gitignore`.
// - Vite resolves `import.meta.glob('./local-workshop/index.ts', { eager: true })`:
//     * Locally (folder exists): loads full Workshop UI + permanent mods + disk asset API!
//     * On GitHub / clean clone (folder absent): resolves to `{}` with ZERO build errors
//       and cleanly hides all Data Workshop UI buttons!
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
  loadPermanentMods: () => PermanentModsData;
  savePermanentMods: (mods: PermanentModsData) => void;
  applyPermanentModsToRegistries: (mods: PermanentModsData) => void;
}

const localModules = import.meta.glob<LocalWorkshopModule>('./local-workshop/index.ts', {
  eager: true,
});

const localImpl: LocalWorkshopModule | null = Object.values(localModules)[0] ?? null;

export const isLocalWorkshopAvailable: boolean = Boolean(localImpl);

export const LocalWorkshopModal: React.FC | null = localImpl?.DataWorkshopModal ?? null;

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
  if (localImpl) return localImpl.loadPermanentMods();
  return createEmptyPermanentMods();
}

export function savePermanentMods(mods: PermanentModsData): void {
  if (localImpl) localImpl.savePermanentMods(mods);
}

export function applyPermanentModsToRegistries(mods: PermanentModsData): void {
  if (localImpl) localImpl.applyPermanentModsToRegistries(mods);
}
