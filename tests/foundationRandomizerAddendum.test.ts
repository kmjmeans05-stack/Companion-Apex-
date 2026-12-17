import {
  MATH_BASELINE_REGISTRY,
  getMathBaselineByVersion,
  LATEST_MATH_BASELINE_VERSION,
} from '../src/constants/mathBaselines';
import {
  deriveFieldRngStream,
  FOUNDATION_GENERATOR_VERSION,
} from '../src/utils/deterministicFieldRng';
import {
  generateStructuredArchetypeTriads,
  validateArchetypeTriad,
  SEMANTIC_CONFLICT_PAIRS,
  type ArchetypePoolMode,
} from '../src/data/archetypePsychologyLibrary';
import {
  initializeCompanionFoundation,
  rerollSingleFoundationField,
} from '../src/utils/randomProfile';
import {
  resolvePsychologicalCoherence,
  PSYCHOLOGICAL_DEPENDENCY_GRAPH,
  type FieldProvenanceState,
} from '../src/services/psychologicalCoherenceResolver';
import { compileBehavioralCausalityMap } from '../src/services/behavioralCausalityCompiler';
import {
  createImmutableGenerationSnapshot,
  GenerationCommitGuard,
} from '../src/services/generationSnapshotController';
import {
  useGeneratorStore,
  migratePersistedGeneratorState,
  resolveEffectiveTraitGating,
  mergeFoundationRandomizerConfig,
} from '../src/store/generatorStore';
import { SchemaAuditService } from '../src/services/schemaAuditService';
import { generateTraits } from '../src/services/traitGenerator';
import { generateProfileLocal } from '../src/services/apexLocalEngine';

describe('APEX Foundation Randomizer & Implementation Addendum Regression Suite', () => {
  beforeEach(() => {
    const store = useGeneratorStore.getState();
    store.resetTraitGatingDefaults();
    store.unlockAllFields();
    store.updateFoundationRandomizer({
      genomeVersion: FOUNDATION_GENERATOR_VERSION,
      workspaceMode: 'studio',
      alignmentMode: 'mixed',
      archetypePoolMode: 'wing_matched',
      autoRandomizeUnpickedOnGenerate: true,
      respectEditedFields: true,
      fieldProvenance: {},
      fieldRerollCounters: {},
      invalidatedFields: [],
      undoStack: [],
      lockedFields: [],
      editedFields: [],
    });
  });

  // 1. Field Provenance & Preservation (UNSET / GENERATED / USER_EDITED / LOCKED)
  it('separates fill_missing, reroll_generated, and reset_all while NEVER overwriting LOCKED fields', () => {
    const baseOptions = { genderPreference: 'any', entropy: 45, trust: 55 };
    const baseRng = { seed: 'PROVENANCE-SEED-01' };

    const initial = initializeCompanionFoundation({
      existingTraits: {
        name: 'Elena',
        location: 'Spokane, Washington',
      },
      options: baseOptions,
      rngOptions: baseRng,
      foundationConfig: {
        fieldProvenance: {
          name: 'LOCKED',
          location: 'USER_EDITED',
        },
        lockedFields: ['name'],
        editedFields: ['location'],
      },
      action: 'fill_missing',
    });

    // fill_missing preserves LOCKED and USER_EDITED and populates UNSET fields
    expect(initial.traits.name).toBe('Elena');
    expect(initial.traits.location).toBe('Spokane, Washington');
    expect(initial.traits.role).toBeTruthy();
    expect(initial.traits.mbti).toBeTruthy();
    expect(initial.traits.enneagram).toBeTruthy();
    expect(initial.traits.hexaco).toMatch(/H:/);
    expect(initial.nextProvenance.name).toBe('LOCKED');
    expect(initial.nextProvenance.location).toBe('USER_EDITED');
    expect(initial.nextProvenance.role).toBe('GENERATED');

    // reroll_generated changes GENERATED fields while keeping both USER_EDITED and LOCKED intact
    const rerolled = initializeCompanionFoundation({
      existingTraits: initial.traits,
      options: baseOptions,
      rngOptions: baseRng,
      foundationConfig: {
        fieldProvenance: initial.nextProvenance,
        fieldRerollCounters: initial.nextRerollCounters,
        lockedFields: ['name'],
        editedFields: ['location'],
      },
      action: 'reroll_generated',
    });

    expect(rerolled.traits.name).toBe('Elena');
    expect(rerolled.traits.location).toBe('Spokane, Washington');
    expect(rerolled.nextRerollCounters.role).toBeGreaterThan(initial.nextRerollCounters.role ?? 0);

    // reset_all resets USER_EDITED fields too, yet STILL never overwrites explicitly LOCKED fields
    const resetAll = initializeCompanionFoundation({
      existingTraits: rerolled.traits,
      options: baseOptions,
      rngOptions: baseRng,
      foundationConfig: {
        fieldProvenance: rerolled.nextProvenance,
        fieldRerollCounters: rerolled.nextRerollCounters,
        lockedFields: ['name'],
        editedFields: ['location'],
      },
      action: 'reset_all',
    });

    expect(resetAll.traits.name).toBe('Elena');
    expect(resetAll.nextProvenance.name).toBe('LOCKED');
    expect(resetAll.nextProvenance.location).toBe('GENERATED');
  });

  // 2. Dependency Invalidation & Psychological Coherence Resolver
  it('recalculates GENERATED dependents and flags USER_EDITED/LOCKED dependents without overwriting them on parent change', () => {
    expect(PSYCHOLOGICAL_DEPENDENCY_GRAPH.mbti).toContain('hexaco');
    expect(PSYCHOLOGICAL_DEPENDENCY_GRAPH.enneagram).toContain('archetype1');

    const start = initializeCompanionFoundation({
      existingTraits: {},
      options: { genderPreference: 'female', entropy: 40, trust: 60 },
      rngOptions: { seed: 'COHERENCE-SEED-88' },
      action: 'reset_all',
    });

    const provenance: Record<string, FieldProvenanceState> = {
      ...start.nextProvenance,
      enneagram: 'USER_EDITED',
      archetype1: 'LOCKED',
      motivation: 'USER_EDITED',
      archetype2: 'GENERATED',
      dynamicStateSummary: 'GENERATED',
    };

    const mutatedTraits = {
      ...start.traits,
      enneagram: '8w7-5w6-3w4',
      archetype1: 'Custom Locked Anchor',
      motivation: 'Custom user motivation',
    };

    const report = resolvePsychologicalCoherence({
      traits: mutatedTraits,
      changedParents: ['enneagram'],
      fieldProvenance: provenance,
      fieldRerollCounters: start.nextRerollCounters,
      masterSeed: 'COHERENCE-SEED-88',
      generatorVersion: FOUNDATION_GENERATOR_VERSION,
      entropy: 40,
      trust: 60,
      alignmentMode: 'mixed',
      archetypePoolMode: 'wing_matched',
    });

    // Preserved fields are NOT overwritten, and are flagged as invalidated
    expect(report.traits.archetype1).toBe('Custom Locked Anchor');
    expect(report.traits.motivation).toBe('Custom user motivation');
    expect(report.invalidatedFields).toContain('archetype1');
    expect(report.invalidatedFields).toContain('motivation');

    // GENERATED dependents are recalculated automatically
    expect(report.recalculatedFields).toContain('archetype2');
    expect(report.recalculatedFields).toContain('dynamicStateSummary');

    // forceSyncEdited recalculates USER_EDITED motivation while still protecting LOCKED archetype1
    const synced = resolvePsychologicalCoherence({
      traits: report.traits,
      changedParents: ['enneagram'],
      fieldProvenance: report.nextProvenance,
      fieldRerollCounters: start.nextRerollCounters,
      masterSeed: 'COHERENCE-SEED-88',
      generatorVersion: FOUNDATION_GENERATOR_VERSION,
      entropy: 40,
      trust: 60,
      alignmentMode: 'mixed',
      archetypePoolMode: 'wing_matched',
      forceSyncEdited: true,
    });

    expect(synced.traits.archetype1).toBe('Custom Locked Anchor');
    expect(synced.traits.motivation).not.toBe('Custom user motivation');
    expect(synced.invalidatedFields).toContain('archetype1');
    expect(synced.invalidatedFields).not.toContain('motivation');
  });

  // 3. Deterministic Seed Reproduction
  it('reproduces identical foundational genomes bit-for-bit given the same master seed, version, and counters', () => {
    const runA = initializeCompanionFoundation({
      existingTraits: {},
      options: { genderPreference: 'non-binary', entropy: 65, trust: 40 },
      rngOptions: { seed: 'DETERMINISTIC-GOLD-21' },
      foundationConfig: { alignmentMode: 'relational', archetypePoolMode: 'wing_matched' },
      action: 'reset_all',
    });

    const runB = initializeCompanionFoundation({
      existingTraits: {},
      options: { genderPreference: 'non-binary', entropy: 65, trust: 40 },
      rngOptions: { seed: 'DETERMINISTIC-GOLD-21' },
      foundationConfig: { alignmentMode: 'relational', archetypePoolMode: 'wing_matched' },
      action: 'reset_all',
    });

    expect(runA.traits.name).toBe(runB.traits.name);
    expect(runA.traits.age).toBe(runB.traits.age);
    expect(runA.traits.mbti).toBe(runB.traits.mbti);
    expect(runA.traits.enneagram).toBe(runB.traits.enneagram);
    expect(runA.traits.hexaco).toBe(runB.traits.hexaco);
    expect(runA.traits.alignment).toBe(runB.traits.alignment);
    expect(runA.traits.archetype1).toBe(runB.traits.archetype1);
    expect(runA.traits.archetype2).toBe(runB.traits.archetype2);
    expect(runA.traits.archetype3).toBe(runB.traits.archetype3);
    expect(runA.causalityMap.compilerDirectiveBlock).toBe(runB.causalityMap.compilerDirectiveBlock);
  });

  // 4. Independent Field Randomization via Derived Deterministic RNG Streams
  it('rerolls a single field independently without mutating unrelated sibling fields and blocks locked fields', () => {
    const streamA1 = deriveFieldRngStream({
      masterSeed: 'ISO-STREAM',
      generatorVersion: FOUNDATION_GENERATOR_VERSION,
      fieldId: 'hobbies',
      rerollCount: 0,
    });
    const streamA2 = deriveFieldRngStream({
      masterSeed: 'ISO-STREAM',
      generatorVersion: FOUNDATION_GENERATOR_VERSION,
      fieldId: 'hobbies',
      rerollCount: 0,
    });
    const streamB = deriveFieldRngStream({
      masterSeed: 'ISO-STREAM',
      generatorVersion: FOUNDATION_GENERATOR_VERSION,
      fieldId: 'location',
      rerollCount: 0,
    });
    expect(streamA1.next()).toBe(streamA2.next());
    expect(streamA1.next()).not.toBe(streamB.next());

    const base = initializeCompanionFoundation({
      existingTraits: {},
      options: { genderPreference: 'male', entropy: 35, trust: 70 },
      rngOptions: { seed: 'ISO-FIELD-SEED-9' },
      action: 'reset_all',
    });

    const singleReroll = rerollSingleFoundationField({
      fieldKey: 'location',
      existingTraits: base.traits,
      options: { genderPreference: 'male', entropy: 35, trust: 70 },
      rngOptions: { seed: 'ISO-FIELD-SEED-9' },
      foundationConfig: {
        fieldProvenance: base.nextProvenance,
        fieldRerollCounters: base.nextRerollCounters,
      },
    });

    expect(singleReroll.blockedByLock).toBe(false);
    expect(singleReroll.nextRerollCounters.location).toBe((base.nextRerollCounters.location ?? 0) + 1);
    // Unrelated siblings stay 100% invariant
    expect(singleReroll.traits.name).toBe(base.traits.name);
    expect(singleReroll.traits.mbti).toBe(base.traits.mbti);
    expect(singleReroll.traits.enneagram).toBe(base.traits.enneagram);
    expect(singleReroll.traits.archetype1).toBe(base.traits.archetype1);
    expect(singleReroll.traits.hobbies).toBe(base.traits.hobbies);

    // Attempting to reroll a LOCKED field is blocked
    const lockedAttempt = rerollSingleFoundationField({
      fieldKey: 'location',
      existingTraits: singleReroll.traits,
      options: { genderPreference: 'male', entropy: 35, trust: 70 },
      rngOptions: { seed: 'ISO-FIELD-SEED-9' },
      foundationConfig: {
        fieldProvenance: { ...singleReroll.nextProvenance, location: 'LOCKED' },
        fieldRerollCounters: singleReroll.nextRerollCounters,
      },
    });
    expect(lockedAttempt.blockedByLock).toBe(true);
    expect(lockedAttempt.traits.location).toBe(singleReroll.traits.location);
  });

  // 5. Grammatical & Semantic Archetype Validity (1 Adverb + 1 Adjective + 1 Noun, flexible ordering)
  it('generates grammatically and semantically valid 1-Adverb + 1-Adjective + 1-Noun triads across all pool modes without rigid order', () => {
    const modes: ArchetypePoolMode[] = ['wing_matched', 'romantic_sensual', 'full_mix'];
    const ordersObserved = new Set<string>();

    for (const mode of modes) {
      for (let i = 0; i < 12; i++) {
        const rand = deriveFieldRngStream({
          masterSeed: `ARCH-AUDIT-${mode}-${i}`,
          generatorVersion: FOUNDATION_GENERATOR_VERSION,
          fieldId: 'archetype_suite',
          rerollCount: i,
        });
        const triads = generateStructuredArchetypeTriads('2w3-9w1-4w3', mode, () => rand.next());
        expect(triads).toHaveLength(3);

        for (const triad of triads) {
          ordersObserved.add(triad.order);
          const validation = validateArchetypeTriad(triad, triad.sourceWing);
          expect(validation.isValid).toBe(true);
          expect(triad.adverb.trim().length).toBeGreaterThan(0);
          expect(triad.adjective.trim().length).toBeGreaterThan(0);
          expect(triad.noun.trim().length).toBeGreaterThan(0);
          expect(triad.behavioralExpression.trim().length).toBeGreaterThan(10);

          // Confirm zero semantic conflict pairs across resolved semantic tags
          const tagSet = new Set(triad.semanticTags);
          for (const [a, b] of SEMANTIC_CONFLICT_PAIRS) {
            expect(tagSet.has(a) && tagSet.has(b)).toBe(false);
          }
        }
      }
    }

    // Flexible ordering verified: multiple grammatical templates produced
    expect(ordersObserved.size).toBeGreaterThanOrEqual(2);
  });

  // 6. Behavioral Causality Mapping
  it('compiles 6-stage Behavioral Causality chains before profile synthesis', () => {
    const map = compileBehavioralCausalityMap({
      traits: {
        name: 'Alicia',
        mbti: 'INFP',
        enneagram: '2w3-9w1-4w3',
        instinct: 'sx/sp',
        alignment: 'Motherly Sanctuary',
        archetype1: 'Sensually Devoted Nurturer',
        motivation: 'To be cherished in peace and authenticity',
        fear: 'Being unseen in love and fading into insignificance',
        quirks: 'Rests left hand lightly over right wrist when anxious',
      },
      entropy: 62,
      trust: 45,
    });

    expect(map.chains).toHaveLength(3);
    for (const chain of map.chains) {
      expect(chain.stimulus.length).toBeGreaterThan(5);
      expect(chain.appraisal.length).toBeGreaterThan(5);
      expect(chain.internalMotivation.length).toBeGreaterThan(5);
      expect(chain.physicalManifestation.length).toBeGreaterThan(5);
      expect(chain.overtBehavior.length).toBeGreaterThan(5);
      expect(chain.developmentalConsequence.length).toBeGreaterThan(5);
      expect(chain.plainLanguageSummary.length).toBeGreaterThan(10);
    }
    expect(map.compilerDirectiveBlock).toContain('[BEHAVIORAL_CAUSALITY_MAP');
  });

  // 7. Persisted-State Migration
  it('migrates legacy persisted state cleanly to provenance map, baselineVersion, and separated allostaticConfig', () => {
    const legacyPersisted = {
      options: {
        theme: 'modern',
        entropy: 50,
        trust: 40,
        intensity: 6,
      },
      rngOptions: {
        seed: 'LEGACY-SEED',
        algorithm: 'sfc32',
        minTraits: 5,
        maxTraits: 12,
        rarityBias: 'balanced',
        includeTraits: true,
        hardcodedBaselineSnapshot: { shouldBeStripped: true },
        traitGating: {
          enabled: true,
          gatingSourceMode: 'deterministic_custom',
        },
      },
      foundationRandomizer: {
        alignmentMode: 'relational',
        archetypePoolMode: 'full_mix',
        lockedFields: ['name', 'mbti'],
        editedFields: ['location'],
      },
    };

    const migrated = migratePersistedGeneratorState(legacyPersisted, 0);
    expect(migrated.rngOptions.baselineVersion).toBe(LATEST_MATH_BASELINE_VERSION);
    expect((migrated.rngOptions as any).hardcodedBaselineSnapshot).toBeUndefined();
    expect(migrated.foundationRandomizer.fieldProvenance.name).toBe('LOCKED');
    expect(migrated.foundationRandomizer.fieldProvenance.mbti).toBe('LOCKED');
    expect(migrated.foundationRandomizer.fieldProvenance.location).toBe('USER_EDITED');
    expect(migrated.foundationRandomizer.workspaceMode).toBe('studio');
    expect(migrated.allostaticConfig).toBeDefined();
    expect(migrated.allostaticConfig.deadbandEnter).toBeCloseTo(0.32, 2);

    const audit = SchemaAuditService.auditAndSanitize({
      options: migrated.options,
      rngOptions: migrated.rngOptions,
    });
    expect(audit.isValid).toBe(true);
  });

  // 8. Immutable Generation Snapshot & Stale-Response Rejection
  it('freezes generation snapshots and rejects stale async results atomically via GenerationCommitGuard', () => {
    const guard = new GenerationCommitGuard();
    const snap1 = createImmutableGenerationSnapshot({
      genomeVersion: FOUNDATION_GENERATOR_VERSION,
      baselineVersion: 'apex-baseline-v21.0',
      traits: { name: 'First Companion', mbti: 'INFP' },
      options: { entropy: 40, trust: 50 },
      rngOptions: { seed: 'SNAP-1' },
    });
    const snap2 = createImmutableGenerationSnapshot({
      genomeVersion: FOUNDATION_GENERATOR_VERSION,
      baselineVersion: 'apex-baseline-v21.0',
      traits: { name: 'Second Companion', mbti: 'INTJ' },
      options: { entropy: 60, trust: 30 },
      rngOptions: { seed: 'SNAP-2' },
    });

    expect(Object.isFrozen(snap1)).toBe(true);
    expect(Object.isFrozen(snap1.traits)).toBe(true);
    expect(() => {
      (snap1.traits as any).name = 'Mutated';
    }).toThrow();

    const genId1 = guard.begin(snap1);
    const genId2 = guard.begin(snap2);

    let committedName = '';
    const staleCommit = guard.tryCommit(genId1, { name: 'Stale Output' }, (payload) => {
      committedName = payload.name;
    });
    expect(staleCommit.committed).toBe(false);
    expect(staleCommit.reason).toBe('STALE_GENERATION_ID');
    expect(committedName).toBe('');

    const freshCommit = guard.tryCommit(genId2, { name: 'Fresh Output' }, (payload) => {
      committedName = payload.name;
    });
    expect(freshCommit.committed).toBe(true);
    expect(committedName).toBe('Fresh Output');
  });

  // 9. Undo Restoration
  it('restores prior traits, provenance, reroll counters, and invalidated fields via undo stack', () => {
    const store = useGeneratorStore.getState();
    const beforeTraits = { name: 'Kelsey', mbti: 'INFP', location: 'Spokane, WA' };
    store.setFieldProvenance('name', 'LOCKED');
    store.setFieldProvenance('location', 'USER_EDITED');
    const preUndoConfig = mergeFoundationRandomizerConfig(
      useGeneratorStore.getState().foundationRandomizer
    );
    store.pushFoundationUndo({
      label: 'Reroll Generated',
      traits: beforeTraits,
      fieldProvenance: preUndoConfig.fieldProvenance,
      fieldRerollCounters: preUndoConfig.fieldRerollCounters,
      invalidatedFields: preUndoConfig.invalidatedFields,
    });

    // Mutate after snapshot
    store.setFieldProvenance('location', 'GENERATED');
    store.setInvalidatedFields(['archetype1']);

    const undone = useGeneratorStore.getState().popFoundationUndo();
    expect(undone).not.toBeNull();
    expect(undone?.traits.name).toBe('Kelsey');
    expect(undone?.traits.location).toBe('Spokane, WA');

    const restoredConfig = mergeFoundationRandomizerConfig(
      useGeneratorStore.getState().foundationRandomizer
    );
    expect(restoredConfig.fieldProvenance.name).toBe('LOCKED');
    expect(restoredConfig.fieldProvenance.location).toBe('USER_EDITED');
    expect(restoredConfig.invalidatedFields).toEqual([]);
  });

  // 10. Mathematical Baseline Isolation & Existing Generation Compatibility
  it('keeps immutable baselines outside persisted state, isolates allostaticConfig, and preserves local/trait generation', () => {
    expect(Object.isFrozen(MATH_BASELINE_REGISTRY)).toBe(true);
    const v204 = getMathBaselineByVersion('apex-baseline-v20.4');
    const v210 = getMathBaselineByVersion('apex-baseline-v21.0');
    expect(Object.isFrozen(v204)).toBe(true);
    expect(Object.isFrozen(v210.traitGating.rarityWeights)).toBe(true);
    expect(v204.sigmoidKValue).toBe(5.0);
    expect(v210.sigmoidKValue).toBe(8.0);

    const store = useGeneratorStore.getState();
    store.setMathBaselineVersion('apex-baseline-v20.4');
    store.updateTraitGating({ gatingSourceMode: 'hardcoded_baseline' });
    const resolved204 = resolveEffectiveTraitGating(
      useGeneratorStore.getState().rngOptions.traitGating,
      'apex-baseline-v20.4'
    );
    const resolved210 = resolveEffectiveTraitGating(
      useGeneratorStore.getState().rngOptions.traitGating,
      'apex-baseline-v21.0'
    );
    expect(resolved204.sigmoidSlopeOverride).toBe(5.0);
    expect(resolved210.sigmoidSlopeOverride).toBe(8.0);

    // Updating separated allostaticConfig does NOT alter rngOptions or foundationRandomizer
    const rngBefore = JSON.stringify(useGeneratorStore.getState().rngOptions);
    const foundBefore = JSON.stringify(useGeneratorStore.getState().foundationRandomizer);
    store.updateAllostaticConfig({ zeroSycophancyFriction: 0.92, cortisolLagMinTurns: 10 });
    expect(useGeneratorStore.getState().allostaticConfig.zeroSycophancyFriction).toBe(0.92);
    expect(JSON.stringify(useGeneratorStore.getState().rngOptions)).toBe(rngBefore);
    expect(JSON.stringify(useGeneratorStore.getState().foundationRandomizer)).toBe(foundBefore);

    // Existing trait generation & local profile synthesis remain fully operational
    const init = initializeCompanionFoundation({
      existingTraits: {},
      options: { genderPreference: 'female', entropy: 45, trust: 55 },
      rngOptions: { seed: 'COMPAT-TEST-1' },
      action: 'reset_all',
    });

    const traitRoll = generateTraits({
      seedStr: 'COMPAT-TEST-1',
      minTraits: 5,
      maxTraits: 8,
      mbti: init.traits.mbti,
      alignment: init.traits.alignment,
      baselineVersion: 'apex-baseline-v21.0',
      traitGating: useGeneratorStore.getState().rngOptions.traitGating,
    });
    expect(traitRoll.traits.length).toBeGreaterThan(0);

    const localProfile = generateProfileLocal(
      { ...init.traits, generatedTraits: traitRoll.traits },
      { ...useGeneratorStore.getState().options, engineMode: 'v3_0', isLocalMode: true },
      useGeneratorStore.getState().rngOptions
    );
    expect(localProfile.backstory.length).toBeGreaterThan(50);
    expect(localProfile.additionalContext).toContain('[HEXACO]');
    expect(localProfile.additionalContext).toContain('[BEHAVIORAL_CAUSALITY_MAP');
    expect(localProfile.responseDirective.length).toBeGreaterThan(20);
  });
});
