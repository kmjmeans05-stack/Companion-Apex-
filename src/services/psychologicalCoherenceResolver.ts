import {
  formatMbtiWithFunctions,
  extractMbtiCode,
  parseTritypeWings,
  computeDynamicEnneagramState,
  synthesizeHybridMotivations,
  generateHexacoProfile,
  pickDualStyleAlignment,
  generateSingleArchetypeTriad,
  validateArchetypeTriad,
  type AlignmentMode,
  type ArchetypePoolMode,
  type StructuredArchetypeTriad,
} from '../data/archetypePsychologyLibrary';
import { deriveFieldRngStream, FOUNDATION_GENERATOR_VERSION } from '../utils/deterministicFieldRng';

export type FieldProvenanceState = 'UNSET' | 'GENERATED' | 'USER_EDITED' | 'LOCKED';

/**
 * Explicit directed dependency graph for derived psychological parameters.
 * When any parent field changes, downstream fields are either automatically recalculated
 * (if UNSET or GENERATED) or flagged as invalidated (if USER_EDITED or LOCKED).
 */
export const PSYCHOLOGICAL_DEPENDENCY_GRAPH: Readonly<Record<string, readonly string[]>> = Object.freeze({
  mbti: Object.freeze(['mbtiFunctions', 'hexaco', 'alignment']),
  enneagram: Object.freeze([
    'dynamicHealth',
    'dynamicArrow',
    'dynamicStateSummary',
    'archetype1',
    'archetype2',
    'archetype3',
    'motivation',
    'fear',
    'alignment',
  ]),
  entropy: Object.freeze(['dynamicHealth', 'dynamicArrow', 'dynamicStateSummary']),
  trust: Object.freeze(['dynamicHealth', 'dynamicArrow', 'dynamicStateSummary']),
  alignmentMode: Object.freeze(['alignment']),
  archetypePoolMode: Object.freeze(['archetype1', 'archetype2', 'archetype3']),
});

export interface CoherenceWarning {
  field: string;
  parentField: string;
  reason: string;
  provenance: FieldProvenanceState;
}

export interface CoherenceResolutionInput {
  traits: Record<string, any>;
  changedParents?: string[];
  fieldProvenance: Record<string, FieldProvenanceState>;
  fieldRerollCounters?: Record<string, number>;
  masterSeed: string;
  generatorVersion?: string;
  entropy: number;
  trust: number;
  alignmentMode: AlignmentMode;
  archetypePoolMode: ArchetypePoolMode;
  /** When true, forces recalculation even of invalidated USER_EDITED (never LOCKED) fields. */
  forceSyncEdited?: boolean;
}

export interface CoherenceResolutionReport {
  traits: Record<string, any>;
  nextProvenance: Record<string, FieldProvenanceState>;
  recalculatedFields: string[];
  invalidatedFields: string[];
  warnings: CoherenceWarning[];
  coherenceScore: number;
  dependencyEdgesEvaluated: number;
}

export function getDownstreamDependents(changedParents: string[]): Array<{ parent: string; child: string }> {
  const edges: Array<{ parent: string; child: string }> = [];
  const seen = new Set<string>();
  for (const parent of changedParents) {
    const children = PSYCHOLOGICAL_DEPENDENCY_GRAPH[parent] || [];
    for (const child of children) {
      const key = `${parent}->${child}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push({ parent, child });
      }
    }
  }
  return edges;
}

function isValueEmpty(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim().length === 0;
  return false;
}

/**
 * Psychological Coherence Resolver sits strictly between Foundation Initialization
 * and Mathematical Trait Gating. It evaluates the psychological dependency graph,
 * recalculates stale GENERATED/UNSET dependents using independent per-field RNG streams,
 * and flags USER_EDITED or LOCKED dependents as invalidated rather than overwriting them.
 */
export function resolvePsychologicalCoherence(
  input: CoherenceResolutionInput
): CoherenceResolutionReport {
  const {
    traits,
    changedParents = [],
    fieldProvenance,
    fieldRerollCounters = {},
    masterSeed,
    generatorVersion = FOUNDATION_GENERATOR_VERSION,
    entropy,
    trust,
    alignmentMode,
    archetypePoolMode,
    forceSyncEdited = false,
  } = input;

  const nextTraits: Record<string, any> = { ...traits };
  const nextProvenance: Record<string, FieldProvenanceState> = { ...fieldProvenance };
  const recalculatedFields: string[] = [];
  const invalidatedSet = new Set<string>();
  const warnings: CoherenceWarning[] = [];

  const edges = getDownstreamDependents(changedParents);
  const childToParent = new Map<string, string>();
  for (const edge of edges) {
    if (!childToParent.has(edge.child)) {
      childToParent.set(edge.child, edge.parent);
    }
  }

  const getProv = (field: string): FieldProvenanceState => {
    const explicit = nextProvenance[field];
    if (explicit) return explicit;
    return isValueEmpty(nextTraits[field]) ? 'UNSET' : 'GENERATED';
  };

  const canAutoRecalculate = (field: string): boolean => {
    const prov = getProv(field);
    if (prov === 'LOCKED') return false;
    if (prov === 'USER_EDITED') return forceSyncEdited;
    return true;
  };

  const recordRecalc = (field: string) => {
    if (!recalculatedFields.includes(field)) {
      recalculatedFields.push(field);
    }
    if (nextProvenance[field] !== 'LOCKED') {
      nextProvenance[field] = 'GENERATED';
    }
  };

  const flagInvalidated = (field: string, parentField: string, reason: string) => {
    invalidatedSet.add(field);
    warnings.push({
      field,
      parentField,
      reason,
      provenance: getProv(field),
    });
  };

  // 1. Always normalize MBTI cognitive function stack (pure deterministic derivative)
  const mbtiCode = extractMbtiCode(nextTraits.mbti);
  if (mbtiCode) {
    const expectedStack = formatMbtiWithFunctions(mbtiCode);
    if (nextTraits.mbtiFunctions !== expectedStack) {
      nextTraits.mbtiFunctions = expectedStack;
      recordRecalc('mbtiFunctions');
    }
  }

  // 2. Parse active Enneagram Tritype
  const activeEnneagram = String(nextTraits.enneagram || '').trim();
  const parsedTritype = parseTritypeWings(activeEnneagram || '9w1-2w1-4w5');

  // 3. Dynamic Enneagram Health & Arrow state (dependent on enneagram, entropy, trust)
  const shouldCheckDynamic =
    childToParent.has('dynamicStateSummary') ||
    isValueEmpty(nextTraits.dynamicStateSummary) ||
    isValueEmpty(nextTraits.dynamicHealth);
  if (shouldCheckDynamic && activeEnneagram) {
    const dynStream = deriveFieldRngStream({
      masterSeed,
      generatorVersion,
      fieldId: 'dynamicEnneagramState',
      rerollCount: fieldRerollCounters.dynamicEnneagramState ?? 0,
    });
    const dynState = computeDynamicEnneagramState(
      activeEnneagram,
      entropy,
      trust,
      () => dynStream.next()
    );
    nextTraits.dynamicHealth = dynState.health;
    nextTraits.dynamicArrow = dynState.arrowNotation;
    nextTraits.dynamicStateSummary = dynState.summary;
    nextTraits.dynamicEnneagramState = dynState;
    recordRecalc('dynamicHealth');
    recordRecalc('dynamicArrow');
    recordRecalc('dynamicStateSummary');
  }

  // 4. HEXACO profile (dependent on mbti)
  if (childToParent.has('hexaco') || isValueEmpty(nextTraits.hexaco)) {
    if (canAutoRecalculate('hexaco')) {
      const hexStream = deriveFieldRngStream({
        masterSeed,
        generatorVersion,
        fieldId: 'hexaco',
        rerollCount: fieldRerollCounters.hexaco ?? 0,
      });
      const hexProfile = generateHexacoProfile(() => hexStream.next(), mbtiCode || undefined);
      nextTraits.hexaco = hexProfile.formatted;
      nextTraits.hexacoProfile = hexProfile;
      recordRecalc('hexaco');
    } else if (childToParent.has('hexaco')) {
      flagInvalidated(
        'hexaco',
        childToParent.get('hexaco')!,
        `Parent "${childToParent.get('hexaco')}" changed, but HEXACO is ${getProv('hexaco')}.`
      );
    }
  }

  // 5. Dual-Style Alignment (dependent on enneagram, mbti, alignmentMode)
  if (childToParent.has('alignment') || isValueEmpty(nextTraits.alignment)) {
    if (canAutoRecalculate('alignment')) {
      const alignStream = deriveFieldRngStream({
        masterSeed,
        generatorVersion,
        fieldId: 'alignment',
        rerollCount: fieldRerollCounters.alignment ?? 0,
      });
      nextTraits.alignment = pickDualStyleAlignment(
        alignmentMode,
        parsedTritype.coreType,
        () => alignStream.next()
      );
      recordRecalc('alignment');
    } else if (childToParent.has('alignment')) {
      flagInvalidated(
        'alignment',
        childToParent.get('alignment')!,
        `Parent "${childToParent.get('alignment')}" changed, but Alignment is ${getProv('alignment')}.`
      );
    }
  }

  // 6. Core Fear & Core Desire (dependent on enneagram)
  const needsMotivation = childToParent.has('motivation') || isValueEmpty(nextTraits.motivation);
  const needsFear = childToParent.has('fear') || isValueEmpty(nextTraits.fear);
  if ((needsMotivation || needsFear) && activeEnneagram) {
    const motStream = deriveFieldRngStream({
      masterSeed,
      generatorVersion,
      fieldId: 'motivation',
      rerollCount: fieldRerollCounters.motivation ?? 0,
    });
    const fearStream = deriveFieldRngStream({
      masterSeed,
      generatorVersion,
      fieldId: 'fear',
      rerollCount: fieldRerollCounters.fear ?? 0,
    });
    const hybridMot = synthesizeHybridMotivations(activeEnneagram, () => motStream.next());
    const hybridFear = synthesizeHybridMotivations(activeEnneagram, () => fearStream.next());

    if (needsMotivation) {
      if (canAutoRecalculate('motivation')) {
        nextTraits.motivation = hybridMot.coreDesire;
        recordRecalc('motivation');
      } else if (childToParent.has('motivation')) {
        flagInvalidated(
          'motivation',
          childToParent.get('motivation')!,
          `Tritype changed to ${activeEnneagram}, while Core Desire is ${getProv('motivation')}.`
        );
      }
    }

    if (needsFear) {
      if (canAutoRecalculate('fear')) {
        nextTraits.fear = hybridFear.coreFear;
        recordRecalc('fear');
      } else if (childToParent.has('fear')) {
        flagInvalidated(
          'fear',
          childToParent.get('fear')!,
          `Tritype changed to ${activeEnneagram}, while Core Fear is ${getProv('fear')}.`
        );
      }
    }
  }

  // 7. Compositional Archetype Triads (dependent on enneagram & archetypePoolMode)
  const existingTriads: StructuredArchetypeTriad[] = Array.isArray(nextTraits.archetypeTriads)
    ? [...nextTraits.archetypeTriads]
    : [];
  const usedWords = {
    adverbs: new Set<string>(),
    adjectives: new Set<string>(),
    nouns: new Set<string>(),
  };

  (['archetype1', 'archetype2', 'archetype3'] as const).forEach((slotKey, idx) => {
    const needsSlot = childToParent.has(slotKey) || isValueEmpty(nextTraits[slotKey]);
    const currentTriad = existingTriads[idx];
    const targetWing = parsedTritype.wings[idx] || parsedTritype.wings[0];

    if (needsSlot) {
      if (canAutoRecalculate(slotKey)) {
        const slotStream = deriveFieldRngStream({
          masterSeed,
          generatorVersion,
          fieldId: slotKey,
          rerollCount: fieldRerollCounters[slotKey] ?? 0,
        });
        const freshTriad = generateSingleArchetypeTriad(
          idx,
          activeEnneagram || '9w1-2w1-4w5',
          archetypePoolMode,
          () => slotStream.next(),
          usedWords
        );
        nextTraits[slotKey] = freshTriad.text;
        existingTriads[idx] = freshTriad;
        recordRecalc(slotKey);
      } else if (childToParent.has(slotKey)) {
        flagInvalidated(
          slotKey,
          childToParent.get(slotKey)!,
          `Wing ${targetWing} changed, while ${slotKey} is ${getProv(slotKey)}.`
        );
      }
    } else if (currentTriad) {
      // Check passive coherence against current wing even if not freshly changed
      usedWords.adverbs.add(currentTriad.adverb.toLowerCase());
      usedWords.adjectives.add(currentTriad.adjective.toLowerCase());
      usedWords.nouns.add(currentTriad.noun.toLowerCase());
      const validation = validateArchetypeTriad(currentTriad, targetWing);
      if (!validation.isValid) {
        flagInvalidated(
          slotKey,
          'enneagram',
          validation.violations[0] || `Archetype slot ${idx + 1} failed semantic/grammatical validation.`
        );
      }
    }
  });

  if (existingTriads.length > 0) {
    nextTraits.archetypeTriads = existingTriads;
  }

  // Compute overall coherence score (0-100)
  const triadScores = existingTriads
    .filter(Boolean)
    .map((t) => ((t.wingCompatibilityScore ?? 0.85) + (t.semanticCohesionScore ?? 0.85)) * 50);
  const avgTriadScore =
    triadScores.length > 0
      ? triadScores.reduce((a, b) => a + b, 0) / triadScores.length
      : 90;
  const coherenceScore = Math.max(
    25,
    Math.min(100, Math.round(avgTriadScore - invalidatedSet.size * 7))
  );

  return {
    traits: nextTraits,
    nextProvenance,
    recalculatedFields,
    invalidatedFields: Array.from(invalidatedSet),
    warnings,
    coherenceScore,
    dependencyEdgesEvaluated: edges.length,
  };
}
