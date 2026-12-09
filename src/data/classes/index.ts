import { PLAYER_CLASSES } from './playerClasses';
import { TIER3_PLAYER_CLASSES } from './tier3Classes';
import { ENEMY_CLASSES } from './enemyClasses';
import type { ClassDef } from '../../engine/types';

export const ALL_CLASSES: ClassDef[] = [
  ...PLAYER_CLASSES,
  ...TIER3_PLAYER_CLASSES,
  ...ENEMY_CLASSES,
];
