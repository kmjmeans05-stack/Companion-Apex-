/**
 * ARCHIVED / DEAD FILE — Progression, Leveling, Daily Quests & Achievements UI
 *
 * Parked here per user request to simplify the active Generator workspace and trim
 * initial UI overhead. Not imported by any active runtime entry point.
 * To re-enable later, import ArchivedProgressionPanel / ArchivedAchievementGallery
 * inside src/components/Generator.tsx and bind to useGeneratorStore().
 */

import React from 'react';
import { motion } from 'motion/react';
import {
  Flame,
  Trophy,
  ChevronDown,
  Target,
  RefreshCw,
  CheckCircle2,
  Star,
} from 'lucide-react';
import type { Achievement, DailyQuest } from '../store/generatorStore';

export const archivedGetXpToNextLevel = (level: number) =>
  Math.floor(100 * Math.pow(level, 1.5));

export interface ArchivedProgressionPanelProps {
  engineMode?: 'v20_4' | 'v3_0' | 'hybrid';
  level: number;
  xp: number;
  dailyQuests: DailyQuest[];
  achievements: Achievement[];
  isProgressionCollapsed: boolean;
  setProgressionCollapsed: (collapsed: boolean) => void;
  resetDailyQuests: () => void;
  setActiveTab: (tab: string) => void;
  isWorkspaceExpanded?: boolean;
  onToggleWorkspaceExpanded?: () => void;
}

export function ArchivedProgressionPanel({
  engineMode,
  level,
  xp,
  dailyQuests,
  achievements,
  isProgressionCollapsed,
  setProgressionCollapsed,
  resetDailyQuests,
  setActiveTab,
  isWorkspaceExpanded,
  onToggleWorkspaceExpanded,
}: ArchivedProgressionPanelProps) {
  return (
    <div className="mb-8 bg-zinc-900/80 border border-zinc-800 rounded-2xl overflow-hidden">
      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <Flame size={24} className="text-emerald-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-100">
                {engineMode === 'v3_0'
                  ? 'Apex Forge V3.0'
                  : engineMode === 'hybrid'
                  ? 'Apex Forge Hybrid'
                  : 'Apex Forge V20.4'}
              </h1>
              <span className="text-xs font-mono text-zinc-400">·</span>
              <span className="text-xs font-mono text-amber-400 font-semibold flex items-center gap-1 tabular-nums">
                <Trophy size={13} />
                Level {level}{' '}
                {level < 5
                  ? 'Novice Smith'
                  : level < 10
                  ? 'Apprentice Forger'
                  : level < 20
                  ? 'Master Architect'
                  : 'Apex Sovereign'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 max-w-md h-2 bg-zinc-950 border border-zinc-800 rounded-full overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.min(1, xp / Math.max(1, archivedGetXpToNextLevel(level))) }}
                  className="h-full w-full origin-left bg-gradient-to-r from-emerald-600 to-emerald-400"
                />
              </div>
              <span className="text-xs font-mono text-zinc-400 whitespace-nowrap tabular-nums">
                {xp} / {archivedGetXpToNextLevel(level)} XP
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 font-mono text-xs tabular-nums">
          <span className="text-zinc-400">
            Quests:{' '}
            <strong className="text-emerald-400">
              {dailyQuests.filter((q) => q.completed).length}/{dailyQuests.length}
            </strong>
          </span>
          <span className="text-zinc-600">·</span>
          <span className="text-zinc-400">
            Badges:{' '}
            <strong className="text-amber-400">
              {achievements.filter((a) => a.unlockedAt).length}/{achievements.length}
            </strong>
          </span>
          {onToggleWorkspaceExpanded && (
            <button
              type="button"
              onClick={onToggleWorkspaceExpanded}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-emerald-500/35 text-emerald-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isWorkspaceExpanded ? 'Compact View' : 'Maximize'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setProgressionCollapsed(!isProgressionCollapsed)}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{isProgressionCollapsed ? 'Expand Quests' : 'Collapse'}</span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-150 ${isProgressionCollapsed ? '' : 'rotate-180'}`}
            />
          </button>
        </div>
      </div>

      {!isProgressionCollapsed && (
        <div className="px-5 pb-5 pt-2 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-mono font-semibold text-zinc-300 flex items-center gap-2">
                  <Target size={14} className="text-emerald-400" />
                  Engine Mastery Quests
                </h3>
                <button
                  type="button"
                  onClick={resetDailyQuests}
                  className="text-zinc-500 hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  <RefreshCw size={11} />
                </button>
              </div>
              <div className="space-y-2.5">
                {dailyQuests.map((quest) => (
                  <div
                    key={quest.id}
                    className="flex items-start justify-between gap-3 py-1.5 border-b border-zinc-900 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <CheckCircle2
                          size={13}
                          className={quest.completed ? 'text-emerald-400 shrink-0' : 'text-zinc-700 shrink-0'}
                        />
                        <span
                          className={`text-xs font-medium ${
                            quest.completed ? 'text-zinc-500 line-through' : 'text-zinc-200'
                          }`}
                        >
                          {quest.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 pl-5 mt-0.5 leading-snug">
                        {quest.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono text-emerald-400 tabular-nums">
                        +{quest.xpReward} XP
                      </span>
                      {quest.targetTab && quest.targetTab !== 'generator' && !quest.completed && (
                        <button
                          type="button"
                          onClick={() => setActiveTab(quest.targetTab)}
                          className="px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-mono text-zinc-300"
                        >
                          Open →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-mono font-semibold text-zinc-300 flex items-center gap-2">
                <Star size={14} className="text-amber-400" />
                Subsystem Achievements
              </h3>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                {achievements.filter((a) => a.unlockedAt).length} Unlocked
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
              {achievements.map((achievement) => {
                const isUnlocked = Boolean(achievement.unlockedAt);
                return (
                  <div
                    key={achievement.id}
                    className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 ${
                      isUnlocked
                        ? 'bg-emerald-950/30 border-emerald-500/40 text-zinc-100'
                        : 'bg-zinc-900/50 border-zinc-800/80 text-zinc-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-serif">{achievement.icon}</span>
                      <span className="text-[9px] font-mono">{isUnlocked ? 'UNLOCKED' : 'LOCKED'}</span>
                    </div>
                    <span className="text-[11px] font-semibold truncate">{achievement.title}</span>
                    <span className="text-[10px] text-zinc-500 line-clamp-2 leading-tight">
                      {achievement.description}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ArchivedAchievementGallery({ achievements }: { achievements: Achievement[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {achievements.map((achievement) => (
        <div
          key={achievement.id}
          className={`p-4 rounded-xl border transition-all ${
            achievement.unlockedAt
              ? 'bg-zinc-800/50 border-emerald-500/30'
              : 'bg-zinc-900/20 border-zinc-800 opacity-40 grayscale'
          }`}
        >
          <div className="text-3xl mb-2">{achievement.icon}</div>
          <h4 className="text-sm font-bold text-zinc-100 mb-1">{achievement.title}</h4>
          <p className="text-[10px] text-zinc-500 leading-tight mb-2">{achievement.description}</p>
          {achievement.unlockedAt && (
            <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
              <CheckCircle2 size={10} />
              Unlocked
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
