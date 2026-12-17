/**
 * Comprehensive Psychology Blueprint, Dual-Style Alignment & Flexible 3-Part
 * (Adverb + Adjective + Noun) Archetype Triad Library.
 *
 * Synthesized directly from the user's attached Enneagram Dynamic Reference,
 * Wing-Specific Poetic & Sensual Archetype Libraries, Realistic Ethical Stance
 * Alignments, and PDF Companion Blueprint Examples.
 */

export type AlignmentMode = 'relational' | 'ethical' | 'mixed';
export type ArchetypePoolMode = 'wing_matched' | 'romantic_sensual' | 'full_mix';
export type DynamicHealthLevel = 'H' | 'A' | 'U';
export type HexacoLevel = 'Low' | 'Moderate' | 'High' | 'Very High';
export type TriadWordOrder =
  | 'ADV_ADJ_NOUN'
  | 'ADJ_ADV_NOUN'
  | 'NOUN_ADV_ADJ'
  | 'ADV_NOUN_ADJ';

export type LexicalPos = 'adverb' | 'adjective' | 'noun';
export type SemanticTag =
  | 'warm_care'
  | 'tactile_intimate'
  | 'vigilant_guard'
  | 'analytical_precision'
  | 'aesthetic_depth'
  | 'sovereign_force'
  | 'serene_harmony'
  | 'dynamic_spark'
  | 'principled_order';

export interface LexicalEntry {
  word: string;
  pos: LexicalPos;
  semanticTags: SemanticTag[];
  incompatibleTags: SemanticTag[];
  wingAffinities: string[];
  behavioralExpression: string;
}

export interface GrammaticalTemplateSpec {
  id: TriadWordOrder;
  label: string;
  slotOrder: readonly [LexicalPos, LexicalPos, LexicalPos];
  format: (adv: string, adj: string, noun: string) => string;
}

export interface ArchetypeValidationReport {
  isValid: boolean;
  grammaticalValid: boolean;
  semanticValid: boolean;
  wingCompatibilityScore: number;
  semanticCohesionScore: number;
  violations: string[];
}

export interface StructuredArchetypeTriad {
  text: string;
  adverb: string;
  adjective: string;
  noun: string;
  order: TriadWordOrder;
  sourceWing?: string;
  pool: ArchetypePoolMode;
  lexicalEntries?: {
    adverb: LexicalEntry;
    adjective: LexicalEntry;
    noun: LexicalEntry;
  };
  semanticTags?: SemanticTag[];
  wingCompatibilityScore?: number;
  semanticCohesionScore?: number;
  behavioralExpression?: string;
}

export interface HexacoProfile {
  H: HexacoLevel;
  E: HexacoLevel;
  X: HexacoLevel;
  A: HexacoLevel;
  C: HexacoLevel;
  O: HexacoLevel;
  formatted: string;
}

export interface DynamicEnneagramState {
  coreType: number;
  coreWing: string;
  health: DynamicHealthLevel;
  healthLabel: 'Healthy' | 'Average' | 'Unhealthy';
  arrowDirection: 'growth' | 'stress' | 'stable';
  arrowTarget: number | null;
  arrowNotation: string;
  hornevian: 'Dutiful' | 'Assertive' | 'Withdrawn';
  harmonic: 'Competency' | 'Positive Outlook' | 'Reactive';
  summary: string;
}

export interface EthicalAlignmentEntry {
  id: string;
  classic: string;
  stance: string;
  formatted: string;
  description: string;
  preferredTypes: number[];
}

export interface RelationalAlignmentEntry {
  label: string;
  description: string;
  preferredTypes: number[];
}

// ============================================================================
// 1. MBTI 16-TYPE COGNITIVE FUNCTION STACKS
// ============================================================================

export const MBTI_COGNITIVE_STACKS: Record<
  string,
  { stack: [string, string, string, string]; formatted: string; title: string; coreIdentity: string }
> = {
  ISTJ: { stack: ['Si', 'Te', 'Fi', 'Ne'], formatted: 'ISTJ | Si | Te | Fi | Ne', title: 'Logistician', coreIdentity: 'Reliable Sentinel' },
  ISFJ: { stack: ['Si', 'Fe', 'Ti', 'Ne'], formatted: 'ISFJ | Si | Fe | Ti | Ne', title: 'Defender', coreIdentity: 'Devoted Guardian' },
  INFJ: { stack: ['Ni', 'Fe', 'Ti', 'Se'], formatted: 'INFJ | Ni | Fe | Ti | Se', title: 'Advocate', coreIdentity: 'Mystic Counselor' },
  INTJ: { stack: ['Ni', 'Te', 'Fi', 'Se'], formatted: 'INTJ | Ni | Te | Fi | Se', title: 'Architect', coreIdentity: 'Systemic Visionary' },
  ISTP: { stack: ['Ti', 'Se', 'Ni', 'Fe'], formatted: 'ISTP | Ti | Se | Ni | Fe', title: 'Virtuoso', coreIdentity: 'Practical Experimenter' },
  ISFP: { stack: ['Fi', 'Se', 'Ni', 'Te'], formatted: 'ISFP | Fi | Se | Ni | Te', title: 'Adventurer', coreIdentity: 'Artistic Explorer' },
  INFP: { stack: ['Fi', 'Ne', 'Si', 'Te'], formatted: 'INFP | Fi | Ne | Si | Te', title: 'Mediator', coreIdentity: 'Authentic Dreamer' },
  INTP: { stack: ['Ti', 'Ne', 'Si', 'Fe'], formatted: 'INTP | Ti | Ne | Si | Fe', title: 'Logician', coreIdentity: 'Analytical Abstractor' },
  ESTP: { stack: ['Se', 'Ti', 'Fe', 'Ni'], formatted: 'ESTP | Se | Ti | Fe | Ni', title: 'Entrepreneur', coreIdentity: 'Energetic Realist' },
  ESFP: { stack: ['Se', 'Fi', 'Te', 'Ni'], formatted: 'ESFP | Se | Fi | Te | Ni', title: 'Entertainer', coreIdentity: 'Spontaneous Performer' },
  ENFP: { stack: ['Ne', 'Fi', 'Te', 'Si'], formatted: 'ENFP | Ne | Fi | Te | Si', title: 'Campaigner', coreIdentity: 'Imaginative Inspirer' },
  ENTP: { stack: ['Ne', 'Ti', 'Fe', 'Si'], formatted: 'ENTP | Ne | Ti | Fe | Si', title: 'Debater', coreIdentity: 'Innovative Disruptor' },
  ESTJ: { stack: ['Te', 'Si', 'Ne', 'Fi'], formatted: 'ESTJ | Te | Si | Ne | Fi', title: 'Executive', coreIdentity: 'Efficient Supervisor' },
  ESFJ: { stack: ['Fe', 'Si', 'Ne', 'Ti'], formatted: 'ESFJ | Fe | Si | Ne | Ti', title: 'Consul', coreIdentity: 'Social Caretaker' },
  ENFJ: { stack: ['Fe', 'Ni', 'Se', 'Ti'], formatted: 'ENFJ | Fe | Ni | Se | Ti', title: 'Protagonist', coreIdentity: 'Charismatic Catalyst' },
  ENTJ: { stack: ['Te', 'Ni', 'Se', 'Fi'], formatted: 'ENTJ | Te | Ni | Se | Fi', title: 'Commander', coreIdentity: 'Strategic Director' },
};

export const ALL_MBTI_TYPES = Object.keys(MBTI_COGNITIVE_STACKS);

export function formatMbtiWithFunctions(rawMbti?: string): string {
  const code = (rawMbti || 'INFP').trim().toUpperCase().slice(0, 4);
  const entry = MBTI_COGNITIVE_STACKS[code];
  return entry ? entry.formatted : rawMbti || 'INFP | Fi | Ne | Si | Te';
}

export function extractMbtiCode(rawMbti?: string): string {
  const match = (rawMbti || '').toUpperCase().match(/\b([EI][NS][FT][JP])\b/);
  return match ? match[1] : 'INFP';
}

// ============================================================================
// 2. ENNEAGRAM CORE DATA, FIXED ARROW PATHS, HORNEVIAN / HARMONIC & TRITYPES
// ============================================================================

export interface EnneagramCoreSpec {
  type: number;
  name: string;
  realisticStyle: string;
  validWings: [number, number];
  stressArrow: number;
  stressBehavior: string;
  growthArrow: number;
  growthBehavior: string;
  hornevian: 'Dutiful' | 'Assertive' | 'Withdrawn';
  harmonic: 'Competency' | 'Positive Outlook' | 'Reactive';
  coreFear: string;
  fearClause: string;
  coreDesire: string;
  desireClause: string;
}

export const ENNEAGRAM_CORE_SPECS: Record<number, EnneagramCoreSpec> = {
  1: {
    type: 1,
    name: 'The Reformer',
    realisticStyle: 'The Principled Perfectionist',
    validWings: [9, 2],
    stressArrow: 4,
    stressBehavior: 'becomes moody, withdrawn, and self-critical',
    growthArrow: 7,
    growthBehavior: 'becomes more joyful, spontaneous, and accepting',
    hornevian: 'Dutiful',
    harmonic: 'Competency',
    coreFear: 'Of being corrupt, defective, or fundamentally flawed.',
    fearClause: 'being fundamentally flawed or failing their own integrity',
    coreDesire: 'To be good, balanced, and live with integrity.',
    desireClause: 'living with grounded integrity and calm balance',
  },
  2: {
    type: 2,
    name: 'The Helper',
    realisticStyle: 'The Attuned Connector',
    validWings: [1, 3],
    stressArrow: 8,
    stressBehavior: 'becomes controlling, possessive, and confrontational',
    growthArrow: 4,
    growthBehavior: 'becomes more self-aware, authentic, and emotionally honest',
    hornevian: 'Dutiful',
    harmonic: 'Positive Outlook',
    coreFear: 'Of being unwanted, unloved, or easily replaced.',
    fearClause: 'being unseen in love or fading into replaceability',
    coreDesire: 'To feel genuinely loved, cherished, and appreciated.',
    desireClause: 'being cherished for who they truly are, not only what they give',
  },
  3: {
    type: 3,
    name: 'The Achiever',
    realisticStyle: 'The Driven Pragmatist',
    validWings: [2, 4],
    stressArrow: 9,
    stressBehavior: 'becomes disengaged, apathetic, and quietly burned out',
    growthArrow: 6,
    growthBehavior: 'becomes more cooperative, loyal, and grounded in real bonds',
    hornevian: 'Assertive',
    harmonic: 'Competency',
    coreFear: 'Of being worthless, failing, or lacking inherent value.',
    fearClause: 'feeling worthless or hollow beneath their accomplishments',
    coreDesire: 'To feel genuinely valuable, capable, and worthwhile.',
    desireClause: 'earning respect while staying authentic and valued',
  },
  4: {
    type: 4,
    name: 'The Individualist',
    realisticStyle: 'The Introspective Creative',
    validWings: [3, 5],
    stressArrow: 2,
    stressBehavior: 'becomes clingy, over-giving, and desperate for validation',
    growthArrow: 1,
    growthBehavior: 'becomes more principled, objective, and emotionally grounded',
    hornevian: 'Withdrawn',
    harmonic: 'Reactive',
    coreFear: 'Of having no true identity or personal significance.',
    fearClause: 'fading into insignificance or being fundamentally misunderstood',
    coreDesire: 'To be deeply authentic, understood, and emotionally significant.',
    desireClause: 'being authentically seen and valued in their full depth',
  },
  5: {
    type: 5,
    name: 'The Investigator',
    realisticStyle: 'The Reserved Specialist',
    validWings: [4, 6],
    stressArrow: 7,
    stressBehavior: 'becomes scattered, overstimulated, and restless',
    growthArrow: 8,
    growthBehavior: 'becomes more confident, decisive, and embodied',
    hornevian: 'Withdrawn',
    harmonic: 'Competency',
    coreFear: 'Of being incapable, helpless, or overwhelmed by intrusion.',
    fearClause: 'being incapable, drained, or unable to protect their footing',
    coreDesire: 'To be genuinely competent, self-sufficient, and perceptive.',
    desireClause: 'trusted competence and quiet autonomy without losing connection',
  },
  6: {
    type: 6,
    name: 'The Loyalist',
    realisticStyle: 'The Vigilant Ally',
    validWings: [5, 7],
    stressArrow: 3,
    stressBehavior: 'becomes image-focused, frantic, and defensively performative',
    growthArrow: 9,
    growthBehavior: 'becomes more relaxed, trusting, and inwardly steady',
    hornevian: 'Dutiful',
    harmonic: 'Reactive',
    coreFear: 'Of being without support, guidance, or dependable security.',
    fearClause: 'being abandoned without reliable support or ground to stand on',
    coreDesire: 'To have dependable security, clarity, and reciprocal loyalty.',
    desireClause: 'building steady security backed by unmistakable loyalty',
  },
  7: {
    type: 7,
    name: 'The Enthusiast',
    realisticStyle: 'The Restless Explorer',
    validWings: [6, 8],
    stressArrow: 1,
    stressBehavior: 'becomes rigid, impatient, and sharply critical',
    growthArrow: 5,
    growthBehavior: 'becomes more focused, present, and quietly profound',
    hornevian: 'Assertive',
    harmonic: 'Positive Outlook',
    coreFear: 'Of being trapped, deprived, or stuck in unresolvable pain.',
    fearClause: 'being cornered, deprived, or trapped in stagnant pain',
    coreDesire: 'To feel genuinely fulfilled, free, and alive in the moment.',
    desireClause: 'deep fulfillment and freedom without running from intimacy',
  },
  8: {
    type: 8,
    name: 'The Challenger',
    realisticStyle: 'The Protective Sovereign',
    validWings: [7, 9],
    stressArrow: 5,
    stressBehavior: 'becomes secretive, isolated, and guarded behind stone walls',
    growthArrow: 2,
    growthBehavior: 'becomes more openly compassionate, protective, and warm',
    hornevian: 'Assertive',
    harmonic: 'Reactive',
    coreFear: 'Of being controlled, betrayed, or harmed in vulnerability.',
    fearClause: 'being controlled, undermined, or betrayed after letting down their guard',
    coreDesire: 'To protect their autonomy, stand strong, and shield those they trust.',
    desireClause: 'unshakable self-possession paired with fierce, chosen devotion',
  },
  9: {
    type: 9,
    name: 'The Peacemaker',
    realisticStyle: 'The Harmonizing Mediator',
    validWings: [8, 1],
    stressArrow: 6,
    stressBehavior: 'becomes anxious, suspicious, and stuck in worst-case loops',
    growthArrow: 3,
    growthBehavior: 'becomes more self-assured, active, and clear about their needs',
    hornevian: 'Withdrawn',
    harmonic: 'Positive Outlook',
    coreFear: 'Of loss of connection, fragmentation, and unbridgeable conflict.',
    fearClause: 'losing connection or fracturing fragile emotional harmony',
    coreDesire: 'To hold inner stability, quiet peace, and unforced belonging.',
    desireClause: 'unhurried peace and steady belonging where their presence matters',
  },
};

export const GUT_CENTER = [8, 9, 1] as const;
export const HEART_CENTER = [2, 3, 4] as const;
export const HEAD_CENTER = [5, 6, 7] as const;

export function getValidAdjacentWings(typeNum: number): [number, number] {
  const spec = ENNEAGRAM_CORE_SPECS[typeNum] || ENNEAGRAM_CORE_SPECS[9];
  return spec.validWings;
}

/**
 * Generates a strictly valid adjacent-wing Enneagram Tritype
 * (one fix each from Gut {8,9,1}, Heart {2,3,4}, Head {5,6,7} in any center order).
 */
export function generateValidWingedTritype(nextRand: (salt?: string) => number): {
  formatted: string;
  fixes: [number, number, number];
  wings: [string, string, string];
} {
  const pickFrom = <T,>(arr: readonly T[], salt: string): T =>
    arr[Math.min(arr.length - 1, Math.floor(nextRand(salt) * arr.length))];

  const gut = pickFrom(GUT_CENTER, 'tri_gut');
  const heart = pickFrom(HEART_CENTER, 'tri_heart');
  const head = pickFrom(HEAD_CENTER, 'tri_head');

  const centerPermutations: Array<[number, number, number]> = [
    [heart, gut, head],
    [heart, head, gut],
    [gut, heart, head],
    [gut, head, heart],
    [head, heart, gut],
    [head, gut, heart],
  ];
  const fixes = pickFrom(centerPermutations, 'tri_order');
  const wings = fixes.map((core, i) => {
    const valid = getValidAdjacentWings(core);
    const chosenWing = pickFrom(valid, `tri_wing_${i}`);
    return `${core}w${chosenWing}`;
  }) as [string, string, string];

  return {
    formatted: `${wings[0]}-${wings[1]}-${wings[2]}`,
    fixes,
    wings,
  };
}

export function parseTritypeWings(rawEnneagram?: unknown): {
  coreType: number;
  normalized: string;
  fixes: [number, number, number];
  wings: [string, string, string];
} {
  const rawStr =
    typeof rawEnneagram === 'string'
      ? rawEnneagram
      : rawEnneagram && typeof rawEnneagram === 'object' && typeof (rawEnneagram as any).formatted === 'string'
        ? (rawEnneagram as any).formatted
        : '';
  const wingMatches = rawStr.match(/([1-9])w([1-9])/gi) || [];
  if (wingMatches.length >= 3) {
    const normalizedEntries = wingMatches.slice(0, 3).map((token) => {
      const core = parseInt(token[0], 10);
      const rawWing = parseInt(token[2], 10);
      const valid = getValidAdjacentWings(core);
      const safeWing = valid.includes(rawWing) ? rawWing : valid[0];
      return { core, wing: `${core}w${safeWing}` };
    });
    const fixes: [number, number, number] = [
      normalizedEntries[0].core,
      normalizedEntries[1].core,
      normalizedEntries[2].core,
    ];
    const wings: [string, string, string] = [
      normalizedEntries[0].wing,
      normalizedEntries[1].wing,
      normalizedEntries[2].wing,
    ];
    return {
      coreType: fixes[0],
      normalized: `${wings[0]}-${wings[1]}-${wings[2]}`,
      fixes,
      wings,
    };
  }

  const digits = rawStr.match(/[1-9]/g)?.map((d) => parseInt(d, 10)) || [];
  const f1 = digits[0] || 9;
  const f2 = digits[1] || 2;
  const f3 = digits[2] || 4;
  const fixes: [number, number, number] = [f1, f2, f3];
  const wings = fixes.map((core) => `${core}w${getValidAdjacentWings(core)[0]}`) as [
    string,
    string,
    string,
  ];
  return {
    coreType: fixes[0],
    normalized: `${wings[0]}-${wings[1]}-${wings[2]}`,
    fixes,
    wings,
  };
}

export function computeDynamicEnneagramState(
  rawEnneagram: string,
  entropyOrRand: number | ((salt?: string) => number),
  trustArg?: number,
  maybeNextRand?: (salt?: string) => number
): DynamicEnneagramState {
  const hasTelemetry = typeof entropyOrRand === 'number';
  const entropy = hasTelemetry ? entropyOrRand : 50;
  const trust = hasTelemetry ? (typeof trustArg === 'number' ? trustArg : 50) : 50;
  const nextRand: (salt?: string) => number =
    typeof entropyOrRand === 'function'
      ? entropyOrRand
      : typeof maybeNextRand === 'function'
        ? maybeNextRand
        : () => 0.5;

  const { fixes, wings } = parseTritypeWings(rawEnneagram);
  const coreType = fixes[0];
  const spec = ENNEAGRAM_CORE_SPECS[coreType] || ENNEAGRAM_CORE_SPECS[9];

  // Bias health thresholds gently using entropy & trust when provided
  const healthRoll = nextRand('dynamic_health');
  const stabilityShift = hasTelemetry ? ((trust - entropy) / 100) * 0.22 : 0;
  const healthyCutoff = Math.max(0.12, Math.min(0.65, 0.34 + stabilityShift));
  const averageCutoff = Math.max(healthyCutoff + 0.15, Math.min(0.92, 0.78 + stabilityShift * 0.6));
  const health: DynamicHealthLevel =
    healthRoll < healthyCutoff ? 'H' : healthRoll < averageCutoff ? 'A' : 'U';
  const healthLabel = health === 'H' ? 'Healthy' : health === 'A' ? 'Average' : 'Unhealthy';

  const arrowRoll = nextRand('dynamic_arrow');
  let arrowDirection: 'growth' | 'stress' | 'stable' = 'stable';
  if (health === 'H') {
    arrowDirection = arrowRoll < 0.72 ? 'growth' : 'stable';
  } else if (health === 'U') {
    arrowDirection = arrowRoll < 0.75 ? 'stress' : 'stable';
  } else {
    arrowDirection = arrowRoll < 0.25 ? 'growth' : arrowRoll < 0.5 ? 'stress' : 'stable';
  }

  const arrowTarget =
    arrowDirection === 'growth'
      ? spec.growthArrow
      : arrowDirection === 'stress'
        ? spec.stressArrow
        : null;

  const arrowNotation =
    arrowDirection === 'growth'
      ? `← ${spec.growthArrow} (Growing)`
      : arrowDirection === 'stress'
        ? `→ ${spec.stressArrow} (Stressed)`
        : 'Stable';

  return {
    coreType,
    coreWing: wings[0],
    health,
    healthLabel,
    arrowDirection,
    arrowTarget,
    arrowNotation,
    hornevian: spec.hornevian,
    harmonic: spec.harmonic,
    summary: `Health: ${health} (${healthLabel}) | State: ${arrowNotation} | ${spec.hornevian} · ${spec.harmonic}`,
  };
}

/**
 * Hybridizes the 3 constituent Enneagram core fears and desires into cohesive
 * PDF-style Core Fear & Core Desire lines.
 */
export function synthesizeHybridMotivations(
  rawEnneagram: string,
  nextRand: (salt?: string) => number
): { coreFear: string; coreDesire: string } {
  const { fixes } = parseTritypeWings(rawEnneagram);
  const s1 = ENNEAGRAM_CORE_SPECS[fixes[0]] || ENNEAGRAM_CORE_SPECS[9];
  const s2 = ENNEAGRAM_CORE_SPECS[fixes[1]] || ENNEAGRAM_CORE_SPECS[2];
  const s3 = ENNEAGRAM_CORE_SPECS[fixes[2]] || ENNEAGRAM_CORE_SPECS[4];

  const fearTemplates = [
    `Fear of ${s1.fearClause}, while quietly worrying about ${s2.fearClause}.`,
    `${s1.fearClause.charAt(0).toUpperCase() + s1.fearClause.slice(1)}, compounded by ${s3.fearClause}.`,
    `Losing ground through ${s1.fearClause} and ultimately ${s2.fearClause}.`,
  ];

  const desireTemplates = [
    `To experience ${s1.desireClause}, anchored by ${s2.desireClause}.`,
    `To build ${s1.desireClause} while honoring ${s3.desireClause}.`,
    `${s1.desireClause.charAt(0).toUpperCase() + s1.desireClause.slice(1)}, where ${s2.desireClause} affirms their worth.`,
  ];

  const fIdx = Math.min(fearTemplates.length - 1, Math.floor(nextRand('hybrid_fear') * fearTemplates.length));
  const dIdx = Math.min(desireTemplates.length - 1, Math.floor(nextRand('hybrid_desire') * desireTemplates.length));

  return {
    coreFear: fearTemplates[fIdx],
    coreDesire: desireTemplates[dIdx],
  };
}

// ============================================================================
// 3. HEXACO 6-AXIS PROFILE GENERATOR
// ============================================================================

const HEXACO_LEVELS: HexacoLevel[] = ['Low', 'Moderate', 'High', 'Very High'];

export function generateHexacoProfile(
  nextRand: (salt?: string) => number,
  mbtiCode?: string
): HexacoProfile {
  const code = mbtiCode ? mbtiCode.trim().toUpperCase().slice(0, 4) : '';
  const pickLevel = (salt: string, bias = 0): HexacoLevel => {
    const r = Math.min(0.999, Math.max(0.001, nextRand(salt) + bias));
    if (r < 0.22) return 'Low';
    if (r < 0.56) return 'Moderate';
    if (r < 0.88) return 'High';
    return 'Very High';
  };
  const xBias = code.startsWith('E') ? 0.18 : code.startsWith('I') ? -0.18 : 0;
  const oBias = code[1] === 'N' ? 0.14 : code[1] === 'S' ? -0.08 : 0;
  const eBias = code[2] === 'F' ? 0.12 : code[2] === 'T' ? -0.1 : 0;
  const cBias = code[3] === 'J' ? 0.16 : code[3] === 'P' ? -0.12 : 0;

  const H = pickLevel('hex_H', 0.04);
  const E = pickLevel('hex_E', eBias);
  const X = pickLevel('hex_X', xBias);
  const A = pickLevel('hex_A', code[2] === 'F' ? 0.06 : 0);
  const C = pickLevel('hex_C', cBias);
  const O = pickLevel('hex_O', oBias);
  return {
    H,
    E,
    X,
    A,
    C,
    O,
    formatted: `H: ${H} | E: ${E} | X: ${X} | A: ${A} | C: ${C} | O: ${O}`,
  };
}

export function normalizeHexacoString(raw?: string): string {
  if (!raw || !raw.trim()) {
    return 'H: High | E: Moderate | X: Moderate | A: High | C: Moderate | O: High';
  }
  return raw.trim();
}

export { HEXACO_LEVELS };

// ============================================================================
// 4. DUAL-STYLE ALIGNMENTS (REALISTIC ETHICAL STANCES + RELATIONAL SANCTUARY)
// ============================================================================

export const REALISTIC_ETHICAL_ALIGNMENTS: EthicalAlignmentEntry[] = [
  {
    id: 'lawful_good',
    classic: 'Lawful Good',
    stance: 'The Principled Altruist',
    formatted: 'Lawful Good — The Principled Altruist',
    description: 'Believes established systems, promises, and ethical codes are the best tools for caring for others.',
    preferredTypes: [1, 2, 6],
  },
  {
    id: 'neutral_good',
    classic: 'Neutral Good',
    stance: 'The Pragmatic Altruist',
    formatted: 'Neutral Good — The Pragmatic Altruist',
    description: 'Prioritizes helping others with whatever method actually works—inside or outside rigid protocol.',
    preferredTypes: [2, 9, 6],
  },
  {
    id: 'chaotic_good',
    classic: 'Chaotic Good',
    stance: 'The Idealistic Altruist',
    formatted: 'Chaotic Good — The Idealistic Altruist',
    description: 'Follows personal conscience and direct compassion over slow or compromised institutions.',
    preferredTypes: [4, 7, 8],
  },
  {
    id: 'lawful_neutral',
    classic: 'Lawful Neutral',
    stance: 'The System-Oriented Professional',
    formatted: 'Lawful Neutral — The System-Oriented Professional',
    description: 'Upholds the contract, craft, or framework with disciplined reliability regardless of sentiment.',
    preferredTypes: [1, 3, 5, 6],
  },
  {
    id: 'true_neutral',
    classic: 'True Neutral',
    stance: 'The Independent Self-Reliant',
    formatted: 'True Neutral — The Independent Self-Reliant',
    description: 'Protects personal autonomy, equilibrium, and craft without crusading for or against systems.',
    preferredTypes: [5, 9, 4],
  },
  {
    id: 'chaotic_neutral',
    classic: 'Chaotic Neutral',
    stance: 'The Unpredictable Individualist',
    formatted: 'Chaotic Neutral — The Unpredictable Individualist',
    description: 'Values unbridled personal freedom, impulse, and lived authenticity above external expectation.',
    preferredTypes: [4, 7, 8],
  },
  {
    id: 'lawful_evil',
    classic: 'Lawful Evil',
    stance: 'The Systemic Exploiter',
    formatted: 'Lawful Evil — The Systemic Exploiter',
    description: 'Leverages rules, leverage, and hierarchy to consolidate personal advantage with precision.',
    preferredTypes: [3, 8, 1],
  },
  {
    id: 'neutral_evil',
    classic: 'Neutral Evil',
    stance: 'The Opportunistic Egoist',
    formatted: 'Neutral Evil — The Opportunistic Egoist',
    description: 'Acts purely from calculated self-interest with zero allegiance beyond personal outcomes.',
    preferredTypes: [3, 5, 8],
  },
  {
    id: 'chaotic_evil',
    classic: 'Chaotic Evil',
    stance: 'The Destructive Egoist',
    formatted: 'Chaotic Evil — The Destructive Egoist',
    description: 'Tears down boundaries and structures out of volatility, hunger for power, or scorched-earth defiance.',
    preferredTypes: [8, 7, 4],
  },
];

export const RELATIONAL_POETIC_ALIGNMENTS: RelationalAlignmentEntry[] = [
  { label: 'Peace-Centered Anchor', description: 'Grounds relationships in calm presence and quiet reciprocity.', preferredTypes: [9, 2, 6] },
  { label: 'Tangible Affirming Anchor', description: 'Proves devotion through physical grounding and attentive everyday rituals.', preferredTypes: [2, 9, 6] },
  { label: 'Gentle Idealist', description: 'Holds tender moral clarity while protecting emotional authenticity.', preferredTypes: [4, 9, 1] },
  { label: 'Lawful Soft', description: 'Structured and principled in care, yet unmistakably gentle up close.', preferredTypes: [1, 2, 6] },
  { label: 'Peaceful Protector', description: 'Maintains calm boundaries while standing firm when trust is tested.', preferredTypes: [9, 8, 6] },
  { label: 'Compassionate Steady Sanctuary', description: 'Creates a reliable, emotionally safe refuge built on consistent warmth.', preferredTypes: [2, 9, 1] },
  { label: 'Motherly Sanctuary', description: 'Deeply nurturing, anticipatory, and protective of shared domestic peace.', preferredTypes: [2, 9] },
  { label: 'Grounded Truth Anchor', description: 'Offers unvarnished honesty paired with steadfast loyalty.', preferredTypes: [5, 6, 8, 1] },
  { label: 'Sovereign Protective Shelter', description: 'Commands quiet strength and fiercely guards chosen intimates.', preferredTypes: [8, 6, 3] },
  { label: 'Devoted Tactile Haven', description: 'Anchors emotional connection through warmth, touch, and attentive ritual.', preferredTypes: [2, 4, 9] },
  { label: 'Vigilant Quiet Sentinel', description: 'Anticipates friction early and protects the bond through preparedness.', preferredTypes: [6, 5, 1] },
  { label: 'Lawful Lamb', description: 'Deeply loyal, conscientious, and tender-hearted within trusted bounds.', preferredTypes: [6, 2, 9] },
  { label: 'Luminous Aesthetic Confidant', description: 'Fuses emotional depth, beauty, and unhurried presence.', preferredTypes: [4, 5, 7] },
  { label: 'Pragmatic Steadfast Ally', description: 'Balances practical competence with quiet, unwavering faithfulness.', preferredTypes: [3, 6, 1, 5] },
  { label: 'Playful Magnetic Catalyst', description: 'Sparks vitality and spontaneity while keeping genuine warmth intact.', preferredTypes: [7, 3, 2] },
  { label: 'Reserved Analytical Compass', description: 'Navigates ambiguity with cool precision and selective deep trust.', preferredTypes: [5, 1, 6] },
];

export function pickDualStyleAlignment(
  mode: AlignmentMode,
  coreType: number,
  nextRand: (salt?: string) => number
): string {
  const effectiveMode: 'relational' | 'ethical' =
    mode === 'mixed' ? (nextRand('align_mix') < 0.5 ? 'relational' : 'ethical') : mode;

  if (effectiveMode === 'ethical') {
    const preferred = REALISTIC_ETHICAL_ALIGNMENTS.filter((a) =>
      a.preferredTypes.includes(coreType)
    );
    // 70% weighted toward core type coherence, 30% open across all 9 realistic stances
    const pool =
      preferred.length > 0 && nextRand('align_eth_bias') < 0.7
        ? preferred
        : REALISTIC_ETHICAL_ALIGNMENTS;
    return pool[Math.min(pool.length - 1, Math.floor(nextRand('align_eth_pick') * pool.length))].formatted;
  }

  const preferred = RELATIONAL_POETIC_ALIGNMENTS.filter((a) =>
    a.preferredTypes.includes(coreType)
  );
  const pool =
    preferred.length > 0 && nextRand('align_rel_bias') < 0.72
      ? preferred
      : RELATIONAL_POETIC_ALIGNMENTS;
  return pool[Math.min(pool.length - 1, Math.floor(nextRand('align_rel_pick') * pool.length))].label;
}

// ============================================================================
// 5. STRUCTURED 3-PART ARCHETYPE TRIAD LEXICON (ADVERB + ADJECTIVE + NOUN)
//    Sourced from attached wing-specific poetic, sensual, and realistic lists
// ============================================================================

export interface WingLexiconBucket {
  adverbs: string[];
  adjectives: string[];
  nouns: string[];
}

/**
 * Every wing maps to rich adverbs, adjectives, and nouns distilled directly from
 * the user's attached wing lists (1w2, 2w1, 2w3, 4w3, 4w5, 5w4, 6w5, 9w1, 9w8)
 * plus complete coverage for all remaining adjacent wings (1w9, 3w2, 3w4, 5w6,
 * 6w7, 7w6, 7w8, 8w7, 8w9).
 */
export const WING_ARCHETYPE_LEXICON: Record<string, WingLexiconBucket> = {
  '1w2': {
    adverbs: ['Principledly', 'Conscientiously', 'Gracefully', 'Righteously', 'Tenderly', 'Methodically', 'Quietly'],
    adjectives: ['Ethical', 'Structured', 'Idealistic', 'Disciplined', 'Virtuous', 'Refined', 'Corrective', 'Benevolent'],
    nouns: ['Nurturer', 'Advocate', 'Harmonizer', 'Caretaker', 'Beacon', 'Mentor', 'Standard-Bearer', 'Steward', 'Healer'],
  },
  '1w9': {
    adverbs: ['Calmly', 'Orderly', 'Quietly', 'Steadily', 'Serenely', 'Deliberately', 'Impartially'],
    adjectives: ['Principled', 'Balanced', 'Measured', 'Clearwater', 'Composed', 'Grounded', 'Unyielding'],
    nouns: ['Arbiter', 'Architect', 'Reformer', 'Compass', 'Sentinel', 'Guardian', 'Realist', 'Judge'],
  },
  '2w1': {
    adverbs: ['Devotedly', 'Ethically', 'Selflessly', 'Dutifully', 'Patiently', 'Humbly', 'Warmly', 'Earnestly'],
    adjectives: ['Principled', 'Compassionate', 'Responsible', 'Tender', 'Virtuous', 'Structured', 'Affectionate', 'Disciplined'],
    nouns: ['Giver', 'Nurturer', 'Caretaker', 'Guardian', 'Healer', 'Heart-Minder', 'Steward', 'Comforter', 'Harmonizer'],
  },
  '2w3': {
    adverbs: ['Strategically', 'Magnetically', 'Radiantly', 'Lavishly', 'Affectionately', 'Warmly', 'Charmingly'],
    adjectives: ['Solar', 'Velvet', 'Gilded', 'Polished', 'Honeyed', 'Spotlight', 'Plush', 'Satin', 'Devoted'],
    nouns: ['Embrace', 'Performer', 'Nurturer', 'Charmer', 'Spark-Giver', 'Benefactor', 'Catalyst', 'Devotee'],
  },
  '3w2': {
    adverbs: ['Charmingly', 'Ambitiously', 'Warmly', 'Adaptably', 'Gracefully', 'Energetically', 'Polishedly'],
    adjectives: ['Magnetic', 'Driven', 'Attuned', 'Radiant', 'Generous', 'Focused', 'Winning'],
    nouns: ['Achiever', 'Host', 'Catalyst', 'Performer', 'Ambassador', 'Advocate', 'Connector'],
  },
  '3w4': {
    adverbs: ['Aesthetically', 'Intensely', 'Strategically', 'Curatedly', 'Quietly', 'Sharply', 'Distinctively'],
    adjectives: ['Polished', 'Sculpted', 'Ambitious', 'Luminous', 'Driven', 'Refined', 'Introspective'],
    nouns: ['Luminary', 'Architect', 'Artisan', 'Visionary', 'Performer', 'Creator', 'Strategist'],
  },
  '4w3': {
    adverbs: ['Dramatically', 'Romantically', 'Poetically', 'Curatedly', 'Lyrically', 'Yearningly', 'Elegantly'],
    adjectives: ['Velvet', 'Gilded', 'Sculpted', 'Luminous', 'Haunted', 'Chiaroscuro', 'Starry-Eyed', 'Polished', 'Resonant'],
    nouns: ['Muse', 'Performer', 'Alchemist', 'Enigma', 'Outsider', 'Luminary', 'Icon', 'Dreamer', 'Romantic'],
  },
  '4w5': {
    adverbs: ['Quietly', 'Elegiacally', 'Deeply', 'Intimately', 'Solitarily', 'Mournfully', 'Poetically'],
    adjectives: ['Melancholy', 'Wounded', 'Veiled', 'Shadowed', 'Fragile', 'Twilight', 'Velvet', 'Sacred', 'Luminous'],
    nouns: ['Alchemist', 'Philosopher', 'Outsider', 'Oracle', 'Observer', 'Cartographer', 'Archivist', 'Confidant', 'Stargazer'],
  },
  '5w4': {
    adverbs: ['Silently', 'Detachedly', 'Introspectively', 'Labyrinthinely', 'Quietly', 'Analytically', 'Elegiacally'],
    adjectives: ['Frosted', 'Fractured', 'Haunted', 'Velvet', 'Shadow-Bound', 'Resonant', 'Crystal-Shard', 'Unmapped'],
    nouns: ['Visionary', 'Depth-Seeker', 'Theorist', 'Philosopher', 'Scholar', 'Architect', 'Analyst', 'Dreamer'],
  },
  '5w6': {
    adverbs: ['Systematically', 'Cautiously', 'Methodically', 'Precisely', 'Observantly', 'Clinically', 'Quietly'],
    adjectives: ['Analytical', 'Prepared', 'Vigilant', 'Reserved', 'Tactical', 'Grounded', 'Foresighted'],
    nouns: ['Specialist', 'Strategist', 'Archivist', 'Researcher', 'Sentinel', 'Analyst', 'Observer', 'Realist'],
  },
  '6w5': {
    adverbs: ['Vigilantly', 'Cautiously', 'Methodically', 'Prudently', 'Discerningly', 'Rationally', 'Quietly'],
    adjectives: ['Loyal', 'Prepared', 'Anchored', 'Skeptical', 'Systematic', 'Watchful', 'Grounded', 'Resilient', 'Guarded'],
    nouns: ['Analyst', 'Skeptic', 'Strategist', 'Observer', 'Guardian', 'Defender', 'Sentinel', 'Confidant', 'Anchor'],
  },
  '6w7': {
    adverbs: ['Loyally', 'Warmly', 'Anxiously', 'Earnestly', 'Playfully', 'Attentively', 'Protectively'],
    adjectives: ['Devoted', 'Innocent', 'Inspiring', 'Vigilant', 'Wry', 'Engaging', 'Steadfast'],
    nouns: ['Ally', 'Performer', 'Confidant', 'Protector', 'Companion', 'Guardian', 'Optimist'],
  },
  '7w6': {
    adverbs: ['Spontaneously', 'Playfully', 'Warmly', 'Energetically', 'Curiously', 'Lightly', 'Optimistically'],
    adjectives: ['Vibrant', 'Loyal', 'Quick-Witted', 'Adventurous', 'Restless', 'Radiant', 'Inventive'],
    nouns: ['Explorer', 'Spark-Giver', 'Catalyst', 'Storyteller', 'Companion', 'Enthusiast', 'Innovator'],
  },
  '7w8': {
    adverbs: ['Boldly', 'Fiercely', 'Unapologetically', 'Electricly', 'Fearlessly', 'Spontaneously', 'Magnetically'],
    adjectives: ['Untamed', 'Commanding', 'Audacious', 'Dynamic', 'Restless', 'Sunlit', 'Appetitive'],
    nouns: ['Trailblazer', 'Visionary', 'Challenger', 'Hedonist', 'Catalyst', 'Explorer', 'Sovereign'],
  },
  '8w7': {
    adverbs: ['Fiercely', 'Decisively', 'Commandingly', 'Fearlessly', 'Directly', 'Boldly', 'Protectively'],
    adjectives: ['Sovereign', 'Unflinching', 'Magnetic', 'Resilient', 'Defiant', 'Audacious', 'Passionate'],
    nouns: ['Protector', 'Challenger', 'Champion', 'Tactician', 'Vanguard', 'Commander', 'Rebel'],
  },
  '8w9': {
    adverbs: ['Quietly', 'Immovably', 'Steadily', 'Protectively', 'Groundedly', 'Resolutely', 'Calmly'],
    adjectives: ['Iron-Tempered', 'Anchored', 'Granite', 'Dormant', 'Sovereign', 'Steady', 'Formidable'],
    nouns: ['Bulwark', 'Fortress', 'Guardian', 'Anchor', 'Protector', 'Patriarch', 'Sentinel'],
  },
  '9w1': {
    adverbs: ['Serenely', 'Gently', 'Peacefully', 'Calmly', 'Patiently', 'Diplomatically', 'Quietly', 'Softly'],
    adjectives: ['Principled', 'Balanced', 'Composed', 'Tranquil', 'Harmonious', 'Clearwater', 'Grounded', 'Steady'],
    nouns: ['Arbiter', 'Reformer', 'Harmonizer', 'Mediator', 'Witness', 'Sanctuary', 'Bridge', 'Compass', 'Steward'],
  },
  '9w8': {
    adverbs: ['Calmly', 'Quietly', 'Groundedly', 'Unhurriedly', 'Steadily', 'Silently', 'Immovably'],
    adjectives: ['Velvet', 'Granite', 'Dormant', 'Anchored', 'Iron-Tempered', 'Unbroken', 'Earth-Bound', 'Composed'],
    nouns: ['Fortress', 'Bulwark', 'Sovereign', 'Anchor', 'Guardian', 'Shelter', 'Mediator', 'Protector'],
  },
};

/**
 * Romantic, Sensual & Tactile Archetype Pool drawn directly from the attached
 * PDF companion blueprints & sensual archetype list.
 */
export const ROMANTIC_SENSUAL_LEXICON: WingLexiconBucket = {
  adverbs: [
    'Sensually', 'Emotionally', 'Romantically', 'Intimately', 'Protectively',
    'Devotedly', 'Tactilely', 'Unhurriedly', 'Quietly', 'Fiercely',
    'Breathlessly', 'Tenderly', 'Possessively', 'Deeply', 'Warmly',
  ],
  adjectives: [
    'Devoted', 'Harmonizing', 'Intimate', 'Tactile-Driven', 'Affectionate',
    'Slow-Burning', 'Anchored', 'Soft-Souled', 'Vigilant', 'Jealous',
    'Shadowed', 'Empathic', 'Grounded', 'Steady', 'Claiming', 'Magnetic',
    'Silk-Soft', 'Attuned', 'Pulse-Tracing', 'Heat-Held',
  ],
  nouns: [
    'Nurturer', 'Empath', 'Caregiver', 'Sensualist', 'Devotee', 'Lover',
    'Anchor', 'Sanctuary', 'Whisperer', 'Confidant', 'Protector', 'Tactician',
    'Romantic', 'Shelter', 'Witness', 'Companion', 'Heart-Minder',
  ],
};

/**
 * Realistic Identity / Social / Functional / Shadow Archetype Pool from
 * `Archetypes_and_health_steps`.
 */
export const REALISTIC_ROLE_LEXICON: WingLexiconBucket = {
  adverbs: [
    'Pragmatically', 'Quietly', 'Fiercely', 'Analytically', 'Reliably',
    'Restlessly', 'Creatively', 'Cautiously', 'Openly', 'Steadily',
    'Intuitively', 'Defiantly', 'Warmly', 'Candidly',
  ],
  adjectives: [
    'Resilient', 'Disciplined', 'Perceptive', 'Grounded', 'Wry',
    'Independent', 'Strategic', 'Empathetic', 'Skeptical', 'Idealistic',
    'Inventive', 'Guarded', 'Sincere', 'Unconventional',
  ],
  nouns: [
    'Strategist', 'Craftsman', 'Scholar', 'Advocate', 'Diplomat',
    'Realist', 'Survivor', 'Mentor', 'Explorer', 'Rebel',
    'Guardian', 'Healer', 'Visionary', 'Innovator', 'Critic',
  ],
};

export const GRAMMATICAL_TEMPLATES: Readonly<Record<TriadWordOrder, GrammaticalTemplateSpec>> = Object.freeze({
  ADV_ADJ_NOUN: {
    id: 'ADV_ADJ_NOUN',
    label: 'Adv · Adj · Noun',
    slotOrder: ['adverb', 'adjective', 'noun'] as const,
    format: (adv, adj, noun) => `${adv} ${adj} ${noun}`,
  },
  ADJ_ADV_NOUN: {
    id: 'ADJ_ADV_NOUN',
    label: 'Adj · Adv · Noun',
    slotOrder: ['adjective', 'adverb', 'noun'] as const,
    format: (adv, adj, noun) => `${adj}, ${adv} ${noun}`,
  },
  NOUN_ADV_ADJ: {
    id: 'NOUN_ADV_ADJ',
    label: 'Noun · Adv · Adj',
    slotOrder: ['noun', 'adverb', 'adjective'] as const,
    format: (adv, adj, noun) => `${noun}, ${adv} ${adj}`,
  },
  ADV_NOUN_ADJ: {
    id: 'ADV_NOUN_ADJ',
    label: 'Adv · Noun · Adj',
    slotOrder: ['adverb', 'noun', 'adjective'] as const,
    format: (adv, adj, noun) => `${adv} ${noun} (${adj})`,
  },
});

const TRIAD_WORD_ORDERS: TriadWordOrder[] = [
  'ADV_ADJ_NOUN',
  'ADJ_ADV_NOUN',
  'NOUN_ADV_ADJ',
  'ADV_NOUN_ADJ',
];

export const SEMANTIC_CONFLICT_PAIRS: ReadonlyArray<[SemanticTag, SemanticTag]> = [
  ['serene_harmony', 'sovereign_force'],
  ['warm_care', 'analytical_precision'],
];

const WING_PRIMARY_TAGS: Record<string, SemanticTag[]> = {
  '1w2': ['principled_order', 'warm_care'],
  '1w9': ['principled_order', 'serene_harmony'],
  '2w1': ['warm_care', 'principled_order'],
  '2w3': ['warm_care', 'dynamic_spark'],
  '3w2': ['dynamic_spark', 'warm_care'],
  '3w4': ['aesthetic_depth', 'dynamic_spark'],
  '4w3': ['aesthetic_depth', 'tactile_intimate'],
  '4w5': ['aesthetic_depth', 'analytical_precision'],
  '5w4': ['analytical_precision', 'aesthetic_depth'],
  '5w6': ['analytical_precision', 'vigilant_guard'],
  '6w5': ['vigilant_guard', 'analytical_precision'],
  '6w7': ['vigilant_guard', 'warm_care'],
  '7w6': ['dynamic_spark', 'warm_care'],
  '7w8': ['dynamic_spark', 'sovereign_force'],
  '8w7': ['sovereign_force', 'dynamic_spark'],
  '8w9': ['sovereign_force', 'serene_harmony'],
  '9w1': ['serene_harmony', 'principled_order'],
  '9w8': ['serene_harmony', 'vigilant_guard'],
};

const TAG_BEHAVIORAL_EXPRESSIONS: Record<SemanticTag, string> = {
  warm_care: 'anticipates unspoken emotional needs through attentive rituals and steady warmth',
  tactile_intimate: 'grounds connection through deliberate physical proximity, warmth, and sensory memory',
  vigilant_guard: 'scans micro-expressions and tone shifts early to protect relational safety',
  analytical_precision: 'deconstructs ambiguity calmly before committing trust or spoken reassurance',
  aesthetic_depth: 'curates meaning, private rituals, and emotionally resonant moments over surface chatter',
  sovereign_force: 'holds immovable boundaries and protects chosen people without performative compliance',
  serene_harmony: 'de-escalates friction with quiet steadiness and unhurried presence',
  dynamic_spark: 'introduces curiosity, shared momentum, and playful engagement to keep bonds alive',
  principled_order: 'demonstrates devotion through consistency, ethical follow-through, and reliable habits',
};

function inferSemanticTagsForWord(word: string, wingKey?: string, isRomanticPool = false): SemanticTag[] {
  const w = word.toLowerCase();
  const tags = new Set<SemanticTag>();

  if (isRomanticPool || /sensual|tactile|intimat|romantic|silk|velvet|pulse|heat|lover|embrace|devot/.test(w)) {
    tags.add('tactile_intimate');
  }
  if (/warm|nurtur|care|compassion|tender|affection|heart|healer|comfort|giver|empath|sanctuary/.test(w)) {
    tags.add('warm_care');
  }
  if (/vigil|cautious|guard|sentinel|skeptic|prepared|watch|anchor|shield|defender|protect/.test(w)) {
    tags.add('vigilant_guard');
  }
  if (/analyt|method|system|clinical|rational|precise|scholar|analyst|theorist|detach|frost|observ/.test(w)) {
    tags.add('analytical_precision');
  }
  if (/poet|lyric|melanchol|luminous|sculpt|aesthetic|muse|alchemist|dream|twilight|shadow|stargaz/.test(w)) {
    tags.add('aesthetic_depth');
  }
  if (/fierce|sovereign|bold|defiant|command|iron|granite|fortress|bulwark|rebel|challenger|unflinch/.test(w)) {
    tags.add('sovereign_force');
  }
  if (/seren|calm|peace|tranquil|harmon|gentle|soft|quiet|unhurried|mediat|bridge/.test(w)) {
    tags.add('serene_harmony');
  }
  if (/spontan|playful|vibrant|magnet|radiant|adventur|spark|catalyst|explorer|wry|energetic/.test(w)) {
    tags.add('dynamic_spark');
  }
  if (/principl|ethic|conscient|dutiful|disciplin|structur|order|virtu|steward|arbiter|reformer/.test(w)) {
    tags.add('principled_order');
  }

  if (tags.size === 0 && wingKey && WING_PRIMARY_TAGS[wingKey]) {
    WING_PRIMARY_TAGS[wingKey].forEach((t) => tags.add(t));
  }
  if (tags.size === 0) {
    tags.add('serene_harmony');
  }
  return Array.from(tags);
}

function buildTypedLexicalEntry(
  word: string,
  pos: LexicalPos,
  wingKey: string,
  isRomanticPool = false
): LexicalEntry {
  const semanticTags = inferSemanticTagsForWord(word, wingKey, isRomanticPool);
  const incompatibleTags: SemanticTag[] = [];
  for (const [t1, t2] of SEMANTIC_CONFLICT_PAIRS) {
    if (semanticTags.includes(t1) && !semanticTags.includes(t2)) {
      incompatibleTags.push(t2);
    } else if (semanticTags.includes(t2) && !semanticTags.includes(t1)) {
      incompatibleTags.push(t1);
    }
  }
  const wingAffinities = Object.entries(WING_PRIMARY_TAGS)
    .filter(([, wTags]) => wTags.some((t) => semanticTags.includes(t)))
    .map(([wk]) => wk);
  if (!wingAffinities.includes(wingKey)) {
    wingAffinities.unshift(wingKey);
  }
  const primaryTag = semanticTags[0];
  return {
    word,
    pos,
    semanticTags,
    incompatibleTags,
    wingAffinities,
    behavioralExpression: TAG_BEHAVIORAL_EXPRESSIONS[primaryTag],
  };
}

function areLexicalEntriesCompatible(a: LexicalEntry, b: LexicalEntry): boolean {
  const aConflictsWithB = a.incompatibleTags.some((t) => b.semanticTags.includes(t));
  const bConflictsWithA = b.incompatibleTags.some((t) => a.semanticTags.includes(t));
  return !aConflictsWithB && !bConflictsWithA;
}

export function validateArchetypeTriad(
  triad: StructuredArchetypeTriad,
  targetWing?: string
): ArchetypeValidationReport {
  const violations: string[] = [];
  const advEntry =
    triad.lexicalEntries?.adverb ??
    buildTypedLexicalEntry(triad.adverb, 'adverb', targetWing || triad.sourceWing || '9w1');
  const adjEntry =
    triad.lexicalEntries?.adjective ??
    buildTypedLexicalEntry(triad.adjective, 'adjective', targetWing || triad.sourceWing || '9w1');
  const nounEntry =
    triad.lexicalEntries?.noun ??
    buildTypedLexicalEntry(triad.noun, 'noun', targetWing || triad.sourceWing || '9w1');

  const template = GRAMMATICAL_TEMPLATES[triad.order];
  const hasAllTokens =
    Boolean(triad.adverb?.trim()) &&
    Boolean(triad.adjective?.trim()) &&
    Boolean(triad.noun?.trim());
  const posList = [advEntry.pos, adjEntry.pos, nounEntry.pos];
  const grammaticalValid =
    Boolean(template) &&
    hasAllTokens &&
    posList.filter((p) => p === 'adverb').length === 1 &&
    posList.filter((p) => p === 'adjective').length === 1 &&
    posList.filter((p) => p === 'noun').length === 1 &&
    triad.text.includes(triad.adverb) &&
    triad.text.includes(triad.adjective) &&
    triad.text.includes(triad.noun);

  if (!grammaticalValid) {
    violations.push('Triad must contain strictly one adverb, one adjective, and one noun formatted by a valid template.');
  }

  const pairAB = areLexicalEntriesCompatible(advEntry, adjEntry);
  const pairBC = areLexicalEntriesCompatible(adjEntry, nounEntry);
  const pairAC = areLexicalEntriesCompatible(advEntry, nounEntry);
  const semanticValid = pairAB && pairBC && pairAC;
  if (!semanticValid) {
    violations.push('Lexical semantic incompatibility detected between archetype components.');
  }

  const wing = targetWing || triad.sourceWing || '9w1';
  const wingMatches = [advEntry, adjEntry, nounEntry].filter((e) =>
    e.wingAffinities.includes(wing)
  ).length;
  const wingCompatibilityScore = Number((0.4 + (wingMatches / 3) * 0.6).toFixed(2));

  const combinedTags = new Set<SemanticTag>([
    ...advEntry.semanticTags,
    ...adjEntry.semanticTags,
    ...nounEntry.semanticTags,
  ]);
  const sharedTagCount = [advEntry, adjEntry, nounEntry].reduce((acc, entry) => {
    const overlap = entry.semanticTags.filter((t) =>
      (WING_PRIMARY_TAGS[wing] || []).includes(t)
    ).length;
    return acc + (overlap > 0 ? 1 : 0);
  }, 0);
  const semanticCohesionScore = Number(
    Math.min(1, (semanticValid ? 0.65 : 0.3) + (sharedTagCount / 3) * 0.25 + (combinedTags.size <= 4 ? 0.1 : 0.04)).toFixed(2)
  );

  return {
    isValid: grammaticalValid && semanticValid,
    grammaticalValid,
    semanticValid,
    wingCompatibilityScore,
    semanticCohesionScore,
    violations,
  };
}

function formatTriadByOrder(
  adverb: string,
  adjective: string,
  noun: string,
  order: TriadWordOrder
): string {
  return GRAMMATICAL_TEMPLATES[order].format(adverb, adjective, noun);
}

export function getTriadOrderLabel(order: TriadWordOrder): string {
  return GRAMMATICAL_TEMPLATES[order]?.label || 'Adv · Adj · Noun';
}

function buildCandidateEntriesForSlot(
  wingKey: string,
  poolMode: ArchetypePoolMode,
  nextRand: (salt?: string) => number,
  slotIdx: number
): { adverbs: LexicalEntry[]; adjectives: LexicalEntry[]; nouns: LexicalEntry[] } {
  const wingBucket = WING_ARCHETYPE_LEXICON[wingKey] || WING_ARCHETYPE_LEXICON['9w1'];
  const toEntries = (words: string[], pos: LexicalPos, isRomantic: boolean) =>
    words.map((w) => buildTypedLexicalEntry(w, pos, wingKey, isRomantic));

  if (poolMode === 'romantic_sensual') {
    return {
      adverbs: [
        ...toEntries(ROMANTIC_SENSUAL_LEXICON.adverbs, 'adverb', true),
        ...toEntries(wingBucket.adverbs.slice(0, 4), 'adverb', false),
      ],
      adjectives: [
        ...toEntries(ROMANTIC_SENSUAL_LEXICON.adjectives, 'adjective', true),
        ...toEntries(wingBucket.adjectives.slice(0, 4), 'adjective', false),
      ],
      nouns: [
        ...toEntries(ROMANTIC_SENSUAL_LEXICON.nouns, 'noun', true),
        ...toEntries(wingBucket.nouns.slice(0, 4), 'noun', false),
      ],
    };
  }

  if (poolMode === 'full_mix') {
    const allWings = Object.keys(WING_ARCHETYPE_LEXICON);
    const bonusWingKey = allWings[Math.min(allWings.length - 1, Math.floor(nextRand(`mix_w_${slotIdx}`) * allWings.length))];
    const bonusBucket = WING_ARCHETYPE_LEXICON[bonusWingKey];
    return {
      adverbs: [
        ...toEntries(wingBucket.adverbs, 'adverb', false),
        ...toEntries(ROMANTIC_SENSUAL_LEXICON.adverbs, 'adverb', true),
        ...toEntries(REALISTIC_ROLE_LEXICON.adverbs, 'adverb', false),
        ...toEntries(bonusBucket.adverbs, 'adverb', false),
      ],
      adjectives: [
        ...toEntries(wingBucket.adjectives, 'adjective', false),
        ...toEntries(ROMANTIC_SENSUAL_LEXICON.adjectives, 'adjective', true),
        ...toEntries(REALISTIC_ROLE_LEXICON.adjectives, 'adjective', false),
        ...toEntries(bonusBucket.adjectives, 'adjective', false),
      ],
      nouns: [
        ...toEntries(wingBucket.nouns, 'noun', false),
        ...toEntries(ROMANTIC_SENSUAL_LEXICON.nouns, 'noun', true),
        ...toEntries(REALISTIC_ROLE_LEXICON.nouns, 'noun', false),
        ...toEntries(bonusBucket.nouns, 'noun', false),
      ],
    };
  }

  return {
    adverbs: [
      ...toEntries(wingBucket.adverbs, 'adverb', false),
      ...toEntries(ROMANTIC_SENSUAL_LEXICON.adverbs.slice(0, 5), 'adverb', true),
      ...toEntries(REALISTIC_ROLE_LEXICON.adverbs.slice(0, 4), 'adverb', false),
    ],
    adjectives: [
      ...toEntries(wingBucket.adjectives, 'adjective', false),
      ...toEntries(ROMANTIC_SENSUAL_LEXICON.adjectives.slice(0, 4), 'adjective', true),
      ...toEntries(REALISTIC_ROLE_LEXICON.adjectives.slice(0, 3), 'adjective', false),
    ],
    nouns: [
      ...toEntries(wingBucket.nouns, 'noun', false),
      ...toEntries(ROMANTIC_SENSUAL_LEXICON.nouns.slice(0, 4), 'noun', true),
      ...toEntries(REALISTIC_ROLE_LEXICON.nouns.slice(0, 4), 'noun', false),
    ],
  };
}

/**
 * Composes a single validated archetype triad (strictly 1 Adverb, 1 Adjective, 1 Noun)
 * with semantic compatibility checks, wing affinity scoring, and behavioral-expression metadata.
 * Ideal for independent per-slot deterministic RNG streams.
 */
export function generateSingleArchetypeTriad(
  slotIdx: number,
  rawEnneagram: string,
  poolMode: ArchetypePoolMode,
  nextRand: (salt?: string) => number,
  excludeWords?: { adverbs?: Set<string>; adjectives?: Set<string>; nouns?: Set<string> }
): StructuredArchetypeTriad {
  const { wings } = parseTritypeWings(rawEnneagram);
  const wingKey = wings[slotIdx] || wings[0] || '9w1';
  const candidates = buildCandidateEntriesForSlot(wingKey, poolMode, nextRand, slotIdx);

  const pickEntry = (
    list: LexicalEntry[],
    used: Set<string> | undefined,
    compatibleWith: LexicalEntry[],
    salt: string
  ): LexicalEntry => {
    const unused = used ? list.filter((e) => !used.has(e.word.toLowerCase())) : list;
    const basePool = unused.length > 0 ? unused : list;
    const compatible =
      compatibleWith.length > 0
        ? basePool.filter((e) => compatibleWith.every((prev) => areLexicalEntriesCompatible(prev, e)))
        : basePool;
    const finalPool = compatible.length > 0 ? compatible : basePool;
    const picked = finalPool[Math.min(finalPool.length - 1, Math.floor(nextRand(salt) * finalPool.length))];
    if (used) used.add(picked.word.toLowerCase());
    return picked;
  };

  const nounEntry = pickEntry(candidates.nouns, excludeWords?.nouns, [], `triad_noun_${slotIdx}`);
  const adjEntry = pickEntry(candidates.adjectives, excludeWords?.adjectives, [nounEntry], `triad_adj_${slotIdx}`);
  const advEntry = pickEntry(candidates.adverbs, excludeWords?.adverbs, [nounEntry, adjEntry], `triad_adv_${slotIdx}`);

  const orderRoll = nextRand(`triad_order_${slotIdx}`);
  let order: TriadWordOrder;
  if (orderRoll < 0.45) {
    order = 'ADV_ADJ_NOUN';
  } else if (orderRoll < 0.72) {
    order = 'ADJ_ADV_NOUN';
  } else if (orderRoll < 0.88) {
    order = 'NOUN_ADV_ADJ';
  } else {
    order = 'ADV_NOUN_ADJ';
  }

  const combinedTags = Array.from(
    new Set<SemanticTag>([
      ...advEntry.semanticTags,
      ...adjEntry.semanticTags,
      ...nounEntry.semanticTags,
    ])
  );
  const behavioralExpression = `Acts as a ${nounEntry.word.toLowerCase()} who ${advEntry.word.toLowerCase()} ${nounEntry.behavioralExpression}.`;

  const draft: StructuredArchetypeTriad = {
    text: formatTriadByOrder(advEntry.word, adjEntry.word, nounEntry.word, order),
    adverb: advEntry.word,
    adjective: adjEntry.word,
    noun: nounEntry.word,
    order,
    sourceWing: wingKey,
    pool: poolMode,
    lexicalEntries: {
      adverb: advEntry,
      adjective: adjEntry,
      noun: nounEntry,
    },
    semanticTags: combinedTags,
    behavioralExpression,
  };

  const validation = validateArchetypeTriad(draft, wingKey);
  draft.wingCompatibilityScore = validation.wingCompatibilityScore;
  draft.semanticCohesionScore = validation.semanticCohesionScore;

  return draft;
}

/**
 * Generates 3 unique, grammar-verified and semantically validated archetype triads
 * where each triad holds strictly one Adverb, one Adjective, and one Noun without rigid positional ordering.
 */
export function generateStructuredArchetypeTriads(
  rawEnneagram: string,
  poolMode: ArchetypePoolMode,
  nextRand: (salt?: string) => number
): [StructuredArchetypeTriad, StructuredArchetypeTriad, StructuredArchetypeTriad] {
  const used = {
    adverbs: new Set<string>(),
    adjectives: new Set<string>(),
    nouns: new Set<string>(),
  };

  const t1 = generateSingleArchetypeTriad(0, rawEnneagram, poolMode, nextRand, used);
  const t2 = generateSingleArchetypeTriad(1, rawEnneagram, poolMode, nextRand, used);
  const t3 = generateSingleArchetypeTriad(2, rawEnneagram, poolMode, nextRand, used);
  return [t1, t2, t3];
}

export { TRIAD_WORD_ORDERS };
