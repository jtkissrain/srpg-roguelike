// ============================================================================
// Data Layer Bootstrap: Registers all data modules into pure engine registries
// ============================================================================

import {
  classRegistry,
  customStageRegistry,
  doctrineRegistry,
  equipmentRegistry,
  relicRegistry,
  skillRegistry,
  terrainRegistry,
} from '../engine/registries';
import { ALL_CLASSES } from './classes';
import { ALL_SKILLS } from './skills';
import { ALL_RELICS } from './relics';
import { ALL_EQUIPMENT } from './equipment';
import { ALL_DOCTRINES } from './doctrines';
import { TERRAIN_DEFS } from './terrains';
import { ALL_CUSTOM_STAGES } from './stages';

let bootstrapped = false;

export function bootstrapGameData(): void {
  if (bootstrapped) return;
  bootstrapped = true;

  terrainRegistry.registerMany(TERRAIN_DEFS);
  skillRegistry.registerMany(ALL_SKILLS);
  classRegistry.registerMany(ALL_CLASSES);
  relicRegistry.registerMany(ALL_RELICS);
  equipmentRegistry.registerMany(ALL_EQUIPMENT);
  doctrineRegistry.registerMany(ALL_DOCTRINES);
  customStageRegistry.registerMany(ALL_CUSTOM_STAGES);
}
