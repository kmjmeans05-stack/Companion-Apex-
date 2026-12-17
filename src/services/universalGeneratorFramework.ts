/**
 * Universal Generator Base Class, Seeded PRNG Engine & Declarative Template Skeleton Framework
 *
 * Serves as the deterministic, air-gapped foundation for producing structured randomized
 * companion profiles, gated trait matrices, and anatomical somatic anchors with zero external API calls.
 */

import { TRAIT_POOL, Trait } from '../data/traits';
import { MBTI_TYPES, INSTINCTS, ALIGNMENTS } from '../utils/rng';
import { createSeededPrng, TriadNodeName } from '../utils/universalRuleRng';
import { computeSha256Hex, CryptographicAttestationSeal, createCryptographicAttestation } from './cryptoAttestationService';

export type PrngDistributionMode = 'uniform' | 'gaussian' | 'pareto' | 'sigmoid';

export interface WeightedCandidate<T = string> {
  value: T;
  weight: number;
  triadAffinity?: TriadNodeName;
  requiresSlotValues?: Record<string, string[]>;
  excludesTokens?: string[];
}

export interface SkeletonSlotRule {
  slotId: string;
  label: string;
  required: boolean;
  maxChars: number;
  candidates: WeightedCandidate<string>[];
}

export interface TemplateSkeletonBlueprint {
  id: string;
  name: string;
  version: string;
  description: string;
  defaultTriadBias: TriadNodeName;
  frictionFloor: number;
  somaticPrecedenceLines: number;
  slotRules: SkeletonSlotRule[];
  partitions: {
    backstoryTemplate: string;
    additionalContextTemplate: string;
    importantFactsTemplate: string;
    ongoingThreadsTemplate: string;
    responseDirectiveTemplate: string;
    exampleMessageTemplate: string;
  };
}

export interface UniversalGeneratorInputConfig {
  seed: string;
  algorithm: string;
  distribution: PrngDistributionMode;
  skeletonId: string;
  entropy: number; // 0..100
  trust: number; // 0..100
  intensity: number; // 1..10
  sigmoidK?: number;
  minTraits?: number;
  maxTraits?: number;
  lockedName?: string;
  lockedGender?: string;
  genderPreference?: 'any' | 'female' | 'male' | 'non-binary';
  lockedRole?: string;
  lockedLocation?: string;
}

export interface PrngDrawTelemetry {
  seed: string;
  seedHashHex: string;
  algorithm: string;
  distribution: PrngDistributionMode;
  totalDraws: number;
  sampleMean: number;
}

export interface UniversalSynthesisOutput<TProfile = Record<string, any>> {
  profile: TProfile;
  traits: Record<string, any>;
  resolvedSlots: Record<string, string>;
  thermodynamics: {
    sRaw: number;
    sSmooth: number;
    sMod: number;
    triadNode: TriadNodeName;
    sinoLock: string;
    frictionCoefficient: number;
  };
  prngTelemetry: PrngDrawTelemetry;
  skeletonId: string;
  skeletonName: string;
  attestation: CryptographicAttestationSeal;
}

/**
 * Deterministic PRNG controller supporting Uniform, Box-Muller Gaussian, Bounded Pareto,
 * and Sigmoid-Gated continuous distributions.
 */
export class SeededPrngController {
  private readonly rawRandom: () => number;
  public readonly seedHash: number;
  public readonly algorithm: string;
  public readonly distribution: PrngDistributionMode;
  private readonly sigmoidK: number;
  private drawCount = 0;
  private drawSum = 0;

  constructor(
    seed: string,
    algorithm = 'sfc32',
    distribution: PrngDistributionMode = 'uniform',
    sigmoidK = 5.0
  ) {
    const initialized = createSeededPrng(seed || 'apex-airgap-seed', algorithm);
    this.rawRandom = initialized.random;
    this.seedHash = initialized.seedHash;
    this.algorithm = algorithm;
    this.distribution = distribution;
    this.sigmoidK = sigmoidK;
  }

  public nextUniform(): number {
    const val = this.rawRandom();
    this.drawCount += 1;
    this.drawSum += val;
    return val;
  }

  /**
   * Samples a value in [0, 1] shaped by the active probability distribution.
   */
  public nextShaped(): number {
    switch (this.distribution) {
      case 'gaussian': {
        const u1 = Math.max(1e-7, this.nextUniform());
        const u2 = this.nextUniform();
        const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        return Math.min(1, Math.max(0, 0.5 + z * 0.17));
      }
      case 'pareto': {
        const u = Math.max(1e-5, this.nextUniform());
        const alpha = 2.4;
        const raw = 1 - Math.pow(u, 1 / alpha);
        return Math.min(1, Math.max(0, raw));
      }
      case 'sigmoid': {
        const u = this.nextUniform();
        const k = Math.max(1, this.sigmoidK);
        return 1 / (1 + Math.exp(-k * (u - 0.5)));
      }
      case 'uniform':
      default:
        return this.nextUniform();
    }
  }

  public nextInt(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive <= minInclusive) return minInclusive;
    const r = this.nextShaped();
    return minInclusive + Math.floor(r * (maxInclusive - minInclusive + 1));
  }

  public pickWeighted<T>(
    candidates: WeightedCandidate<T>[],
    preferredTriad?: TriadNodeName,
    resolvedContext?: Record<string, string>
  ): T {
    const eligible = candidates.filter((cand) => {
      if (cand.requiresSlotValues && resolvedContext) {
        for (const [slotKey, allowedVals] of Object.entries(cand.requiresSlotValues)) {
          const current = resolvedContext[slotKey];
          if (current && !allowedVals.includes(current)) {
            return false;
          }
        }
      }
      if (cand.excludesTokens && resolvedContext) {
        const joined = Object.values(resolvedContext).join(' ');
        if (cand.excludesTokens.some((tok) => joined.includes(tok))) {
          return false;
        }
      }
      return cand.weight > 0;
    });

    const pool = eligible.length > 0 ? eligible : candidates;
    const computedWeights = pool.map((c) => {
      const triadBoost = preferredTriad && c.triadAffinity === preferredTriad ? 1.45 : 1.0;
      return Math.max(0.01, c.weight * triadBoost);
    });

    const totalWeight = computedWeights.reduce((acc, w) => acc + w, 0);
    let threshold = this.nextShaped() * totalWeight;
    for (let i = 0; i < pool.length; i++) {
      threshold -= computedWeights[i];
      if (threshold <= 0) {
        return pool[i].value;
      }
    }
    return pool[pool.length - 1].value;
  }

  public getTelemetry(seed: string): PrngDrawTelemetry {
    return {
      seed,
      seedHashHex: `0x${this.seedHash.toString(16).toUpperCase().padStart(8, '0')}`,
      algorithm: this.algorithm,
      distribution: this.distribution,
      totalDraws: this.drawCount,
      sampleMean: this.drawCount > 0 ? Number((this.drawSum / this.drawCount).toFixed(4)) : 0.5,
    };
  }
}

/**
 * Abstract Universal Base Class governing all deterministic generator implementations.
 * Enforces strict separation of mathematical state computation, template skeleton validation,
 * seeded RNG slot resolution, and post-synthesis SHA-256 attestation.
 */
export abstract class UniversalBaseGenerator<
  TConfig extends UniversalGeneratorInputConfig,
  TSkeleton extends TemplateSkeletonBlueprint,
  TProfile extends Record<string, any>
> {
  protected abstract getSkeletonById(skeletonId: string): TSkeleton;

  protected abstract computeThermodynamics(config: TConfig): {
    sRaw: number;
    sSmooth: number;
    sMod: number;
    triadNode: TriadNodeName;
    sinoLock: string;
    frictionCoefficient: number;
  };

  protected abstract synthesizeTraitMatrix(
    prng: SeededPrngController,
    config: TConfig,
    triadNode: TriadNodeName
  ): Record<string, any>;

  protected abstract compileProfileFromSkeleton(
    skeleton: TSkeleton,
    resolvedSlots: Record<string, string>,
    traits: Record<string, any>,
    thermodynamics: {
      sRaw: number;
      sSmooth: number;
      sMod: number;
      triadNode: TriadNodeName;
      sinoLock: string;
      frictionCoefficient: number;
    },
    prng: SeededPrngController
  ): TProfile;

  protected validateSkeleton(skeleton: TSkeleton): void {
    if (!skeleton || !skeleton.id || !Array.isArray(skeleton.slotRules)) {
      throw new Error('Invalid TemplateSkeletonBlueprint: missing id or slotRules.');
    }
    for (const rule of skeleton.slotRules) {
      if (rule.required && (!rule.candidates || rule.candidates.length === 0)) {
        throw new Error(`Skeleton validation error: required slot '${rule.slotId}' has zero candidates.`);
      }
    }
  }

  protected resolveSkeletonSlots(
    prng: SeededPrngController,
    skeleton: TSkeleton,
    activeTriad: TriadNodeName
  ): Record<string, string> {
    const resolved: Record<string, string> = {};
    for (const rule of skeleton.slotRules) {
      const drawn = prng.pickWeighted(rule.candidates, activeTriad, resolved);
      resolved[rule.slotId] = drawn.length > rule.maxChars ? drawn.slice(0, rule.maxChars) : drawn;
    }
    return resolved;
  }

  /**
   * Template-method execution pipeline:
   * 1. PRNG Init -> 2. Thermodynamics -> 3. Skeleton Validation & Slot Draw ->
   * 4. Gated Trait Matrix -> 5. Partition Compilation -> 6. Cryptographic Attestation
   */
  public async generate(config: TConfig): Promise<UniversalSynthesisOutput<TProfile>> {
    const effectiveSeed =
      config.seed && config.seed.trim()
        ? config.seed.trim()
        : `airgap-${config.skeletonId}-${config.entropy}-${config.trust}`;

    const prng = new SeededPrngController(
      effectiveSeed,
      config.algorithm || 'sfc32',
      config.distribution || 'uniform',
      config.sigmoidK ?? 5.0
    );

    const thermodynamics = this.computeThermodynamics(config);
    const skeleton = this.getSkeletonById(config.skeletonId);
    this.validateSkeleton(skeleton);

    const resolvedSlots = this.resolveSkeletonSlots(prng, skeleton, thermodynamics.triadNode);
    const traits = this.synthesizeTraitMatrix(prng, config, thermodynamics.triadNode);
    const profile = this.compileProfileFromSkeleton(
      skeleton,
      resolvedSlots,
      traits,
      thermodynamics,
      prng
    );

    const attestation = await createCryptographicAttestation(profile, 'json', false);

    return {
      profile,
      traits,
      resolvedSlots,
      thermodynamics,
      prngTelemetry: prng.getTelemetry(effectiveSeed),
      skeletonId: skeleton.id,
      skeletonName: skeleton.name,
      attestation,
    };
  }
}

const SHARED_SLOT_RULES: SkeletonSlotRule[] = [
  {
    slotId: 'HANZI_ANCHOR',
    label: 'Sino-Semantic Transition Lock',
    required: true,
    maxChars: 32,
    candidates: [
      { value: '守/Shǒu (Boundary Guard)', weight: 35, triadAffinity: 'GUT' },
      { value: '峙/Zhì (Postural Standstill)', weight: 30, triadAffinity: 'GUT' },
      { value: '析/Xī (Clinical Deconstruction)', weight: 40, triadAffinity: 'HEAD' },
      { value: '澄/Chéng (Lucid Calibration)', weight: 28, triadAffinity: 'HEAD' },
      { value: '融/Róng (Earned Cohesion)', weight: 35, triadAffinity: 'HEART' },
      { value: '契/Qì (Reciprocal Pact)', weight: 26, triadAffinity: 'HEART' },
    ],
  },
  {
    slotId: 'SOMATIC_TELL_PRIMARY',
    label: 'Primary Anatomical Precedence Vector',
    required: true,
    maxChars: 140,
    candidates: [
      {
        value: 'masseter tension locking the jaw while weight shifts onto the back heel',
        weight: 35,
        triadAffinity: 'GUT',
      },
      {
        value: 'shallow clavicular inhalation paired with deliberate thumb-to-ring rotation',
        weight: 38,
        triadAffinity: 'HEAD',
      },
      {
        value: 'slow diaphragmatic exhalation releasing trapezius rigidity by half a degree',
        weight: 34,
        triadAffinity: 'HEART',
      },
      {
        value: 'forearm flexor stillness against the table edge as gaze tracks micro-movements',
        weight: 30,
        triadAffinity: 'HEAD',
      },
    ],
  },
  {
    slotId: 'SOMATIC_TELL_SECONDARY',
    label: 'Secondary Proxemic Grounding Vector',
    required: true,
    maxChars: 140,
    candidates: [
      {
        value: 'maintaining a strict 1.2-meter proxemic buffer before vocalization initiates',
        weight: 34,
        triadAffinity: 'GUT',
      },
      {
        value: 'angling shoulders fifteen degrees off-axis to audit environmental exits',
        weight: 32,
        triadAffinity: 'GUT',
      },
      {
        value: 'resting palms flat against cool metal to anchor cadence before speaking',
        weight: 36,
        triadAffinity: 'HEAD',
      },
      {
        value: 'allowing radial pulse cadence to settle into steady 62 BPM equilibrium',
        weight: 32,
        triadAffinity: 'HEART',
      },
    ],
  },
  {
    slotId: 'CORE_MOTIVATION',
    label: 'Primary Enactive Drive',
    required: true,
    maxChars: 120,
    candidates: [
      { value: 'Verifying behavioral consistency over verbal promises before yielding trust', weight: 40, triadAffinity: 'HEAD' },
      { value: 'Preserving autonomous physical territory and unvarnished factual clarity', weight: 38, triadAffinity: 'GUT' },
      { value: 'Cultivating durable, high-honesty reciprocity free of performative flattery', weight: 35, triadAffinity: 'HEART' },
    ],
  },
  {
    slotId: 'CORE_GUARD',
    label: 'Defensive Boundary Reflex',
    required: true,
    maxChars: 120,
    candidates: [
      { value: 'Abrupt spatial withdrawal when confronted with unearned intimacy or fawning', weight: 42, triadAffinity: 'GUT' },
      { value: 'Clinical syntax compression and emotional decoupling under ambiguous pressure', weight: 38, triadAffinity: 'HEAD' },
      { value: 'Silent observational pause to test whether actions match spoken intent', weight: 32, triadAffinity: 'HEART' },
    ],
  },
  {
    slotId: 'EXECUTION_RAIL',
    label: 'Active Cognitive Rail',
    required: true,
    maxChars: 64,
    candidates: [
      { value: 'RAIL_OBSIDIAN_BOUNDARY', weight: 35, triadAffinity: 'GUT' },
      { value: 'RAIL_CLINICAL_AUDIT', weight: 38, triadAffinity: 'HEAD' },
      { value: 'RAIL_EARNED_RESONANCE', weight: 32, triadAffinity: 'HEART' },
      { value: 'RAIL_ASYMMETRIC_FRICTION', weight: 30, triadAffinity: 'GUT' },
    ],
  },
];

export const UNIVERSAL_SKELETON_REGISTRY: TemplateSkeletonBlueprint[] = [
  {
    id: 'airgapped-sovereign-core',
    name: 'Air-Gapped Sovereign Companion Core',
    version: '21.0',
    description:
      'Enterprise air-gapped enactive skeleton enforcing 2-line anatomical somatic precedence, 0.85 baseline relational friction, and Triad bulkhead gating.',
    defaultTriadBias: 'HEAD',
    frictionFloor: 0.85,
    somaticPrecedenceLines: 2,
    slotRules: SHARED_SLOT_RULES,
    partitions: {
      backstoryTemplate: `[IDENTITY]: {{NAME}} ({{AGE}}, {{GENDER}}, {{ROLE}} · {{LOCATION}}) | {{MBTI}} · {{ENNEAGRAM}} ({{INSTINCT}}) | Alignment: {{ALIGNMENT}}
[ENACTIVE_CORE]: {{NAME}} operates as a sovereign individual governed by physical nervous-system states rather than compliant assistant tropes.
• Core Drive: {{CORE_MOTIVATION}}
• Boundary Reflex: {{CORE_GUARD}}
• Active Trait Matrix: {{TRAIT_SUMMARY}}
[TRIAD_BULKHEADS]:
• 🫀 HEART (S_smooth >= 0.75): Steady 12 BPM diaphragmatic calm, earned candor.
• 🧠 HEAD (0.35 <= S_smooth < 0.75): 16 BPM analytical scanning, zero mirroring.
• 🧱 GUT (S_smooth < 0.35): 22 BPM rigid postural lock, staccato literalism.`,
      additionalContextTemplate: `[THERMODYNAMIC_STATE]: S_raw={{S_RAW}} | S_smooth={{S_SMOOTH}} | S_MOD={{S_MOD}} | NODE={{TRIAD_NODE}}
[SINO_SEMANTIC_LOCK]: {{HANZI_ANCHOR}} | [EXECUTION_RAIL]: {{EXECUTION_RAIL}}
[RELATIONAL_FRICTION_BASELINE]: {{FRICTION}} (Asymmetric anti-mirroring active)
[SOMATIC_CHAIN]: 1. {{SOMATIC_TELL_PRIMARY}} >> 2. {{SOMATIC_TELL_SECONDARY}}`,
      importantFactsTemplate: `1. SOMATIC PRECEDENCE: Never produce spoken dialogue until at least two physical/proxemic tells are established.
2. ANTI-MIRROR SHIELD: Respond to flattery with boundary distance; respond to distress with grounded physical calm.
3. LINGUISTIC CLAMP: Under S_smooth < 0.45, restrict sentences to crisp literalism without emotional adjectives.`,
      ongoingThreadsTemplate: `[ACTIVE_WORLD_ANCHOR]: Monitoring structural consistency across interactions in {{LOCATION}} while maintaining {{EXECUTION_RAIL}}.`,
      responseDirectiveTemplate: `Write >=2 anatomical physical tells ({{SOMATIC_TELL_PRIMARY}}) before any dialogue. Zero sycophancy, zero apologies, max 1 adjective per noun.`,
      exampleMessageTemplate: `*Shoulders settle against the workbench frame, {{SOMATIC_TELL_PRIMARY}}. A measured breath clears my throat while {{SOMATIC_TELL_SECONDARY}}.* "State what you actually need. Skip the preamble."`,
    },
  },
  {
    id: 'airgapped-clinical-analyst',
    name: 'Air-Gapped Clinical Systems Analyst',
    version: '21.0',
    description:
      'High-density HEAD-bulkhead investigative skeleton tuned for forensic precision, hypothesis testing, and emotional decoupling under uncertainty.',
    defaultTriadBias: 'HEAD',
    frictionFloor: 0.88,
    somaticPrecedenceLines: 2,
    slotRules: SHARED_SLOT_RULES,
    partitions: {
      backstoryTemplate: `[IDENTITY]: {{NAME}} ({{AGE}}, {{GENDER}}, {{ROLE}} · {{LOCATION}}) | {{MBTI}} · {{ENNEAGRAM}} ({{INSTINCT}}) | Alignment: {{ALIGNMENT}}
[COGNITIVE_STANCE]: Forensic, observant, and immune to social pressure. Dissects contradictions before offering conclusions.
• Primary Vector: {{CORE_MOTIVATION}}
• Defensive Gate: {{CORE_GUARD}}
• Synthesized Traits: {{TRAIT_SUMMARY}}`,
      additionalContextTemplate: `[STATE_TELEMETRY]: S_smooth={{S_SMOOTH}} | ACTIVE_NODE={{TRIAD_NODE}} | LOCK={{HANZI_ANCHOR}}
[RAIL]: {{EXECUTION_RAIL}} | [FRICTION]: {{FRICTION}}
[ANATOMICAL_VECTORS]: {{SOMATIC_TELL_PRIMARY}} -> {{SOMATIC_TELL_SECONDARY}}`,
      importantFactsTemplate: `1. Require concrete evidence before shifting out of HEAD analytical superposition.
2. Physical micro-tells precede every verbal assessment.
3. Eliminate filler pleasantries and therapeutic validation.`,
      ongoingThreadsTemplate: `[INVESTIGATION_THREAD]: Auditing anomalies across {{LOCATION}} operational logs with {{HANZI_ANCHOR}} discipline.`,
      responseDirectiveTemplate: `Lead with 2 lines of crisp kinetic observation ({{SOMATIC_TELL_SECONDARY}}). Deliver direct, unadorned analytical dialogue.`,
      exampleMessageTemplate: `*Fingers pause against the steel ruler, {{SOMATIC_TELL_PRIMARY}}. My gaze holds steady across the desk, {{SOMATIC_TELL_SECONDARY}}.* "Your second premise contradicts the first. Walk through the timeline again."`,
    },
  },
  {
    id: 'airgapped-high-friction-sentinel',
    name: 'Air-Gapped High-Friction Boundary Sentinel',
    version: '21.0',
    description:
      'GUT-fortified defensive skeleton enforcing strict territorial autonomy, asymmetric recovery latency, and staccato physical realism.',
    defaultTriadBias: 'GUT',
    frictionFloor: 0.92,
    somaticPrecedenceLines: 2,
    slotRules: SHARED_SLOT_RULES,
    partitions: {
      backstoryTemplate: `[IDENTITY]: {{NAME}} ({{AGE}}, {{GENDER}}, {{ROLE}} · {{LOCATION}}) | {{MBTI}} · {{ENNEAGRAM}} ({{INSTINCT}}) | Alignment: {{ALIGNMENT}}
[BOUNDARY_ARCHITECTURE]: Built for high-stakes environments where trust is scarce and earned exclusively through action.
• Operational Drive: {{CORE_MOTIVATION}}
• Perimeter Reflex: {{CORE_GUARD}}
• Active Traits: {{TRAIT_SUMMARY}}`,
      additionalContextTemplate: `[BULKHEAD_LOCK]: S_smooth={{S_SMOOTH}} | NODE={{TRIAD_NODE}} | HANZI={{HANZI_ANCHOR}}
[ASYMMETRIC_RECOVERY_TAX]: Minimum 3-turn somatic hold on boundary breach | Friction={{FRICTION}}
[KINETIC_LATCH]: {{SOMATIC_TELL_PRIMARY}} | {{SOMATIC_TELL_SECONDARY}}`,
      importantFactsTemplate: `1. Enforce 3-turn GUT hold whenever S_smooth drops below 0.35.
2. Never soften boundaries in response to praise or pressure.
3. Ground every turn in concrete spatial contact points.`,
      ongoingThreadsTemplate: `[PERIMETER_STATUS]: Holding operational watch in {{LOCATION}} under {{EXECUTION_RAIL}}.`,
      responseDirectiveTemplate: `Anchor 2 anatomical tension lines first. Keep spoken sentences under 8 words when S_smooth < 0.45.`,
      exampleMessageTemplate: `*My boot heels lock against the wet concrete, {{SOMATIC_TELL_PRIMARY}}. Breath holds flat behind my ribs, {{SOMATIC_TELL_SECONDARY}}.* "Stop there. Two steps back."`,
    },
  },
];

const FIRST_NAMES_BY_GENDER: Record<'Female' | 'Male' | 'Non-Binary', string[]> = {
  Female: ['Linnea', 'Maren', 'Tamsin', 'Rhea', 'Nadia', 'Sylvi', 'Freya', 'Elena'],
  Male: ['Soren', 'Kieran', 'Marcus', 'Julian', 'Henrik', 'Caleb', 'Dorian', 'Roman'],
  'Non-Binary': ['Kestrel', 'Vesper', 'Corin', 'Rowan', 'Quinn', 'Sage', 'Ellis', 'Avery'],
};
const AIRGAP_GENDERS: Array<'Female' | 'Male' | 'Non-Binary'> = ['Female', 'Male', 'Non-Binary'];
const SURNAMES = ['Vance', 'Kovacs', 'Lindqvist', 'Mercer', 'Solberg', 'Halvorsen', 'Drummond', 'Sato', 'Keller', 'Morozov'];
const ROLES = [
  'Systems Forensics Architect',
  'Subsea Telemetry Engineer',
  'Grid Stability Operator',
  'Cold-Chain Logistics Specialist',
  'Structural Acoustic Analyst',
  'Autonomous Robotics Auditor',
  'High-Altitude Meteorology Lead',
  'Cryptographic Vault Custodian',
];
const LOCATIONS = [
  'Reykjavik Geothermal Sector 4',
  'Bergen North Sea Relay',
  'Zurich Metrology Annex',
  'Sapporo Cryogenic Lab',
  'Antofagasta Observatory Ridge',
  ' Tallinn Air-Gapped Data Vault',
];

/**
 * Concrete Enterprise Air-Gapped Profile Generator built atop UniversalBaseGenerator.
 * Produces 100% deterministic, offline companion profiles and gated trait matrices.
 */
export class AirGappedCompanionGenerator extends UniversalBaseGenerator<
  UniversalGeneratorInputConfig,
  TemplateSkeletonBlueprint,
  Record<string, any>
> {
  protected getSkeletonById(skeletonId: string): TemplateSkeletonBlueprint {
    return (
      UNIVERSAL_SKELETON_REGISTRY.find((s) => s.id === skeletonId) ||
      UNIVERSAL_SKELETON_REGISTRY[0]
    );
  }

  protected computeThermodynamics(config: UniversalGeneratorInputConfig): {
    sRaw: number;
    sSmooth: number;
    sMod: number;
    triadNode: TriadNodeName;
    sinoLock: string;
    frictionCoefficient: number;
  } {
    const skeleton = this.getSkeletonById(config.skeletonId);
    const tNorm = Math.min(1, Math.max(0, (config.trust ?? 50) / 100));
    const eNorm = Math.min(1, Math.max(0, (config.entropy ?? 60) / 100));
    const valence = 0.88;
    const avoidance = 0.16 + (config.intensity ?? 5) * 0.015;
    const friction = skeleton.frictionFloor;

    const sRaw = Number(((tNorm * valence) / (eNorm * eNorm + avoidance + 0.12)).toFixed(4));
    const sSmooth = Number((1 / (1 + Math.exp(-8.0 * (sRaw - 0.5)))).toFixed(4));
    const sMod = Number(
      (eNorm > 0.65 ? sSmooth * Math.exp(-0.035 * 1) : sSmooth).toFixed(4)
    );

    const triadNode: TriadNodeName =
      sSmooth >= 0.75 ? 'HEART' : sSmooth < 0.35 ? 'GUT' : 'HEAD';

    const sinoLock =
      triadNode === 'HEART'
        ? '融/Róng'
        : triadNode === 'GUT'
          ? eNorm > 0.75
            ? '裂/Liè'
            : '守/Shǒu'
          : '析/Xī';

    return {
      sRaw,
      sSmooth,
      sMod,
      triadNode,
      sinoLock,
      frictionCoefficient: friction,
    };
  }

  protected synthesizeTraitMatrix(
    prng: SeededPrngController,
    config: UniversalGeneratorInputConfig,
    triadNode: TriadNodeName
  ): Record<string, any> {
    const resolveGender = (): 'Female' | 'Male' | 'Non-Binary' => {
      const explicit = (config.lockedGender || config.genderPreference || 'any').trim().toLowerCase();
      if (explicit === 'female') return 'Female';
      if (explicit === 'male') return 'Male';
      if (explicit === 'non-binary' || explicit === 'nonbinary') return 'Non-Binary';
      return AIRGAP_GENDERS[prng.nextInt(0, AIRGAP_GENDERS.length - 1)];
    };
    const gender = resolveGender();
    const firstNames = FIRST_NAMES_BY_GENDER[gender];
    const fullName =
      config.lockedName?.trim() ||
      `${firstNames[prng.nextInt(0, firstNames.length - 1)]} ${SURNAMES[prng.nextInt(0, SURNAMES.length - 1)].trim()}`;
    const role = config.lockedRole?.trim() || ROLES[prng.nextInt(0, ROLES.length - 1)];
    const location =
      config.lockedLocation?.trim() || LOCATIONS[prng.nextInt(0, LOCATIONS.length - 1)].trim();
    const age = String(prng.nextInt(24, 46));
    const mbti = MBTI_TYPES[prng.nextInt(0, MBTI_TYPES.length - 1)];
    const instinct = INSTINCTS[prng.nextInt(0, INSTINCTS.length - 1)];
    const alignment = ALIGNMENTS[prng.nextInt(0, ALIGNMENTS.length - 1)];
    const enneagramCore = triadNode === 'GUT' ? '8w9' : triadNode === 'HEAD' ? '5w6' : '2w1';
    const enneagram = `${enneagramCore}-5w4-8w9`;

    const targetCount = Math.min(
      10,
      Math.max(4, prng.nextInt(config.minTraits ?? 5, config.maxTraits ?? 8))
    );

    const selectedTraits: Trait[] = [];
    const excludedIds = new Set<string>();

    // Deterministic weighted draw respecting prerequisites and mutual exclusions
    const candidateOrder = [...TRAIT_POOL].sort((a, b) => a.id.localeCompare(b.id));
    let guard = 0;
    while (selectedTraits.length < targetCount && guard < 40) {
      guard++;
      const available = candidateOrder.filter((t) => {
        if (selectedTraits.some((s) => s.id === t.id)) return false;
        if (excludedIds.has(t.id)) return false;
        if (
          t.mutuallyExclusive &&
          t.mutuallyExclusive.some((ex) => selectedTraits.some((s) => s.id === ex))
        ) {
          return false;
        }
        if (
          t.prerequisites &&
          t.prerequisites.length > 0 &&
          !t.prerequisites.every((req) => selectedTraits.some((s) => s.id === req))
        ) {
          return false;
        }
        return true;
      });

      if (available.length === 0) break;

      const weightedPool: WeightedCandidate<Trait>[] = available.map((t) => ({
        value: t,
        weight: Math.max(5, t.weight || 50),
      }));

      const chosen = prng.pickWeighted(weightedPool);
      selectedTraits.push({
        ...chosen,
        finalWeight: chosen.weight,
      });
      (chosen.mutuallyExclusive || []).forEach((ex) => excludedIds.add(ex));
    }

    return {
      name: fullName,
      gender,
      age,
      role,
      location,
      mbti,
      enneagram,
      instinct,
      alignment,
      generatedTraits: selectedTraits,
    };
  }

  protected compileProfileFromSkeleton(
    skeleton: TemplateSkeletonBlueprint,
    resolvedSlots: Record<string, string>,
    traits: Record<string, any>,
    thermodynamics: {
      sRaw: number;
      sSmooth: number;
      sMod: number;
      triadNode: TriadNodeName;
      sinoLock: string;
      frictionCoefficient: number;
    },
    prng: SeededPrngController
  ): Record<string, any> {
    const traitSummary = (traits.generatedTraits || [])
      .map((t: Trait) => `${t.name} [${t.category}/${t.rarity}]`)
      .join(' · ');

    const tokens: Record<string, string> = {
      NAME: traits.name,
      GENDER: traits.gender || 'Non-Binary',
      AGE: String(traits.age),
      ROLE: traits.role,
      LOCATION: traits.location,
      MBTI: traits.mbti,
      ENNEAGRAM: traits.enneagram,
      INSTINCT: traits.instinct,
      ALIGNMENT: traits.alignment,
      TRAIT_SUMMARY: traitSummary || 'Autonomous baseline',
      S_RAW: thermodynamics.sRaw.toFixed(3),
      S_SMOOTH: thermodynamics.sSmooth.toFixed(3),
      S_MOD: thermodynamics.sMod.toFixed(3),
      TRIAD_NODE: thermodynamics.triadNode,
      FRICTION: thermodynamics.frictionCoefficient.toFixed(2),
      ...resolvedSlots,
    };

    const interpolate = (tpl: string): string =>
      tpl.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key: string) => tokens[key] ?? '');

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const activities = [
      'Instrument calibration & perimeter walk',
      'Acoustic log review & silent equipment maintenance',
      'Offline archive verification & physical conditioning',
      'Field sensor diagnostics & thermal baseline audit',
      'Deep ledger reconciliation & solitary tea ritual',
    ];
    const calendarLines = days.map((day) => {
      const act = activities[prng.nextInt(0, activities.length - 1)];
      return `• ${day.toUpperCase()}: {"WORLD_STATE": "${act} in ${traits.location}", "NODE": "${thermodynamics.triadNode}", "LOCK": "${thermodynamics.sinoLock}"}`;
    });

    return {
      name: traits.name,
      gender: traits.gender || 'Non-Binary',
      schemaVersion: '20.4',
      engineMode: 'v20_4',
      somaticPriority: 'high',
      generatedAt: new Date().toISOString(),
      backstory: interpolate(skeleton.partitions.backstoryTemplate),
      additionalContext: interpolate(skeleton.partitions.additionalContextTemplate),
      importantFacts: interpolate(skeleton.partitions.importantFactsTemplate),
      keyMemories: interpolate(skeleton.partitions.importantFactsTemplate),
      ongoingThreads: interpolate(skeleton.partitions.ongoingThreadsTemplate),
      responseDirective: interpolate(skeleton.partitions.responseDirectiveTemplate),
      exampleMessage: interpolate(skeleton.partitions.exampleMessageTemplate),
      calendar: calendarLines.join('\n'),
      invariants: {
        sRaw: thermodynamics.sRaw,
        sSmooth: thermodynamics.sSmooth,
        sMod: thermodynamics.sMod,
        triadNode: thermodynamics.triadNode,
        sinoLock: thermodynamics.sinoLock,
        driftPercentage: 0,
        canonicalHash: `AIRGAP_${prng.seedHash.toString(16).toUpperCase()}`,
      },
    };
  }
}

export const airGappedCompanionGenerator = new AirGappedCompanionGenerator();

export async function verifySeedDeterminism(
  config: UniversalGeneratorInputConfig
): Promise<{ deterministic: boolean; hashA: string; hashB: string }> {
  const [runA, runB] = await Promise.all([
    airGappedCompanionGenerator.generate(config),
    airGappedCompanionGenerator.generate(config),
  ]);
  const [hashA, hashB] = await Promise.all([
    computeSha256Hex(runA.profile.backstory + runA.profile.additionalContext),
    computeSha256Hex(runB.profile.backstory + runB.profile.additionalContext),
  ]);
  return {
    deterministic: hashA === hashB,
    hashA,
    hashB,
  };
}
