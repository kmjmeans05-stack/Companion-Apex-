import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { SchemaAuditService } from '../services/schemaAuditService';
import { getDefaultSystemIds, getDefaultSystemConfigs } from '../data/apexSystemsRegistry';
import { recordSetStateCall } from '../services/recursionMonitor';

export interface GeneratorOptions {
  entropy: number;
  trust: number;
  intensity: number;
  isNSFW: boolean;
  useThinking: boolean;
  complexity: string;
  theme: string;
  customRules: string;
  squeezeboxCompression: string;
  logicBurgerStrictness: string;
  hybridApexDepth: string;
  somaticPriority: string;
  mathGateStrictness: string;
  templateVersion: string;
  isKipActive: boolean;
  advancedCompression: boolean;
  useGoogleSearch: boolean;
  compilerModel: string;
  isLocalMode: boolean;
  customApiKey?: string;
  isAutoSyncActive?: boolean;
  sessionBudget?: number;
  debugMode?: boolean;
  engineMode?: 'v20_4' | 'v3_0' | 'hybrid';
  additionalContextTier?: 'standard' | 'plus' | 'max';
  selectedSystemIds?: string[];
  systemConfigs?: Record<string, Record<string, any>>;
  toneEnforcer?: boolean;
  frictionBypass?: boolean;
  boundaryHardening?: boolean;
  requireManualSerialization?: boolean;
  costAlertThresholdUsd?: number;
  tokenWarnRatio?: number;
}

export interface LatencySample {
  timestamp: string;
  latencyMs: number;
  tokens: number;
}

export interface TraitGatingConfig {
  enabled: boolean;
  mathematicalThreshold: number;
  enforcePrerequisites: boolean;
  enforceExclusions: boolean;
  somaticDriftTolerance: number;
  physicalDirectiveWeight: number;
  psychologicalDirectiveWeight: number;
}

export interface RngOptions {
  seed: string;
  distribution: string;
  algorithm: string;
  minAge: number;
  maxAge: number;
  minTraits?: number;
  maxTraits?: number;
  rarityBias?: string;
  customWeightings: string;
  conditionalLogic: string;
  includeTraits: boolean;
  enableRareAnomalyPenalty: boolean;
  sigmoidKValue: number;
  sValue: number;
  traitGating?: TraitGatingConfig;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  targetTab?: string;
  unlockedAt?: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  completed: boolean;
  targetTab: string;
  progress?: number;
  target?: number;
}

export type EngineMilestoneType =
  | 'profile_forged'
  | 'trait_randomized'
  | 'engine_tweaked'
  | 'sino_calibrated'
  | 'al_inspected'
  | 'centrifuge_spun'
  | 'scenario_projected'
  | 'simulation_tested'
  | 'profile_exported';

export interface TraitGateManifest {
  version: string;
  strictness: string;
  somaticPriority: string;
  probabilityCurves: {
    common: number;
    rare: number;
    epic: number;
    legendary: number;
  };
  anomalyPenaltyActive: boolean;
  baseVarianceNoise: number;
  fixationThreshold: number;
  allowedCategories?: string[];
  excludedTraitIds?: string[];
  preferredTraitIds?: string[];
  activeSystemIds?: string[];
  boundaryHardening?: boolean;
  compatibilityFloor?: number;
}

export interface TraitGateAnalytics {
  traitHitCounts: Record<string, number>;
  combinationFrequencies: Record<string, number>;
  totalSyntheses: number;
  rarityDistribution: {
    common: number;
    rare: number;
    epic: number;
    legendary: number;
  };
  gatePassRate: number;
  driftEvents: number;
  lastUpdated: string;
}

export interface RollbackInvariantSummary {
  sRaw: number;
  sSmooth: number;
  sMod: number;
  triadNode: string;
  sinoLock: string;
  entropyDelta: number;
  proposedEntropy: number;
  driftPercentage: number;
}

export interface RollbackRingSlot {
  id: string;
  canonicalHash: string;
  timestamp: number;
  label: string;
  invariantReport: RollbackInvariantSummary;
  snapshot: any;
}

export interface ImmutableEvolutionEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly epochMs: number;
  readonly prevHash: string;
  readonly entryHash: string;
  readonly driftPercentage: number;
  readonly divergentKeys: ReadonlyArray<string>;
  readonly canonicalHash: string;
  readonly summary: string;
}

const ALL_TRAIT_CATEGORIES = [
  'Personality',
  'Quirk',
  'Flaw',
  'Skill',
  'Background',
  'Motivation',
  'Fear',
];

/**
 * Dynamically derives the active TraitGateManifest from selected system configurations,
 * Logic Burger strictness, Somatic Priority, Math Gate strictness, and Boundary Hardening.
 */
export function computeTraitGateManifest(
  options: GeneratorOptions,
  rngOptions?: RngOptions
): TraitGateManifest {
  const selectedIds = new Set(options.selectedSystemIds || getDefaultSystemIds());
  const sysConfigs = options.systemConfigs || {};
  const excluded = new Set<string>();
  const preferred = new Set<string>();

  const strictness = options.logicBurgerStrictness || 'absolute';
  const somaticPriority = options.somaticPriority || 'high';
  const mathStrictness = options.mathGateStrictness || 'strict';
  const depth = options.hybridApexDepth || 'level13';
  const boundaryHardening = Boolean(options.boundaryHardening);

  // Extension 3 [Boundary Hardening] or strict Gut/Head Triad Firmware blocks Heart-fusion/fawning traits
  const dominantTriadCfg = sysConfigs?.triad_firmware?.dominantNode;
  if (boundaryHardening) {
    excluded.add('t_empathetic');
    excluded.add('f_martyr');
    excluded.add('t_devoted');
    preferred.add('t_analytical');
    preferred.add('t_cautious');
    preferred.add('b_ex_military');
  } else if (dominantTriadCfg === 'HEAD' && strictness === 'absolute') {
    excluded.add('f_martyr');
    preferred.add('t_analytical');
    preferred.add('m_truth_seeker');
  } else if (dominantTriadCfg === 'GUT' && strictness === 'absolute') {
    excluded.add('t_empathetic');
    preferred.add('t_cautious');
    preferred.add('b_ex_military');
  }

  // Absolute Logic Burger + Strict Math Gate without Level 13 / Quantum system blocks unbounded paradox traits
  const hasStochastic = selectedIds.has('stochastic_chaos');
  const hasQuantumDepth = depth === 'deep' || depth === 'level13';
  if (strictness === 'absolute' && mathStrictness === 'strict' && !hasQuantumDepth && !hasStochastic) {
    excluded.add('t_contradictory');
    excluded.add('f_karmic_debt');
  }

  // High Somatic Priority prioritizes embodied/tactile traits
  if (somaticPriority === 'high') {
    preferred.add('q_tactile_fidget');
    preferred.add('q_sensory_overlap');
    preferred.add('b_ex_military');
  } else if (somaticPriority === 'low') {
    excluded.add('q_sensory_overlap');
  }

  // Tone Enforcer active: discourage chameleon mirroring when combined with strict anti-mirroring
  if (options.toneEnforcer && strictness === 'absolute' && boundaryHardening) {
    excluded.add('t_adaptable');
  }

  // Compute dynamic rarity curve from depth & entropy
  const entropyNorm = Math.min(1, Math.max(0, (options.entropy ?? 60) / 100));
  const epicBoost = depth === 'level13' ? 0.04 : depth === 'deep' ? 0.02 : 0;
  const legendaryBoost = entropyNorm > 0.7 && hasQuantumDepth ? 0.03 : 0;
  const common = Number(Math.max(0.40, 0.60 - epicBoost - legendaryBoost).toFixed(2));
  const rare = 0.25;
  const epic = Number((0.10 + epicBoost).toFixed(2));
  const legendary = Number((0.05 + legendaryBoost).toFixed(2));

  const version =
    options.engineMode === 'v3_0'
      ? '3.0'
      : options.engineMode === 'hybrid'
        ? 'hybrid'
        : '20.4';

  const compatibilityFloor =
    strictness === 'absolute' ? 82 : strictness === 'strict' ? 70 : 55;

  return {
    version,
    strictness,
    somaticPriority,
    probabilityCurves: { common, rare, epic, legendary },
    anomalyPenaltyActive: rngOptions?.enableRareAnomalyPenalty ?? true,
    baseVarianceNoise: Number((1.0 + entropyNorm * 0.7).toFixed(2)),
    fixationThreshold: mathStrictness === 'strict' ? 0.85 : 0.70,
    allowedCategories: [...ALL_TRAIT_CATEGORIES],
    excludedTraitIds: Array.from(excluded),
    preferredTraitIds: Array.from(preferred),
    activeSystemIds: Array.from(selectedIds),
    boundaryHardening,
    compatibilityFloor,
  };
}

export interface GeneratorState {
  schemaVersion: string;
  traitGateManifest: TraitGateManifest;
  options: GeneratorOptions;
  rngOptions: RngOptions;
  analytics: TraitGateAnalytics;
  rollbackRingBuffer: RollbackRingSlot[];
  immutableEvolutionLog: ReadonlyArray<ImmutableEvolutionEntry>;
  xp: number;
  level: number;
  isProgressionCollapsed: boolean;
  lastQuestResetDate: string;
  achievements: Achievement[];
  dailyQuests: DailyQuest[];
  syncStatus: 'Synced' | 'Pending' | 'Disconnected';
  syncHistory: Array<{ id: string; timestamp: string; type: string; status: 'SUCCESS' | 'PENDING' | 'DISCONNECTED'; impacts?: Array<{ field: string; before: string | number; after: string | number; evolutionaryImplication?: string }> }>;
  generationHistory: Array<{ id: string; timestamp: string; traits: any; profile: any; entropy?: number; intensity?: number }>;
  apiStats: {
    lastLatency: number;
    totalTokens: number;
    totalRequests: number;
    latencyHistory?: LatencySample[];
  };
  setOptions: (options: Partial<GeneratorOptions>) => void;
  setRngOptions: (rngOptions: Partial<RngOptions>) => void;
  pushRollbackSlot: (slot: Omit<RollbackRingSlot, 'id'> & { id?: string }) => void;
  clearRollbackBuffer: () => void;
  appendImmutableEvolutionLog: (entry: {
    driftPercentage: number;
    divergentKeys: string[];
    canonicalHash: string;
    summary: string;
  }) => void;
  updateApiStats: (latency: number, tokens: number) => void;
  resetApiStats: () => void;
  recordTraitGateHits: (traits: any[], combinations?: string[]) => void;
  resetAnalytics: () => void;
  addXp: (amount: number) => void;
  unlockAchievement: (id: string) => void;
  completeQuest: (id: string) => void;
  resetDailyQuests: () => void;
  setProgressionCollapsed: (collapsed: boolean) => void;
  ensureDailyQuestsCurrent: () => void;
  recordEngineMilestone: (
    milestone: EngineMilestoneType,
    context?: { entropy?: number; strictness?: string; traitCount?: number }
  ) => void;
  setSyncStatus: (status: 'Synced' | 'Pending' | 'Disconnected') => void;
  addSyncHistory: (event: { type: string; status: 'SUCCESS' | 'PENDING' | 'DISCONNECTED'; impacts?: Array<{ field: string; before: string | number; after: string | number; evolutionaryImplication?: string }> }) => void;
  clearSyncHistory: () => void;
  addGenerationToHistory: (generation: { traits: any; profile: any }) => void;
  resetApexState: () => void;
}

export const getXpToNextLevel = (level: number) => Math.floor(100 * Math.pow(level, 1.5));

const INITIAL_OPTIONS: GeneratorOptions = {
  entropy: 60,
  trust: 50,
  intensity: 5,
  isNSFW: false,
  useThinking: true,
  complexity: 'high',
  theme: 'modern',
  customRules: '',
  squeezeboxCompression: 'extreme',
  logicBurgerStrictness: 'absolute',
  hybridApexDepth: 'level13',
  somaticPriority: 'high',
  mathGateStrictness: 'strict',
  templateVersion: 'Apex V20.4 Ember',
  isKipActive: false,
  advancedCompression: false,
  useGoogleSearch: false,
  compilerModel: 'gemini-3.1-pro-preview',
  isLocalMode: false,
  isAutoSyncActive: true,
  sessionBudget: 30000,
  debugMode: false,
  engineMode: 'v20_4',
  additionalContextTier: 'standard',
  selectedSystemIds: getDefaultSystemIds(),
  systemConfigs: getDefaultSystemConfigs(),
  toneEnforcer: true,
  frictionBypass: false,
  boundaryHardening: false,
  requireManualSerialization: false,
  costAlertThresholdUsd: 0.5,
  tokenWarnRatio: 0.8,
};

const INITIAL_RNG_OPTIONS: RngOptions = {
  seed: '',
  distribution: 'uniform',
  algorithm: 'mulberry32',
  minAge: 18,
  maxAge: 60,
  minTraits: 5,
  maxTraits: 10,
  rarityBias: 'balanced',
  customWeightings: '',
  conditionalLogic: '',
  includeTraits: true,
  enableRareAnomalyPenalty: true,
  sigmoidKValue: 5.0,
  sValue: 0.85,
  traitGating: {
    enabled: true,
    mathematicalThreshold: 0.75,
    enforcePrerequisites: true,
    enforceExclusions: true,
    somaticDriftTolerance: 0.2,
    physicalDirectiveWeight: 0.5,
    psychologicalDirectiveWeight: 0.5,
  },
};

const getTodayIsoDate = () => new Date().toISOString().slice(0, 10);

export const CANONICAL_ACHIEVEMENTS: Achievement[] = [
  { id: 'first_forge', title: 'First Forge', description: 'Synthesize your first companion profile.', icon: '🔥', targetTab: 'generator' },
  { id: 'sino_sovereign', title: 'Sino-Lock Sovereign', description: 'Bind a Sino-Lock primitive or apply Stochastic Lab calibration.', icon: '守', targetTab: 'sino-locks' },
  { id: 'triad_architect', title: 'Triad Architect', description: 'Inspect or export an A-L Triad flow trace.', icon: '🧠', targetTab: 'al-matrix' },
  { id: 'centrifuge_geneticist', title: 'Centrifuge Geneticist', description: 'Run a Trait Centrifuge evolutionary turnover cycle.', icon: '🧬', targetTab: 'centrifuge' },
  { id: 'stress_navigator', title: 'Biometric Navigator', description: 'Run a Simulation turn or export a D3 Stress Heatmap.', icon: '📈', targetTab: 'simulation' },
  { id: 'platform_exporter', title: 'Platform Exporter', description: 'Export or Squeezebox-compact a platform-ready profile.', icon: '📦', targetTab: 'profile' },
  { id: 'chaos_master', title: 'Chaos Master', description: 'Synthesize a profile at >= 90% Entropy.', icon: '🥀', targetTab: 'generator' },
  { id: 'logic_lord', title: 'Logic Lord', description: 'Synthesize with Absolute Logic Burger strictness.', icon: '⚙️', targetTab: 'generator' },
  { id: 'trait_collector', title: 'Trait Collector', description: 'Synthesize or roll >= 8 distinct traits.', icon: '💎', targetTab: 'generator' },
];

export const CANONICAL_DAILY_QUESTS: DailyQuest[] = [
  { id: 'daily_forge', title: 'Forge Blueprint', description: 'Compile a companion profile in Cloud or Local mode.', xpReward: 50, completed: false, targetTab: 'generator', progress: 0, target: 1 },
  { id: 'sino_calibration', title: 'Governor Calibration', description: 'Bind a Sino-Lock, calibrate S-Governor, or export A-L trace.', xpReward: 35, completed: false, targetTab: 'sino-locks', progress: 0, target: 1 },
  { id: 'trait_hunt', title: 'Phenotype Synthesis', description: 'Roll RNG traits or run a Trait Centrifuge cycle.', xpReward: 30, completed: false, targetTab: 'centrifuge', progress: 0, target: 1 },
  { id: 'stress_and_export', title: 'Stress & Deployment', description: 'Run a Simulation test, Scenario projection, or Profile Export.', xpReward: 45, completed: false, targetTab: 'simulation', progress: 0, target: 1 },
];

function mergeCanonicalQuests(existing: DailyQuest[] | undefined, resetCompleted = false): DailyQuest[] {
  const byId = new Map((Array.isArray(existing) ? existing : []).map((q) => [q.id, q]));
  return CANONICAL_DAILY_QUESTS.map((canon) => {
    const prev = byId.get(canon.id);
    if (!prev || resetCompleted) {
      return { ...canon, completed: false, progress: 0 };
    }
    return {
      ...canon,
      completed: Boolean(prev.completed),
      progress: prev.completed ? (canon.target || 1) : (prev.progress ?? 0),
    };
  });
}

function mergeCanonicalAchievements(existing: Achievement[] | undefined): Achievement[] {
  const byId = new Map((Array.isArray(existing) ? existing : []).map((a) => [a.id, a]));
  return CANONICAL_ACHIEVEMENTS.map((canon) => {
    const prev = byId.get(canon.id);
    return prev?.unlockedAt ? { ...canon, unlockedAt: prev.unlockedAt } : { ...canon };
  });
}

function applyXpGain(currentXp: number, currentLevel: number, addedXp: number): { xp: number; level: number } {
  let newXp = currentXp + Math.max(0, addedXp);
  let newLevel = Math.max(1, currentLevel);
  let xpToNext = getXpToNextLevel(newLevel);
  while (newXp >= xpToNext) {
    newXp -= xpToNext;
    newLevel += 1;
    xpToNext = getXpToNextLevel(newLevel);
  }
  return { xp: newXp, level: newLevel };
}

export const useGeneratorStore = create<GeneratorState>()(
  persist(
    (set) => ({
      schemaVersion: '20.4',
      options: INITIAL_OPTIONS,
      rngOptions: INITIAL_RNG_OPTIONS,
      traitGateManifest: computeTraitGateManifest(INITIAL_OPTIONS, INITIAL_RNG_OPTIONS),
      analytics: {
        traitHitCounts: {},
        combinationFrequencies: {},
        totalSyntheses: 0,
        rarityDistribution: {
          common: 0,
          rare: 0,
          epic: 0,
          legendary: 0,
        },
        gatePassRate: 98.4,
        driftEvents: 0,
        lastUpdated: new Date().toISOString(),
      },
      rollbackRingBuffer: [],
      immutableEvolutionLog: Object.freeze([]),
      xp: 0,
      level: 1,
      isProgressionCollapsed: false,
      lastQuestResetDate: getTodayIsoDate(),
      syncStatus: 'Synced',
      syncHistory: [],
      generationHistory: [],
      apiStats: { lastLatency: 0, totalTokens: 0, totalRequests: 0, latencyHistory: [] },
      achievements: CANONICAL_ACHIEVEMENTS,
      dailyQuests: CANONICAL_DAILY_QUESTS,
      setOptions: (newOptions) => {
        recordSetStateCall('generatorStore');
        set((state) => {
          const mergedOptions = { ...state.options, ...newOptions };
          return {
            options: mergedOptions,
            traitGateManifest: computeTraitGateManifest(mergedOptions, state.rngOptions),
          };
        });
      },
      setRngOptions: (newRngOptions) => {
        recordSetStateCall('generatorStore');
        set((state) => {
          const mergedRng = { ...state.rngOptions, ...newRngOptions };
          return {
            rngOptions: mergedRng,
            traitGateManifest: computeTraitGateManifest(state.options, mergedRng),
          };
        });
      },
      pushRollbackSlot: (slot) => {
        recordSetStateCall('generatorStore');
        set((state) => {
          const existing = state.rollbackRingBuffer || [];
          if (existing.length > 0 && existing[0].canonicalHash === slot.canonicalHash) {
            return state;
          }
          const nextSlot: RollbackRingSlot = {
            id: slot.id || `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            canonicalHash: slot.canonicalHash,
            timestamp: slot.timestamp,
            label: slot.label,
            invariantReport: slot.invariantReport,
            snapshot: slot.snapshot,
          };
          // Bounded 10-slot ring buffer
          return {
            rollbackRingBuffer: [nextSlot, ...existing].slice(0, 10),
          };
        });
      },
      clearRollbackBuffer: () => {
        recordSetStateCall('generatorStore');
        set({ rollbackRingBuffer: [] });
      },
      appendImmutableEvolutionLog: (entry) => {
        recordSetStateCall('generatorStore');
        set((state) => {
          const currentLedger = Array.isArray(state.immutableEvolutionLog)
            ? state.immutableEvolutionLog
            : [];
          if (currentLedger.length > 0 && currentLedger[0].canonicalHash === entry.canonicalHash) {
            return state;
          }
          const prevHash = currentLedger.length > 0 ? currentLedger[0].entryHash : 'GENESIS_00000000';
          const epochMs = Date.now();
          const rawChainPayload = JSON.stringify({
            prevHash,
            epochMs,
            driftPercentage: entry.driftPercentage,
            divergentKeys: entry.divergentKeys,
            canonicalHash: entry.canonicalHash,
          });
          const entryHash = SchemaAuditService.generateCRC32(rawChainPayload)
            .toString(16)
            .toUpperCase()
            .padStart(8, '0');

          const frozenEntry: ImmutableEvolutionEntry = Object.freeze({
            id: `EVO_${epochMs.toString(36).toUpperCase()}`,
            timestamp: new Date(epochMs).toISOString(),
            epochMs,
            prevHash,
            entryHash,
            driftPercentage: entry.driftPercentage,
            divergentKeys: Object.freeze([...entry.divergentKeys]),
            canonicalHash: entry.canonicalHash,
            summary: entry.summary,
          });

          const nextLedger = Object.freeze([frozenEntry, ...currentLedger].slice(0, 50));
          return { immutableEvolutionLog: nextLedger };
        });
      },
      updateApiStats: (latency, tokens) =>
        set((state) => {
          const prevHistory = Array.isArray(state.apiStats.latencyHistory)
            ? state.apiStats.latencyHistory
            : [];
          const sample: LatencySample = {
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
            latencyMs: Math.max(0, Math.round(latency)),
            tokens: Math.max(0, Math.round(tokens)),
          };
          return {
            apiStats: {
              lastLatency: Math.max(0, Math.round(latency)),
              totalTokens: state.apiStats.totalTokens + Math.max(0, Math.round(tokens)),
              totalRequests: state.apiStats.totalRequests + 1,
              latencyHistory: [...prevHistory, sample].slice(-24),
            },
          };
        }),
      resetApiStats: () =>
        set({
          apiStats: { lastLatency: 0, totalTokens: 0, totalRequests: 0, latencyHistory: [] },
        }),
      recordTraitGateHits: (traitsList: any[], combinations?: string[]) => set((state) => {
        const newHitCounts = { ...state.analytics.traitHitCounts };
        const newCombos = { ...state.analytics.combinationFrequencies };
        const newRarity = { ...state.analytics.rarityDistribution };

        const validTraits = Array.isArray(traitsList) ? traitsList : [];
        validTraits.forEach((t) => {
          const traitId = t.id || t.name || 'unknown_trait';
          newHitCounts[traitId] = (newHitCounts[traitId] || 0) + 1;

          const rarity = (t.rarity || 'common').toLowerCase() as keyof typeof newRarity;
          if (newRarity[rarity] !== undefined) {
            newRarity[rarity] += 1;
          } else {
            newRarity.common += 1;
          }
        });

        if (validTraits.length >= 2) {
          const traitNames = validTraits.map((t) => t.name || t.id).slice(0, 8);
          for (let i = 0; i < traitNames.length; i++) {
            for (let j = i + 1; j < traitNames.length; j++) {
              const pairKey = `${traitNames[i]} + ${traitNames[j]}`;
              newCombos[pairKey] = (newCombos[pairKey] || 0) + 1;
            }
          }
        }

        if (combinations && Array.isArray(combinations)) {
          combinations.forEach((combo) => {
            newCombos[combo] = (newCombos[combo] || 0) + 1;
          });
        }

        return {
          analytics: {
            traitHitCounts: newHitCounts,
            combinationFrequencies: newCombos,
            totalSyntheses: state.analytics.totalSyntheses + 1,
            rarityDistribution: newRarity,
            gatePassRate: Math.min(100, Math.max(90, 98.4 - state.analytics.driftEvents * 0.5)),
            driftEvents: state.analytics.driftEvents,
            lastUpdated: new Date().toISOString(),
          },
        };
      }),
      resetAnalytics: () => set({
        analytics: {
          traitHitCounts: {},
          combinationFrequencies: {},
          totalSyntheses: 0,
          rarityDistribution: { common: 0, rare: 0, epic: 0, legendary: 0 },
          gatePassRate: 100,
          driftEvents: 0,
          lastUpdated: new Date().toISOString(),
        },
      }),
      addXp: (amount) => set((state) => applyXpGain(state.xp, state.level, amount)),
      unlockAchievement: (id) => set((state) => {
        const synced = mergeCanonicalAchievements(state.achievements);
        const target = synced.find((a) => a.id === id);
        if (!target || target.unlockedAt) {
          return { achievements: synced };
        }
        const nowIso = new Date().toISOString();
        const xpUpdate = applyXpGain(state.xp, state.level, 25);
        return {
          ...xpUpdate,
          achievements: synced.map((a) => (a.id === id ? { ...a, unlockedAt: nowIso } : a)),
        };
      }),
      completeQuest: (id) => set((state) => {
        const syncedQuests = mergeCanonicalQuests(state.dailyQuests, false);
        const quest = syncedQuests.find((q) => q.id === id);
        if (quest && !quest.completed) {
          const xpUpdate = applyXpGain(state.xp, state.level, quest.xpReward);
          return {
            ...xpUpdate,
            dailyQuests: syncedQuests.map((q) =>
              q.id === id ? { ...q, completed: true, progress: q.target || 1 } : q
            ),
          };
        }
        return { dailyQuests: syncedQuests };
      }),
      resetDailyQuests: () => set(() => ({
        lastQuestResetDate: getTodayIsoDate(),
        dailyQuests: CANONICAL_DAILY_QUESTS.map((q) => ({ ...q, completed: false, progress: 0 })),
      })),
      setProgressionCollapsed: (collapsed) => set({ isProgressionCollapsed: collapsed }),
      ensureDailyQuestsCurrent: () => set((state) => {
        const today = getTodayIsoDate();
        const needsRollover = state.lastQuestResetDate !== today;
        return {
          lastQuestResetDate: today,
          dailyQuests: mergeCanonicalQuests(state.dailyQuests, needsRollover),
          achievements: mergeCanonicalAchievements(state.achievements),
        };
      }),
      recordEngineMilestone: (milestone, context) => set((state) => {
        const today = getTodayIsoDate();
        const needsRollover = state.lastQuestResetDate !== today;
        let nextQuests = mergeCanonicalQuests(state.dailyQuests, needsRollover);
        let nextAchievements = mergeCanonicalAchievements(state.achievements);
        let earnedXp = 0;

        const markQuestDone = (questId: string) => {
          const q = nextQuests.find((item) => item.id === questId);
          if (q && !q.completed) {
            earnedXp += q.xpReward;
            nextQuests = nextQuests.map((item) =>
              item.id === questId ? { ...item, completed: true, progress: item.target || 1 } : item
            );
          }
        };

        const markAchievement = (achId: string) => {
          const a = nextAchievements.find((item) => item.id === achId);
          if (a && !a.unlockedAt) {
            earnedXp += 25;
            const stamp = new Date().toISOString();
            nextAchievements = nextAchievements.map((item) =>
              item.id === achId ? { ...item, unlockedAt: stamp } : item
            );
          }
        };

        const activeEntropy = context?.entropy ?? state.options.entropy ?? 60;
        const activeStrictness = context?.strictness ?? state.options.logicBurgerStrictness ?? 'absolute';
        const activeTraitCount = context?.traitCount ?? 0;

        switch (milestone) {
          case 'profile_forged':
            earnedXp += 20;
            markQuestDone('daily_forge');
            markAchievement('first_forge');
            if (activeEntropy >= 90) markAchievement('chaos_master');
            if (activeStrictness === 'absolute') markAchievement('logic_lord');
            if (activeTraitCount >= 8) markAchievement('trait_collector');
            break;
          case 'trait_randomized':
            earnedXp += 10;
            markQuestDone('trait_hunt');
            if (activeTraitCount >= 8) markAchievement('trait_collector');
            break;
          case 'engine_tweaked':
            earnedXp += 5;
            break;
          case 'sino_calibrated':
            earnedXp += 15;
            markQuestDone('sino_calibration');
            markAchievement('sino_sovereign');
            break;
          case 'al_inspected':
            earnedXp += 15;
            markQuestDone('sino_calibration');
            markAchievement('triad_architect');
            break;
          case 'centrifuge_spun':
            earnedXp += 15;
            markQuestDone('trait_hunt');
            markAchievement('centrifuge_geneticist');
            break;
          case 'scenario_projected':
            earnedXp += 15;
            markQuestDone('stress_and_export');
            break;
          case 'simulation_tested':
            earnedXp += 15;
            markQuestDone('stress_and_export');
            markAchievement('stress_navigator');
            break;
          case 'profile_exported':
            earnedXp += 15;
            markQuestDone('stress_and_export');
            markAchievement('platform_exporter');
            break;
        }

        const xpUpdate = applyXpGain(state.xp, state.level, earnedXp);
        return {
          ...xpUpdate,
          lastQuestResetDate: today,
          dailyQuests: nextQuests,
          achievements: nextAchievements,
        };
      }),
      setSyncStatus: (status) => set({ syncStatus: status }),
      addSyncHistory: (event) => set((state) => {
        const newEvent = {
          id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
          timestamp: new Date().toLocaleTimeString(),
          ...event,
        };
        const updatedHistory = [newEvent, ...state.syncHistory].slice(0, 50);
        return { syncHistory: updatedHistory };
      }),
      clearSyncHistory: () => set({ syncHistory: [] }),
      addGenerationToHistory: (generation) => {
        recordSetStateCall('generatorStore');
        set((state) => {
          const newEntry = {
            id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
            timestamp: new Date().toISOString(),
            entropy: state.options.entropy,
            intensity: state.options.intensity,
            ...generation,
          };
          const newState = { generationHistory: [newEntry, ...state.generationHistory].slice(0, 20) };
          if (JSON.stringify({ ...state, ...newState }).length > 1500000) {
            console.warn('[Payload Monitor] State size exceeded 1.5MB during history generation');
          }
          return newState;
        });
      },
      resetApexState: () => {
        recordSetStateCall('generatorStore');
        set((state) => {
          const freshOptions: GeneratorOptions = {
            ...INITIAL_OPTIONS,
            templateVersion: 'V20.4',
            engineMode: 'v20_4' as const,
            additionalContextTier: 'standard' as const,
            selectedSystemIds: getDefaultSystemIds(),
            systemConfigs: getDefaultSystemConfigs(),
          };
          const freshRng: RngOptions = { ...INITIAL_RNG_OPTIONS };
          const newState = {
            schemaVersion: '20.4',
            xp: 0,
            level: 1,
            isProgressionCollapsed: state.isProgressionCollapsed ?? false,
            lastQuestResetDate: getTodayIsoDate(),
            achievements: CANONICAL_ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: undefined })),
            dailyQuests: CANONICAL_DAILY_QUESTS.map((q) => ({ ...q, completed: false, progress: 0 })),
            syncHistory: [],
            generationHistory: [],
            rollbackRingBuffer: [],
            syncStatus: 'Disconnected' as const,
            analytics: {
              traitHitCounts: {},
              combinationFrequencies: {},
              totalSyntheses: 0,
              rarityDistribution: { common: 0, rare: 0, epic: 0, legendary: 0 },
              gatePassRate: 100,
              driftEvents: 0,
              lastUpdated: new Date().toISOString(),
            },
            options: freshOptions,
            rngOptions: freshRng,
            traitGateManifest: computeTraitGateManifest(freshOptions, freshRng),
          };
          if (JSON.stringify({ ...state, ...newState }).length > 1500000) {
            console.warn('[Payload Monitor] State size exceeded 1.5MB during state reset');
          }
          return newState;
        });
      },
    }),
    {
      name: 'apex-generator-storage',
      storage: createJSONStorage(() => {
        const memoryFallback = new Map<string, string>();
        const hasIdb = () => typeof indexedDB !== 'undefined';

        return {
          getItem: async (name: string): Promise<string | null> => {
            if (!hasIdb()) return memoryFallback.get(name) ?? null;
            try {
              const { get } = await import('idb-keyval');
              return (await get(name)) || null;
            } catch {
              return memoryFallback.get(name) ?? null;
            }
          },
          setItem: async (name: string, value: string): Promise<void> => {
            let processedValue = value;

            if (value.length > 1500000) {
              console.warn(`[Payload Monitor] State size exceeded 1.5MB: ${value.length} bytes`);
            }

            if (name === 'apex-generator-storage') {
              try {
                const parsed = JSON.parse(value);
                if (parsed && parsed.state) {
                  const auditResult = SchemaAuditService.auditAndSanitize(parsed.state);
                  if (!auditResult.isValid) {
                    console.warn('SchemaAuditService deviation log:', auditResult.errors);
                    parsed.state = auditResult.sanitizedState;
                    processedValue = JSON.stringify(parsed);
                  }
                }
              } catch (e) {
                console.warn('SchemaAuditService error during pre-write validation:', e);
              }
            }

            if (!hasIdb()) {
              memoryFallback.set(name, processedValue);
              return;
            }

            const { set, get } = await import('idb-keyval');
            await set(name, processedValue);

            if (name === 'apex-generator-storage') {
              const runDeltaSnapshot = async () => {
                try {
                  const deltaId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
                  const snapshotsStr = (await get('apex_delta_snapshots')) || '[]';
                  const snapshots = JSON.parse(snapshotsStr);

                  snapshots.unshift({ deltaId, timestamp: Date.now(), state: JSON.parse(processedValue) });
                  await set('apex_delta_snapshots', JSON.stringify(snapshots.slice(0, 20)));
                } catch (e) {
                  console.warn('Failed to save delta snapshot', e);
                }
              };

              if (typeof requestIdleCallback !== 'undefined') {
                requestIdleCallback(() => runDeltaSnapshot());
              } else {
                setTimeout(runDeltaSnapshot, 0);
              }
            }
          },
          removeItem: async (name: string): Promise<void> => {
            if (!hasIdb()) {
              memoryFallback.delete(name);
              return;
            }
            const { del } = await import('idb-keyval');
            await del(name);
          },
        };
      }),
      merge: (persistedState: any, currentState: GeneratorState): GeneratorState => {
        if (!persistedState || typeof persistedState !== 'object') {
          return currentState;
        }
        const mergedOptions: GeneratorOptions = {
          ...INITIAL_OPTIONS,
          ...(persistedState.options || {}),
          selectedSystemIds:
            persistedState.options?.selectedSystemIds || getDefaultSystemIds(),
          systemConfigs:
            persistedState.options?.systemConfigs || getDefaultSystemConfigs(),
        };
        const mergedRngOptions: RngOptions = {
          ...INITIAL_RNG_OPTIONS,
          ...(persistedState.rngOptions || {}),
          traitGating: {
            ...INITIAL_RNG_OPTIONS.traitGating!,
            ...(persistedState.rngOptions?.traitGating || {}),
          },
        };
        const mergedApiStats = {
          lastLatency: persistedState.apiStats?.lastLatency ?? 0,
          totalTokens: persistedState.apiStats?.totalTokens ?? 0,
          totalRequests: persistedState.apiStats?.totalRequests ?? 0,
          latencyHistory: Array.isArray(persistedState.apiStats?.latencyHistory)
            ? persistedState.apiStats.latencyHistory.slice(-24)
            : [],
        };
        return {
          ...currentState,
          ...persistedState,
          options: mergedOptions,
          rngOptions: mergedRngOptions,
          apiStats: mergedApiStats,
          traitGateManifest: computeTraitGateManifest(mergedOptions, mergedRngOptions),
        };
      },
    }
  )
);
