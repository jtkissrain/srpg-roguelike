import { PLAYER_CLASSES } from './playerClasses';
import { ENEMY_CLASSES } from './enemyClasses';
import type { ClassDef } from '../../engine/types';

export const ALL_CLASSES: ClassDef[] = [...PLAYER_CLASSES, ...ENEMY_CLASSES];
