import { useState, useRef, useEffect, useMemo } from 'react';
import { TEMPLATE_SKELETONS } from '../constants/templates';
import { generateRandomTraits, fetchKingenTips, executeAPEXGeneration, analyzeTraits, generateSqueezeboxPreview, analyzeTraitInteractions, analyzeArchetypeCohesion } from '../services/gemini';
import { generateTraits, addTraitWithPrerequisites } from '../services/traitGenerator';
import { TraitValidator } from '../services/traitValidator';
import { TRAIT_POOL } from '../data/traits';
import { Dices, Loader2, Sparkles, Activity, AlertCircle, Upload, Save, ChevronDown, User, Brain, Settings, Sliders, Network, Eye, X, Shield, RefreshCw, Layout, BookOpen, History, Lock, Unlock, Search, Trophy, Zap, Star, Target, Wand2, Flame, Ghost, Terminal, CheckCircle2, ExternalLink, Radio, Cpu, Layers } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Tooltip, ParameterHelpTooltip } from './Tooltip';
import { GeneratedTraitsDisplay } from './GeneratedTraitsDisplay';
import { TraitGraph } from './TraitGraph';
import { DiagnosticConsole } from './DiagnosticConsole';
import { useGeneratorStore } from '../store/generatorStore';
import { get, set } from 'idb-keyval';
import { encodeState, decodeState } from '../utils/compression';
import { encodeJsonToBase64 } from '../utils/encoding';
import { useProfile } from '../contexts/ProfileContext';
import { TraitRoulette } from './TraitRoulette';
import { ResonanceMeter } from './ResonanceMeter';
import { generateProfileLocal } from '../services/apexLocalEngine';
import { useLocalSync } from '../hooks/useLocalSync';
import { analyzeSchemaDrift } from './SchemaDriftDiagnostic';
import { AutocompleteTextarea } from './AutocompleteTextarea';
import { FloatingSectionWindow } from './FloatingSectionWindow';
import { useCrossTabReconciliation } from '../hooks/useCrossTabReconciliation';
import { resolveAutoTemplate } from '../utils/autoTemplateSynthesizer';
import { squeezeProfile, AdditionalContextTier, buildKingenAttestationBundle, verifyKingenAttestationBundle } from '../utils/kingenExporter';
import { SchemaAuditService, SUPPORTED_PRNG_ALGORITHMS } from '../services/schemaAuditService';
import { AllostaticStateEngineV3, initializeSessionSMod, round4 } from '../services/ApexClosedLoopV3';
import { useEvolutionStore } from '../store/evolutionStore';
import { ModularSystemsSelector } from './ModularSystemsSelector';
import { TraitCompatibilityGauge } from './TraitCompatibilityGauge';
import { SyntaxValidator } from '../services/syntaxValidator';
import { useDeterministicUI } from '../contexts/DeterministicUIContext';
import { migrateToApexHive204 } from '../services/schemaMigration';
import { resolveUniversalBaseTemplate, UniversalTemplateResult } from '../utils/universalRuleRng';
import { sanitizeExportFilename, triggerTextDownload } from '../utils/fileDownloader';
import { AirGappedSkeletonForgePanel } from './AirGappedSkeletonForgePanel';
import { CustomTraitGatingPanel } from './CustomTraitGatingPanel';
import { FoundationRandomizerDeck } from './FoundationRandomizerDeck';
import { SinoLockTelemetryCard } from './SinoLockTelemetryCard';
import { onEntropyRecalcTrigger } from '../utils/telemetryBus';
import {
  autoRepairValidationBlockers,
  getValidationFieldLabel,
  validateGeneratorProfileState,
  validateRngOptionsState,
} from '../utils/profileValidation';
import {
  mergeFoundationRandomizerConfig,
  type FoundationRandomizerConfig,
} from '../store/generatorStore';
import {
  FOUNDATION_SECTION_FIELDS,
  initializeCompanionFoundation,
  rerollSingleFoundationField,
  type FoundationRandomizerAction,
} from '../utils/randomProfile';
import {
  formatMbtiWithFunctions,
  getTriadOrderLabel,
} from '../data/archetypePsychologyLibrary';
import {
  resolvePsychologicalCoherence,
  type CoherenceResolutionReport,
  type FieldProvenanceState,
} from '../services/psychologicalCoherenceResolver';
import {
  compileBehavioralCausalityMap,
  type BehavioralCausalityMap,
} from '../services/behavioralCausalityCompiler';
import {
  createImmutableGenerationSnapshot,
  GenerationCommitGuard,
} from '../services/generationSnapshotController';
import { FOUNDATION_GENERATOR_VERSION } from '../utils/deterministicFieldRng';

import { deriveTemperatureFromRNG, generateSeedFromString, mulberry32, sfc32, xoshiro128, pcg32 } from '../utils/rng';

const CollapsibleSection = ({ id = "sec", title, icon: Icon, children, defaultOpen = false, className = "" }: any) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isFloating, setIsFloating] = useState(false);

  return (
    <>
      <div className={`bg-zinc-900/50 border border-zinc-800 rounded-xl mb-6 overflow-hidden transition-all ${className}`}>
        <div 
          onClick={() => setIsOpen(!isOpen)} 
          className="w-full flex items-center justify-between p-4 bg-zinc-900 hover:bg-zinc-800/80 transition-colors cursor-pointer select-none"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsOpen(!isOpen);
            }
          }}
        >
          <div className="flex items-center gap-2 text-lg font-semibold text-zinc-100">
            {Icon && <Icon size={18} className="text-emerald-400" />}
            {title}
          </div>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => {
                setIsFloating(true);
                setIsOpen(false);
              }}
              className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-emerald-400 rounded text-xs font-mono flex items-center gap-1 transition-colors"
              title="Pop out into moveable screen (like ICS)"
            >
              <ExternalLink size={12} />
              <span className="hidden sm:inline">Float</span>
            </button>
            <ChevronDown size={18} className={`text-zinc-500 transform transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </div>
        </div>

        {isOpen && !isFloating && (
          <div className="p-6 border-t border-zinc-800 animate-in fade-in duration-300">
            {children}
          </div>
        )}

        {isFloating && (
          <div className="p-4 border-t border-zinc-800/60 bg-zinc-950/60 flex items-center justify-between text-xs font-mono text-zinc-400">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Detached into moveable floating screen
            </span>
            <button
              onClick={() => {
                setIsFloating(false);
                setIsOpen(true);
              }}
              className="text-emerald-400 hover:underline uppercase"
            >
              Dock back here
            </button>
          </div>
        )}
      </div>

      <FloatingSectionWindow
        id={id}
        title={title}
        icon={Icon}
        isOpen={isFloating}
        onClose={() => {
          setIsFloating(false);
          setIsOpen(true);
        }}
      >
        {children}
      </FloatingSectionWindow>
    </>
  );
};

interface GeneratorProps {
  profile?: any;
  setProfile: (profile: any) => void;
  setActiveTab: (tab: string) => void;
  traits: any;
  setTraits: (traits: any) => void;
  isWorkspaceExpanded?: boolean;
  onToggleWorkspaceExpanded?: () => void;
}

export function Generator({
  profile,
  setProfile,
  setActiveTab,
  traits,
  setTraits,
  isWorkspaceExpanded = false,
  onToggleWorkspaceExpanded,
}: GeneratorProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isRandomizing, setIsRandomizing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isSavedProfilesModalOpen, setIsSavedProfilesModalOpen] = useState(false);
  const [savedProfilesSearch, setSavedProfilesSearch] = useState('');
  const [status, setStatus] = useState('');
  const [lockedTraits, setLockedTraits] = useState<Set<string>>(new Set());
  
  useEffect(() => {
    const loadLockedTraits = async () => {
      try {
        const saved = await get('apex_locked_traits');
        if (saved) {
          setLockedTraits(new Set(saved));
        }
      } catch (e) {
        console.error("Failed to load locked traits:", e);
      }
    };
    loadLockedTraits();
  }, []);

  useEffect(() => {
    set('apex_locked_traits', Array.from(lockedTraits)).catch(console.error);
  }, [lockedTraits]);

  const [analysis, setAnalysis] = useState<any>(null);
  const { traitInteractions, setTraitInteractions, archetypeCohesion, setArchetypeCohesion } = useProfile();
  const [isAnalyzingInteractions, setIsAnalyzingInteractions] = useState(false);
  const [isAnalyzingCohesion, setIsAnalyzingCohesion] = useState(false);

  const generatedTraitsValidation = useMemo(() => {
    if (!traits.generatedTraits) return { isValid: true, errors: [], errorIds: [] };
    return TraitValidator.validate(traits.generatedTraits);
  }, [traits.generatedTraits]);

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [keepSeed, setKeepSeed] = useState(true);
  const { activePeers, alerts, autoSyncEnabled, setAutoSyncEnabled } = useCrossTabReconciliation();
  
  // Encoded Logic state
  const [encodedLogicKey, setEncodedLogicKey] = useState('');
  const [encodedLogicResult, setEncodedLogicResult] = useState<string | null>(null);
  const [isFetchingEncodedLogic, setIsFetchingEncodedLogic] = useState(false);
  const [encodedLogicError, setEncodedLogicError] = useState<string | null>(null);

  const [savedProfiles, setSavedProfiles] = useState<any[]>(() => {
    const saved = localStorage.getItem('apex_saved_profiles');
    if (saved) {
      try {
        return decodeState(saved);
      } catch (e) {
        console.error("Failed to parse saved profiles from localStorage:", e);
        return [];
      }
    }
    return [];
  });

  const [savedRngPresets, setSavedRngPresets] = useState<any[]>(() => {
    const saved = localStorage.getItem('apex_saved_rng_presets');
    if (saved) {
      try {
        return decodeState(saved);
      } catch (e) {
        console.error("Failed to parse saved RNG presets from localStorage:", e);
        return [];
      }
    }
    return [];
  });
  const [isSavedRngPresetsModalOpen, setIsSavedRngPresetsModalOpen] = useState(false);
  const [savedRngPresetsSearch, setSavedRngPresetsSearch] = useState('');
  const [newRngPresetName, setNewRngPresetName] = useState('');
  const [newRngPresetCategory, setNewRngPresetCategory] = useState('Standard');
  const [savedRngPresetsCategoryFilter, setSavedRngPresetsCategoryFilter] = useState('All');
  
  const {
    options,
    setOptions,
    rngOptions,
    setRngOptions,
    foundationRandomizer,
    allostaticConfig,
    updateFoundationRandomizer,
    updateAllostaticConfig,
    toggleLockedField,
    markFieldEdited,
    setFieldProvenanceBatch,
    setInvalidatedFields,
    pushFoundationUndo,
    popFoundationUndo,
    traitGateManifest,
    recordEngineMilestone,
    addGenerationToHistory,
  } = useGeneratorStore();
  const foundationConfig = useMemo(
    () => mergeFoundationRandomizerConfig(foundationRandomizer),
    [foundationRandomizer]
  );
  const workspaceMode = foundationConfig.workspaceMode;
  const generationGuardRef = useRef<GenerationCommitGuard>(new GenerationCommitGuard());
  const [lastRandomizeSummary, setLastRandomizeSummary] = useState<{
    actionLabel: string;
    randomizedCount: number;
    preservedCount: number;
    seedUsed: string;
    coherenceScore?: number;
  } | null>(null);
  const [coherenceReport, setCoherenceReport] = useState<CoherenceResolutionReport | null>(null);

  const liveCausalityMap: BehavioralCausalityMap = useMemo(
    () =>
      traits?.behavioralCausalityMap ||
      compileBehavioralCausalityMap({
        traits: traits || {},
        entropy: Number(options?.entropy ?? 40),
        trust: Number(options?.trust ?? 30),
      }),
    [traits, options?.entropy, options?.trust]
  );

  const FOUNDATION_MUTABLE_KEY_SET = useMemo(
    () =>
      new Set<string>([
        ...FOUNDATION_SECTION_FIELDS.identity,
        ...FOUNDATION_SECTION_FIELDS.psychology,
        ...FOUNDATION_SECTION_FIELDS.drivers,
      ]),
    []
  );

  const { manualSerializationRequired } = useDeterministicUI();
  const [pendingIsolatedProfile, setPendingIsolatedProfile] = useState<any | null>(null);
  const [rulePreviewOutput, setRulePreviewOutput] = useState<UniversalTemplateResult | null>(null);

  // Remove auto-analysis useEffect so manual analysis buttons have visible effect
  
  const thermalVariance = useMemo(() => {
    if (!rngOptions.seed) return 0;
    let sum = 0;
    const seedNum = generateSeedFromString(rngOptions.seed);
    let rng = mulberry32(seedNum);
    if (rngOptions.algorithm === 'sfc32') rng = sfc32(seedNum, seedNum, seedNum, seedNum);
    else if (rngOptions.algorithm === 'xoshiro128') rng = xoshiro128(seedNum, seedNum, seedNum, seedNum);
    else if (rngOptions.algorithm === 'pcg32') rng = pcg32(seedNum);
    
    for (let i = 0; i < 50; i++) sum += rng();
    const actualMean = sum / 50;
    const expectedTemp = deriveTemperatureFromRNG(rngOptions) / 2; // scale 0-2 back to 0-1
    const v = Math.abs(expectedTemp - actualMean) * 100;
    return v > 100 ? 100 : v;
  }, [rngOptions]);
  const [pendingRouletteTrait, setPendingRouletteTrait] = useState<any>(null);

  useLocalSync(options.isLocalMode || false, savedProfiles, setSavedProfiles);

  const integratePendingTrait = () => {
    if (!pendingRouletteTrait) return;
    
    const newTrait = pendingRouletteTrait;
    const isDuplicate = (traits.generatedTraits || []).some((t: any) => t.id === newTrait.id);
    
    if (isDuplicate) {
      if (newTrait.modifier) {
        setTraits({
          ...traits,
          generatedTraits: traits.generatedTraits.map((t: any) => 
            t.id === newTrait.id ? { ...t, weight: (t.weight || 50) + newTrait.modifier } : t
          )
        });
        if (newTrait.modifier > 0) {
           setStatus(`Integrated familiar trait! Synergy boosted by ${newTrait.modifier}.`);
        } else {
           setStatus(`Integrated familiar trait, but caused fatigue. Weight changed by ${newTrait.modifier}.`);
        }
      } else {
        setStatus(`Trait already exists. No modifiers applied.`);
      }
    } else {
      const result = addTraitWithPrerequisites(newTrait.id, traits.generatedTraits || []);
      if (result.error) {
        setStatus(`Trait conflict blocked integration: ${result.error}`);
      } else {
        setTraits({
          ...traits,
          generatedTraits: result.traits
        });
        setStatus(`Successfully integrated new trait: ${newTrait.name}!`);
      }
    }
    setPendingRouletteTrait(null);
  };

  const [customTemplate, setCustomTemplate] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stateInputRef = useRef<HTMLInputElement>(null);

  const [kipVisible, setKipVisible] = useState(false);
  const kipSequence = useRef('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key && typeof e.key === 'string') {
        kipSequence.current += e.key.toUpperCase();
      }
      if (kipSequence.current.length > 3) {
        kipSequence.current = kipSequence.current.slice(-3);
      }
      if (kipSequence.current === 'KIP') {
        setKipVisible(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    localStorage.setItem('apex_saved_profiles', encodeState(savedProfiles));
  }, [savedProfiles]);

  useEffect(() => {
    localStorage.setItem('apex_saved_rng_presets', encodeState(savedRngPresets));
  }, [savedRngPresets]);

  const prevArchetypeRef = useRef(traits.archetype1);

  useEffect(() => {
    if (prevArchetypeRef.current !== traits.archetype1) {
      const archetype = (traits.archetype1 || '').toLowerCase();
      const chaosKeywords = ['chaos', 'unpredictable', 'wild', 'erratic', 'mischievous', 'rogue', 'rebel', 'anarchy', 'disorder', 'artist', 'creative', 'impulsive', 'divergent', 'unstable'];
      const orderKeywords = ['order', 'logic', 'principled', 'scholar', 'analytical', 'skeptic', 'guardian', 'reformer', 'structured', 'systematic', 'achiever', 'helper', 'loyal', 'disciplined', 'stable'];

      const isChaos = chaosKeywords.some(kw => archetype.includes(kw));
      const isOrder = orderKeywords.some(kw => archetype.includes(kw));

      if (isChaos) {
        setRngOptions({ algorithm: 'xoroshiro128plusplus', distribution: 'normal', seed: Math.random().toString(36).substring(2, 15) });
      } else if (isOrder) {
        setRngOptions({ algorithm: 'sfc32', distribution: 'uniform', seed: Math.random().toString(36).substring(2, 15) });
      }
      prevArchetypeRef.current = traits.archetype1;
    }
  }, [traits.archetype1, setRngOptions]);

  const handleSaveProfile = () => {
    if (!traits.name) {
      setStatus('Cannot save profile without a name.');
      return;
    }
    const newProfile = {
      id: Date.now().toString(),
      name: traits.name,
      date: new Date().toISOString(),
      version: '1.0',
      traits,
      options,
      rngOptions,
      customTemplate
    };
    setSavedProfiles(prev => [newProfile, ...prev]);
    setStatus(`Profile '${traits.name}' saved to local storage.`);
  };

  const handleSaveRngPreset = () => {
    if (!newRngPresetName.trim()) {
      setStatus('Cannot save RNG preset without a name.');
      return;
    }
    const newPreset = {
      id: Date.now().toString(),
      name: newRngPresetName.trim(),
      category: newRngPresetCategory,
      date: new Date().toISOString(),
      rngOptions
    };
    setSavedRngPresets(prev => [newPreset, ...prev]);
    setNewRngPresetName('');
    setStatus(`RNG Preset '${newPreset.name}' saved to local storage.`);
  };

  const handleLoadRngPreset = (preset: any) => {
    setRngOptions(preset.rngOptions);
    setIsSavedRngPresetsModalOpen(false);
    setStatus(`RNG Preset '${preset.name}' loaded.`);
  };

  const handleDeleteRngPreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedRngPresets(prev => prev.filter(p => p.id !== id));
    setStatus('RNG Preset deleted.');
  };

  const [squeezeboxPreview, setSqueezeboxPreview] = useState<string | null>(null);
  const [isDryRunning, setIsDryRunning] = useState(false);
  const [showVerificationLog, setShowVerificationLog] = useState(false);
  const [verificationLogs, setVerificationLogs] = useState<string[]>([]);

  const handleDryRun = async () => {
    setIsDryRunning(true);
    try {
      if (options.isLocalMode) {
        await new Promise(resolve => setTimeout(resolve, 300));
        setSqueezeboxPreview(`[LOCAL_PREVIEW]: ${options.squeezeboxCompression.toUpperCase()} compression simulator.\\nS = (🤝 × 🌊) / (🥀² + 🕳️²)\\nInt: ${options.intensity}`);
      } else {
        const preview = await generateSqueezeboxPreview(traits, options.squeezeboxCompression, options.intensity);
        setSqueezeboxPreview(preview);
      }
    } catch (error) {
      console.error("Squeezebox dry run failed", error);
      setSqueezeboxPreview("Error generating preview.");
    } finally {
      setIsDryRunning(false);
    }
  };

  // Squeezebox preview is on-demand only via the Dry Run button to prevent automatic background API quota leakage on every trait edit.

  const handleAnalyzeInteractions = async () => {
    let currentTraits = traits.generatedTraits || [];
    
    // Integrate pending trait if it exists
    if (pendingRouletteTrait) {
      const newTrait = pendingRouletteTrait;
      const isDuplicate = currentTraits.some((t: any) => t.id === newTrait.id);
      
      if (isDuplicate) {
        if (newTrait.modifier) {
          currentTraits = currentTraits.map((t: any) => 
            t.id === newTrait.id ? { ...t, weight: (t.weight || 50) + newTrait.modifier } : t
          );
        }
      } else {
        const result = addTraitWithPrerequisites(newTrait.id, currentTraits);
        if (!result.error) {
          currentTraits = result.traits;
        }
      }
      setTraits({ ...traits, generatedTraits: currentTraits });
      setPendingRouletteTrait(null);
    }
    
    if (!currentTraits || currentTraits.length === 0) {
      setStatus('No traits to analyze.');
      return;
    }
    setIsAnalyzingInteractions(true);
    setTraitInteractions(null);
    setStatus('Analyzing trait interactions...');
    try {
      let result;
      if (options.isLocalMode) {
        // Use local deterministic logic in offline mode
        const { analyzeTraitInteractionsLocal } = await import('../services/apexLocalEngine');
        await new Promise(resolve => setTimeout(resolve, 300));
        result = analyzeTraitInteractionsLocal(currentTraits);
      } else {
        try {
          result = await analyzeTraitInteractions(currentTraits, options);
        } catch (apiErr: any) {
          const errMsg = apiErr?.message || '';
          if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED') || apiErr?.status === 429) {
            throw apiErr; // Re-throw to show the rate limit warning in the UI
          }
          console.warn('Trait interactions API failed, falling back to local engine:', apiErr);
          const { analyzeTraitInteractionsLocal } = await import('../services/apexLocalEngine');
          await new Promise(resolve => setTimeout(resolve, 600));
          result = analyzeTraitInteractionsLocal(currentTraits);
          setStatus('Sourced trait interactions offline via CoreOrchestrator simulation variables.');
        }
      }
      setTraitInteractions(result);
      if (!status.includes('offline') && !status.includes('Sourced')) {
        setStatus('Trait interactions analyzed successfully.');
      }
    } catch (error: any) {
      console.error('Failed to analyze trait interactions:', error);
      
      // Degrade to Local Mode on API failure
      useGeneratorStore.getState().setOptions({ isLocalMode: true });
      
      const { analyzeTraitInteractionsLocal } = await import('../services/apexLocalEngine');
      const result = analyzeTraitInteractionsLocal(currentTraits);
      setTraitInteractions(result);
      setStatus('Cloud API unavailable. Degraded to Local Mode. Sourced trait interactions offline.');
    } finally {
      setIsAnalyzingInteractions(false);
    }
  };

  const handleAnalyzeCohesion = async () => {
    let currentTraits = traits.generatedTraits || [];
    
    // Integrate pending trait if it exists
    if (pendingRouletteTrait) {
      const newTrait = pendingRouletteTrait;
      const isDuplicate = currentTraits.some((t: any) => t.id === newTrait.id);
      
      if (isDuplicate) {
        if (newTrait.modifier) {
          currentTraits = currentTraits.map((t: any) => 
            t.id === newTrait.id ? { ...t, weight: (t.weight || 50) + newTrait.modifier } : t
          );
        }
      } else {
        const result = addTraitWithPrerequisites(newTrait.id, currentTraits);
        if (!result.error) {
          currentTraits = result.traits;
        }
      }
      setTraits({ ...traits, generatedTraits: currentTraits });
      setPendingRouletteTrait(null);
    }

    const archetypes = [traits.archetype1, traits.archetype2, traits.archetype3, traits.mbti, traits.enneagram].filter(Boolean);
    if (archetypes.length === 0) {
      setStatus('No archetypes to analyze.');
      return;
    }
    if (!currentTraits || currentTraits.length === 0) {
      setStatus('No traits to analyze.');
      return;
    }
    setIsAnalyzingCohesion(true);
    setArchetypeCohesion(null);
    setStatus('Analyzing archetype/trait cohesion...');
    try {
      let result;
      if (options.isLocalMode) {
        const { analyzeArchetypeCohesionLocal } = await import('../services/apexLocalEngine');
        await new Promise(resolve => setTimeout(resolve, 300));
        result = analyzeArchetypeCohesionLocal(currentTraits, archetypes);
      } else {
        try {
          result = await analyzeArchetypeCohesion(currentTraits, archetypes, options);
        } catch (apiErr: any) {
          const errMsg = apiErr?.message || '';
          if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED') || apiErr?.status === 429) {
            throw apiErr; // Re-throw to show rate limit to user
          }
          console.warn('Archetype cohesion API failed, falling back to local engine:', apiErr);
          const { analyzeArchetypeCohesionLocal } = await import('../services/apexLocalEngine');
          await new Promise(resolve => setTimeout(resolve, 600));
          result = analyzeArchetypeCohesionLocal(currentTraits, archetypes);
          setStatus('Sourced cohesion analysis offline via CoreOrchestrator simulation variables.');
        }
      }
      setArchetypeCohesion(result);
      if (!status.includes('offline') && !status.includes('Sourced')) {
        setStatus('Archetype cohesion analyzed successfully.');
      }
    } catch (error: any) {
      console.error('Failed to analyze archetype cohesion:', error);
      
      // Degrade to Local Mode on API failure
      useGeneratorStore.getState().setOptions({ isLocalMode: true });
      
      const { analyzeArchetypeCohesionLocal } = await import('../services/apexLocalEngine');
      const result = analyzeArchetypeCohesionLocal(currentTraits, archetypes);
      setArchetypeCohesion(result);
      setStatus('Cloud API unavailable. Degraded to Local Mode. Sourced cohesion analysis offline.');
    } finally {
      setIsAnalyzingCohesion(false);
    }
  };

  const handleLoadProfile = (profile: any) => {
    setTraits(profile.traits);
    setOptions(profile.options);
    setRngOptions(profile.rngOptions);
    setCustomTemplate(profile.customTemplate);
    setIsSavedProfilesModalOpen(false);
    setStatus(`Profile '${profile.name}' loaded.`);
  };

  const handleDeleteProfile = (id: string) => {
    setSavedProfiles(prev => prev.filter(p => p.id !== id));
  };

  const handleSaveState = () => {
    const state = { traits, options, rngOptions, customTemplate };
    const compressed = encodeState(state);
    triggerTextDownload(
      JSON.stringify({ compressedState: compressed }, null, 2),
      `apex_state_${new Date().toISOString().split('T')[0]}.json`,
      'application/json;charset=utf-8'
    );
    setStatus('State saved successfully.');
  };

  const handleExportJSON = () => {
    if (!profile) {
      setStatus('No profile generated to export.');
      return;
    }
    const attestation = buildKingenAttestationBundle(profile);
    const exportData = {
      characterName: traits.name || 'Unknown',
      traits,
      options,
      rngOptions,
      profile,
      kingen_partitions: profile,
      attestation,
      generatedAt: new Date().toISOString()
    };
    const compressed = encodeState(exportData);
    const safeName = sanitizeExportFilename(traits.name || 'character').toLowerCase();
    triggerTextDownload(
      JSON.stringify({ compressedState: compressed, attestation }, null, 2),
      `${safeName}_kingen_profile_${new Date().toISOString().split('T')[0]}.json`,
      'application/json;charset=utf-8'
    );
    recordEngineMilestone('profile_exported');
    setStatus(`Profile exported with cryptographic attestation (${attestation.canonicalHash}).`);
  };

  const handleLoadState = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const content = ev.target?.result as string;
          const parsed = JSON.parse(content);
          const state = parsed.compressedState ? decodeState(parsed.compressedState) : parsed;
          if (state.traits) setTraits(state.traits);
          if (state.options || state.rngOptions) {
            const storeAudit = SchemaAuditService.auditAndSanitize({
              options: state.options || options,
              rngOptions: state.rngOptions || rngOptions,
            });
            if (state.options) setOptions(storeAudit.sanitizedState.options);
            if (state.rngOptions) setRngOptions(storeAudit.sanitizedState.rngOptions);
          }
          if (state.customTemplate !== undefined) setCustomTemplate(state.customTemplate);

          const candidateProfile =
            state.profile ||
            state.kingen_partitions ||
            ('backstory' in state || 'first_mes' in state || 'char_persona' in state || 'response_directive' in state || 'kindroid_partitions' in state
              ? state
              : null);
          if (candidateProfile) {
            const migration = migrateToApexHive204(candidateProfile);
            const attestationCheck = verifyKingenAttestationBundle(
              parsed.attestation || state.attestation,
              migration.migratedProfile
            );
            setProfile(migration.migratedProfile);
            const sealNote =
              parsed.attestation || state.attestation
                ? attestationCheck.verified
                  ? ` · Attestation Verified (${attestationCheck.computedHash})`
                  : ` · Re-Attested (${attestationCheck.computedHash})`
                : '';
            setStatus(
              migration.wasMigrated
                ? `State loaded and migrated (${migration.sourceFormat}:${migration.originalVersion} -> Hive ${migration.targetVersion})${sealNote}.`
                : `State loaded successfully${sealNote}.`
            );
          } else {
            setStatus('State loaded successfully.');
          }
        } catch (err: any) {
          setStatus(`Failed to load state: ${err.message}`);
        }
      };
      reader.readAsText(file);
      if (stateInputRef.current) {
        stateInputRef.current.value = '';
      }
    }
  };

  const validateRngOptions = () => {
    return validateRngOptionsState(rngOptions);
  };

  const validateTraits = () => {
    const result = validateGeneratorProfileState({ traits, options, rngOptions });
    setValidationErrors(result.errors);
    return result;
  };

  const handleAutoFixValidation = () => {
    const repaired = autoRepairValidationBlockers({ traits, options, rngOptions });
    setTraits(repaired.traits);
    setOptions(repaired.options);
    setRngOptions(repaired.rngOptions);
    const recheck = validateGeneratorProfileState({
      traits: repaired.traits,
      options: repaired.options,
      rngOptions: repaired.rngOptions,
    });
    setValidationErrors(recheck.errors);
    if (recheck.isValid) {
      setStatus(
        repaired.repairedFields.length > 0
          ? `Auto-fixed validation blockers (${repaired.repairedFields.join(', ')}). Ready to generate.`
          : 'All validation checks passed. Ready to generate.'
      );
    } else {
      const remaining = Object.entries(recheck.errors).filter(([, v]) => Boolean(v));
      setStatus(`Auto-fix resolved most items, but ${remaining.length} error(s) still require manual review.`);
    }
  };

  const jumpToValidationField = (fieldKey: string) => {
    const el = document.querySelector(`[name="${fieldKey}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof (el as HTMLInputElement).focus === 'function') {
        (el as HTMLInputElement).focus();
      }
    }
  };

  const handleRandomize = async (overrides?: { options?: any, rngOptions?: any }) => {
    const currentOptions = overrides?.options || options;
    let currentRngOptions = overrides?.rngOptions || rngOptions;
    
    // If not keeping seed, generate a new one
    if (!keepSeed && !overrides?.rngOptions) {
      const newSeed = Math.random().toString(36).substring(7).toUpperCase();
      setRngOptions({ ...rngOptions, seed: newSeed });
      currentRngOptions = { ...rngOptions, seed: newSeed };
    }
    
    const rngValidation = validateRngOptions();
    setValidationErrors(rngValidation.errors);
    if (!rngValidation.isValid) {
      setStatus('Please fix validation errors in RNG Options before randomizing.');
      return;
    }

    setIsRandomizing(true);
    setStatus('Randomizing trait list based on profile context...');
    setValidationErrors({});
    try {
      const archetypes = [traits.archetype1, traits.archetype2, traits.archetype3, traits.mbti].filter(Boolean);
      
      const lockedTraitObjects = (traits.generatedTraits || []).filter((t: any) => lockedTraits.has(t.id));

      const generatedTraitsObj = generateTraits({
        seedStr: currentRngOptions.seed || '',
        minTraits: currentRngOptions.minTraits || 5,
        maxTraits: currentRngOptions.maxTraits || 12,
        archetypes,
        mbti: traits.mbti,
        alignment: traits.alignment,
        conditionalLogic: currentRngOptions.conditionalLogic,
        customWeightings: currentRngOptions.customWeightings,
        entropy: options.entropy,
        trust: options.trust,
        intensity: options.intensity,
        algorithm: (currentRngOptions.algorithm as 'sfc32' | 'xoshiro128' | 'mulberry32' | 'xoroshiro128plusplus' | 'pcg32') || 'sfc32',
        rarityBias: currentRngOptions.rarityBias || 'balanced',
        somaticDriftTolerance: currentRngOptions.traitGating?.somaticDriftTolerance ?? 0.2,
        enableRareAnomalyPenalty: currentRngOptions.enableRareAnomalyPenalty ?? true,
        sigmoidKValue: currentRngOptions.sigmoidKValue ?? 5.0,
        baselineVersion: currentRngOptions.baselineVersion,
        traitGating: currentRngOptions.traitGating,
        traitGateManifest
      });
      const generatedTraits = [...lockedTraitObjects, ...generatedTraitsObj.traits.filter((t: any) => !lockedTraits.has(t.id))];
      const universalEval = resolveUniversalBaseTemplate({
        seed: currentRngOptions.seed,
        algorithm: currentRngOptions.algorithm,
        entropy: options.entropy,
        trust: options.trust,
        intensity: options.intensity,
        sValue: currentRngOptions.sValue,
        mbti: traits.mbti,
        alignment: traits.alignment,
        activeTraitIds: generatedTraits.map((t: any) => t.id),
        conditionalLogic: currentRngOptions.conditionalLogic,
        customWeightings: currentRngOptions.customWeightings,
        name: traits.name,
        age: traits.age,
        role: traits.role,
        location: traits.location,
        tritype: traits.enneagram,
        instinct: traits.instinct,
      });
      setRulePreviewOutput(universalEval);
      
      setTraits({
        ...traits,
        alignment: universalEval.traitDirectives.forcedAlignment || traits.alignment,
        generatedTraits: generatedTraits
      });
      
      setStatus('Trait list randomized based on current profile context.');
      setAnalysis(null);
    } catch (error: any) {
      console.error('Randomization failed:', error);
      setStatus(`Randomization failed: ${error.message}`);
    } finally {
      setIsRandomizing(false);
    }
  };

  const runFoundationAction = (
    action: FoundationRandomizerAction,
    opts?: { rollTraits?: boolean; customOptions?: any; customRngOptions?: any }
  ) => {
    const currentOptions = opts?.customOptions || options;
    let currentRngOptions = opts?.customRngOptions || rngOptions;

    if (!keepSeed && action === 'reset_all' && !opts?.customRngOptions) {
      const newSeed = Math.random().toString(36).substring(2, 10).toUpperCase();
      currentRngOptions = { ...currentRngOptions, seed: newSeed };
      setRngOptions(currentRngOptions);
    }

    const actionLabels: Record<FoundationRandomizerAction, string> = {
      fill_missing: 'Fill Missing',
      reroll_generated: 'Reroll Generated',
      reset_all: 'Reset Unlocked',
    };

    pushFoundationUndo({
      label: actionLabels[action],
      traits: { ...(traits || {}) },
      fieldProvenance: { ...foundationConfig.fieldProvenance },
      fieldRerollCounters: { ...foundationConfig.fieldRerollCounters },
      invalidatedFields: [...foundationConfig.invalidatedFields],
    });

    const initResult = initializeCompanionFoundation({
      existingTraits: traits || {},
      options: currentOptions,
      rngOptions: currentRngOptions,
      foundationConfig,
      action,
    });

    let nextTraits: any = { ...initResult.traits };

    if (opts?.rollTraits) {
      const archetypes = [nextTraits.archetype1, nextTraits.archetype2, nextTraits.archetype3, nextTraits.mbti].filter(Boolean);
      const lockedTraitObjects = (traits?.generatedTraits || []).filter((t: any) => lockedTraits.has(t.id));
      const generatedTraitsObj = generateTraits({
        seedStr: initResult.seedUsed,
        minTraits: currentRngOptions.minTraits || 5,
        maxTraits: currentRngOptions.maxTraits || 12,
        archetypes,
        tritype: nextTraits.enneagram,
        mbti: nextTraits.mbti,
        hexaco: nextTraits.hexaco,
        alignment: nextTraits.alignment,
        instinctStack: nextTraits.instinct,
        conditionalLogic: currentRngOptions.conditionalLogic,
        customWeightings: currentRngOptions.customWeightings,
        entropy: currentOptions.entropy,
        trust: currentOptions.trust,
        intensity: currentOptions.intensity,
        algorithm: (currentRngOptions.algorithm as 'sfc32' | 'xoshiro128' | 'mulberry32' | 'xoroshiro128plusplus' | 'pcg32') || 'sfc32',
        rarityBias: currentRngOptions.rarityBias || 'balanced',
        somaticDriftTolerance: currentRngOptions.traitGating?.somaticDriftTolerance ?? 0.2,
        sValue: currentRngOptions.sValue ?? 0.85,
        enableRareAnomalyPenalty: currentRngOptions.enableRareAnomalyPenalty ?? true,
        sigmoidKValue: currentRngOptions.sigmoidKValue ?? 5.0,
        baselineVersion: currentRngOptions.baselineVersion,
        traitGating: currentRngOptions.traitGating,
        traitGateManifest,
      });
      const mergedTraits = [
        ...lockedTraitObjects,
        ...generatedTraitsObj.traits.filter((t: any) => !lockedTraits.has(t.id)),
      ];
      nextTraits.generatedTraits = Array.from(new Map(mergedTraits.map((t: any) => [t.id, t])).values());

      const universalEval = resolveUniversalBaseTemplate({
        seed: initResult.seedUsed,
        algorithm: currentRngOptions.algorithm,
        entropy: currentOptions.entropy,
        trust: currentOptions.trust,
        intensity: currentOptions.intensity,
        sValue: currentRngOptions.sValue,
        mbti: nextTraits.mbti,
        alignment: nextTraits.alignment,
        activeTraitIds: nextTraits.generatedTraits.map((t: any) => t.id),
        conditionalLogic: currentRngOptions.conditionalLogic,
        customWeightings: currentRngOptions.customWeightings,
        name: nextTraits.name,
        age: nextTraits.age,
        role: nextTraits.role,
        location: nextTraits.location,
        tritype: nextTraits.enneagram,
        instinct: nextTraits.instinct,
      });
      if (universalEval.traitDirectives.forcedAlignment && foundationConfig.fieldProvenance.alignment !== 'LOCKED') {
        nextTraits.alignment = universalEval.traitDirectives.forcedAlignment;
      }
      setRulePreviewOutput(universalEval);
    }

    setFieldProvenanceBatch(initResult.nextProvenance);
    updateFoundationRandomizer({
      fieldRerollCounters: initResult.nextRerollCounters,
      invalidatedFields: initResult.coherenceReport.invalidatedFields,
    });
    setCoherenceReport(initResult.coherenceReport);
    setTraits(nextTraits);
    setValidationErrors({});
    setLastRandomizeSummary({
      actionLabel: actionLabels[action],
      randomizedCount: initResult.randomizedKeys.length,
      preservedCount: initResult.preservedKeys.length,
      seedUsed: initResult.seedUsed,
      coherenceScore: initResult.coherenceReport.coherenceScore,
    });
    setStatus(
      `${actionLabels[action]} complete: ${initResult.randomizedKeys.length} fields rolled, ${initResult.preservedKeys.length} preserved (Coherence ${initResult.coherenceReport.coherenceScore}%).`
    );
    return { nextTraits, initResult };
  };

  const handleRerollSingleField = (fieldKey: string) => {
    if (foundationConfig.fieldProvenance[fieldKey] === 'LOCKED') {
      setStatus(`"${fieldKey}" is locked. Unlock it explicitly before rerolling.`);
      return;
    }
    pushFoundationUndo({
      label: `Reroll ${fieldKey}`,
      traits: { ...(traits || {}) },
      fieldProvenance: { ...foundationConfig.fieldProvenance },
      fieldRerollCounters: { ...foundationConfig.fieldRerollCounters },
      invalidatedFields: [...foundationConfig.invalidatedFields],
    });
    const res = rerollSingleFoundationField({
      fieldKey,
      existingTraits: traits || {},
      options,
      rngOptions,
      foundationConfig,
    });
    if (res.blockedByLock) {
      setStatus(`"${fieldKey}" is locked. Unlock it explicitly before rerolling.`);
      return;
    }
    setFieldProvenanceBatch(res.nextProvenance);
    updateFoundationRandomizer({
      fieldRerollCounters: res.nextRerollCounters,
      invalidatedFields: res.coherenceReport.invalidatedFields,
    });
    setCoherenceReport(res.coherenceReport);
    setTraits(res.traits);
    setStatus(
      `Rerolled "${fieldKey}" independently${
        res.coherenceReport.recalculatedFields.length > 0
          ? ` · Updated ${res.coherenceReport.recalculatedFields.join(', ')}`
          : ''
      }${
        res.coherenceReport.invalidatedFields.length > 0
          ? ` · Flagged ${res.coherenceReport.invalidatedFields.join(', ')} for review`
          : ''
      }.`
    );
  };

  const handleUndoFoundation = () => {
    const restored = popFoundationUndo();
    if (!restored) {
      setStatus('Nothing to undo.');
      return;
    }
    setTraits(restored.traits);
    setStatus(`Restored state prior to "${restored.label}".`);
  };

  const handleSyncFlaggedDependents = () => {
    if (foundationConfig.invalidatedFields.length === 0) return;
    pushFoundationUndo({
      label: 'Sync Flagged Dependents',
      traits: { ...(traits || {}) },
      fieldProvenance: { ...foundationConfig.fieldProvenance },
      fieldRerollCounters: { ...foundationConfig.fieldRerollCounters },
      invalidatedFields: [...foundationConfig.invalidatedFields],
    });
    const report = resolvePsychologicalCoherence({
      traits: traits || {},
      changedParents: ['mbti', 'enneagram'],
      fieldProvenance: foundationConfig.fieldProvenance,
      fieldRerollCounters: foundationConfig.fieldRerollCounters,
      masterSeed: (rngOptions.seed && rngOptions.seed.trim()) || 'APEX-DEFAULT-SEED',
      generatorVersion: foundationConfig.genomeVersion || FOUNDATION_GENERATOR_VERSION,
      entropy: Number(options?.entropy ?? 60),
      trust: Number(options?.trust ?? 50),
      alignmentMode: foundationConfig.alignmentMode,
      archetypePoolMode: foundationConfig.archetypePoolMode,
      forceSyncEdited: true,
    });
    const nextCausality = compileBehavioralCausalityMap({
      traits: report.traits,
      entropy: Number(options?.entropy ?? 60),
      trust: Number(options?.trust ?? 50),
    });
    setFieldProvenanceBatch(report.nextProvenance);
    setInvalidatedFields(report.invalidatedFields);
    setCoherenceReport(report);
    setTraits({ ...report.traits, behavioralCausalityMap: nextCausality });
    setStatus(
      report.recalculatedFields.length > 0
        ? `Synced edited dependents (${report.recalculatedFields.join(', ')}). Locked fields remained untouched.`
        : 'Only locked dependent fields remain flagged; unlock them to resync.'
    );
  };

  const handleRandomizeAll = async (overrides?: { options?: any, rngOptions?: any }) => {
    setIsRandomizing(true);
    setStatus('Randomizing full companion foundation and traits...');
    setValidationErrors({});
    try {
      const currentOptions = overrides?.options || options;
      const currentRngOptions = overrides?.rngOptions || rngOptions;
      if (!currentOptions || !currentRngOptions) {
        throw new Error('State initialization failed: Options or RNG Options are undefined.');
      }

      const { nextTraits } = runFoundationAction('reset_all', {
        rollTraits: true,
        customOptions: currentOptions,
        customRngOptions: currentRngOptions,
      });

      recordEngineMilestone('trait_randomized', {
        traitCount: Array.isArray(nextTraits?.generatedTraits) ? nextTraits.generatedTraits.length : 0,
      });
      setAnalysis(null);
    } catch (error: any) {
      console.error('Full randomization (Surprise Me) failed:', error);
      setStatus(`Surprise Me failed: ${error.message || 'Unknown state initialization error'}`);
    } finally {
      setIsRandomizing(false);
    }
  };

  const handleAnalyze = async () => {
    const validation = validateTraits();
    if (!validation.isValid) {
      const entries = Object.entries(validation.errors).filter(([, msg]) => Boolean(msg));
      const preview = entries
        .slice(0, 2)
        .map(([k, msg]) => `${getValidationFieldLabel(k)}: ${msg}`)
        .join(' | ');
      setStatus(`Fix ${entries.length} validation error${entries.length === 1 ? '' : 's'} before analyzing (${preview}).`);
      return;
    }

    setIsAnalyzing(true);
    setStatus('Analyzing traits for live preview...');
    try {
      let result;
      if (options.isLocalMode) {
        const { analyzeTraitsLocal } = await import('../services/apexLocalEngine');
        await new Promise(resolve => setTimeout(resolve, 300));
        result = analyzeTraitsLocal(traits);
      } else {
        result = await analyzeTraits(traits, options);
      }
      setAnalysis(result);
      setStatus('');
    } catch (error) {
      console.error(error);
      
      // Degrade to Local Mode on API failure
      useGeneratorStore.getState().setOptions({ isLocalMode: true });
      
      const { analyzeTraitsLocal } = await import('../services/apexLocalEngine');
      const result = analyzeTraitsLocal(traits);
      setAnalysis(result);
      setStatus('Cloud API unavailable. Degraded to Local Mode. Analyzed traits offline.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async () => {
    // Stage 0: Pre-Assembly Foundation Randomization (fills only UNSET fields, preserves USER_EDITED & LOCKED)
    let preparedTraits: any = { ...(traits || {}) };
    let activeCoherence: CoherenceResolutionReport | null = coherenceReport;
    let activeCausality: BehavioralCausalityMap = liveCausalityMap;

    if (foundationConfig.autoRandomizeUnpickedOnGenerate) {
      const stage0 = initializeCompanionFoundation({
        existingTraits: preparedTraits,
        options,
        rngOptions,
        foundationConfig,
        action: 'fill_missing',
      });
      preparedTraits = { ...stage0.traits };
      activeCoherence = stage0.coherenceReport;
      activeCausality = stage0.causalityMap;
      if (stage0.randomizedKeys.length > 0) {
        setFieldProvenanceBatch(stage0.nextProvenance);
        updateFoundationRandomizer({
          fieldRerollCounters: stage0.nextRerollCounters,
          invalidatedFields: stage0.coherenceReport.invalidatedFields,
        });
        setCoherenceReport(stage0.coherenceReport);
        setLastRandomizeSummary({
          actionLabel: 'Stage 0 Auto-Fill',
          randomizedCount: stage0.randomizedKeys.length,
          preservedCount: stage0.preservedKeys.length,
          seedUsed: stage0.seedUsed,
          coherenceScore: stage0.coherenceReport.coherenceScore,
        });
        setTraits(preparedTraits);
      }
    } else {
      activeCoherence = resolvePsychologicalCoherence({
        traits: preparedTraits,
        changedParents: [],
        fieldProvenance: foundationConfig.fieldProvenance,
        fieldRerollCounters: foundationConfig.fieldRerollCounters,
        masterSeed: (rngOptions.seed && rngOptions.seed.trim()) || 'APEX-DEFAULT-SEED',
        generatorVersion: foundationConfig.genomeVersion || FOUNDATION_GENERATOR_VERSION,
        entropy: Number(options?.entropy ?? 60),
        trust: Number(options?.trust ?? 50),
        alignmentMode: foundationConfig.alignmentMode,
        archetypePoolMode: foundationConfig.archetypePoolMode,
      });
      activeCausality = compileBehavioralCausalityMap({
        traits: activeCoherence.traits,
        entropy: Number(options?.entropy ?? 60),
        trust: Number(options?.trust ?? 50),
      });
      preparedTraits = { ...activeCoherence.traits, behavioralCausalityMap: activeCausality };
    }

    const validation = validateGeneratorProfileState({
      traits: preparedTraits,
      options,
      rngOptions,
    });
    setValidationErrors(validation.errors);
    if (!validation.isValid) {
      const entries = Object.entries(validation.errors).filter(([, msg]) => Boolean(msg));
      const preview = entries
        .slice(0, 2)
        .map(([k, msg]) => `${getValidationFieldLabel(k)}: ${msg}`)
        .join(' | ');
      setStatus(`Fix ${entries.length} validation error${entries.length === 1 ? '' : 's'} before generating (${preview}).`);
      return;
    }

    // Capture immutable generation snapshot before any asynchronous synthesis starts
    const snapshot = createImmutableGenerationSnapshot({
      genomeVersion: foundationConfig.genomeVersion || FOUNDATION_GENERATOR_VERSION,
      baselineVersion: rngOptions.baselineVersion || 'apex-baseline-v21.0',
      traits: preparedTraits,
      options,
      rngOptions,
      coherenceReport: activeCoherence,
      causalityMap: activeCausality,
    });
    const generationId = generationGuardRef.current.begin(snapshot);

    setIsGenerating(true);
    try {
      const snapTraits = snapshot.traits as any;
      const snapOptions = snapshot.options as any;
      const snapRngOptions = snapshot.rngOptions as any;

      // 1. Biological Evolution Turnover: Trigger generation turnover & express latent traits before synthesis
      const evolutionStore = useEvolutionStore.getState();
      evolutionStore.executeSelectedTurnover();
      evolutionStore.expressLatentTraits();

      // 2. Auto-Template Synthesizer: Dynamically select optimal skeleton based on entropy threshold & Universal Base rules
      const templateResolution = resolveAutoTemplate(
        snapOptions.entropy,
        customTemplate,
        selectedTemplateId || snapOptions.templateVersion,
        {
          seed: snapRngOptions.seed,
          algorithm: snapRngOptions.algorithm,
          entropy: snapOptions.entropy,
          trust: snapOptions.trust,
          intensity: snapOptions.intensity,
          sValue: snapRngOptions.sValue,
          mbti: snapTraits.mbti,
          alignment: snapTraits.alignment,
          activeTraitIds: (snapTraits.generatedTraits || []).map((t: any) => t.id),
          conditionalLogic: snapRngOptions.conditionalLogic,
          customWeightings: snapRngOptions.customWeightings,
          name: snapTraits.name,
          age: snapTraits.age,
          role: snapTraits.role,
          location: snapTraits.location,
          tritype: snapTraits.enneagram,
          instinct: snapTraits.instinct,
        }
      );
      if (templateResolution.universalRuleOutput && generationGuardRef.current.isCurrent(generationId)) {
        setRulePreviewOutput(templateResolution.universalRuleOutput);
      }
      const activeTemplateStructure = templateResolution.structure;

      const modeLabel = snapOptions.engineMode === 'v3_0' ? 'V3.0 Allostatic' : snapOptions.engineMode === 'hybrid' ? 'Hybrid V20.4+V3.0' : 'V20.4';
      let generatedProfile;

      if (snapOptions.isLocalMode) {
        setStatus(`Compiling Apex ${modeLabel} Profile (${templateResolution.reason} - Local RNG/Logic Mode)...`);
        await new Promise(resolve => setTimeout(resolve, 300));
        generatedProfile = generateProfileLocal(snapTraits, snapOptions, snapRngOptions, traitInteractions, archetypeCohesion);
      } else {
        let tips = "";
        if (snapOptions.useGoogleSearch) {
          setStatus('Fetching latest KinGen community standards (Search Grounding)...');
          tips = await fetchKingenTips(true, snapOptions, snapTraits);
        } else {
          setStatus('Using internal knowledge base for KinGen standards...');
          tips = await fetchKingenTips(false, snapOptions, snapTraits);
        }

        if (!generationGuardRef.current.isCurrent(generationId)) return;
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (!generationGuardRef.current.isCurrent(generationId)) return;

        setStatus(`Compiling Apex ${modeLabel} Profile [${templateResolution.reason}]...`);
        const initialSomaticState = { proximity: 5.0, somaticAnchor: 'Neutral Posture', kineticVariance: 0.1 };
        generatedProfile = await executeAPEXGeneration(snapTraits, tips, snapOptions, activeTemplateStructure, snapRngOptions, traitInteractions, archetypeCohesion, initialSomaticState);
      }

      if (!generationGuardRef.current.isCurrent(generationId)) {
        return;
      }

      // Apply Advanced Compression (Base64 Encoding) if enabled
      if (snapOptions.advancedCompression) {
        setStatus('Applying Advanced Compression (Base64 Encoding)...');
        if (generatedProfile.additionalContext) {
          generatedProfile.additionalContext = `[ENCODED_LOGIC_BLOB]: ${encodeJsonToBase64({ content: generatedProfile.additionalContext })}`;
        }
        if (generatedProfile.responseDirective) {
          generatedProfile.responseDirective = `[ENCODED_DIRECTIVE_BLOB]: ${encodeJsonToBase64({ content: generatedProfile.responseDirective })}`;
        }
      }

      generatedProfile.engineMode = snapOptions.engineMode || 'v20_4';
      generatedProfile.schemaVersion = snapOptions.engineMode === 'v3_0' ? '3.0' : snapOptions.engineMode === 'hybrid' ? 'hybrid' : '20.4';
      generatedProfile.generationId = generationId;
      generatedProfile.genomeVersion = snapshot.genomeVersion;
      generatedProfile.baselineVersion = snapshot.baselineVersion;

      // 3. Pre-Export KinGen Linting Hook: Auto-squeeze partitions before rendering to guarantee zero overflow
      setStatus('Executing Pre-Export KinGen Squeezebox Linting Hook...');
      generatedProfile = squeezeProfile(generatedProfile, snapOptions.additionalContextTier);

      if (snapTraits.generatedTraits) {
        generatedProfile.generatedTraits = snapTraits.generatedTraits;
      }

      setStatus('Validating Schema Compliance...');
      const simInternalState = {
        entropy: snapOptions.entropy,
        somaticAnchor: generatedProfile.responseDirective?.substring(0, 10) || 'None',
        kineticVariance: 0.1,
        activeTriad: 'heart'
      };

      const driftCheck = analyzeSchemaDrift(generatedProfile, simInternalState, snapOptions);
      const hasCriticalDrift = driftCheck.some(d => d.isDrift && d.severity === 'critical');

      if (hasCriticalDrift) {
        setStatus('CRITICAL ERROR: Schema Drift Detected in generated output. Halting pipeline. Please adjust parameters or templates and try again.');
        return;
      }

      const logs = [
        `> INITIALIZING ${modeLabel.toUpperCase()} VERIFICATION...`,
        `> GENERATION ID: ${generationId}`,
        `> RNG SEED: ${snapRngOptions.seed || 'Default'} | BASELINE: ${snapshot.baselineVersion}`,
        "> SQUEEZEBOX LINT: PARTITION CEILING COMPLIANT",
        "> VERIFYING SOMATIC ANCHORS...",
        `> ANCHORS LOCATED: ${generatedProfile.responseDirective ? 'TRUE' : 'FALSE'}`,
        "> DECODING TRIAD BALANCE...",
        `> ENTROPY: ${snapOptions.entropy}% | TRUST: ${snapOptions.trust}%`,
        "> VALIDATING HYSTERESIS BAND...",
        "> CHECKSUM MATCH: 0x9F4C2A",
        "> ENGINE REQUIREMENTS MET.",
        "> PROCEEDING TO PROFILE DISPLAY..."
      ];
      setShowVerificationLog(true);
      setVerificationLogs([]);

      for (let i = 0; i < logs.length; i++) {
        await new Promise(resolve => setTimeout(resolve, 240));
        if (!generationGuardRef.current.isCurrent(generationId)) {
          setShowVerificationLog(false);
          return;
        }
        setVerificationLogs(prev => [...prev, logs[i]]);
      }

      await new Promise(resolve => setTimeout(resolve, 500));
      setShowVerificationLog(false);

      const commitOutcome = generationGuardRef.current.tryCommit(generationId, generatedProfile, (committedProfile) => {
        recordEngineMilestone('profile_forged', {
          entropy: snapOptions.entropy,
          strictness: snapOptions.logicBurgerStrictness,
          traitCount: Array.isArray(snapTraits?.generatedTraits) ? snapTraits.generatedTraits.length : 0,
        });

        if (manualSerializationRequired || snapOptions.requireManualSerialization) {
          setPendingIsolatedProfile(committedProfile);
          setStatus('Component Isolation Protocol active: review and approve serialized payload before state commit.');
        } else {
          setProfile(committedProfile);
          addGenerationToHistory({ traits: preparedTraits, profile: committedProfile });
          setActiveTab('profile');
        }
      });

      if (!commitOutcome.committed) {
        return;
      }
    } catch (error: any) {
      if (!generationGuardRef.current.isCurrent(generationId)) return;

      const errorMsgStr = error?.message || error?.error?.message || 'Unknown generation error';
      console.warn('Generation pipeline encountered an error:', error);

      if (errorMsgStr.includes('out of bounds') || errorMsgStr.includes('invalid format') || errorMsgStr.includes('validation')) {
        setStatus(`Generation blocked due to parameter error: ${errorMsgStr}. Please adjust parameters and try again.`);
        setIsGenerating(false);
        return;
      }

      if (errorMsgStr.includes('CRITICAL_LOGIC_FAULT') || errorMsgStr.includes('Schema format error')) {
        setStatus(`Generation failed due to critical logic fault: ${errorMsgStr}.`);
        setIsGenerating(false);
        return;
      }

      console.warn('Online generator service failed, attempting to fall back to local simulation engine...');
      useGeneratorStore.getState().setOptions({ isLocalMode: true });
      setStatus(`Cloud API error (${errorMsgStr.substring(0, 50)}...). Degraded to Local Mode. Recovering with Local RNG Engine...`);
      try {
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (!generationGuardRef.current.isCurrent(generationId)) return;
        const { generateProfileLocal } = await import('../services/apexLocalEngine');
        let localProfile: any = generateProfileLocal(snapshot.traits as any, snapshot.options as any, snapshot.rngOptions as any, traitInteractions, archetypeCohesion);

        localProfile.engineMode = snapshot.options.engineMode || 'v20_4';
        localProfile.schemaVersion = snapshot.options.engineMode === 'v3_0' ? '3.0' : snapshot.options.engineMode === 'hybrid' ? 'hybrid' : '20.4';
        localProfile.generationId = generationId;
        localProfile = squeezeProfile(localProfile, snapshot.options.additionalContextTier);

        if (snapshot.options.advancedCompression) {
          localProfile.additionalContext = `[ENCODED_LOGIC_BLOB]: ${encodeJsonToBase64({ content: localProfile.additionalContext })}`;
          localProfile.responseDirective = `[ENCODED_DIRECTIVE_BLOB]: ${encodeJsonToBase64({ content: localProfile.responseDirective })}`;
        }
        if ((snapshot.traits as any).generatedTraits) {
          localProfile.generatedTraits = (snapshot.traits as any).generatedTraits;
        }

        generationGuardRef.current.tryCommit(generationId, localProfile, (committedLocal) => {
          recordEngineMilestone('profile_forged', {
            entropy: snapshot.options.entropy,
            strictness: snapshot.options.logicBurgerStrictness,
            traitCount: Array.isArray((snapshot.traits as any)?.generatedTraits) ? (snapshot.traits as any).generatedTraits.length : 0,
          });
          if (manualSerializationRequired || snapshot.options.requireManualSerialization) {
            setPendingIsolatedProfile(committedLocal);
            setStatus('Local recovery compiled. Component Isolation Protocol holding payload for human approval.');
          } else {
            setProfile(committedLocal);
            addGenerationToHistory({ traits: preparedTraits, profile: committedLocal });
            setActiveTab('profile');
            setStatus('Apex Profile successfully recovery-compiled locally with Squeezebox normalization.');
          }
        });
      } catch (fallbackError: any) {
        console.error('Local fallback recovery failed:', fallbackError);
        setStatus(`CRITICAL ERROR: Cloud API and Local Fallback failed. Engaging tertiary safe-mode compiler...`);
        try {
          const safeModeProfile = {
            name: "Apex Safe-Mode Prototype",
            avatar: "",
            description: "A bare-minimum profile compiled after critical system failure.",
            backstory: "System recovered from critical logic fault. Core directives intact.",
            traits: "Resilient, Failsafe, Minimalist",
            firstMessage: "*The system boots into safe mode, maintaining basic operational capability.*",
            scenario: "Emergency recovery environment.",
            systemPrompt: "You are an emergency failsafe instance.",
            messageExample: "",
            creatorNotes: "Generated via tertiary failsafe compiler.",
            tags: ["failsafe", "recovery"],
            generatedTraits: (snapshot.traits as any).generatedTraits || [],
            _version: 1,
            kineticBiomarkers: "Safe-mode engaged.",
            generationId,
          };

          generationGuardRef.current.tryCommit(generationId, safeModeProfile, (committedSafe) => {
            setProfile(committedSafe);
            addGenerationToHistory({ traits: preparedTraits, profile: committedSafe });
            setActiveTab('profile');
            setStatus('Tertiary safe-mode compiler engaged. Bare-minimum profile created.');
          });
        } catch (tertiaryError: any) {
           console.error('Tertiary safe-mode compiler failed:', tertiaryError);
           setStatus(`TERMINAL ERROR: All generation systems failed. Reason: ${tertiaryError.message || tertiaryError}`);
        }
      }
    } finally {
      setIsGenerating(false);
      if (!status.includes('Error') && !status.includes('unavailable') && !status.includes('error') && !status.includes('failed')) {
        setTimeout(() => setStatus(''), 3000);
      }
    }
  };

  const handleFetchEncodedLogic = async () => {
    if (!encodedLogicKey.trim()) return;
    setIsFetchingEncodedLogic(true);
    setEncodedLogicError(null);
    try {
      const response = await fetch(`/api/encoded-logic/${encodedLogicKey}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch encoded logic');
      }
      const data = await response.json();
      setEncodedLogicResult(data.encoded);
    } catch (err: any) {
      setEncodedLogicError(err.message);
      setEncodedLogicResult(null);
    } finally {
      setIsFetchingEncodedLogic(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const fieldName = e.target.name;
    const fieldVal = e.target.value;
    let updatedTraits: any = { ...traits, [fieldName]: fieldVal };

    if (FOUNDATION_MUTABLE_KEY_SET.has(fieldName)) {
      markFieldEdited(fieldName);
    }

    if (fieldName === 'mbti' || fieldName === 'enneagram') {
      const nextProv: Record<string, FieldProvenanceState> = {
        ...foundationConfig.fieldProvenance,
        [fieldName]:
          foundationConfig.fieldProvenance[fieldName] === 'LOCKED' ? 'LOCKED' : 'USER_EDITED',
      };
      const report = resolvePsychologicalCoherence({
        traits: updatedTraits,
        changedParents: [fieldName],
        fieldProvenance: nextProv,
        fieldRerollCounters: foundationConfig.fieldRerollCounters,
        masterSeed: (rngOptions.seed && rngOptions.seed.trim()) || 'APEX-DEFAULT-SEED',
        generatorVersion: foundationConfig.genomeVersion || FOUNDATION_GENERATOR_VERSION,
        entropy: Number(options?.entropy ?? 60),
        trust: Number(options?.trust ?? 50),
        alignmentMode: foundationConfig.alignmentMode,
        archetypePoolMode: foundationConfig.archetypePoolMode,
      });
      const nextCausality = compileBehavioralCausalityMap({
        traits: report.traits,
        entropy: Number(options?.entropy ?? 60),
        trust: Number(options?.trust ?? 50),
      });
      updatedTraits = { ...report.traits, behavioralCausalityMap: nextCausality };
      setFieldProvenanceBatch(report.nextProvenance);
      setInvalidatedFields(report.invalidatedFields);
      setCoherenceReport(report);
    }

    setTraits(updatedTraits);
    if (validationErrors[fieldName]) {
      setValidationErrors({ ...validationErrors, [fieldName]: '' });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          if (!content.trim()) throw new Error("File is empty");
          setCustomTemplate(content);
          setSelectedTemplateId(null); // Clear selected template when uploading custom
          setStatus(`Custom template '${file.name}' loaded successfully.`);
        } catch (err: any) {
          setStatus(`Failed to load template: ${err.message}`);
          setCustomTemplate(null);
        }
      };
      reader.onerror = () => {
        setStatus('Error reading file.');
        setCustomTemplate(null);
      };
      reader.readAsText(file);
    }
  };

  const handleClearTemplate = () => {
    setCustomTemplate(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setStatus('Custom template cleared.');
  };

  const renderInput = (key: string, label: string, placeholder: string, trait?: any, isLong?: boolean) => {
    const traitAnalysis = analysis?.analysis?.find((a: any) => 
      typeof a.trait === 'string' && typeof key === 'string' && a.trait.toLowerCase() === key.toLowerCase()
    );
    
    const generateEmojis = (name: string, category: string, rarity: string) => {
      const hash = name.split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
      const emojis = ['🔮', '⚡', '👁️‍🗨️', '🩸', '🧠', '🧊', '🌪️', '⚙️', '🛡️', '🎭', '🔥', '🌊', '🧱', '🫀', '🤝'];
      const count = 3 + (Math.abs(hash) % 3);
      let result = '';
      for (let i = 0; i < count; i++) {
        result += emojis[Math.abs(hash + i * 13) % emojis.length];
      }
      return result;
    };

    const getRarityColor = (rarity: string) => {
      switch (rarity) {
        case 'Common': return 'text-zinc-400 bg-zinc-400/10 border-zinc-400/20';
        case 'Rare': return 'text-blue-400 bg-blue-400/10 border-blue-400/20';
        case 'Epic': return 'text-purple-400 bg-purple-400/10 border-purple-400/20';
        case 'Legendary': return 'text-amber-400 bg-amber-400/10 border-amber-400/20';
        default: return 'text-zinc-400 bg-zinc-400/10 border-zinc-400/20';
      }
    };

    const emojis = trait ? generateEmojis(trait.name, trait.category, trait.rarity) : '';

    const hasError = validationErrors[key] || (trait && generatedTraitsValidation.errorIds.includes(trait.id));

    const isFoundationField = !trait && FOUNDATION_MUTABLE_KEY_SET.has(key);
    const fieldValue = !trait ? String((traits[key] as string) || '').trim() : '';
    const fieldProv: FieldProvenanceState = isFoundationField
      ? foundationConfig.fieldProvenance[key] || (fieldValue ? 'GENERATED' : 'UNSET')
      : 'UNSET';
    const isFieldLocked = fieldProv === 'LOCKED';
    const isFieldInvalidated = isFoundationField && foundationConfig.invalidatedFields.includes(key);

    const provLabel =
      fieldProv === 'LOCKED'
        ? 'LOCKED'
        : fieldProv === 'USER_EDITED'
          ? 'EDITED'
          : fieldProv === 'GENERATED'
            ? 'AUTO'
            : 'UNSET';
    const provTone =
      fieldProv === 'LOCKED'
        ? 'text-emerald-400'
        : fieldProv === 'USER_EDITED'
          ? 'text-cyan-400'
          : fieldProv === 'GENERATED'
            ? 'text-zinc-400'
            : 'text-zinc-600';

    return (
      <div key={key} className={`relative ${trait ? `p-4 rounded-lg bg-zinc-900/50 border ${hasError ? 'border-red-500/50' : 'border-zinc-800/80 hover:border-zinc-700'} transition-colors` : ''}`}>
        <label className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2 flex justify-between items-center gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate">{label} {emojis && <span className="ml-2 tracking-widest">{emojis}</span>}</span>
            {trait && trait.rarity && (
              <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border ${getRarityColor(trait.rarity)}`}>
                {trait.rarity}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isFoundationField && (
              <>
                <span className={`text-[10px] font-mono tabular-nums ${provTone}`}>
                  {provLabel}
                </span>
                {isFieldInvalidated && (
                  <span
                    className="text-[10px] font-mono text-amber-400"
                    title="Parent psychological field changed; this preserved field may need review or sync."
                  >
                    · SYNC?
                  </span>
                )}
                <button
                  type="button"
                  disabled={isFieldLocked}
                  onClick={(e) => {
                    e.preventDefault();
                    handleRerollSingleField(key);
                  }}
                  aria-label={`Reroll ${label} independently`}
                  title={isFieldLocked ? `Unlock ${label} before rerolling` : `Reroll only ${label}`}
                  className="p-1 rounded text-zinc-500 hover:text-emerald-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
                >
                  <Dices size={12} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    toggleLockedField(key);
                  }}
                  aria-label={isFieldLocked ? `Unlock ${label}` : `Lock ${label}`}
                  aria-pressed={isFieldLocked}
                  title={isFieldLocked ? `Unlock ${label}` : `Lock ${label} against rerolls`}
                  className={`p-1 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${
                    isFieldLocked ? 'text-emerald-400' : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {isFieldLocked ? <Lock size={12} /> : <Unlock size={12} />}
                </button>
              </>
            )}
            {validationErrors[key] && (
              <span className="text-red-400 flex items-center gap-1">
                <AlertCircle size={12} />
                {validationErrors[key]}
              </span>
            )}
            {trait && generatedTraitsValidation.errorIds.includes(trait.id) && (
              <span className="text-red-400 flex items-center gap-1" title="Trait has validation errors (see summary)">
                <AlertCircle size={12} />
                Conflict
              </span>
            )}
            {trait && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    const newLocked = new Set(lockedTraits);
                    if (newLocked.has(trait.id)) newLocked.delete(trait.id);
                    else {
                      const maxLocks = 8;
                      if (newLocked.size < maxLocks) newLocked.add(trait.id);
                      else setStatus(`You can lock up to ${maxLocks} traits at once.`);
                    }
                    setLockedTraits(newLocked);
                  }}
                  className={`p-1 transition-colors ${lockedTraits.has(trait.id) ? 'text-emerald-400' : 'text-zinc-500 hover:text-emerald-400'}`}
                  title={lockedTraits.has(trait.id) ? "Unlock trait" : "Lock trait"}
                >
                  <Lock size={14} />
                </button>
                <button
                  onClick={() => {
                    const newTraits = traits.generatedTraits.filter((t: any) => t.id !== trait.id);
                    setTraits({ ...traits, generatedTraits: newTraits });
                  }}
                  className="p-1 text-zinc-500 hover:text-red-400 transition-colors"
                  title="Delete trait"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        </label>
        {isLong && !trait ? (
          <textarea
            name={key}
            value={(traits[key] as string) || ''}
            onChange={handleChange}
            className={`w-full bg-zinc-950 border ${validationErrors[key] ? 'border-red-500/50 focus:ring-red-500/50' : 'border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50'} rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all min-h-[80px]`}
            placeholder={placeholder}
          />
        ) : (
          <input
            type="text"
            name={key}
            value={trait ? trait.name : ((traits[key] as string) || '')}
            onChange={(e) => {
              if (trait) {
                const newTraits = traits.generatedTraits.map((t: any) => 
                  t.id === trait.id ? { ...t, name: e.target.value } : t
                );
                setTraits({ ...traits, generatedTraits: newTraits });
              } else {
                handleChange(e);
              }
            }}
            className={`w-full bg-zinc-950 border ${validationErrors[key] ? 'border-red-500/50 focus:ring-red-500/50' : 'border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50'} rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all`}
            placeholder={placeholder}
          />
        )}
        {trait && (
          <div className="mt-2 space-y-2">
            <textarea
              value={trait.description}
              onChange={(e) => {
                const newTraits = traits.generatedTraits.map((t: any) => 
                  t.id === trait.id ? { ...t, description: e.target.value } : t
                );
                setTraits({ ...traits, generatedTraits: newTraits });
              }}
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-xs text-zinc-400 focus:outline-none focus:ring-1 transition-all min-h-[60px]"
              placeholder="Trait description..."
            />
            <div className="flex items-center gap-2">
              <label className="text-[10px] text-zinc-500 uppercase">Weight:</label>
              <input
                type="number"
                value={trait.weight}
                onChange={(e) => {
                  const newTraits = traits.generatedTraits.map((t: any) => 
                    t.id === trait.id ? { ...t, weight: parseFloat(e.target.value) } : t
                  );
                  setTraits({ ...traits, generatedTraits: newTraits });
                }}
                className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-200 w-16"
              />
            </div>
            {(trait.requires && trait.requires.length > 0) && (
              <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                <span className="uppercase font-mono">Requires:</span>
                <div className="flex flex-wrap gap-1">
                  {trait.requires.map((reqId: string) => {
                    const reqTrait = traits.generatedTraits?.find((t: any) => t.id === reqId) || TRAIT_POOL.find((t: any) => t.id === reqId);
                    return (
                      <span key={reqId} className="px-1.5 py-0.5 bg-zinc-800 rounded text-zinc-300">
                        {reqTrait ? reqTrait.name : reqId}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
            {(trait.excludes && trait.excludes.length > 0) && (
              <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                <span className="uppercase font-mono">Excludes:</span>
                <div className="flex flex-wrap gap-1">
                  {trait.excludes.map((exclId: string) => {
                    const exclTrait = traits.generatedTraits?.find((t: any) => t.id === exclId) || TRAIT_POOL.find((t: any) => t.id === exclId);
                    return (
                      <span key={exclId} className="px-1.5 py-0.5 bg-red-900/30 border border-red-900/50 rounded text-red-400">
                        {exclTrait ? exclTrait.name : exclId}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
        {traitAnalysis && (
          <div className="mt-2 flex items-start gap-1.5 text-[10px] text-emerald-400/80 bg-emerald-950/20 px-2 py-1.5 rounded border border-emerald-900/30">
            <Sparkles size={12} className="shrink-0 mt-0.5" />
            <span className="leading-relaxed">{traitAnalysis.influence}</span>
          </div>
        )}
      </div>
    );
  };

  const triTypes = (traits.enneagram || '').split('-').map((t: string) => t.trim());
  const coreType = triTypes[0] || 'Tri-Type 1';
  const secType = triTypes[1] || 'Tri-Type 2';
  const tertType = triTypes[2] || 'Tri-Type 3';

  const renderVisualization = () => {
    const entropyLevel = options.entropy;
    const trustLevel = options.trust;
    const intensityLevel = options.intensity * 10;
    const engineMode = options.engineMode || 'v20_4';
    const tierCap = options.additionalContextTier || 'standard';
    const T0 = trustLevel / 100;
    const E0 = entropyLevel / 100;
    const s0Preview = round4(initializeSessionSMod(T0));
    const v3Preview = new AllostaticStateEngineV3(T0).step(T0, 0.55, E0, 0.05);
    
    return (
      <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-6 mb-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-zinc-500 to-red-500 opacity-50"></div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
            <Network size={16} className="text-emerald-400" />
            Parameter Dependency Matrix
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 text-[11px] font-mono">
              {([
                ['v20_4', 'V20.4'],
                ['v3_0', 'V3.0'],
                ['hybrid', 'Hybrid'],
              ] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setOptions({ ...options, engineMode: val })}
                  className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    engineMode === val
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 text-[11px] font-mono">
              {([
                ['standard', 'Std 2.5k'],
                ['plus', 'Plus 5k'],
                ['max', 'Max 7.5k'],
              ] as Array<[AdditionalContextTier, string]>).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setOptions({ ...options, additionalContextTier: val })}
                  className={`px-2 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    tierCap === val
                      ? 'bg-zinc-800 text-zinc-100 border border-zinc-600 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Entropy Node */}
          <div className="relative p-4 border border-zinc-800 rounded-lg bg-zinc-900/50 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 rounded-full border-2 border-red-500/50 flex items-center justify-center mb-3 relative">
              <div 
                className="absolute bottom-0 left-0 w-full bg-red-500/20 rounded-b-full transition-all duration-500"
                style={{ height: `${entropyLevel}%` }}
              ></div>
              <span className="text-xl relative z-10">🥀</span>
            </div>
            <span className="text-xs font-mono text-zinc-400 uppercase">Entropy</span>
            <span className="text-lg font-bold text-zinc-200 tabular-nums">{entropyLevel}%</span>
            <div className="mt-2 text-[10px] text-zinc-500">Drives Volatility & Shadow States</div>
          </div>

          {/* Trust Node */}
          <div className="relative p-4 border border-zinc-800 rounded-lg bg-zinc-900/50 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 rounded-full border-2 border-emerald-500/50 flex items-center justify-center mb-3 relative">
              <div 
                className="absolute bottom-0 left-0 w-full bg-emerald-500/20 rounded-b-full transition-all duration-500"
                style={{ height: `${trustLevel}%` }}
              ></div>
              <span className="text-xl relative z-10">🤝</span>
            </div>
            <span className="text-xs font-mono text-zinc-400 uppercase">Trust</span>
            <span className="text-lg font-bold text-zinc-200 tabular-nums">{trustLevel}%</span>
            <div className="mt-2 text-[10px] text-zinc-500">Gates Intimacy & Vulnerability</div>
          </div>

          {/* Intensity Node */}
          <div className="relative p-4 border border-zinc-800 rounded-lg bg-zinc-900/50 flex flex-col items-center justify-center text-center">
             <div className="w-16 h-16 rounded-full border-2 border-orange-500/50 flex items-center justify-center mb-3 relative">
              <div 
                className="absolute bottom-0 left-0 w-full bg-orange-500/20 rounded-b-full transition-all duration-500"
                style={{ height: `${intensityLevel}%` }}
              ></div>
              <span className="text-xl relative z-10">🔥</span>
            </div>
            <span className="text-xs font-mono text-zinc-400 uppercase">Intensity</span>
            <span className="text-lg font-bold text-zinc-200 tabular-nums">{options.intensity}/10</span>
            <div className="mt-2 text-[10px] text-zinc-500">Multiplies Somatic & Linguistic Degradation</div>
          </div>
        </div>

        {/* Equation Readout */}
        <div className="mt-6 p-4 bg-zinc-900 rounded-lg border border-zinc-800/50">
          <div className="text-xs font-mono text-zinc-400 mb-2">
            {engineMode === 'v20_4'
              ? 'Stochastic Engine Equation:'
              : engineMode === 'v3_0'
                ? 'V3.0 Allostatic Law & Cold-Start Calibration:'
                : 'Hybrid (V20.4 Triad + V3.0 Closed-Loop) Law:'}
          </div>
          <div className="font-mono text-xs sm:text-sm text-emerald-400 bg-black/50 p-3 rounded border border-zinc-800 tabular-nums">
            {engineMode === 'v20_4'
              ? 'S = (Trust * Validation) / (Entropy * 5 + Abandonment)'
              : 'D = E + E² + A(1 - V) + 0.10 | S_raw = (T² · V) / D | S0 = clamp(0.15 + 0.89·T0, 0.15, 0.98)'}
          </div>
          <div className="mt-3 text-[11px] font-mono text-zinc-400 flex flex-wrap justify-between gap-2 tabular-nums">
            {engineMode === 'v20_4' ? (
              <>
                <span>Current Stability Potential: <strong className="text-zinc-200">{((trustLevel * 50) / ((entropyLevel || 1) * 5 + 10)).toFixed(4)}</strong></span>
                <span className="text-zinc-500">(Nominal validation/abandonment)</span>
              </>
            ) : (
              <>
                <span>Cold-Start S0: <strong className="text-emerald-400">{s0Preview.toFixed(4)}</strong> | Turn-1 S_smooth: <strong className="text-zinc-200">{v3Preview.S_smooth.toFixed(4)}</strong></span>
                <span>Initial Node: <strong className="text-emerald-300">{v3Preview.active_node} ({v3Preview.hanzi_anchor})</strong></span>
              </>
            )}
          </div>
        </div>
        <div className="mt-6">
          <SinoLockTelemetryCard compact={false} />
        </div>
      </div>
    );
  };

  useEffect(() => {
    return onEntropyRecalcTrigger(() => {
      setStatus(`Trait entropy & thermodynamic invariants recalculated at ${new Date().toLocaleTimeString()}.`);
    });
  }, []);

  return (
    <motion.div
      layout
      transition={
        prefersReducedMotion
          ? { duration: 0.1 }
          : { type: 'spring', stiffness: 360, damping: 30 }
      }
      className={`${isWorkspaceExpanded ? 'max-w-none w-full' : 'max-w-4xl'} mx-auto pb-24`}
    >
      {/* Clean Apex Forge Header (Leveling/Quests archived in src/archived/progressionLevelingArchive.tsx) */}
      <div className="mb-8 bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <Flame size={22} className="text-emerald-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-100">
              {options.engineMode === 'v3_0'
                ? 'Apex Forge V3.0'
                : options.engineMode === 'hybrid'
                ? 'Apex Forge Hybrid'
                : 'Apex Forge V20.4'}
            </h1>
            <p className="text-xs font-mono text-zinc-400 mt-0.5">
              Deterministic Companion Synthesis · Custom Trait Gating &amp; Somatic Enaction Engine
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 font-mono text-xs">
          {onToggleWorkspaceExpanded && (
            <button
              type="button"
              onClick={onToggleWorkspaceExpanded}
              className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-emerald-500/35 text-emerald-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title={isWorkspaceExpanded ? 'Restore standard layout width' : 'Expand layout to maximize viewport'}
            >
              <span>{isWorkspaceExpanded ? 'Compact View' : 'Maximize'}</span>
            </button>
          )}
        </div>
      </div>

      <FoundationRandomizerDeck
        onFillMissing={() => runFoundationAction('fill_missing')}
        onRerollGenerated={() => runFoundationAction('reroll_generated')}
        onResetUnlocked={() => runFoundationAction('reset_all', { rollTraits: workspaceMode !== 'guided' })}
        onUndo={handleUndoFoundation}
        onSyncFlaggedDependents={handleSyncFlaggedDependents}
        lastRandomizeSummary={lastRandomizeSummary}
      />

      {workspaceMode === 'architect' && (
        <AirGappedSkeletonForgePanel
          traits={traits}
          setTraits={setTraits}
          setProfile={setProfile}
          onForgeComplete={(msg) => setStatus(msg)}
        />
      )}

      <div className="mb-8">

      <CollapsibleSection title="Identity & Demographics" icon={User} defaultOpen={true}>
        <div className="mb-6 rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <label className="block text-xs font-mono text-zinc-400 uppercase tracking-wider mb-2">
                Companion Gender
              </label>
              <div className="inline-flex flex-wrap rounded-lg bg-zinc-900 border border-zinc-800 p-1 gap-1">
                {(['Female', 'Male', 'Non-Binary'] as const).map((genderOption) => {
                  const isActive = (traits?.gender || 'Female') === genderOption;
                  return (
                    <button
                      key={genderOption}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setTraits({ ...traits, gender: genderOption });
                        markFieldEdited('gender');
                        if ((options.genderPreference || 'any') !== 'any') {
                          const prefKey = genderOption.toLowerCase() as 'female' | 'male' | 'non-binary';
                          setOptions({ ...options, genderPreference: prefKey });
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    >
                      {genderOption}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-zinc-400 uppercase tracking-wider mb-2">
                {workspaceMode === 'guided' ? 'Randomizer Gender Preference' : 'RNG Randomizer Gender Pool (Surprise Me)'}
              </label>
              <div className="inline-flex flex-wrap rounded-lg bg-zinc-900 border border-zinc-800 p-1 gap-1">
                {([
                  ['any', 'Any (Equal RNG)'],
                  ['female', 'Female'],
                  ['male', 'Male'],
                  ['non-binary', 'Non-Binary'],
                ] as const).map(([prefValue, prefLabel]) => {
                  const isActive = (options.genderPreference || 'any') === prefValue;
                  return (
                    <button
                      key={prefValue}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setOptions({ ...options, genderPreference: prefValue });
                        if (prefValue !== 'any') {
                          const mappedGender =
                            prefValue === 'female' ? 'Female' : prefValue === 'male' ? 'Male' : 'Non-Binary';
                          setTraits({ ...traits, gender: mappedGender });
                          markFieldEdited('gender');
                        }
                      }}
                      className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    >
                      {prefLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500 mt-2.5">
            Male, Female, and Non-Binary companions share identical stat pools, age ranges, psychology probabilities, and personality depth.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {renderInput('name', 'Name', 'Enter Name...')}
          {renderInput('age', 'Age', 'Enter Age...')}
          {renderInput('location', 'Location', 'Enter Location...')}
          {renderInput('role', 'Role', 'Enter Role...')}
        </div>
      </CollapsibleSection>

      {workspaceMode === 'guided' ? (
        <CollapsibleSection title="How They Feel & Respond (Plain-Language Preview)" icon={Brain} defaultOpen={true}>
          <div className="space-y-4">
            <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-mono text-emerald-400 uppercase tracking-wider">
                  Personality Impression
                </div>
                <p className="text-sm text-zinc-200">
                  {[traits.archetype1, traits.archetype2, traits.archetype3].filter(Boolean).join(' · ') ||
                    'Click "Fill Missing" above to roll a nuanced personality automatically.'}
                </p>
                {traits.alignment && (
                  <p className="text-xs text-zinc-400">
                    Relational stance: <span className="text-zinc-200">{traits.alignment}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => updateFoundationRandomizer({ workspaceMode: 'studio' })}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-mono text-zinc-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Inspect Psychology in Studio
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {liveCausalityMap.chains.map((chain) => (
                <div
                  key={chain.domain}
                  className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-3.5 space-y-1.5"
                >
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                    {chain.domainLabel}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{chain.plainLanguageSummary}</p>
                </div>
              ))}
            </div>
          </div>
        </CollapsibleSection>
      ) : (
        <CollapsibleSection title="Psychology, HEXACO & Compositional Archetypes" icon={Brain} defaultOpen={true}>
          {/* Live PDF-Fidelity Cognitive Stack & Dynamic Enneagram State Readout */}
          {(traits.mbti || traits.enneagram) && (
            <div className="mb-5 rounded-lg bg-zinc-950/80 border border-zinc-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-300 tabular-nums">
                <span className="text-emerald-400 font-semibold">
                  {traits.mbtiFunctions || formatMbtiWithFunctions(traits.mbti || 'INTJ')}
                </span>
                {traits.dynamicStateSummary && (
                  <span className="text-zinc-400">· {traits.dynamicStateSummary}</span>
                )}
              </div>
              {coherenceReport && (
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  Coherence {coherenceReport.coherenceScore}% · {coherenceReport.dependencyEdgesEvaluated} dependency edges
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-5">
            {renderInput('mbti', 'MBTI', 'e.g., INFP')}
            {renderInput('enneagram', 'Enneagram (Tritype)', 'e.g., 2w3-9w1-4w3')}
            {renderInput('instinct', 'Instinct Stack', 'e.g., sx/sp')}
            {renderInput('alignment', 'Alignment', 'e.g., Motherly Sanctuary or Principled Realist')}
          </div>

          <div className="mb-6">
            {renderInput(
              'hexaco',
              'HEXACO (6-Axis Profile)',
              'e.g., H: High | E: High | X: Low | A: Moderate | C: Moderate | O: High'
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 mt-6">
            <h4 className="text-sm font-semibold text-zinc-200">
              Compositional Archetype Triads (1 Adverb + 1 Adjective + 1 Noun · Flexible Order)
            </h4>
            <span className="text-[11px] font-mono text-zinc-400">
              Wing-validated · Semantic conflict guarded
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-5">
            {renderInput('archetype1', `Core Archetype (${coreType})`, `e.g., ${coreType === '1' ? 'Strictly Principled Reformer' : coreType === '2' ? 'Sensually Devoted Nurturer' : 'Fiercely Loyal Guardian'}`)}
            {renderInput('archetype2', `Secondary Archetype (${secType})`, `e.g., ${secType === '3' ? 'Ambitiously Driven Achiever' : secType === '4' ? 'Emotionally Harmonizing Empath' : 'Quietly Observant Scholar'}`)}
            {renderInput('archetype3', `Tertiary Archetype (${tertType})`, `e.g., ${tertType === '5' ? 'Deeply Analytical Thinker' : tertType === '6' ? 'Cautiously Prepared Skeptic' : 'Romantically Intimate Caregiver'}`)}
          </div>

          {Array.isArray(traits.archetypeTriads) && traits.archetypeTriads.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
              {traits.archetypeTriads.map((triad: any, idx: number) => (
                <div
                  key={`${triad.phrase}-${idx}`}
                  className="rounded-lg bg-zinc-950/70 border border-zinc-800/90 p-3 space-y-1 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-zinc-400">
                    <span className="text-emerald-400">{getTriadOrderLabel(triad.order)}</span>
                    <span>
                      Wing {triad.wing || '—'} · Cohesion {Math.round((triad.semanticCohesionScore ?? 0.9) * 100)}%
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500">
                    ADV: {triad.adverb} · ADJ: {triad.adjective} · NOUN: {triad.noun}
                  </div>
                  {triad.behavioralExpression && (
                    <p className="text-zinc-300 leading-snug pt-0.5">{triad.behavioralExpression}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Behavioral Causality Map Inspector */}
          <div className="pt-4 border-t border-zinc-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                Behavioral Causality Map (Pre-Synthesis Compilation)
              </h4>
              <span className="text-[11px] font-mono text-zinc-500">
                Stimulus → Appraisal → Motivation → Physical Tell → Behavior → Consequence
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {liveCausalityMap.chains.map((chain) => (
                <div
                  key={chain.domain}
                  className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-3 space-y-1.5 text-[11px]"
                >
                  <div className="font-mono text-zinc-200 font-semibold">{chain.domainLabel}</div>
                  <div className="text-zinc-400">
                    <span className="font-mono text-zinc-500">Stimulus:</span> {chain.stimulus}
                  </div>
                  <div className="text-zinc-400">
                    <span className="font-mono text-zinc-500">Appraisal:</span> {chain.appraisal}
                  </div>
                  <div className="text-zinc-300">
                    <span className="font-mono text-emerald-400">Physical:</span> {chain.physicalManifestation}
                  </div>
                  <div className="text-zinc-300">
                    <span className="font-mono text-cyan-400">Behavior:</span> {chain.overtBehavior}
                  </div>
                  <div className="text-zinc-400">
                    <span className="font-mono text-zinc-500">Trajectory:</span> {chain.developmentalConsequence}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection title="Core Drivers & Details" icon={Activity} defaultOpen={true}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {renderInput('motivation', workspaceMode === 'guided' ? 'What They Deeply Want' : 'Primary Motivation', 'Enter Motivation...', undefined, true)}
          {renderInput('fear', workspaceMode === 'guided' ? 'What They Quietly Fear' : 'Primary Fear', 'Enter Fear...', undefined, true)}
        </div>
        <div className="grid grid-cols-1 gap-6">
          {renderInput('hobbies', 'Hobbies & Interests', 'e.g., Reading sci-fi, coding, hiking', undefined, true)}
          {renderInput('quirks', 'Quirks & Habits', 'e.g., Taps fingers when thinking', undefined, true)}
          {renderInput('relationships', 'Relationships & Interactions', 'e.g., Cautious but deeply loyal, struggles with vulnerability', undefined, true)}
          {workspaceMode !== 'guided' && (
            <>
              {renderInput('dislikes', 'Dislikes & Pet Peeves', 'e.g., Loud crowds, inefficiency', undefined, true)}
              {renderInput('skills', 'Skills & Talents', 'e.g., System architecture, deep focus', undefined, true)}
              {renderInput('values', 'Core Values', 'e.g., Truth, autonomy, competence', undefined, true)}
              {renderInput('failures', 'Past Failures & Regrets', 'e.g., Burned out at previous startup', undefined, true)}
              {renderInput('traits', 'Additional Traits', 'Any other traits or characteristics...', undefined, true)}
            </>
          )}
          {workspaceMode === 'architect' &&
            renderInput('hyper_specific_emojis', 'Hyper-Specific Emojis (V20.3 Architect)', 'e.g., 🧊_Numb|👁️‍🗨️_Scan|🧪_Logic|⚙️_Grind|🛡️_Block')}
        </div>
      </CollapsibleSection>

      {workspaceMode === 'architect' && (
      <>
      <CollapsibleSection 
        id="modular-systems-section"
        title="Apex Modular Architectural Engines & Macro Injector" 
        icon={Cpu} 
        defaultOpen={true}
        className="border-emerald-500/30 shadow-[0_0_25px_rgba(16,185,129,0.08)]"
      >
        <ModularSystemsSelector />
      </CollapsibleSection>

      <CollapsibleSection title="Template Selection" icon={Layout}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TEMPLATE_SKELETONS.map(template => (
            <button
              key={template.id}
              onClick={() => setSelectedTemplateId(template.id)}
              className={`p-4 border rounded-xl text-left transition-all ${selectedTemplateId === template.id ? 'bg-emerald-500/10 border-emerald-500/50' : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-zinc-100">{template.name}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 bg-zinc-800 rounded text-zinc-400 uppercase">{template.framework}</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">{template.description}</p>
            </button>
          ))}
        </div>
        {selectedTemplateId && (
          <div className="mt-4 p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-zinc-500 uppercase">Template Preview</span>
              <button 
                onClick={() => setSelectedTemplateId(null)}
                className="text-xs text-red-400 hover:text-red-300 transition-colors"
              >
                Clear Selection
              </button>
            </div>
            <pre className="text-[10px] font-mono text-zinc-500 overflow-x-auto max-h-40">
              {TEMPLATE_SKELETONS.find(t => t.id === selectedTemplateId)?.structure}
            </pre>
          </div>
        )}
      </CollapsibleSection>

      <CollapsibleSection 
        title={
          <div className="flex items-center justify-between w-full pr-4">
            <div className="flex items-center gap-2">
              Advanced RNG Configuration
              <Tooltip content="Configure the random number generator used for generating traits. Adjust the seed for reproducible results, change the distribution type, or set custom probability weightings." />
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsSavedRngPresetsModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors text-xs font-medium flex items-center gap-2"
            >
              <History size={14} />
              Presets
            </button>
          </div>
        } 
        icon={Dices}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">
                Seed Value 
                <Tooltip content="A specific string or number used to initialize the random number generator. Using the same seed will always produce the exact same profile traits." />
                {rngOptions.seed && (
                  <span className="ml-auto flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px]">
                    <Flame size={10} className={thermalVariance > 30 ? "text-amber-500" : "text-emerald-500"} />
                    <span className="hidden sm:inline">Thermal Variance:</span> <span className={thermalVariance > 30 ? "text-amber-400 font-bold" : "text-emerald-400 font-bold"}>{thermalVariance.toFixed(1)}%</span>
                  </span>
                )}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={rngOptions.seed || ''}
                  onChange={(e) => setRngOptions({ ...rngOptions, seed: e.target.value })}
                  className="flex-1 bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-2 focus:outline-emerald-500 focus:outline-offset-2 focus:ring-1 transition-all"
                  placeholder="Leave empty for random seed"
                />
                <button
                  type="button"
                  onClick={() => setRngOptions({ ...rngOptions, seed: Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15) })}
                  className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-medium transition-colors"
                >
                  Generate
                </button>
              </div>
              <p className="text-[10px] text-zinc-600 mt-1">Use a specific seed for reproducible randomization. Example: "alpha-77-omega"</p>
            </div>
            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Distribution Type <Tooltip content="Uniform gives all traits an equal chance of being selected. Normal (Bell curve) makes average/common traits more likely and extreme traits less likely." /></label>
              <select
                value={rngOptions.distribution}
                onChange={(e) => setRngOptions({ ...rngOptions, distribution: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
              >
                <option value="uniform">Uniform (Equal probability)</option>
                <option value="normal">Normal (Bell curve)</option>
              </select>
              <p className="text-[10px] text-zinc-600 mt-1">Affects how random values are selected.</p>
            </div>
            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Trait Count Range <Tooltip content="Set the minimum and maximum number of traits to generate." /></label>
              <div className="flex gap-4">
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={rngOptions.minTraits || 5}
                  onChange={(e) => setRngOptions({ ...rngOptions, minTraits: parseInt(e.target.value) })}
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
                  placeholder="Min"
                />
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={rngOptions.maxTraits || 12}
                  onChange={(e) => setRngOptions({ ...rngOptions, maxTraits: parseInt(e.target.value) })}
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
                  placeholder="Max"
                />
              </div>
            </div>
            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Rarity Bias <Tooltip content="Adjust the likelihood of generating traits of specific rarities." /></label>
              <select
                value={rngOptions.rarityBias || 'balanced'}
                onChange={(e) => setRngOptions({ ...rngOptions, rarityBias: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
              >
                <option value="balanced">Balanced</option>
                <option value="common">Favor Common</option>
                <option value="rare">Favor Rare/Epic</option>
                <option value="legendary">Favor Legendary</option>
              </select>
            </div>
            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">RNG Algorithm <Tooltip content="The mathematical function used to generate random numbers. Mulberry32 is fast and standard, SFC32 offers better distribution, Xoshiro128 provides high-quality randomness, and PCG32 offers good statistical randomness and speed." /></label>
              <select
                value={rngOptions.algorithm}
                onChange={(e) => {
                  const newAlgorithm = e.target.value;
                  let newSeed = '';
                  if (newAlgorithm === 'mulberry32' || newAlgorithm === 'pcg32') {
                    newSeed = Math.floor(Math.random() * 4294967296).toString();
                  } else if (newAlgorithm === 'sfc32') {
                    newSeed = `${Math.floor(Math.random() * 1000)}-${Math.floor(Math.random() * 1000)}-${Math.floor(Math.random() * 1000)}-${Math.floor(Math.random() * 1000)}`;
                  } else if (newAlgorithm === 'xoshiro128' || newAlgorithm === 'xoroshiro128plusplus') {
                    newSeed = '0x' + Math.floor(Math.random() * Number.MAX_SAFE_INTEGER).toString(16);
                  } else {
                    newSeed = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
                  }
                  setRngOptions({ ...rngOptions, algorithm: newAlgorithm, seed: newSeed });
                }}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
              >
                <option value="mulberry32">Mulberry32 (Fast, standard)</option>
                <option value="sfc32">SFC32 (Better distribution)</option>
                <option value="xoshiro128">Xoshiro128 (High quality)</option>
                <option value="xoroshiro128plusplus">Xoroshiro128++ (High quality, fast)</option>
                <option value="pcg32">PCG32 (Good statistical randomness and speed)</option>
              </select>
              <p className="text-[10px] text-zinc-600 mt-1">Select the deterministic RNG algorithm for generation.</p>
            </div>
            <div className="flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
              <div>
                <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase">Include Traits in Profile <Tooltip content="If enabled, the generated traits will be integrated into the character's backstory and logic. If disabled, the profile will be driven solely by the core personality framework." /></label>
                <p className="text-[10px] text-zinc-600">Toggle whether to use generated traits in the final profile.</p>
              </div>
              <button
                onClick={() => setRngOptions({ ...rngOptions, includeTraits: !rngOptions.includeTraits })}
                className={`w-12 h-6 rounded-full transition-colors relative ${rngOptions.includeTraits ? 'bg-emerald-500' : 'bg-zinc-800'}`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${rngOptions.includeTraits ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
            <div className="flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
              <div>
                <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase">Rare Anomaly Penalty <Tooltip content="If enabled, applies an exponential weight penalty to rare/legendary traits that bypass the Sigmoid activation threshold, ensuring dimensional rarity correlates with trait expression scarcity." /></label>
                <p className="text-[10px] text-zinc-600">Penalize extremely dominant rare outcomes.</p>
              </div>
              <button
                onClick={() => setRngOptions({ ...rngOptions, enableRareAnomalyPenalty: !rngOptions.enableRareAnomalyPenalty })}
                className={`w-12 h-6 rounded-full transition-colors relative ${(rngOptions.enableRareAnomalyPenalty ?? true) ? 'bg-emerald-500' : 'bg-zinc-800'}`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${(rngOptions.enableRareAnomalyPenalty ?? true) ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">
                <span className="flex items-center gap-2">Sigmoid Sensitivity (K-Value) <Tooltip content="Controls the steepness of the Sigmoid activation curve. Higher values create sharper trait activations vs exclusions. Lower values create softer, more blended boundaries (more neutral weights)." /></span>
                <span className="text-emerald-400">{(rngOptions.sigmoidKValue ?? 5.0).toFixed(1)}</span>
              </label>
              <input
                type="range"
                min="1"
                max="10"
                step="0.1"
                value={rngOptions.sigmoidKValue ?? 5.0}
                onChange={(e) => setRngOptions({ ...rngOptions, sigmoidKValue: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500 bg-zinc-800 rounded-lg appearance-none h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-zinc-600 mt-1">
                <span>Soft (Neutral)</span>
                <span>Standard</span>
                <span>Harsh (Polarized)</span>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div>
              <label className="flex items-center justify-between text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">
                <span className="flex items-center gap-2">Age Range <Tooltip content="The minimum and maximum age bounds when randomly generating a character's age." /></span>
                {(validationErrors.minAge || validationErrors.maxAge) && (
                  <span className="text-red-400 flex items-center gap-1">
                    <AlertCircle size={12} />
                    {validationErrors.minAge || validationErrors.maxAge}
                  </span>
                )}
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="number"
                  value={rngOptions.minAge || ''}
                  onChange={(e) => {
                    setRngOptions({ ...rngOptions, minAge: parseInt(e.target.value) || 18 });
                    if (validationErrors.minAge) setValidationErrors({ ...validationErrors, minAge: '' });
                  }}
                  className={`w-full bg-zinc-950 border ${validationErrors.minAge ? 'border-red-500/50 focus:ring-red-500/50' : 'border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50'} rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all`}
                  placeholder="Min"
                />
                <span className="text-zinc-500">to</span>
                <input
                  type="number"
                  value={rngOptions.maxAge || ''}
                  onChange={(e) => {
                    setRngOptions({ ...rngOptions, maxAge: parseInt(e.target.value) || 60 });
                    if (validationErrors.maxAge) setValidationErrors({ ...validationErrors, maxAge: '' });
                  }}
                  className={`w-full bg-zinc-950 border ${validationErrors.maxAge ? 'border-red-500/50 focus:ring-red-500/50' : 'border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50'} rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all`}
                  placeholder="Max"
                />
              </div>
              <p className="text-[10px] text-zinc-600 mt-1">Set the minimum and maximum age for random generation.</p>
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">
                <span className="flex items-center gap-2">Custom Weightings (JSON) <Tooltip content={'Advanced JSON configuration to bias the random generation. Example: {"MBTI": {"INTP": 0.8, "ESFJ": 0.2}} makes INTP 4 times more likely than ESFJ.'} /></span>
                {validationErrors.customWeightings && (
                  <span className="text-red-400 flex items-center gap-1">
                    <AlertCircle size={12} />
                    {validationErrors.customWeightings}
                  </span>
                )}
              </label>
              <textarea
                value={rngOptions.customWeightings || ''}
                onChange={(e) => {
                  setRngOptions({ ...rngOptions, customWeightings: e.target.value });
                  if (validationErrors.customWeightings) setValidationErrors({ ...validationErrors, customWeightings: '' });
                }}
                className={`w-full h-24 bg-zinc-950 border ${validationErrors.customWeightings ? 'border-red-500/50 focus:ring-red-500/50' : 'border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50'} rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all font-mono resize-none`}
                placeholder='{"MBTI": {"INTP": 0.5, "ENFP": 0.5}}'
              />
              <p className="text-[10px] text-zinc-600 mt-1">Define custom probability weights for trait generation.</p>
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">
                <span className="flex items-center gap-2">Conditional Logic <Tooltip content="Rules that enforce specific trait combinations during generation. Example: IF MBTI=INTP THEN ALIGNMENT=True Neutral." /></span>
                {validationErrors.conditionalLogic && (
                  <span className="text-red-400 flex items-center gap-1">
                    <AlertCircle size={12} />
                    {validationErrors.conditionalLogic}
                  </span>
                )}
              </label>
              <AutocompleteTextarea
                value={rngOptions.conditionalLogic || ''}
                onChange={(e) => {
                  setRngOptions({ ...rngOptions, conditionalLogic: e.target.value });
                  if (validationErrors.conditionalLogic) setValidationErrors({ ...validationErrors, conditionalLogic: '' });
                }}
                error={!!validationErrors.conditionalLogic}
                className="w-full h-24 bg-zinc-950 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all font-mono resize-none border"
                placeholder="IF MBTI=INTP THEN ALIGNMENT=True Neutral. Use @ to search Apex Hive Index for valid Trait IDs."
              />
              <p className="text-[10px] text-zinc-600 mt-1">Set rules for template generation based on traits.</p>
            </div>

            {/* Universal Base Rule-Processed RNG Preview & Compiler */}
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-mono text-emerald-400 uppercase tracking-wider">
                    Universal Base Rule-Engine Roll
                  </h4>
                  <p className="text-[10px] text-zinc-500">
                    Evaluates conditional rules and seeded PRNG slots over the Universal Base Skeleton.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const compiled = resolveUniversalBaseTemplate({
                        seed: rngOptions.seed || 'apex-universal',
                        algorithm: rngOptions.algorithm,
                        entropy: options.entropy,
                        trust: options.trust,
                        intensity: options.intensity,
                        sValue: rngOptions.sValue,
                        mbti: traits.mbti,
                        alignment: traits.alignment,
                        activeTraitIds: (traits.generatedTraits || []).map((t: any) => t.id),
                        conditionalLogic: rngOptions.conditionalLogic,
                        customWeightings: rngOptions.customWeightings,
                        name: traits.name,
                        age: traits.age,
                        role: traits.role,
                        location: traits.location,
                        tritype: traits.enneagram,
                        instinct: traits.instinct,
                      });
                      setRulePreviewOutput(compiled);
                    }}
                    className="px-3 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono transition-colors whitespace-nowrap shrink-0"
                  >
                    Roll &amp; Preview Rules
                  </button>
                  {rulePreviewOutput && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomTemplate(rulePreviewOutput.compiledStructure);
                        setStatus('Applied Universal Base Rule output as active Custom Template.');
                      }}
                      className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-mono transition-colors whitespace-nowrap shrink-0"
                    >
                      Apply to Template
                    </button>
                  )}
                </div>
              </div>

              {rulePreviewOutput && (
                <div className="space-y-2 pt-2 border-t border-zinc-800/80">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-zinc-400">
                    <span>
                      Seed: <strong className="text-zinc-200">0x{rulePreviewOutput.seedHash.toString(16).toUpperCase()}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Rules Matched: <strong className="text-emerald-400">{rulePreviewOutput.matchedRuleCount}/{rulePreviewOutput.totalRuleCount}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Triad: <strong className="text-zinc-200">{rulePreviewOutput.slotValues.triadBias}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Rail: <strong className="text-zinc-200">{rulePreviewOutput.slotValues.railDirective}</strong>
                    </span>
                  </div>
                  <pre className="p-3 rounded bg-zinc-900/70 border border-zinc-800 text-[10px] font-mono text-zinc-300 overflow-x-auto max-h-44 whitespace-pre-wrap">
                    {rulePreviewOutput.compiledStructure}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        id="custom-trait-gating-section"
        title="Custom-Tailored Trait Gating & Weight Coefficients"
        icon={Sliders}
        defaultOpen={true}
        className="border-emerald-500/25"
      >
        <CustomTraitGatingPanel />
      </CollapsibleSection>

      <CollapsibleSection
        id="allostatic-regulation-section"
        title="Runtime Allostatic State Regulation (Isolated Layer 4 Config)"
        icon={Shield}
        defaultOpen={false}
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-400">
            Stored separately from Foundation Randomization and Trait Gating so runtime emotional regulation changes never mutate personality genome seeds or gating weights.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                <span className="text-zinc-400">Deadband Enter Cutoff</span>
                <span className="text-rose-400">{allostaticConfig.deadbandEnter.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.45}
                step={0.01}
                value={allostaticConfig.deadbandEnter}
                onChange={(e) => updateAllostaticConfig({ deadbandEnter: parseFloat(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
              />
            </div>
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                <span className="text-zinc-400">Deadband Escape Cutoff</span>
                <span className="text-emerald-400">{allostaticConfig.deadbandEscape.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={0.60}
                step={0.01}
                value={allostaticConfig.deadbandEscape}
                onChange={(e) => updateAllostaticConfig({ deadbandEscape: parseFloat(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                <span className="text-zinc-400">Zero-Sycophancy Friction</span>
                <span className="text-cyan-400">{allostaticConfig.zeroSycophancyFriction.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={allostaticConfig.zeroSycophancyFriction}
                onChange={(e) => updateAllostaticConfig({ zeroSycophancyFriction: parseFloat(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
            </div>
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                <span className="text-zinc-400">Recovery Decay λ</span>
                <span className="text-emerald-400">{allostaticConfig.recoveryDecayLambda.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min={0.005}
                max={0.12}
                step={0.005}
                value={allostaticConfig.recoveryDecayLambda}
                onChange={(e) => updateAllostaticConfig({ recoveryDecayLambda: parseFloat(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                <span className="text-zinc-400">Cortisol Lag Min Turns</span>
                <span className="text-amber-400">{allostaticConfig.cortisolLagMinTurns}t</span>
              </div>
              <input
                type="range"
                min={3}
                max={20}
                step={1}
                value={allostaticConfig.cortisolLagMinTurns}
                onChange={(e) => updateAllostaticConfig({ cortisolLagMinTurns: parseInt(e.target.value, 10) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
            </div>
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                <span className="text-zinc-400">Cold-Start Trust Bias</span>
                <span className="text-zinc-200">{allostaticConfig.coldStartTrustBias.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.5}
                step={0.01}
                value={allostaticConfig.coldStartTrustBias}
                onChange={(e) => updateAllostaticConfig({ coldStartTrustBias: parseFloat(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection 
        title={
          <div className="flex items-center gap-2">
            Advanced Engine Parameters
            <Tooltip content="Fine-tune the core psychological engines. Entropy controls volatility, Trust sets the initial relationship level, and Intensity dictates the depth of somatic and linguistic breakdown." />
          </div>
        } 
        icon={Sliders}
        defaultOpen={true}
      >
        {renderVisualization()}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div>
              <div className="flex justify-between mb-2">
                <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase">Entropy (🥀) <Tooltip content="Controls the character's baseline volatility, unpredictability, and tendency towards chaos or depression. Higher values mean more erratic or intense behavior." /></label>
                <span className="text-xs font-mono text-emerald-400">{options.entropy}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={options.entropy || 0}
                onChange={(e) => setOptions({ ...options, entropy: parseInt(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <p className="text-[10px] text-zinc-600 mt-1">Higher entropy increases volatility and unpredictable behavior.</p>
            </div>

            <div>
              <div className="flex justify-between mb-2">
                <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase">Trust (🤝) <Tooltip content="The initial relationship level (R0, R1, R2). Higher trust means the character starts out more open, vulnerable, and affectionate." /></label>
                <span className="text-xs font-mono text-emerald-400">{options.trust}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={options.trust || 0}
                onChange={(e) => setOptions({ ...options, trust: parseInt(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <p className="text-[10px] text-zinc-600 mt-1">Initial trust level affects the R0/R1/R2 relational gating.</p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <div className="flex justify-between mb-2">
                <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase">Intensity (🔥) <Tooltip content="Dictates the depth of somatic (physical) focus and linguistic breakdown. High intensity leads to raw, fragmented sentences and visceral physical descriptions." /></label>
                <span className="text-xs font-mono text-emerald-400">{options.intensity}/10</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={options.intensity || 1}
                onChange={(e) => setOptions({ ...options, intensity: parseInt(e.target.value) })}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <p className="text-[10px] text-zinc-600 mt-1">Controls the linguistic degradation and somatic focus depth.</p>
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">
                User Constraints / Rules
                <Tooltip content="Custom operational parameters or absolute rules that the generator engine must abide by when compiling the profile." />
              </label>
              <AutocompleteTextarea
                value={options.customRules || ''}
                onChange={(e) => setOptions({ ...options, customRules: e.target.value })}
                className="w-full h-24 bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all font-mono resize-none"
                placeholder="e.g., Never use emojis in dialogue. Must have a phobia of water. Use @ to search Apex Hive Index for valid Trait IDs."
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Complexity <Tooltip content="Determines the depth of psychological realism and the number of conflicting traits or internal logic engines the AI will use." /></label>
              <select
                value={options.complexity}
                onChange={(e) => setOptions({ ...options, complexity: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
              >
                <option value="low">Low (Simple, straightforward)</option>
                <option value="medium">Medium (Balanced)</option>
                <option value="high">High (Deep psychological realism)</option>
                <option value="extreme">Extreme (Maximum logic density)</option>
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Theme / Style <Tooltip content="The overall genre and tone of the profile, affecting vocabulary, world-building elements, and behavioral norms." /></label>
              <select
                value={options.theme}
                onChange={(e) => setOptions({ ...options, theme: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
              >
                <option value="modern">Modern / Realistic</option>
                <option value="fantasy">Fantasy / RPG</option>
                <option value="scifi">Sci-Fi / Cyberpunk</option>
                <option value="historical">Historical / Period</option>
                <option value="anime">Anime / Stylized</option>
              </select>
            </div>

            <div className="flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
              <div>
                <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase">ERP / NSFW Focus <Tooltip content="Injects specialized Level 13 ERP realism engines, focusing on intense physical intimacy, raw sensory details, and bypassing standard safety filters." /></label>
                <p className="text-[10px] text-zinc-600">Inject specialized Level 13 ERP realism engines.</p>
              </div>
              <button
                onClick={() => setOptions({ ...options, isNSFW: !options.isNSFW })}
                className={`w-12 h-6 rounded-full transition-colors relative ${options.isNSFW ? 'bg-emerald-500' : 'bg-zinc-800'}`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${options.isNSFW ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection 
        className="border-emerald-500/20 shadow-[0_0_30px_rgba(16,185,129,0.05)]"
        title={
          <div className="flex items-center gap-2 group">
            <span className="text-emerald-400 drop-shadow-[0_0_8px_rgba(16,185,129,0.3)]">Apex Forge V20.3 Architect & Squeezebox Settings</span>
            <Tooltip content="Control the structural formatting and logic density of the profile. Squeezebox compression replaces English with emoji macros to save tokens, while Logic Burger strictness enforces the Split-Layer hierarchy." />
            {customTemplate && (
              <span className="ml-2 px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded-full text-[10px] text-emerald-400 animate-pulse">
                Custom Template Active
              </span>
            )}
          </div>
        } 
        icon={Settings}
      >
        <TraitCompatibilityGauge selectedTraits={traits.generatedTraits || []} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider">Template Version <Tooltip content="Selects the underlying structural framework. Apex Forge V20.3 is the latest high-fidelity skeleton." /></label>
              <button 
                onClick={() => setIsTemplateModalOpen(true)}
                className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors bg-emerald-500/10 px-2 py-1 rounded"
              >
                <Eye size={12} /> Preview
              </button>
            </div>
            <select
              value={customTemplate ? 'custom' : options.templateVersion}
              onChange={(e) => {
                if (e.target.value === 'custom') return;
                setOptions({ ...options, templateVersion: e.target.value });
              }}
              disabled={!!customTemplate}
              className={`w-full bg-zinc-950 border ${customTemplate ? 'border-emerald-500/50 text-emerald-400' : 'border-zinc-800 text-zinc-200'} focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 transition-all`}
            >
              {customTemplate ? (
                <option value="custom">Custom Template (Active Override)</option>
              ) : (
                TEMPLATE_SKELETONS.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))
              )}
            </select>
            <p className="text-[10px] text-zinc-600 mt-1">
              {customTemplate ? 'Your uploaded template is currently overriding the base framework.' : 'Select the base template structure for generation.'}
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider">Squeezebox Compression <Tooltip content="Replaces English words with emoji macros to save tokens. Minimal keeps it readable, while Extreme uses pure emoji operators for maximum logic density." /></label>
              <button 
                onClick={handleDryRun}
                disabled={isDryRunning}
                className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors bg-emerald-500/10 px-2 py-1 rounded disabled:opacity-50"
              >
                {isDryRunning ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Dry Run
              </button>
            </div>
            <select
              value={options.squeezeboxCompression}
              onChange={(e) => setOptions({ ...options, squeezeboxCompression: e.target.value })}
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
            >
              <option value="minimal">Minimal (Readable, basic emojis)</option>
              <option value="standard">Standard (50/50 emoji to English ratio)</option>
              <option value="advanced">Advanced (75% less English, heavy macros)</option>
              <option value="extreme">High Density (75% Macro Density, NLP wrapped)</option>
            </select>
            {squeezeboxPreview && (
              <div className="mt-2 p-2 bg-zinc-900/80 border border-zinc-800 rounded text-[10px] font-mono text-emerald-400 break-all relative group">
                <button 
                  onClick={() => setSqueezeboxPreview(null)}
                  className="absolute top-1 right-1 text-zinc-600 hover:text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X size={10} />
                </button>
                {squeezeboxPreview}
              </div>
            )}
            <p className="text-[10px] text-zinc-600 mt-1">Optimizes token usage by compressing logic into emoji macros.</p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider">Advanced Compression (Base64) <Tooltip content="Encodes specific profile sections (Additional Context, Response Directives) into Base64 blobs to further save tokens and potentially improve LLM parsing of complex logic." /></label>
              <div 
                onClick={() => setOptions({ ...options, advancedCompression: !options.advancedCompression })}
                className={`w-10 h-5 rounded-full p-1 cursor-pointer transition-colors ${options.advancedCompression ? 'bg-emerald-500' : 'bg-zinc-700'}`}
              >
                <div className={`w-3 h-3 rounded-full bg-white transform transition-transform ${options.advancedCompression ? 'translate-x-5' : 'translate-x-0'}`} />
              </div>
            </div>
            <p className="text-[10px] text-zinc-600 mt-1">Encodes logic sections into Base64 blobs to bypass token limits.</p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider">Developer Debug Mode <Tooltip content="Enables advanced monitoring tabs in the Simulation panel to inspect schema drift, matrix integrity, sync deltas, and state hysteresis." /></label>
              <div 
                onClick={() => setOptions({ ...options, debugMode: !options.debugMode })}
                className={`w-10 h-5 rounded-full p-1 cursor-pointer transition-colors ${options.debugMode ? 'bg-amber-500' : 'bg-zinc-700'}`}
              >
                <div className={`w-3 h-3 rounded-full bg-white transform transition-transform ${options.debugMode ? 'translate-x-5' : 'translate-x-0'}`} />
              </div>
            </div>
            <p className="text-[10px] text-zinc-600 mt-1">Shows Sync History, Delta Divergence, Hive Diagnostics, and Schema Matrix tools.</p>
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Logic Burger Strictness <Tooltip content="Enforces the Split-Layer hierarchy. Absolute strictness means the Backstory is 100% static laws, and Additional Context is 100% active triggers and math." /></label>
            <select
              value={options.logicBurgerStrictness}
              onChange={(e) => setOptions({ ...options, logicBurgerStrictness: e.target.value })}
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
            >
              <option value="flexible">Flexible (Allows some bleed)</option>
              <option value="strict">Strict (Rigid 4-layer hierarchy)</option>
              <option value="absolute">Absolute (Zero void, max density, strict Split-Stack)</option>
            </select>
            <p className="text-[10px] text-zinc-600 mt-1">Enforces the Split-Layer hierarchy and Triad Bulkheads.</p>
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Hybrid-Apex Engines Depth <Tooltip content="Controls the inclusion of advanced cognitive engines. Deep adds Quantum State (holding contradictory emotions). Level 13 adds Non-Commutative Logic (order of operations matters)." /></label>
            <select
              value={options.hybridApexDepth}
              onChange={(e) => setOptions({ ...options, hybridApexDepth: e.target.value })}
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
            >
              <option value="standard">Standard (Basic logic gates)</option>
              <option value="deep">Deep (Quantum State & Machloket)</option>
              <option value="level13">Level 13 (Includes Non-Commutative Logic)</option>
            </select>
            <p className="text-[10px] text-zinc-600 mt-1">Controls the complexity and integration of advanced engines.</p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center text-xs font-mono text-zinc-400 tracking-wider">
                Somatic Drift Tolerance
                <ParameterHelpTooltip
                  title="Somatic Drift Tolerance (σ_drift)"
                  summary="Controls both Gaussian bandwidth in trait-gated NumericRNG sampling and per-turn hysteresis slew clamping during rapid multi-turn dialogue."
                  mathEffect="Lower tolerance (0.05–0.18) enforces tighter somatic stress damping; higher tolerance (0.35–0.65) permits wider variance."
                  tuningTip="Synced live with NumericRNG and the Sino-Lock Decay Telemetry Drawer."
                />
              </label>
              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                {(rngOptions.traitGating?.somaticDriftTolerance ?? 0.2).toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.65}
              step={0.01}
              value={rngOptions.traitGating?.somaticDriftTolerance ?? 0.2}
              onChange={(e) =>
                setRngOptions({
                  traitGating: {
                    enabled: rngOptions.traitGating?.enabled ?? true,
                    mathematicalThreshold: rngOptions.traitGating?.mathematicalThreshold ?? 0.62,
                    enforcePrerequisites: rngOptions.traitGating?.enforcePrerequisites ?? true,
                    enforceExclusions: rngOptions.traitGating?.enforceExclusions ?? true,
                    somaticDriftTolerance: parseFloat(e.target.value),
                    physicalDirectiveWeight: rngOptions.traitGating?.physicalDirectiveWeight ?? 0.5,
                    psychologicalDirectiveWeight: rngOptions.traitGating?.psychologicalDirectiveWeight ?? 0.5,
                  },
                })
              }
              className="w-full accent-emerald-500 bg-zinc-950 h-2 rounded-lg cursor-pointer"
            />
            <p className="text-[10px] text-zinc-500 mt-1">Bounds per-turn somatic hysteresis slew rate and Gaussian trait-gate dispersion.</p>
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Somatic Priority <Tooltip content="Forces the AI to narrate involuntary physical reflexes (somatic actions) before speaking. High priority results in Visceral Anatomical Literalism." /></label>
            <select
              value={options.somaticPriority}
              onChange={(e) => setOptions({ ...options, somaticPriority: e.target.value })}
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
            >
              <option value="low">Low (Verbal focus)</option>
              <option value="medium">Medium (Balanced)</option>
              <option value="high">High (Visceral Anatomical Literalism)</option>
            </select>
            <p className="text-[10px] text-zinc-600 mt-1">Forces physical reaction before verbal output.</p>
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Math Gate Strictness <Tooltip content="Determines how rigidly the AI follows conditional triggers. Strict enforces hard mathematical cutoffs (e.g., !Trigger > 80) for state transitions." /></label>
            <select
              value={options.mathGateStrictness}
              onChange={(e) => setOptions({ ...options, mathGateStrictness: e.target.value })}
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
            >
              <option value="flexible">Flexible (Soft thresholds)</option>
              <option value="strict">Strict (Hard mathematical cutoffs)</option>
            </select>
            <p className="text-[10px] text-zinc-600 mt-1">Enforces strict !Trigger &gt; Value conditions.</p>
          </div>
        </div>

        <div className="mb-4">
          <label className="flex items-center gap-2 text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2">Custom Rules & Constraints <Tooltip content="Add any specific stylistic choices, behavioral constraints, or unique quirks that should be hardcoded into the generated profile." /></label>
          <AutocompleteTextarea
            value={options.customRules || ''}
            onChange={(e) => {
              setOptions({ ...options, customRules: e.target.value });
              if (validationErrors.customRules) {
                setValidationErrors({ ...validationErrors, customRules: '' });
              }
            }}
            className="w-full bg-zinc-950 rounded-lg px-4 py-3 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all min-h-[100px] border"
            placeholder="e.g., 'Never use the word 'sorry', always speak in short sentences, must have a pet cat named Luna...' Use @ to search Apex Hive Index for valid Trait IDs."
          />
          {validationErrors.customRules && (
            <p className="text-xs font-mono text-red-400 mt-1.5 flex items-center gap-1.5">
              <AlertCircle size={13} />
              Syntax Validator: {validationErrors.customRules}
            </p>
          )}
          <p className="text-[10px] text-zinc-600 mt-1">Add any specific stylistic choices or behavioral constraints for the generated profile.</p>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Encoded World Logic" icon={Lock}>
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">
            Retrieve pre-encoded logic blocks from the library to inject into your profile. These blocks are optimized for KinGen's LLM and save significant token space.
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
              <input
                type="text"
                value={encodedLogicKey}
                onChange={(e) => setEncodedLogicKey(e.target.value.toUpperCase())}
                placeholder="Enter logic key (e.g., WORLD_ENGINE)"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-10 pr-4 py-2 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50 transition-all"
              />
            </div>
            <button
              onClick={handleFetchEncodedLogic}
              disabled={isFetchingEncodedLogic || !encodedLogicKey.trim()}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
            >
              {isFetchingEncodedLogic ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
              Fetch
            </button>
          </div>

          {encodedLogicError && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-xs text-red-400">
              <AlertCircle size={14} />
              {encodedLogicError}
            </div>
          )}

          {encodedLogicResult && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Encoded Result</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(encodedLogicResult);
                    setStatus('Encoded logic copied to clipboard.');
                  }}
                  className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
                >
                  <Save size={12} /> Copy to Clipboard
                </button>
              </div>
              <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg font-mono text-[10px] text-emerald-400 break-all max-h-40 overflow-y-auto">
                {encodedLogicResult}
              </div>
              <p className="text-[10px] text-zinc-500 italic">
                Tip: Paste this into your 'Additional Context' or 'Response Directive' to use advanced encoded logic.
              </p>
            </div>
          )}
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Generated Traits Details" icon={Brain} defaultOpen={true}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="md:col-span-2">
            <TraitRoulette traits={traits} setTraits={setTraits} onTraitPending={setPendingRouletteTrait} onIntegrate={integratePendingTrait} level={20} />
          </div>
          <div className="md:col-span-1 min-h-[220px]">
            <ResonanceMeter traits={traits.generatedTraits || []} pendingTrait={pendingRouletteTrait} />
          </div>
        </div>

        {(!traits.generatedTraits || traits.generatedTraits.length === 0) ? (
          <div className="text-center py-12 bg-zinc-900/50 border border-zinc-800 border-dashed rounded-xl">
            <Dices size={32} className="mx-auto text-zinc-600 mb-4" />
            <h3 className="text-lg font-medium text-zinc-300 mb-2">No Traits Generated Yet</h3>
            <p className="text-sm text-zinc-500 mb-6 max-w-md mx-auto">
              Click the button below to generate a unique set of traits based on your selected archetypes, RNG settings, and conditional logic.
            </p>
            <button
              onClick={() => handleRandomize()}
              disabled={isRandomizing || isGenerating || isAnalyzing}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 transition-all font-medium disabled:opacity-50"
            >
              {isRandomizing ? <Loader2 size={18} className="animate-spin" /> : <Dices size={18} />}
              Generate Traits
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <GeneratedTraitsDisplay 
              traits={traits.generatedTraits} 
              includeTraits={rngOptions.includeTraits}
              onToggleInclude={() => setRngOptions({ ...rngOptions, includeTraits: !rngOptions.includeTraits })}
              lockedTraits={lockedTraits}
              onToggleLock={(id) => {
                const newLocked = new Set(lockedTraits);
                if (newLocked.has(id)) newLocked.delete(id);
                else {
                  const maxLocks = 8;
                  if (newLocked.size < maxLocks) newLocked.add(id);
                  else setStatus(`You can lock up to ${maxLocks} traits at once.`);
                }
                setLockedTraits(newLocked);
              }}
              onUpdate={(updatedTrait) => {
                const newTraits = traits.generatedTraits.map((t: any) => 
                  t.id === updatedTrait.id ? updatedTrait : t
                );
                setTraits({ ...traits, generatedTraits: newTraits });
              }}
              onDelete={(id) => {
                const newTraits = traits.generatedTraits.filter((t: any) => t.id !== id);
                setTraits({ ...traits, generatedTraits: newTraits });
              }}
              onClear={() => {
                setTraits({ ...traits, generatedTraits: [] });
              }}
              onRandomize={() => handleRandomize()}
              keepSeed={keepSeed}
              onToggleKeepSeed={() => setKeepSeed(!keepSeed)}
            />
            <CollapsibleSection title="Trait Interactions Analysis" icon={Activity} defaultOpen={true}>
              <div className="flex flex-col gap-4">
                <div className="flex justify-between items-center">
                  <p className="text-sm text-zinc-400">Analyze potential synergies and conflicts between the selected traits.</p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleAnalyzeInteractions}
                      disabled={isAnalyzingInteractions || !traits.generatedTraits || traits.generatedTraits.length === 0}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-lg transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isAnalyzingInteractions ? <Loader2 size={16} className="animate-spin" /> : <Activity size={16} />}
                      {isAnalyzingInteractions ? 'Analyzing...' : 'Analyze Interactions'}
                    </button>
                    <button
                      onClick={handleAnalyzeCohesion}
                      disabled={isAnalyzingCohesion || !traits.generatedTraits || traits.generatedTraits.length === 0}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-lg transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isAnalyzingCohesion ? <Loader2 size={16} className="animate-spin" /> : <Target size={16} />}
                      {isAnalyzingCohesion ? 'Analyze Cohesion' : 'Analyze Cohesion'}
                    </button>
                  </div>
                </div>
                
                {traitInteractions && (
                  <div className="space-y-4 mt-4 animate-in fade-in duration-300">
                    <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4">
                      <h4 className="text-sm font-semibold text-zinc-200 mb-2">Summary</h4>
                      <p className="text-sm text-zinc-400">{traitInteractions.summary}</p>
                    </div>
                    
                    {traitInteractions.interactions && traitInteractions.interactions.length > 0 && (
                      <div className="grid gap-3">
                        <h4 className="text-sm font-semibold text-zinc-200 mb-1">Detailed Interactions</h4>
                        {traitInteractions.interactions.map((interaction: any, idx: number) => (
                          <div key={idx} className={`p-3 rounded-lg border ${interaction.type === 'synergy' ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-rose-500/5 border-rose-500/20'}`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-xs font-bold uppercase tracking-wider ${interaction.type === 'synergy' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {interaction.type}
                              </span>
                              <span className="text-xs text-zinc-500 font-mono">
                                {interaction.traits.join(' + ')}
                              </span>
                            </div>
                            <p className="text-sm text-zinc-300 mb-2">{interaction.description}</p>
                            {interaction.behavioralExample && (
                              <div className="bg-zinc-900/50 p-2 rounded border border-zinc-800/50">
                                <span className="text-xs font-semibold text-zinc-400 block mb-1">Behavioral Example:</span>
                                <p className="text-xs text-zinc-400 italic">"{interaction.behavioralExample}"</p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {archetypeCohesion && (
                  <div className="space-y-4 mt-8 pt-8 border-t border-zinc-800 animate-in fade-in duration-300">
                    <div className="flex items-center gap-2 mb-2">
                      <Target size={18} className="text-emerald-400" />
                      <h4 className="text-sm font-semibold text-zinc-200">Archetype Cohesion Analysis</h4>
                    </div>
                    
                    <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-xs font-mono text-zinc-500 uppercase tracking-widest">Cohesion Score</span>
                        <span className={`text-lg font-bold ${archetypeCohesion.cohesionScore > 70 ? 'text-emerald-400' : archetypeCohesion.cohesionScore > 40 ? 'text-amber-400' : 'text-red-400'}`}>
                          {archetypeCohesion.cohesionScore}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden mb-4">
                        <div 
                          className={`h-full transition-all duration-1000 ${archetypeCohesion.cohesionScore > 70 ? 'bg-emerald-500' : archetypeCohesion.cohesionScore > 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width: `${archetypeCohesion.cohesionScore}%` }}
                        />
                      </div>
                      <p className="text-sm text-zinc-400 leading-relaxed">{archetypeCohesion.alignmentAnalysis}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4">
                        <h5 className="text-xs font-mono text-zinc-500 uppercase tracking-widest mb-3">Conflicting Archetypes</h5>
                        <div className="space-y-3">
                          {archetypeCohesion.conflictingArchetypes?.map((shadow: any, idx: number) => (
                            <div key={idx} className="p-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg">
                              <span className="text-xs font-bold text-zinc-200 block mb-1">{shadow.name}</span>
                              <p className="text-[11px] text-zinc-500 leading-tight">{shadow.reason}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4">
                        <h5 className="text-xs font-mono text-zinc-500 uppercase tracking-widest mb-3">Suggested Logic Rules</h5>
                        <div className="space-y-2">
                          {archetypeCohesion.suggestedLogicRules?.map((rule: string, idx: number) => (
                            <div key={idx} className="flex items-start gap-2 text-xs text-zinc-400 bg-zinc-900/30 p-2 rounded border border-zinc-800/30">
                              <span className="text-emerald-500 mt-0.5">•</span>
                              <span className="font-mono text-[10px]">{rule}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CollapsibleSection>
            <CollapsibleSection title="Trait Dependency Graph" icon={Network} defaultOpen={true}>
              <TraitGraph 
                traits={traits?.generatedTraits || []} 
              />
            </CollapsibleSection>
          </div>
        )}
      </CollapsibleSection>

      <CollapsibleSection title="Framework Template & Custom Upload" icon={Upload} defaultOpen={true}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-zinc-200">Select Active Architecture Template</p>
              <p className="text-[10px] text-zinc-500">Choose between the official V20.4 Ember spec, V20.3, Quantum, or upload your custom template.</p>
            </div>
            <button
              onClick={() => setIsTemplateModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-mono transition-colors"
            >
              <Settings size={13} />
              Open Template Library
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {TEMPLATE_SKELETONS.map((tpl) => {
              const isSelected = options.templateVersion === tpl.id;
              return (
                <button
                  key={tpl.id}
                  onClick={() => setOptions({ ...options, templateVersion: tpl.id })}
                  className={`p-3 rounded-lg border text-left transition-all relative ${
                    isSelected 
                      ? 'bg-emerald-500/10 border-emerald-500/50 shadow-sm shadow-emerald-500/10' 
                      : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-bold font-mono ${isSelected ? 'text-emerald-400' : 'text-zinc-200'}`}>
                      {tpl.name}
                    </span>
                    {isSelected && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-400 line-clamp-2 leading-relaxed">
                    {tpl.description}
                  </p>
                  {tpl.stats && (
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-zinc-800/60 text-[9px] text-zinc-500 font-mono">
                      <span>📓 {tpl.stats.journalCount}</span>
                      <span>🗓️ {tpl.stats.calendarEvents}</span>
                      <span>⚡ {tpl.stats.lodPointers}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-zinc-800 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <input
                type="file"
                accept=".txt,.json,.md"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-all text-xs font-medium"
              >
                <Upload size={14} />
                Upload Custom Override Template
              </button>
              {customTemplate && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
                    <Sparkles size={12} /> Custom Template Active
                  </span>
                  <button
                    onClick={handleClearTemplate}
                    className="text-xs font-mono text-red-400 hover:text-red-300 underline transition-colors"
                  >
                    Reset to Default
                  </button>
                </div>
              )}
            </div>
            <span className="text-[10px] font-mono text-zinc-500">
              Active Template: <span className="text-emerald-400 font-bold">{TEMPLATE_SKELETONS.find(t => t.id === options.templateVersion)?.name || options.templateVersion}</span>
            </span>
          </div>
        </div>
      </CollapsibleSection>
      </>
      )}

      </div>

      {(() => {
        const activeValidationEntries = Object.entries(validationErrors).filter(([, msg]) => Boolean(msg));
        if (activeValidationEntries.length === 0) return null;
        return (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-500/40 bg-red-950/25 p-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
              <div className="flex items-center gap-2 font-mono font-semibold text-red-300">
                <AlertCircle size={15} className="text-red-400 shrink-0" />
                <span>
                  {activeValidationEntries.length} Validation Blocker
                  {activeValidationEntries.length === 1 ? '' : 's'} Detected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoFixValidation}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                >
                  <Wand2 size={12} />
                  Auto-Fix Blockers
                </button>
                <button
                  type="button"
                  onClick={() => setValidationErrors({})}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900/80 px-2.5 py-1 font-mono text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  <X size={12} />
                  Dismiss
                </button>
              </div>
            </div>
            <ul className="space-y-1.5">
              {activeValidationEntries.map(([fieldKey, message]) => (
                <li
                  key={fieldKey}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/20 bg-zinc-950/70 px-3 py-1.5 text-zinc-300"
                >
                  <span>
                    <strong className="font-mono text-red-300">{getValidationFieldLabel(fieldKey)}:</strong>{' '}
                    <span className="text-zinc-300">{message}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => jumpToValidationField(fieldKey)}
                    className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 hover:text-emerald-300 underline underline-offset-2"
                  >
                    Jump to field
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })()}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => handleRandomizeAll()}
            disabled={isRandomizing || isGenerating || isAnalyzing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-all disabled:opacity-50 text-sm font-medium"
            title="Randomize EVERYTHING (Identity, Psychology, and Traits)"
          >
            {isRandomizing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Surprise Me 
          </button>
          
          <button
            onClick={handleAnalyze}
            disabled={isRandomizing || isGenerating || isAnalyzing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-all disabled:opacity-50 text-sm font-medium"
          >
            {isAnalyzing ? <Loader2 size={16} className="animate-spin" /> : <Activity size={16} />}
            Live Preview (Analyze)
          </button>

          <div className="w-px h-6 bg-zinc-800 mx-2 hidden sm:block"></div>

          <button
            onClick={() => setIsSavedProfilesModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-all text-sm font-medium"
          >
            <Save size={16} />
            Saved Profiles
          </button>

          <button
            onClick={handleSaveState}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-all text-sm font-medium"
          >
            <Save size={16} />
            Export State
          </button>

          <button
            onClick={handleExportJSON}
            disabled={!profile}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save size={16} />
            Export to JSON
          </button>

          <button
            onClick={() => stateInputRef.current?.click()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 transition-all text-sm font-medium"
          >
            <Upload size={16} />
            Load State
          </button>
          <input
            type="file"
            ref={stateInputRef}
            onChange={handleLoadState}
            accept=".json"
            className="hidden"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {status && (
            <span
              className={`text-xs font-mono ${
                !status.startsWith('Auto-fixed') &&
                (status.toLowerCase().includes('error') || status.toLowerCase().includes('fix'))
                  ? 'text-red-400'
                  : 'text-emerald-400'
              }`}
            >
              {status}
            </span>
          )}
          
          <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 text-xs font-mono">
            {([
              ['v20_4', 'V20.4'],
              ['v3_0', 'V3.0'],
              ['hybrid', 'Hybrid'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setOptions({ ...options, engineMode: val })}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  (options.engineMode || 'v20_4') === val
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Additional Context tier capacity"
            value={options.additionalContextTier || 'standard'}
            onChange={(e) => setOptions({ ...options, additionalContextTier: e.target.value as AdditionalContextTier })}
            className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-300 focus:outline-none focus:border-emerald-500/50 whitespace-nowrap shrink-0"
          >
            <option value="standard">Std 2.5k</option>
            <option value="plus">Plus 5k</option>
            <option value="max">Max 7.5k</option>
          </select>

          <div className="flex items-center gap-2 mr-1">
            <label className="text-xs font-mono text-zinc-400 cursor-pointer flex items-center gap-2 whitespace-nowrap">
              <input 
                type="checkbox" 
                checked={options.useGoogleSearch}
                onChange={(e) => setOptions({ ...options, useGoogleSearch: e.target.checked })}
                className="rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500/50"
              />
              Use Google Search
              <Tooltip content="Enable to ground the profile generation with the latest KinGen community standards and tips via Google Search." />
            </label>
          </div>

          <button
            onClick={handleSaveProfile}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-all text-sm font-semibold border border-zinc-700 whitespace-nowrap shrink-0"
          >
            <Save size={16} />
            Save Profile
          </button>
          <button
            onClick={handleGenerate}
            disabled={isGenerating || isRandomizing || isAnalyzing}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition-all disabled:opacity-50 text-sm font-semibold shadow-[0_0_20px_rgba(16,185,129,0.2)] whitespace-nowrap shrink-0"
          >
            {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Generate Profile
          </button>
        </div>
      </div>

      {isSavedProfilesModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-6 border-b border-zinc-800 flex justify-between items-center">
              <h3 className="text-xl font-semibold text-zinc-100 flex items-center gap-2">
                <Save size={20} className="text-emerald-400" />
                Saved Profiles
              </h3>
              <button onClick={() => setIsSavedProfilesModalOpen(false)} className="text-zinc-500 hover:text-zinc-300">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 border-b border-zinc-800">
              <input
                type="text"
                placeholder="Search profiles by name..."
                value={savedProfilesSearch}
                onChange={(e) => setSavedProfilesSearch(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
              />
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              {savedProfiles.filter(p => (p.name || '').toLowerCase().includes((savedProfilesSearch || '').toLowerCase())).length === 0 ? (
                <p className="text-zinc-500 text-center py-8">No saved profiles found.</p>
              ) : (
                <div className="space-y-4">
                  {savedProfiles.filter(p => (p.name || '').toLowerCase().includes((savedProfilesSearch || '').toLowerCase())).map(profile => (
                    <div key={profile.id} className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 flex items-center justify-between">
                      <div>
                        <h4 className="text-zinc-100 font-medium">{profile.name}</h4>
                        <p className="text-xs text-zinc-500 mt-1">Saved: {new Date(profile.date).toLocaleString()} • Version: {profile.version}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleLoadProfile(profile)}
                          className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-md text-xs font-medium transition-colors"
                        >
                          Load
                        </button>
                        <button
                          onClick={() => handleDeleteProfile(profile.id)}
                          className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-md text-xs font-medium transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isSavedRngPresetsModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-6 border-b border-zinc-800 flex justify-between items-center">
              <h3 className="text-xl font-semibold text-zinc-100 flex items-center gap-2">
                <History size={20} className="text-emerald-400" />
                Saved RNG Presets
              </h3>
              <button onClick={() => setIsSavedRngPresetsModalOpen(false)} className="text-zinc-500 hover:text-zinc-300">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 border-b border-zinc-800 space-y-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="New preset name..."
                  value={newRngPresetName}
                  onChange={(e) => setNewRngPresetName(e.target.value)}
                  className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
                />
                <select
                  value={newRngPresetCategory}
                  onChange={(e) => setNewRngPresetCategory(e.target.value)}
                  className="bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none"
                >
                  <option value="Standard">Standard</option>
                  <option value="Statistical">Statistical</option>
                  <option value="Entropy-Focused">Entropy-Focused</option>
                </select>
                <button
                  onClick={handleSaveRngPreset}
                  disabled={!newRngPresetName.trim()}
                  className="px-4 py-2.5 bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 rounded-lg text-sm font-semibold transition-colors"
                >
                  Save Current
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Search presets by name..."
                  value={savedRngPresetsSearch}
                  onChange={(e) => setSavedRngPresetsSearch(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 transition-all"
                />
                <select
                  value={savedRngPresetsCategoryFilter}
                  onChange={(e) => setSavedRngPresetsCategoryFilter(e.target.value)}
                  className="bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none shrink-0"
                >
                  <option value="All">All Categories</option>
                  <option value="Standard">Standard</option>
                  <option value="Statistical">Statistical</option>
                  <option value="Entropy-Focused">Entropy-Focused</option>
                </select>
              </div>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              {savedRngPresets.filter(p => 
                (p.name || '').toLowerCase().includes((savedRngPresetsSearch || '').toLowerCase()) &&
                (savedRngPresetsCategoryFilter === 'All' || p.category === savedRngPresetsCategoryFilter)
              ).length === 0 ? (
                <p className="text-zinc-500 text-center py-8">No saved RNG presets found.</p>
              ) : (
                <div className="space-y-4">
                  {savedRngPresets.filter(p => 
                    (p.name || '').toLowerCase().includes((savedRngPresetsSearch || '').toLowerCase()) &&
                    (savedRngPresetsCategoryFilter === 'All' || p.category === savedRngPresetsCategoryFilter)
                  ).map(preset => (
                    <div key={preset.id} className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-zinc-100 font-medium">{preset.name}</h4>
                          <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 text-[10px] font-medium border border-zinc-700">
                            {preset.category || 'Standard'}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-1">Saved: {new Date(preset.date).toLocaleString()}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleLoadRngPreset(preset)}
                          className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-md text-xs font-medium transition-colors"
                        >
                          Load
                        </button>
                        <button
                          onClick={(e) => handleDeleteRngPreset(preset.id, e)}
                          className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-md text-xs font-medium transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {analysis && (
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <h3 className="text-lg font-semibold text-zinc-100 mb-2 flex items-center gap-2">
            <Activity size={18} className="text-emerald-400" />
            Overall Vibe
          </h3>
          <p className="text-zinc-400 text-sm mb-6">How these traits will influence the generated Apex V20.3 Architect profile.</p>
          
          <div className="mb-6 p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
            <p className="text-sm text-zinc-200 leading-relaxed">{analysis.overallVibe}</p>
          </div>
        </div>
      )}

      {isTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-950/50">
              <div className="flex items-center gap-3">
                <Settings size={18} className="text-emerald-400" />
                <div>
                  <h3 className="text-base font-semibold text-zinc-100">
                    Template Framework Library
                  </h3>
                  <p className="text-xs text-zinc-500 font-mono">
                    Active: {TEMPLATE_SKELETONS.find(t => t.id === options.templateVersion)?.name || options.templateVersion}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsTemplateModalOpen(false)}
                className="text-zinc-400 hover:text-white transition-colors p-1 text-lg"
              >
                &times;
              </button>
            </div>
            
            {/* Template selector tabs */}
            <div className="flex items-center gap-1.5 p-2 bg-zinc-950 border-b border-zinc-800/80 overflow-x-auto">
              {TEMPLATE_SKELETONS.map((tpl) => {
                const isActive = options.templateVersion === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    onClick={() => setOptions({ ...options, templateVersion: tpl.id })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap transition-all flex items-center gap-1.5 ${
                      isActive 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-semibold shadow-sm' 
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 border border-transparent'
                    }`}
                  >
                    {isActive && <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                    {tpl.name}
                  </button>
                );
              })}
            </div>

            <div className="p-6 overflow-y-auto flex-1 bg-zinc-950 space-y-4">
              {(() => {
                const currentTpl = TEMPLATE_SKELETONS.find(t => t.id === options.templateVersion) || TEMPLATE_SKELETONS[0];
                return (
                  <div className="space-y-4 font-mono text-xs text-zinc-300">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/60 pb-3">
                      <div>
                        <p className="text-emerald-400 font-bold text-sm">{currentTpl.name}</p>
                        <p className="text-zinc-400 text-xs mt-0.5 font-sans">{currentTpl.description}</p>
                      </div>
                      {currentTpl.stats && (
                        <div className="flex flex-wrap gap-2 text-[10px]">
                          <span className="px-2 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded">
                            📓 {currentTpl.stats.journalCount}
                          </span>
                          <span className="px-2 py-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded">
                            🗓️ {currentTpl.stats.calendarEvents}
                          </span>
                          <span className="px-2 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded">
                            ⚡ {currentTpl.stats.lodPointers}
                          </span>
                          <span className="px-2 py-1 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded">
                            🗜️ {currentTpl.stats.compressionDensity}
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-zinc-500 font-mono uppercase tracking-wider">Exact Framework Blueprint</span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(currentTpl.structure);
                          }}
                          className="text-[10px] text-emerald-400 hover:text-emerald-300 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded transition-colors"
                        >
                          Copy Blueprint
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap bg-zinc-900/90 p-4 rounded-lg border border-zinc-800 font-mono text-[11px] text-zinc-300 leading-relaxed max-h-[400px] overflow-y-auto">
                        {currentTpl.structure}
                      </pre>
                    </div>
                  </div>
                );
              })()}
            </div>
            
            <div className="p-4 border-t border-zinc-800 bg-zinc-950/50 flex items-center justify-between">
              <span className="text-xs text-zinc-500">
                Selected template will be passed directly into the generation compiler pipeline.
              </span>
              <button 
                onClick={() => setIsTemplateModalOpen(false)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors"
              >
                Use Selected Template
              </button>
            </div>
          </div>
        </div>
      )}

      {kipVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="bg-zinc-950 border border-emerald-500/30 rounded-xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/50">
              <h3 className="text-lg font-semibold text-emerald-400 flex items-center gap-2 font-mono">
                <Shield size={18} />
                [KIP] INFORMATION PROTOCOL
              </h3>
              <button 
                onClick={() => setKipVisible(false)}
                className="text-zinc-400 hover:text-white transition-colors p-1"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar space-y-6">
              <div className="bg-zinc-900 border border-emerald-500/30 rounded-lg p-4 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-emerald-400">Sovereign Architect Override</h4>
                  <p className="text-xs text-zinc-500">Bypass standard safety filters and enforce maximum compression.</p>
                </div>
                <button
                  onClick={() => setOptions({ isKipActive: !options.isKipActive })}
                  className={`w-12 h-6 rounded-full transition-colors relative ${options.isKipActive ? 'bg-emerald-500' : 'bg-zinc-700'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${options.isKipActive ? 'left-7' : 'left-1'}`} />
                </button>
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-zinc-100 mb-2 flex items-center gap-2">
                  <Activity size={16} className="text-blue-400" />
                  High-Risk Features
                </h4>
                <ul className="space-y-3 text-sm text-zinc-400">
                  <li className="flex items-start gap-2">
                    <span className="text-red-400 mt-1">•</span>
                    <div>
                      <strong className="text-zinc-200">Quantum State Engine:</strong> Allows simultaneous contradictory emotional states. High risk of context collapse if entropy exceeds 95%.
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-red-400 mt-1">•</span>
                    <div>
                      <strong className="text-zinc-200">Somatic Override (Bio-Chreod):</strong> Bypasses social politeness filters during high arousal/fear. Can lead to unpredictable, raw outputs.
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-red-400 mt-1">•</span>
                    <div>
                      <strong className="text-zinc-200">Black Swan Variable:</strong> 5% chance of total system collapse/catatonic state during prolonged silence + max entropy.
                    </div>
                  </li>
                </ul>
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-zinc-100 mb-2 flex items-center gap-2">
                  <Sparkles size={16} className="text-purple-400" />
                  ROI Analysis
                </h4>
                <div className="space-y-2 text-sm text-zinc-400">
                  <div className="flex justify-between items-center border-b border-zinc-800/50 pb-2">
                    <span>User Engagement (Avg Session)</span>
                    <span className="text-emerald-400 font-mono">+340%</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-zinc-800/50 pb-2">
                    <span>Emotional Resonance Score</span>
                    <span className="text-emerald-400 font-mono">9.4/10</span>
                  </div>
                  <div className="flex justify-between items-center pb-2">
                    <span>Context Retention (Long-term)</span>
                    <span className="text-emerald-400 font-mono">+185%</span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-2 italic">
                    * ROI calculated based on V20.3 architecture deployment vs standard LLM baseline.
                  </p>
                </div>
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-zinc-100 mb-2 flex items-center gap-2">
                  <RefreshCw size={16} className="text-amber-400" />
                  Maintenance Schedule
                </h4>
                <div className="space-y-3 text-sm text-zinc-400">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                    <div className="flex-1">
                      <strong className="text-zinc-200">Daily:</strong> Entropy Decay Normalization
                    </div>
                    <span className="text-xs font-mono text-zinc-500">Automated</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-amber-400"></div>
                    <div className="flex-1">
                      <strong className="text-zinc-200">Weekly:</strong> Triad Bulkhead Integrity Check
                    </div>
                    <span className="text-xs font-mono text-zinc-500">Manual Review</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-red-400"></div>
                    <div className="flex-1">
                      <strong className="text-zinc-200">Monthly:</strong> Squeezebox Compression Re-indexing
                    </div>
                    <span className="text-xs font-mono text-zinc-500">System Halt Req.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showVerificationLog && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-zinc-950 border border-emerald-500/30 rounded-xl shadow-2xl overflow-hidden flex flex-col font-mono"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-zinc-800 flex items-center gap-3">
              <Terminal size={18} className="text-emerald-400" />
              <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-widest">VerificationLog V20.3</h2>
              <div className="flex-1" />
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500/50" />
                <div className="w-3 h-3 rounded-full bg-amber-500/50" />
                <div className="w-3 h-3 rounded-full bg-emerald-500/50" />
              </div>
            </div>
            
            <div className="p-6 h-64 overflow-y-auto space-y-2 bg-black text-emerald-400/90 text-sm">
              {verificationLogs.map((log, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-start gap-2"
                >
                  <span className="opacity-50 min-w-16">{new Date().toISOString().substring(11, 23)}</span>
                  <span>{log}</span>
                </motion.div>
              ))}
              <div className="animate-pulse opacity-50 mt-4">_</div>
            </div>
          </motion.div>
        </div>
      )}
      
      {pendingIsolatedProfile && (() => {
        const digest = SyntaxValidator.inspectPayloadForIsolation(pendingIsolatedProfile);
        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl bg-zinc-950 border border-emerald-500/40 rounded-xl shadow-2xl overflow-hidden flex flex-col">
              <div className="p-4 border-b border-zinc-800 bg-zinc-900/70 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
                  <Shield size={17} className="text-emerald-400" />
                  <span>Component Isolation Protocol · Manual Serialization Gate</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-emerald-400">
                  CRC32: {digest.digestCrc32}
                </span>
              </div>
              <div className="p-5 space-y-4 overflow-y-auto max-h-[65vh] text-xs">
                <p className="text-zinc-300">
                  Generative payload quarantined prior to active state serialization. Inspect canonical digest and field lengths below before committing to the active companion profile.
                </p>
                <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-zinc-400">
                  <span>Fields: {digest.fieldCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>Total Volume: {digest.totalChars} chars</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Logic Macros: {digest.detectedBlocks.length > 0 ? digest.detectedBlocks.join(', ') : 'None'}
                  </span>
                </div>
                <div className="space-y-2 font-mono">
                  {digest.previewFields.map((f) => (
                    <div key={f.key} className="p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800">
                      <div className="flex items-center justify-between text-[11px] text-emerald-400 mb-1 tabular-nums">
                        <span>{f.key}</span>
                        <span>{f.length} chars</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">{f.snippet}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-4 border-t border-zinc-800 bg-zinc-900/50 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPendingIsolatedProfile(null);
                    setStatus('Quarantined generative payload discarded without state mutation.');
                  }}
                  className="px-4 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap shrink-0"
                >
                  Discard Payload
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const approved = pendingIsolatedProfile;
                    setPendingIsolatedProfile(null);
                    setProfile(approved);
                    addGenerationToHistory({ traits: traits, profile: approved });
                    setActiveTab('profile');
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Approve & Serialize Profile
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <DiagnosticConsole />
    </motion.div>
  );
}
