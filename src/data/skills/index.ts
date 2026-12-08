import { ACTIVE_SKILLS } from './activeSkills';
import { PASSIVE_SKILLS } from './passiveSkills';
import type { SkillDef } from '../../engine/types';

export const ALL_SKILLS: SkillDef[] = [...ACTIVE_SKILLS, ...PASSIVE_SKILLS];
