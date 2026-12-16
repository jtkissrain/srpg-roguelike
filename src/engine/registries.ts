// ============================================================================
// Pure Engine Registries (Dependency Inversion)
// Data modules in src/data/ register definitions here without editing engine code.
// ============================================================================

import type {
  ClassDef,
  CustomDifficultyConfig,
  CustomStageDef,
  EquipmentDef,
  RelicDef,
  SkillDef,
  SquadDoctrineDef,
  TerrainDef,
  TerrainType,
  CampaignNodeType,
} from './types';

class GenericRegistry<T extends { id: string }> {
  private readonly items = new Map<string, T>();

  register(item: T): void {
    this.items.set(item.id, item);
  }

  registerMany(list: readonly T[]): void {
    for (const item of list) {
      this.items.set(item.id, item);
    }
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  getOrThrow(id: string): T {
    const found = this.items.get(id);
    if (!found) {
      throw new Error(`Registry entry not found: "${id}"`);
    }
    return found;
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  getAll(): T[] {
    return Array.from(this.items.values());
  }

  unregister(id: string): void {
    this.items.delete(id);
  }

  clear(): void {
    this.items.clear();
  }
}

export const classRegistry = new GenericRegistry<ClassDef>();
export const skillRegistry = new GenericRegistry<SkillDef>();
export const relicRegistry = new GenericRegistry<RelicDef>();
export const equipmentRegistry = new GenericRegistry<EquipmentDef>();
export const doctrineRegistry = new GenericRegistry<SquadDoctrineDef>();
export const customStageRegistry = new GenericRegistry<CustomStageDef>();

/** Optional runtime difficulty tuning override (configured by Local Workshop when present) */
let activeDifficultyOverride: CustomDifficultyConfig | null = null;

export function setCustomDifficultyConfig(cfg: CustomDifficultyConfig | null): void {
  activeDifficultyOverride = cfg && cfg.enabled ? cfg : null;
}

export function getCustomDifficultyConfig(): CustomDifficultyConfig | null {
  return activeDifficultyOverride;
}

const terrainMap = new Map<TerrainType, TerrainDef>();

export const terrainRegistry = {
  register(def: TerrainDef): void {
    terrainMap.set(def.type, def);
  },
  registerMany(defs: readonly TerrainDef[]): void {
    for (const d of defs) {
      terrainMap.set(d.type, d);
    }
  },
  get(type: TerrainType): TerrainDef {
    const found = terrainMap.get(type);
    if (!found) {
      return {
        type,
        name: type,
        moveCost: 1,
        defBonus: 0,
        evaBonus: 0,
        healPctPerTurn: 0,
        backgroundId: 'bg_ashen_plains',
      };
    }
    return found;
  },
  getAll(): TerrainDef[] {
    return Array.from(terrainMap.values());
  },
};

export function findMatchingCustomStage(
  act: number,
  nodeType: CampaignNodeType,
  layer?: number,
  preferredId?: string
): CustomStageDef | undefined {
  if (preferredId) {
    const exact = customStageRegistry.get(preferredId);
    if (exact) return exact;
  }
  const all = customStageRegistry.getAll();

  if (typeof layer === 'number') {
    const exactLayerMatch = all.find((stage) => {
      const ch = stage.chapter ?? stage.act;
      const actMatch = ch === undefined || ch === act;
      const layerMatch = Array.isArray(stage.layers) && stage.layers.includes(layer);
      const typeMatch = !stage.nodeTypes || stage.nodeTypes.length === 0 || stage.nodeTypes.includes(nodeType);
      return actMatch && layerMatch && typeMatch;
    });
    if (exactLayerMatch) return exactLayerMatch;
  }

  return all.find((stage) => {
    const ch = stage.chapter ?? stage.act;
    const actMatch = ch === undefined || ch === act;
    const noLayerRestriction = !stage.layers || stage.layers.length === 0;
    const typeMatch = !stage.nodeTypes || stage.nodeTypes.length === 0 || stage.nodeTypes.includes(nodeType);
    return actMatch && noLayerRestriction && typeMatch;
  });
}

/**
 * Matches curated or workshop stages for Fixed Story Chapter mode:
 * - For 'story': always finds the exact chapter's Story Battle stage.
 * - For 'skirmish' / 'elite': returns all matching templates so the generator can
 *   mix curated templates with procedural map archetypes!
 */
export function findStagesForChapterBattle(
  chapter: number,
  battleType: 'skirmish' | 'elite' | 'story',
  preferredId?: string
): CustomStageDef[] {
  if (preferredId) {
    const exact = customStageRegistry.get(preferredId);
    if (exact) return [exact];
  }
  const legacyNodeType: CampaignNodeType = battleType === 'story' ? 'boss' : battleType;
  const all = customStageRegistry.getAll();
  return all.filter((stage) => {
    const ch = stage.chapter ?? stage.act;
    const chapterMatch = ch === undefined || ch === chapter;
    if (!chapterMatch) return false;
    if (stage.battleTypes && stage.battleTypes.length > 0) {
      return stage.battleTypes.includes(battleType);
    }
    if (stage.nodeTypes && stage.nodeTypes.length > 0) {
      return stage.nodeTypes.includes(legacyNodeType);
    }
    return battleType === 'skirmish';
  });
}
