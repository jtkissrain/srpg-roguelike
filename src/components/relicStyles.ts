import type { RelicDef } from '../engine/types';

export interface RelicRarityStyle {
  label: string;
  shortLabel: string;
  textClass: string;
  borderClass: string;
  bgClass: string;
  iconColor: string;
}

/**
 * 遗物品质配色规范：
 * - 普通 (common)    -> 绿色
 * - 稀有 (rare)      -> 蓝色
 * - 传说 (legendary) -> 紫色
 */
export const RELIC_RARITY_STYLES: Record<RelicDef['rarity'], RelicRarityStyle> = {
  common: {
    label: '普通遗物 · COMMON',
    shortLabel: '普通',
    textClass: 'text-[#4ade80]',
    borderClass: 'border-[#22c55e]/50 hover:border-[#4ade80]',
    bgClass: 'bg-[#102b1b]/80',
    iconColor: '#4ade80',
  },
  rare: {
    label: '稀有遗物 · RARE',
    shortLabel: '稀有',
    textClass: 'text-[#60a5fa]',
    borderClass: 'border-[#3b82f6]/55 hover:border-[#60a5fa]',
    bgClass: 'bg-[#10243d]/80',
    iconColor: '#60a5fa',
  },
  legendary: {
    label: '传说遗物 · LEGENDARY',
    shortLabel: '传说',
    textClass: 'text-[#c084fc]',
    borderClass: 'border-[#a855f7]/60 hover:border-[#c084fc]',
    bgClass: 'bg-[#28133d]/80',
    iconColor: '#c084fc',
  },
};
