// ============================================================================
// Permanent Visual Workshop Data Storage (Independent of Run Saves)
// Saved to localStorage['iron-oath-tactics-permanent-mods-v1'] so changes to
// stages, starter heroes, classes, skills, and relics persist across ALL runs!
// ============================================================================

import type {
  BaseStats,
  ClassDef,
  CustomStageDef,
  RelicDef,
  SkillDef,
  UnitGender,
} from '../engine/types';
import {
  classRegistry,
  customStageRegistry,
  relicRegistry,
  skillRegistry,
} from '../engine/registries';
import { ALL_CLASSES } from '../data/classes';
import { ALL_SKILLS } from '../data/skills';
import { ALL_RELICS } from '../data/relics';
import { ALL_CUSTOM_STAGES } from '../data/stages';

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
}

export const PERMANENT_MODS_STORAGE_KEY = 'iron-oath-tactics-permanent-mods-v1';

export function createEmptyPermanentMods(): PermanentModsData {
  return {
    version: 1,
    customStages: [],
    customClasses: [],
    customSkills: [],
    customRelics: [],
    starterHeroOverrides: {},
  };
}

function migrateCustomStage(stage: CustomStageDef): CustomStageDef {
  const chapter = stage.chapter ?? stage.act;
  let battleTypes = stage.battleTypes;
  if (!battleTypes || battleTypes.length === 0) {
    if (stage.nodeTypes && stage.nodeTypes.length > 0) {
      const mapped = new Set<'skirmish' | 'elite' | 'story'>();
      for (const nt of stage.nodeTypes) {
        if (nt === 'boss') mapped.add('story');
        else if (nt === 'elite') mapped.add('elite');
        else if (nt === 'skirmish') mapped.add('skirmish');
      }
      if (mapped.size > 0) battleTypes = Array.from(mapped);
    }
  }
  return {
    ...stage,
    chapter,
    act: chapter,
    battleTypes,
  };
}

export function loadPermanentMods(): PermanentModsData {
  if (typeof window === 'undefined') return createEmptyPermanentMods();
  try {
    const raw = window.localStorage.getItem(PERMANENT_MODS_STORAGE_KEY);
    if (!raw) return createEmptyPermanentMods();
    const parsed = JSON.parse(raw) as Partial<PermanentModsData>;
    return {
      version: 1,
      customStages: Array.isArray(parsed.customStages)
        ? parsed.customStages.map(migrateCustomStage)
        : [],
      customClasses: Array.isArray(parsed.customClasses) ? parsed.customClasses : [],
      customSkills: Array.isArray(parsed.customSkills) ? parsed.customSkills : [],
      customRelics: Array.isArray(parsed.customRelics) ? parsed.customRelics : [],
      starterHeroOverrides:
        parsed.starterHeroOverrides && typeof parsed.starterHeroOverrides === 'object'
          ? parsed.starterHeroOverrides
          : {},
    };
  } catch {
    return createEmptyPermanentMods();
  }
}

export function savePermanentMods(mods: PermanentModsData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PERMANENT_MODS_STORAGE_KEY, JSON.stringify(mods));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function applyPermanentModsToRegistries(mods: PermanentModsData): void {
  // Rebuild registries cleanly from built-in defaults, then apply permanent user overrides on top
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
}
