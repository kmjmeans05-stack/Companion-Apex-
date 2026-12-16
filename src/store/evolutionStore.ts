import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type GeneCategory = 'Psychological' | 'Physical' | 'Directive' | 'Memory' | 'Quirk' | 'Flaw' | 'Skill' | 'Background';

export interface TraitGene {
  id: string; // Pointer to static dictionary or taxonomy node
  category: GeneCategory; // e.g. "Psychological", "Physical", "Quirk"
  baseAdvantage: number; // The initial s value (selective advantage)
  accumulatedDrift: number; // Additive drift over time
  phenotype: any; // The actual readable value or pointer
  isDominant: boolean; // True if rarity is Legendary or coreLogicImpact is true
  dependencies?: string[];
  exclusions?: string[];
}

export interface BiologicalEvolutionState {
  // 1. Active Expressed State Layer (Hyper-optimized for LLM payload)
  activeMatrix: TraitGene[];
  
  // 2. The Additive Engine Layer (The Recessive Storage Buffer)
  recessiveBuffer: TraitGene[];
  
  // System Constants for Evolutionary Math
  varianceNoise: number; // ρ² factor (RNG Chaos)
  generation: number;

  // Vox Day Channel Variables
  tDiv: number;       // Total divergence time limits
  divergence: number; // Target coordinate changes
  gLen: number;       // Total token length capacity
  genFraction: number; // Time per state generation cycle
  
  _schemaVersion: number;

  // Actions
  injectAdditiveVariation: (gene: TraitGene, selectiveAdvantage: number) => void;
  expressLatentTraits: () => void;
  executeSelectedTurnover: () => void;
  setVarianceNoise: (noise: number) => void;
  seedFromCompanionTraits: (traitsPayload: any, physicalWeight?: number, psychologicalWeight?: number) => number;
  runCentrifugeCycle: (fixationThreshold?: number, driftTolerance?: number) => { promoted: number; pruned: number; activeCount: number; bufferCount: number };
  clearEvolutionMatrix: () => void;
}

const MASTER_SCHEMA_VERSION = 1;

export const mapTraitToGene = (trait: any, advantageOverride?: number): TraitGene => {
  // Map standard string categories to the strict GeneCategory schema
  const catMap: Record<string, GeneCategory> = {
    'Personality': 'Psychological',
    'Motivation': 'Directive',
    'Fear': 'Directive',
    'Quirk': 'Quirk',
    'Flaw': 'Flaw',
    'Skill': 'Skill',
    'Background': 'Background'
  };

  const category = catMap[trait.category] || 'Psychological';

  // Extract base mathematical advantage based on rarity and predefined weights
  const baseAdvantage = advantageOverride ?? (
    trait.rarity === 'Legendary' ? 0.95 : 
    trait.rarity === 'Epic' ? 0.75 :
    trait.rarity === 'Rare' ? 0.50 : 0.25
  );

  return {
    id: trait.id,
    category: category,
    baseAdvantage: baseAdvantage * (trait.baseWeight ? (trait.baseWeight / 100) : 1.0),
    accumulatedDrift: 0,
    phenotype: trait.name,
    isDominant: trait.rarity === 'Legendary' || trait.coreLogicImpact === true,
    dependencies: trait.prerequisites || [],
    exclusions: trait.mutuallyExclusive || []
  };
};

export const useEvolutionStore = create<BiologicalEvolutionState>()(
  persist(
    (set, get) => ({
      activeMatrix: [],
      recessiveBuffer: [],
      
      varianceNoise: 1.41,
      generation: 0,
      
      tDiv: 10000,
      divergence: 0,
      gLen: 400000,
      genFraction: 25,
      
      _schemaVersion: MASTER_SCHEMA_VERSION,

      setVarianceNoise: (noise: number) =>
        set({
          varianceNoise: Number.isFinite(noise)
            ? Math.max(0.05, Math.min(5.0, noise))
            : 1.41,
        }),

      injectAdditiveVariation: (gene: TraitGene, selectiveAdvantage: number) => set((state) => {
        const currentGen = state.generation + 1;
        
        // Haldane's Fixation Probability under current variance noise
        // π(s) ~ 2s / ρ²
        const haldaneProb = (2 * selectiveAdvantage) / Math.pow(state.varianceNoise, 2);

        if (haldaneProb < 0.05) {
          // Trait is too weak to fixate immediately. Send to the Recessive Buffer.
          const bufferedVariation = {
            ...gene,
            baseAdvantage: selectiveAdvantage,
            accumulatedDrift: 0 // Starts at zero drift
          };

          // Additive step: push to recessive buffer
          const updatedBuffer = [...state.recessiveBuffer, bufferedVariation];

          // Mutate existing buffer states additively to simulate biological drift
          const driftedBuffer = updatedBuffer.map(item => ({
            ...item,
            // Additive drift allows weak states to slowly gain or lose strength based on noise
            accumulatedDrift: item.accumulatedDrift + ((Math.random() - 0.48) * (state.varianceNoise * 0.1))
          })).filter(item => item.accumulatedDrift > -0.5); // Prune traits that biologically degrade too far

          return { 
            recessiveBuffer: driftedBuffer,
            generation: currentGen,
            divergence: state.divergence + 1
          };
        }

        // If trait is mathematically strong enough, force fixation into Active Matrix
        const updatedActive = [...state.activeMatrix.filter(t => t.category !== gene.category), gene];
        return { 
          activeMatrix: updatedActive, 
          generation: currentGen,
          divergence: state.divergence + 1
        };
      }),

      expressLatentTraits: () => set((state) => {
        // Find variations that have additively accumulated enough strength to break through the threshold
        const breakthroughTraits = state.recessiveBuffer.filter(item => item.accumulatedDrift > 0.75);

        if (breakthroughTraits.length > 0) {
          // Sort by highest drift and take the dominant recessive trait
          breakthroughTraits.sort((a, b) => b.accumulatedDrift - a.accumulatedDrift);
          const traitToExpress = breakthroughTraits[0];
          
          // Splice the strongest breakthrough trait back into the active system execution, replacing its category
          const newActive = [...state.activeMatrix.filter(t => t.category !== traitToExpress.category), traitToExpress];
          const cleanBuffer = state.recessiveBuffer.filter(item => item.id !== traitToExpress.id);

          return {
            activeMatrix: newActive,
            recessiveBuffer: cleanBuffer
          };
        }
        return {};
      }),

      executeSelectedTurnover: () => set((state) => {
        // Compute Vox Day's Maximum Capacity Ceiling
        // Fmax = (tDiv * d) / (gLen * Gf)
        const fMax = (state.tDiv * state.divergence) / (state.gLen * state.genFraction);
        
        // Evaluate the structural switch condition (State bloat prevention)
        if (fMax > 1.0 || state.recessiveBuffer.length > 50) {
          // "Extinction Event": If channel is saturated, force a turnover of the matrix coordinates
          // We scale degradation against the weakest traits
          const prunedBuffer = state.recessiveBuffer
            .map(val => ({ ...val, accumulatedDrift: val.accumulatedDrift * (1.0 - (fMax / state.tDiv)) }))
            .filter(val => val.accumulatedDrift > 0.1); // Harsh cutoff

          return { 
            recessiveBuffer: prunedBuffer,
            divergence: Math.max(1, state.divergence - 10) // Vent the pressure
          };
        }
        return {};
      }),

      seedFromCompanionTraits: (traitsPayload: any, physicalWeight = 0.5, psychologicalWeight = 0.5) => {
        const generatedList: any[] = Array.isArray(traitsPayload?.generatedTraits)
          ? traitsPayload.generatedTraits
          : Array.isArray(traitsPayload)
          ? traitsPayload
          : [];

        const synthesizedNodes: TraitGene[] = [];

        generatedList.forEach((traitItem, idx) => {
          const baseGene = mapTraitToGene({
            id: traitItem.id || `trait_${idx}_${String(traitItem.name || 'node').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
            name: traitItem.name || String(traitItem),
            category: traitItem.category || 'Personality',
            rarity: traitItem.rarity || 'Common',
            baseWeight: traitItem.baseWeight || 85,
            coreLogicImpact: Boolean(traitItem.coreLogicImpact),
            prerequisites: traitItem.prerequisites || [],
            mutuallyExclusive: traitItem.mutuallyExclusive || [],
          });
          const isPhysical = baseGene.category === 'Quirk' || baseGene.category === 'Skill' || baseGene.category === 'Physical';
          const weightBias = isPhysical ? 0.75 + physicalWeight * 0.5 : 0.75 + psychologicalWeight * 0.5;
          synthesizedNodes.push({
            ...baseGene,
            baseAdvantage: Number(Math.min(0.99, baseGene.baseAdvantage * weightBias).toFixed(3)),
          });
        });

        // Also extract archetype/motivation/fear/quirks string fields if generatedTraits is empty or sparse
        if (traitsPayload && typeof traitsPayload === 'object' && !Array.isArray(traitsPayload)) {
          const fallbackFields: Array<{ key: string; cat: GeneCategory; adv: number }> = [
            { key: 'archetype1', cat: 'Psychological', adv: 0.82 },
            { key: 'archetype2', cat: 'Psychological', adv: 0.58 },
            { key: 'motivation', cat: 'Directive', adv: 0.76 },
            { key: 'fear', cat: 'Flaw', adv: 0.44 },
            { key: 'quirks', cat: 'Quirk', adv: 0.48 },
          ];
          fallbackFields.forEach(({ key, cat, adv }) => {
            const val = traitsPayload[key];
            if (typeof val === 'string' && val.trim().length > 0) {
              const id = `core_${key}`;
              if (!synthesizedNodes.some((g) => g.id === id)) {
                const isPhys = cat === 'Quirk' || cat === 'Physical';
                const bias = isPhys ? 0.75 + physicalWeight * 0.5 : 0.75 + psychologicalWeight * 0.5;
                synthesizedNodes.push({
                  id,
                  category: cat,
                  baseAdvantage: Number(Math.min(0.98, adv * bias).toFixed(3)),
                  accumulatedDrift: Number((adv * 0.55).toFixed(2)),
                  phenotype: val.trim().slice(0, 72),
                  isDominant: key === 'archetype1' || key === 'motivation',
                });
              }
            }
          });
        }

        if (synthesizedNodes.length === 0) return 0;

        set((state) => {
          const nextActive: TraitGene[] = [];
          const nextBuffer: TraitGene[] = [];

          synthesizedNodes.forEach((gene, idx) => {
            const haldaneProb = (2 * gene.baseAdvantage) / Math.max(0.25, Math.pow(state.varianceNoise, 2));
            if (gene.isDominant || haldaneProb >= 0.55) {
              nextActive.push(gene);
            } else {
              nextBuffer.push({
                ...gene,
                accumulatedDrift: Number(Math.min(0.9, Math.max(0.18, haldaneProb + (idx % 3) * 0.12)).toFixed(2)),
              });
            }
          });

          return {
            activeMatrix: nextActive,
            recessiveBuffer: nextBuffer,
            generation: state.generation + 1,
            divergence: state.divergence + synthesizedNodes.length,
          };
        });

        return synthesizedNodes.length;
      },

      runCentrifugeCycle: (fixationThreshold = 0.75, driftTolerance = 0.2) => {
        let summary = { promoted: 0, pruned: 0, activeCount: 0, bufferCount: 0 };

        set((state) => {
          const currentGen = state.generation + 1;
          const promotedGenes: TraitGene[] = [];
          const survivingBuffer: TraitGene[] = [];
          let prunedCount = 0;

          state.recessiveBuffer.forEach((gene, idx) => {
            // Deterministic-leaning stochastic drift modulated by selective advantage & varianceNoise
            const directionalPush = (gene.baseAdvantage - 0.42) * 0.35;
            const oscillation = (((currentGen + idx * 3) % 7) - 3) * 0.04 * state.varianceNoise;
            const nextDrift = Number((gene.accumulatedDrift + directionalPush + oscillation).toFixed(3));

            if (nextDrift >= fixationThreshold) {
              promotedGenes.push({
                ...gene,
                accumulatedDrift: nextDrift,
                baseAdvantage: Number(Math.min(0.99, Math.max(gene.baseAdvantage, nextDrift)).toFixed(3)),
              });
            } else if (nextDrift < -driftTolerance) {
              prunedCount += 1;
            } else {
              survivingBuffer.push({
                ...gene,
                accumulatedDrift: nextDrift,
              });
            }
          });

          const mergedActive = [...state.activeMatrix];
          promotedGenes.forEach((promoted) => {
            const existingIdx = mergedActive.findIndex((a) => a.id === promoted.id);
            if (existingIdx >= 0) {
              mergedActive[existingIdx] = promoted;
            } else {
              mergedActive.push(promoted);
            }
          });

          summary = {
            promoted: promotedGenes.length,
            pruned: prunedCount,
            activeCount: mergedActive.length,
            bufferCount: survivingBuffer.length,
          };

          return {
            activeMatrix: mergedActive,
            recessiveBuffer: survivingBuffer,
            generation: currentGen,
            divergence: state.divergence + 1,
          };
        });

        return summary;
      },

      clearEvolutionMatrix: () => set({
        activeMatrix: [],
        recessiveBuffer: [],
        generation: 0,
        divergence: 0,
      })
    }),
    {
      name: 'apex-evolution-matrix',
      version: MASTER_SCHEMA_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persistedState: any, version: number) => {
        // Pre-hydration schema verification
        console.warn(`[EvolutionStore] Pre-hydration migration triggered. Local schema v${version} -> Target v${MASTER_SCHEMA_VERSION}`);
        if (version !== MASTER_SCHEMA_VERSION || !persistedState.activeMatrix || !Array.isArray(persistedState.activeMatrix)) {
          // Purge corrupted/legacy states before they can crash the UI
          console.warn(`[EvolutionStore] Schema drift detected or critical structure missing. Forcing hard reset to v${MASTER_SCHEMA_VERSION} baseline.`);
          return {
            activeMatrix: [],
            recessiveBuffer: [],
            varianceNoise: 1.41,
            generation: 0,
            tDiv: 10000,
            divergence: 0,
            gLen: 400000,
            genFraction: 25,
            _schemaVersion: MASTER_SCHEMA_VERSION
          } as any;
        }
        return persistedState;
      },
      merge: (persistedState: any, currentState: BiologicalEvolutionState) => {
        if (!persistedState || typeof persistedState !== 'object') return currentState;
        const p = persistedState as Partial<BiologicalEvolutionState>;
        const rawNoise = typeof p.varianceNoise === 'number' ? p.varianceNoise : currentState.varianceNoise;
        return {
          ...currentState,
          ...p,
          activeMatrix: Array.isArray(p.activeMatrix) ? p.activeMatrix : currentState.activeMatrix,
          recessiveBuffer: Array.isArray(p.recessiveBuffer) ? p.recessiveBuffer : currentState.recessiveBuffer,
          varianceNoise: Number.isFinite(rawNoise) ? Math.max(0.05, Math.min(5.0, rawNoise)) : 1.41,
        };
      },
    }
  )
);
