import { CUSTOM_STAGES } from './customStages';
import { EXTENDED_CHAPTER_STAGES } from './extendedChapters';
import type { CustomStageDef } from '../../engine/types';

export const ALL_CUSTOM_STAGES: CustomStageDef[] = [
  ...CUSTOM_STAGES,
  ...EXTENDED_CHAPTER_STAGES,
];
