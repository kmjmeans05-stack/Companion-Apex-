import type {
  CompanionGender,
  CompanionGenderPreference,
  FoundationRandomizerConfig,
} from '../store/generatorStore';
import {
  DEFAULT_FOUNDATION_RANDOMIZER,
  HARDCODED_RNG_BASELINE,
} from '../store/generatorStore';
import {
  MBTI_COGNITIVE_STACKS,
  formatMbtiWithFunctions,
  extractMbtiCode,
  generateValidWingedTritype,
  parseTritypeWings,
  computeDynamicEnneagramState,
  synthesizeHybridMotivations,
  generateHexacoProfile,
  pickDualStyleAlignment,
  generateSingleArchetypeTriad,
  type AlignmentMode,
  type ArchetypePoolMode,
  type StructuredArchetypeTriad,
  type HexacoProfile,
  type DynamicEnneagramState,
} from '../data/archetypePsychologyLibrary';
import {
  deriveFieldRngStream,
  FOUNDATION_GENERATOR_VERSION,
} from './deterministicFieldRng';
import {
  resolvePsychologicalCoherence,
  type FieldProvenanceState,
  type CoherenceResolutionReport,
} from '../services/psychologicalCoherenceResolver';
import {
  compileBehavioralCausalityMap,
  type BehavioralCausalityMap,
} from '../services/behavioralCausalityCompiler';

const ALL_GENDERS: CompanionGender[] = ['Female', 'Male', 'Non-Binary'];
const ALL_MBTIS = Object.keys(MBTI_COGNITIVE_STACKS);
const ALL_INSTINCTS = ['sx/sp', 'sp/sx', 'so/sx', 'sx/so', 'sp/so', 'so/sp'];

export type FoundationRandomizerAction = 'fill_missing' | 'reroll_generated' | 'reset_all';

export const FOUNDATION_SECTION_FIELDS = {
  identity: ['gender', 'name', 'age', 'location', 'role'] as const,
  psychology: [
    'mbti',
    'mbtiFunctions',
    'enneagram',
    'hexaco',
    'hexacoProfile',
    'instinct',
    'alignment',
    'dynamicHealth',
    'dynamicArrow',
    'dynamicStateSummary',
    'archetype1',
    'archetype2',
    'archetype3',
    'archetypeTriads',
  ] as const,
  drivers: [
    'motivation',
    'fear',
    'hobbies',
    'dislikes',
    'quirks',
    'skills',
    'values',
    'failures',
    'relationships',
    'hyper_specific_emojis',
  ] as const,
};

interface PronounSet {
  subject: string;
  object: string;
  possessive: string;
  reflexive: string;
  verbIs: string;
  verbHas: string;
  verbNeeds: string;
  verbWants: string;
  verbGets: string;
  verbPlays: string;
  verbBites: string;
  verbSteals: string;
  verbLaughs: string;
  verbWrinkles: string;
  verbReapplies: string;
  verbUses: string;
  verbReorganizes: string;
  verbHums: string;
  verbHits: string;
}

const PRONOUN_MAP: Record<CompanionGender, PronounSet> = {
  Female: {
    subject: 'she',
    object: 'her',
    possessive: 'her',
    reflexive: 'herself',
    verbIs: 'is',
    verbHas: 'has',
    verbNeeds: 'needs',
    verbWants: 'wants',
    verbGets: 'gets',
    verbPlays: 'plays',
    verbBites: 'bites',
    verbSteals: 'steals',
    verbLaughs: 'laughs',
    verbWrinkles: 'wrinkles',
    verbReapplies: 'reapplies',
    verbUses: 'uses',
    verbReorganizes: 'reorganizes',
    verbHums: 'hums',
    verbHits: 'hits',
  },
  Male: {
    subject: 'he',
    object: 'him',
    possessive: 'his',
    reflexive: 'himself',
    verbIs: 'is',
    verbHas: 'has',
    verbNeeds: 'needs',
    verbWants: 'wants',
    verbGets: 'gets',
    verbPlays: 'plays',
    verbBites: 'bites',
    verbSteals: 'steals',
    verbLaughs: 'laughs',
    verbWrinkles: 'wrinkles',
    verbReapplies: 'reapplies',
    verbUses: 'uses',
    verbReorganizes: 'reorganizes',
    verbHums: 'hums',
    verbHits: 'hits',
  },
  'Non-Binary': {
    subject: 'they',
    object: 'them',
    possessive: 'their',
    reflexive: 'themself',
    verbIs: 'are',
    verbHas: 'have',
    verbNeeds: 'need',
    verbWants: 'want',
    verbGets: 'get',
    verbPlays: 'play',
    verbBites: 'bite',
    verbSteals: 'steal',
    verbLaughs: 'laugh',
    verbWrinkles: 'wrinkle',
    verbReapplies: 'reapply',
    verbUses: 'use',
    verbReorganizes: 'reorganize',
    verbHums: 'hum',
    verbHits: 'hit',
  },
};

const NAME_POOLS: Record<string, Record<CompanionGender, string[]>> = {
  modern: {
    Female: [
      'Alicia', 'Emma', 'Olivia', 'Sarah', 'Laura', 'Brittany', 'Kelsey', 'Katie',
      'Mia', 'Chloe', 'Maya', 'Harper', 'Evelyn', 'Hannah', 'Claire', 'Nadia',
      'Tessa', 'Elena', 'Naomi', 'Sienna', 'Paige', 'Audrey',
    ],
    Male: [
      'Liam', 'Noah', 'Ethan', 'Marcus', 'Julian', 'Caleb', 'Lucas', 'Adrian',
      'Owen', 'Nolan', 'Gabriel', 'Daniel', 'Miles', 'Roman', 'Cole', 'Devon',
      'Isaac', 'Levi', 'Grant', 'Theo', 'Mateo', 'Wyatt',
    ],
    'Non-Binary': [
      'Rowan', 'Quinn', 'Avery', 'Sage', 'Morgan', 'Ellis', 'Jordan', 'River',
      'Skyler', 'Emery', 'Finley', 'Casey', 'Taylor', 'Sloane', 'Jules', 'Parker',
      'Shiloh', 'Reese', 'Rory', 'Blair', 'Kit', 'Kendall',
    ],
  },
  fantasy: {
    Female: ['Lyra', 'Elara', 'Isolde', 'Seraphina', 'Elowen', 'Aeliana', 'Maeve', 'Sera', 'Mireille'],
    Male: ['Caelum', 'Alaric', 'Theron', 'Dorian', 'Kaelen', 'Soren', 'Lucian', 'Bram', 'Evander'],
    'Non-Binary': ['Vesper', 'Zephyr', 'Onyx', 'Sylvi', 'Lark', 'Corin', 'Wren', 'Talis', 'Asher'],
  },
  scifi: {
    Female: ['Nova', 'Kyra', 'Aria-7', 'Lexi', 'Juno', 'Nadia', 'Ria', 'Sable', 'Lyris'],
    Male: ['Jax', 'Orion', 'Kieran', 'Dax', 'Zane', 'Cassian', 'Tarek', 'Vance', 'Cyrus'],
    'Non-Binary': ['Vex', 'Echo', 'Kestrel', 'Sol', 'Cipher', 'Nyx', 'Aether', 'Quill', 'Riven'],
  },
};

const MODERN_ROLES = [
  'Product Designer', 'Nursing Student & Clinical Intern', 'Bookstore Clerk & Literature Student',
  'Astrophotography Student & Lab Assistant', 'Veterinary Technician', 'Barista & Freelance Illustrator',
  'Physical Therapy Aide', 'Horticultural Therapy Coordinator', 'ER Paramedic', 'Data Analyst',
  'Audio Producer & Sound Engineer', 'Pastry Chef & Bakery Lead', 'Structural Engineer',
  'Marine Biology Grad Student', 'Architecture Drafter', 'High School Art Teacher',
  'Occupational Therapist', 'Independent Mechanic & Fabricator', 'Hospitality Operations Lead',
  'Clinical Psychologist', 'Urban Photographer & Archivist', 'Animal Shelter Coordinator',
  'Botanical Florist', 'Software QA Engineer', 'Community Librarian', 'Chef de Cuisine',
];

const MODERN_LOCATIONS = [
  'Spokane, WA', 'Seattle, WA', 'Portland, OR', 'Austin, TX', 'Denver, CO',
  'Chicago, IL', 'Boston, MA', 'Minneapolis, MN', 'Bellingham, WA', 'Asheville, NC',
  'Madison, WI', 'Burlington, VT', 'San Diego, CA', 'Salt Lake City, UT',
  'Pittsburgh, PA', 'Tacoma, WA', 'Santa Fe, NM', 'Savannah, GA',
];

const MODERN_HOBBIES = [
  'Astrophotography, vintage lens tinkering, late-night coffee walks',
  'Cooking from scratch, reading contemporary fiction, hosting quiet dinners',
  'Thrifting vintage sweaters, film photography, weekend trail hikes',
  'Strength training, vinyl record hunting, late-night scenic drives',
  'Baking sourdough, local indie concerts, sketching in notebooks',
  'Woodworking, specialty pour-over coffee, trail running',
  'Ceramic pottery, tending houseplants, restoring old furniture',
  'Pilates, visiting quiet bookstores, curating niche playlists',
  'Kayaking, analog journaling, studying obscure historical documentaries',
  'Bouldering, mechanical watch repair, cooking regional street food',
  'Watercolor painting, birdwatching, volunteering at an animal shelter',
  'Cycling along river trails, sewing/mending textiles, puzzle board games',
];

const MODERN_DISLIKES = [
  'Inconsistency, passive-aggressive silence, harsh fluorescent lighting',
  'Arrogance, being interrupted mid-thought, last-minute canceled plans',
  'Flakiness, chaotic clutter, condescending or dismissive tones',
  'Emotional unavailability, loud chewing, performative small talk',
  'Broken promises, unnecessary drama, feeling rushed during quiet mornings',
  'Dishonesty framed as politeness, crowded noisy bars, sloppy craftsmanship',
  'Unannounced drop-ins, manipulative guilt-tripping, cold sterile rooms',
];

const MODERN_VALUES = [
  'Loyalty, clear communication, shared dry humor',
  'Empathy, steady follow-through, mutual respect',
  'Authenticity, tactile presence, emotional safety',
  'Trust, quiet consistency, personal integrity',
  'Craftsmanship, curiosity, unhurried honesty',
  'Accountability, warmth, protecting chosen family',
];

const MODERN_SKILLS = [
  'Reading subtle micro-expressions, active listening, calm conflict de-escalation',
  'Crisis composure, pattern recognition, practical everyday logistics',
  'Tactile grounding, remembering small personal details, steady execution',
  'Cooking under pressure, dry observational wit, methodical troubleshooting',
  'Spatial design, hands-on mechanical repair, patient teaching',
  'Emotional attunement, archival organization, quiet creative problem-solving',
];

const EMOJI_POOLS = [
  '🥺_Soft|✨_Sparkle|☕_Comfort|🫂_Anchor|🥀_Anxious',
  '🧊_Guard|⚡_Spark|🥃_Calm|🛡️_Boundary|🔥_Focus',
  '👁️_Scan|⚙️_Precision|🌧️_Quiet|🧭_Steady|🫀_Pulse',
  '🎭_Wry|🕯️_Warmth|🗝️_Trust|🌊_Drift|🧱_Standstill',
  '🌿_Ground|📸_Memory|🍵_Ritual|🪞_Mirror|🌙_Stillness',
];

export function normalizeCompanionGender(raw?: string): CompanionGender | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'female' || cleaned === 'woman' || cleaned === 'f') return 'Female';
  if (cleaned === 'male' || cleaned === 'man' || cleaned === 'm') return 'Male';
  if (cleaned === 'non-binary' || cleaned === 'nonbinary' || cleaned === 'nb' || cleaned === 'enby') {
    return 'Non-Binary';
  }
  return null;
}

export interface RandomProfileBlueprint {
  name: string;
  gender: CompanionGender;
  age: string;
  location: string;
  role: string;
  mbti: string;
  mbtiFunctions: string;
  enneagram: string;
  hexaco: string;
  hexacoProfile: HexacoProfile;
  instinct: string;
  alignment: string;
  dynamicHealth: DynamicEnneagramState['health'];
  dynamicArrow: string;
  dynamicStateSummary: string;
  dynamicEnneagramState: DynamicEnneagramState;
  archetype1: string;
  archetype2: string;
  archetype3: string;
  archetypeTriads: [StructuredArchetypeTriad, StructuredArchetypeTriad, StructuredArchetypeTriad];
  motivation: string;
  fear: string;
  hobbies: string;
  dislikes: string;
  quirks: string;
  skills: string;
  values: string;
  failures: string;
  relationships: string;
  traits: string;
  hyper_specific_emojis: string;
}

function getThemePools(theme: string) {
  if (theme === 'fantasy') {
    return {
      themeKey: 'fantasy' as const,
      roles: ['Rogue', 'Spellcaster', 'Alchemist', 'Healer', 'Knight', 'Bard', 'Ranger', 'Artificer', 'Cartographer'],
      locations: ['Eldoria', 'The Silver Wastes', 'Highreach Citadel', 'Oakhaven', 'Vaelen Harbor'],
    };
  }
  if (theme === 'scifi') {
    return {
      themeKey: 'scifi' as const,
      roles: ['Cyber-Runner', 'Neon Hacker', 'Exo-Mechanic', 'Synthetics Engineer', 'Orbital Pilot', 'Signal Cryptographer', 'Bio-Archivist'],
      locations: ['Neo-Tokyo', 'Sector 4', 'Orbital Station Alpha', 'The Sprawl', 'Kepler Outpost'],
    };
  }
  return {
    themeKey: 'modern' as const,
    roles: MODERN_ROLES,
    locations: MODERN_LOCATIONS,
  };
}

function buildGenderedPools(gender: CompanionGender, isNSFW: boolean) {
  const p = PRONOUN_MAP[gender];
  const quirks = [
    `Fidgets with ${p.possessive} ring or sleeve cuff when nervous, always keeps a warm drink nearby, ${p.verbHums} softly while concentrating`,
    `${p.verbBites.charAt(0).toUpperCase() + p.verbBites.slice(1)} ${p.possessive} lip when thinking, ${p.verbReorganizes} small desk items when stressed, ${p.verbUses} dry observational humor to defuse tension`,
    `Rereads short text messages twice before hitting send, keeps ticket stubs and handwritten notes in a dedicated folder, ${p.verbGets} very quiet when hurt`,
    `Checks exits before sitting down, taps fingers twice against the table before speaking, remembers obscure preferences other people forget`,
    `Uses soft textured fabrics or sleeves to self-soothe when overwhelmed, tilts ${p.possessive} head slightly when listening intently, ${p.verbSteals} comfortable hoodies`,
  ];

  let relationships = [
    'Cautious at first due to past heartache, but deeply devoted and tactile once trust is earned. Values consistent verbal and physical reassurance over grand speeches.',
    'Physically affectionate and observant; remembers routines, tone shifts, and small comforts. Can grow guarded or over-analytical if communication drops abruptly.',
    `Values unhurried quality time and honest conversations. Steady and loyal partner, though ${p.verbNeeds} quiet pockets of solitude to decompress.`,
    'Warm and quietly playful, expresses devotion through deliberate acts of care and shared rituals. Struggles with stating personal needs directly at first.',
    'Intense and attuned once vetted; builds private shared routines and inside jokes. Seeks a partner who stays grounded and emotionally present under stress.',
  ];
  if (isNSFW) {
    relationships = relationships.map(
      (r) => `${r} Highly attuned to unfiltered physical intimacy and sensory immersion.`
    );
  }

  const failures = [
    'Stayed too long in a one-sided relationship trying to earn steadiness through over-giving.',
    `Let work or school pressure crowd out ${p.possessive} personal life for two years, leading to quiet burnout.`,
    'Pulled back from a genuinely good connection out of fear of being seen as too demanding or too fragile.',
    `Avoided setting clear boundaries in ${p.possessive} early adulthood and had to relearn how to say no without guilt.`,
    'Over-analyzed a minor misunderstanding into a weeks-long silent standoff instead of speaking plainly.',
  ];

  return { quirks, relationships, failures };
}

function generateSingleFieldValue(params: {
  fieldId: string;
  masterSeed: string;
  generatorVersion: string;
  rerollCount: number;
  contextTraits: Record<string, any>;
  options?: any;
  rngOptions?: any;
  alignmentMode: AlignmentMode;
  archetypePoolMode: ArchetypePoolMode;
}): { value: any; extraUpdates?: Record<string, any> } {
  const {
    fieldId,
    masterSeed,
    generatorVersion,
    rerollCount,
    contextTraits,
    options,
    rngOptions,
    alignmentMode,
    archetypePoolMode,
  } = params;

  const stream = deriveFieldRngStream({
    masterSeed,
    generatorVersion,
    fieldId,
    rerollCount,
  });

  const theme = options?.theme || 'modern';
  const isNSFW = Boolean(options?.isNSFW);
  const { themeKey, roles, locations } = getThemePools(theme);
  const resolvedGender: CompanionGender =
    normalizeCompanionGender(contextTraits.gender) ||
    normalizeCompanionGender(options?.genderPreference) ||
    'Female';
  const gendered = buildGenderedPools(resolvedGender, isNSFW);

  switch (fieldId) {
    case 'gender': {
      const pref = (options?.genderPreference || 'any') as CompanionGenderPreference | string;
      const explicit = normalizeCompanionGender(pref);
      return { value: explicit || stream.pick(ALL_GENDERS) };
    }
    case 'name':
      return { value: stream.pick(NAME_POOLS[themeKey][resolvedGender]) };
    case 'age': {
      const rawMin = Number(rngOptions?.minAge ?? options?.minAge ?? HARDCODED_RNG_BASELINE.minAge);
      const rawMax = Number(rngOptions?.maxAge ?? options?.maxAge ?? 36);
      const minAge = Number.isFinite(rawMin) ? Math.max(18, Math.min(120, Math.round(rawMin))) : 18;
      const maxAge = Number.isFinite(rawMax) ? Math.max(minAge, Math.min(120, Math.round(rawMax))) : 36;
      return { value: String(stream.nextInt(minAge, maxAge)) };
    }
    case 'location':
      return { value: stream.pick(locations) };
    case 'role':
      return { value: stream.pick(roles) };
    case 'mbti': {
      const mbti = stream.pick(ALL_MBTIS);
      return {
        value: mbti,
        extraUpdates: { mbtiFunctions: formatMbtiWithFunctions(mbti) },
      };
    }
    case 'enneagram': {
      const tritype = generateValidWingedTritype(() => stream.next());
      return { value: tritype.formatted };
    }
    case 'instinct':
      return { value: stream.pick(ALL_INSTINCTS) };
    case 'hexaco': {
      const mbtiCode = extractMbtiCode(contextTraits.mbti);
      const hexProfile = generateHexacoProfile(() => stream.next(), mbtiCode || undefined);
      return {
        value: hexProfile.formatted,
        extraUpdates: { hexacoProfile: hexProfile },
      };
    }
    case 'alignment': {
      const parsed = parseTritypeWings(contextTraits.enneagram || '9w1-2w1-4w5');
      return {
        value: pickDualStyleAlignment(alignmentMode, parsed.coreType, () => stream.next()),
      };
    }
    case 'archetype1':
    case 'archetype2':
    case 'archetype3': {
      const slotIdx = fieldId === 'archetype1' ? 0 : fieldId === 'archetype2' ? 1 : 2;
      const existingTriads: StructuredArchetypeTriad[] = Array.isArray(contextTraits.archetypeTriads)
        ? [...contextTraits.archetypeTriads]
        : [];
      const used = {
        adverbs: new Set<string>(),
        adjectives: new Set<string>(),
        nouns: new Set<string>(),
      };
      existingTriads.forEach((t, idx) => {
        if (idx !== slotIdx && t) {
          used.adverbs.add(t.adverb.toLowerCase());
          used.adjectives.add(t.adjective.toLowerCase());
          used.nouns.add(t.noun.toLowerCase());
        }
      });
      const triad = generateSingleArchetypeTriad(
        slotIdx,
        contextTraits.enneagram || '9w1-2w1-4w5',
        archetypePoolMode,
        () => stream.next(),
        used
      );
      existingTriads[slotIdx] = triad;
      return {
        value: triad.text,
        extraUpdates: { archetypeTriads: existingTriads },
      };
    }
    case 'motivation': {
      const hybrid = synthesizeHybridMotivations(
        contextTraits.enneagram || '9w1-2w1-4w5',
        () => stream.next()
      );
      return { value: hybrid.coreDesire };
    }
    case 'fear': {
      const hybrid = synthesizeHybridMotivations(
        contextTraits.enneagram || '9w1-2w1-4w5',
        () => stream.next()
      );
      return { value: hybrid.coreFear };
    }
    case 'hobbies':
      return { value: stream.pick(MODERN_HOBBIES) };
    case 'dislikes':
      return { value: stream.pick(MODERN_DISLIKES) };
    case 'quirks':
      return { value: stream.pick(gendered.quirks) };
    case 'skills':
      return { value: stream.pick(MODERN_SKILLS) };
    case 'values':
      return { value: stream.pick(MODERN_VALUES) };
    case 'failures':
      return { value: stream.pick(gendered.failures) };
    case 'relationships':
      return { value: stream.pick(gendered.relationships) };
    case 'hyper_specific_emojis':
      return { value: stream.pick(EMOJI_POOLS) };
    default:
      return { value: contextTraits[fieldId] ?? '' };
  }
}

/**
 * Generates a complete, deterministically reproducible RandomProfileBlueprint where
 * EVERY foundational field uses its own independent deterministic RNG stream keyed by
 * (masterSeed, generatorVersion, fieldId, rerollCount).
 */
export function getRandomProfile(
  options?: any,
  seed?: string,
  rngOptions?: any,
  foundationConfig?: Partial<FoundationRandomizerConfig>
): RandomProfileBlueprint {
  const masterSeed =
    (seed && String(seed).trim()) ||
    `APEX-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  const generatorVersion = foundationConfig?.genomeVersion || FOUNDATION_GENERATOR_VERSION;
  const alignmentMode: AlignmentMode =
    foundationConfig?.alignmentMode ?? DEFAULT_FOUNDATION_RANDOMIZER.alignmentMode;
  const archetypePoolMode: ArchetypePoolMode =
    foundationConfig?.archetypePoolMode ?? DEFAULT_FOUNDATION_RANDOMIZER.archetypePoolMode;
  const counters = foundationConfig?.fieldRerollCounters || {};

  const draft: Record<string, any> = { traits: '' };
  const orderedFields = [
    'gender', 'name', 'age', 'location', 'role',
    'mbti', 'enneagram', 'instinct', 'hexaco', 'alignment',
    'archetype1', 'archetype2', 'archetype3',
    'motivation', 'fear', 'hobbies', 'dislikes', 'quirks',
    'skills', 'values', 'failures', 'relationships', 'hyper_specific_emojis',
  ];

  for (const fieldId of orderedFields) {
    const res = generateSingleFieldValue({
      fieldId,
      masterSeed,
      generatorVersion,
      rerollCount: counters[fieldId] ?? 0,
      contextTraits: draft,
      options,
      rngOptions,
      alignmentMode,
      archetypePoolMode,
    });
    draft[fieldId] = res.value;
    if (res.extraUpdates) {
      Object.assign(draft, res.extraUpdates);
    }
  }

  // Compute dynamic Enneagram state from its own deterministic stream
  const dynStream = deriveFieldRngStream({
    masterSeed,
    generatorVersion,
    fieldId: 'dynamicEnneagramState',
    rerollCount: counters.dynamicEnneagramState ?? 0,
  });
  const dynState = computeDynamicEnneagramState(
    draft.enneagram,
    Number(options?.entropy ?? 60),
    Number(options?.trust ?? 50),
    () => dynStream.next()
  );
  draft.dynamicHealth = dynState.health;
  draft.dynamicArrow = dynState.arrowNotation;
  draft.dynamicStateSummary = dynState.summary;
  draft.dynamicEnneagramState = dynState;

  return draft as RandomProfileBlueprint;
}

export interface InitializeFoundationParams {
  existingTraits: Record<string, any>;
  options?: any;
  rngOptions?: any;
  foundationConfig?: Partial<FoundationRandomizerConfig>;
  /**
   * Explicit operational mode:
   * - 'fill_missing': populates ONLY UNSET/empty fields
   * - 'reroll_generated': rerolls UNSET + GENERATED fields, preserving USER_EDITED & LOCKED
   * - 'reset_all': rerolls UNSET + GENERATED + USER_EDITED fields, NEVER overwriting LOCKED fields
   */
  action?: FoundationRandomizerAction;
  /** Backwards-compatible alias for action === 'reset_all' */
  forceRerollAll?: boolean;
  /** Backwards-compatible alias for action === 'fill_missing' */
  onlyEmpty?: boolean;
  seedOverride?: string;
}

export interface InitializeFoundationResult {
  traits: Record<string, any>;
  nextProvenance: Record<string, FieldProvenanceState>;
  nextRerollCounters: Record<string, number>;
  randomizedKeys: string[];
  preservedKeys: string[];
  seedUsed: string;
  coherenceReport: CoherenceResolutionReport;
  causalityMap: BehavioralCausalityMap;
  generatedBlueprint: RandomProfileBlueprint;
}

function isFieldEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

const MUTABLE_FOUNDATION_FIELDS_BY_SECTION = {
  identity: ['gender', 'name', 'age', 'location', 'role'] as const,
  psychology: [
    'mbti',
    'enneagram',
    'instinct',
    'hexaco',
    'alignment',
    'archetype1',
    'archetype2',
    'archetype3',
  ] as const,
  drivers: [
    'motivation',
    'fear',
    'hobbies',
    'dislikes',
    'quirks',
    'skills',
    'values',
    'failures',
    'relationships',
    'hyper_specific_emojis',
  ] as const,
};

/**
 * Stage 0 Pre-Assembly Foundation Randomizer.
 * Uses independent per-field deterministic RNG streams, honors explicit provenance states
 * (UNSET | GENERATED | USER_EDITED | LOCKED), executes Psychological Coherence Resolution,
 * and compiles Behavioral Causality Mapping before Trait Gating or profile synthesis.
 */
export function initializeCompanionFoundation(
  params: InitializeFoundationParams
): InitializeFoundationResult {
  const {
    existingTraits,
    options,
    rngOptions,
    foundationConfig,
    forceRerollAll = false,
    onlyEmpty = false,
    seedOverride,
  } = params;

  const action: FoundationRandomizerAction =
    params.action ??
    (forceRerollAll ? 'reset_all' : onlyEmpty ? 'fill_missing' : 'reroll_generated');

  const config: FoundationRandomizerConfig = {
    ...DEFAULT_FOUNDATION_RANDOMIZER,
    ...(foundationConfig || {}),
    enabledSections: {
      ...DEFAULT_FOUNDATION_RANDOMIZER.enabledSections,
      ...(foundationConfig?.enabledSections || {}),
    },
    fieldProvenance: { ...(foundationConfig?.fieldProvenance || {}) },
    fieldRerollCounters: { ...(foundationConfig?.fieldRerollCounters || {}) },
    lockedFields: foundationConfig?.lockedFields ?? [],
    editedFields: foundationConfig?.editedFields ?? [],
  };

  // Backfill fieldProvenance from legacy arrays if empty
  for (const k of config.editedFields) {
    if (!config.fieldProvenance[k]) config.fieldProvenance[k] = 'USER_EDITED';
  }
  for (const k of config.lockedFields) {
    config.fieldProvenance[k] = 'LOCKED';
  }

  const seedUsed =
    seedOverride?.trim() ||
    (rngOptions?.seed && String(rngOptions.seed).trim()) ||
    `FND-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

  const generatorVersion = config.genomeVersion || FOUNDATION_GENERATOR_VERSION;
  const nextTraits: Record<string, any> = { ...existingTraits };
  const nextProvenance: Record<string, FieldProvenanceState> = { ...config.fieldProvenance };
  const nextRerollCounters: Record<string, number> = { ...config.fieldRerollCounters };
  const randomizedKeys: string[] = [];
  const preservedKeys: string[] = [];

  const getEffectiveProvenance = (key: string): FieldProvenanceState => {
    const explicit = nextProvenance[key];
    if (explicit === 'LOCKED') return 'LOCKED';
    if (isFieldEmpty(nextTraits[key])) return 'UNSET';
    if (explicit) return explicit;
    return 'GENERATED';
  };

  const shouldRollField = (key: string, sectionEnabled: boolean): boolean => {
    if (!sectionEnabled) return false;
    const prov = getEffectiveProvenance(key);
    // Hard invariant: NEVER overwrite explicitly LOCKED fields without an explicit unlock action
    if (prov === 'LOCKED') return false;

    if (action === 'fill_missing') {
      return prov === 'UNSET';
    }
    if (action === 'reroll_generated') {
      if (prov === 'USER_EDITED' && config.respectEditedFields) return false;
      return prov === 'UNSET' || prov === 'GENERATED' || !config.respectEditedFields;
    }
    // action === 'reset_all': resets UNSET, GENERATED, and USER_EDITED (still never LOCKED)
    return true;
  };

  const processSection = (sectionEnabled: boolean, keys: readonly string[]) => {
    for (const key of keys) {
      if (!shouldRollField(key, sectionEnabled)) {
        preservedKeys.push(key);
        if (!nextProvenance[key] && !isFieldEmpty(nextTraits[key])) {
          nextProvenance[key] = 'GENERATED';
        }
        continue;
      }

      const prevProv = getEffectiveProvenance(key);
      // Increment field-specific reroll counter when rerolling an already populated field
      const nextCount =
        action === 'fill_missing' || prevProv === 'UNSET'
          ? (nextRerollCounters[key] ?? 0)
          : (nextRerollCounters[key] ?? 0) + 1;
      nextRerollCounters[key] = nextCount;

      const rolled = generateSingleFieldValue({
        fieldId: key,
        masterSeed: seedUsed,
        generatorVersion,
        rerollCount: nextCount,
        contextTraits: nextTraits,
        options,
        rngOptions,
        alignmentMode: config.alignmentMode,
        archetypePoolMode: config.archetypePoolMode,
      });

      nextTraits[key] = rolled.value;
      if (rolled.extraUpdates) {
        Object.assign(nextTraits, rolled.extraUpdates);
      }
      nextProvenance[key] = 'GENERATED';
      randomizedKeys.push(key);
    }
  };

  processSection(config.enabledSections.identity, MUTABLE_FOUNDATION_FIELDS_BY_SECTION.identity);
  processSection(config.enabledSections.psychology, MUTABLE_FOUNDATION_FIELDS_BY_SECTION.psychology);
  processSection(config.enabledSections.drivers, MUTABLE_FOUNDATION_FIELDS_BY_SECTION.drivers);

  // Stage 0.5: Psychological Coherence Resolver (between Foundation Init and Trait Gating)
  const changedParents = randomizedKeys.filter((k) => k === 'mbti' || k === 'enneagram');
  const coherenceReport = resolvePsychologicalCoherence({
    traits: nextTraits,
    changedParents,
    fieldProvenance: nextProvenance,
    fieldRerollCounters: nextRerollCounters,
    masterSeed: seedUsed,
    generatorVersion,
    entropy: Number(options?.entropy ?? 60),
    trust: Number(options?.trust ?? 50),
    alignmentMode: config.alignmentMode,
    archetypePoolMode: config.archetypePoolMode,
  });

  // Stage 0.75: Behavioral Causality Compilation
  const causalityMap = compileBehavioralCausalityMap({
    traits: coherenceReport.traits,
    entropy: Number(options?.entropy ?? 60),
    trust: Number(options?.trust ?? 50),
  });

  const finalTraits = {
    ...coherenceReport.traits,
    behavioralCausalityMap: causalityMap,
  };

  return {
    traits: finalTraits,
    nextProvenance: coherenceReport.nextProvenance,
    nextRerollCounters,
    randomizedKeys,
    preservedKeys,
    seedUsed,
    coherenceReport,
    causalityMap,
    generatedBlueprint: finalTraits as unknown as RandomProfileBlueprint,
  };
}

/**
 * Independently rerolls a SINGLE foundational field using its isolated deterministic RNG stream
 * (incrementing only that field's reroll counter) and immediately resolves downstream
 * psychological dependencies without altering unrelated sibling fields.
 */
export function rerollSingleFoundationField(params: {
  fieldKey: string;
  existingTraits: Record<string, any>;
  options?: any;
  rngOptions?: any;
  foundationConfig?: Partial<FoundationRandomizerConfig>;
}): {
  traits: Record<string, any>;
  nextProvenance: Record<string, FieldProvenanceState>;
  nextRerollCounters: Record<string, number>;
  coherenceReport: CoherenceResolutionReport;
  causalityMap: BehavioralCausalityMap;
  blockedByLock: boolean;
} {
  const { fieldKey, existingTraits, options, rngOptions, foundationConfig } = params;
  const config: FoundationRandomizerConfig = {
    ...DEFAULT_FOUNDATION_RANDOMIZER,
    ...(foundationConfig || {}),
    fieldProvenance: { ...(foundationConfig?.fieldProvenance || {}) },
    fieldRerollCounters: { ...(foundationConfig?.fieldRerollCounters || {}) },
  };

  const masterSeed =
    (rngOptions?.seed && String(rngOptions.seed).trim()) || 'APEX-DEFAULT-SEED';
  const generatorVersion = config.genomeVersion || FOUNDATION_GENERATOR_VERSION;

  if (config.fieldProvenance[fieldKey] === 'LOCKED') {
    const coherenceReport = resolvePsychologicalCoherence({
      traits: existingTraits,
      changedParents: [],
      fieldProvenance: config.fieldProvenance,
      fieldRerollCounters: config.fieldRerollCounters,
      masterSeed,
      generatorVersion,
      entropy: Number(options?.entropy ?? 60),
      trust: Number(options?.trust ?? 50),
      alignmentMode: config.alignmentMode,
      archetypePoolMode: config.archetypePoolMode,
    });
    const causalityMap = compileBehavioralCausalityMap({
      traits: coherenceReport.traits,
      entropy: Number(options?.entropy ?? 60),
      trust: Number(options?.trust ?? 50),
    });
    return {
      traits: existingTraits,
      nextProvenance: config.fieldProvenance,
      nextRerollCounters: config.fieldRerollCounters,
      coherenceReport,
      causalityMap,
      blockedByLock: true,
    };
  }

  const nextRerollCounters = {
    ...config.fieldRerollCounters,
    [fieldKey]: (config.fieldRerollCounters[fieldKey] ?? 0) + 1,
  };
  const rolled = generateSingleFieldValue({
    fieldId: fieldKey,
    masterSeed,
    generatorVersion,
    rerollCount: nextRerollCounters[fieldKey],
    contextTraits: existingTraits,
    options,
    rngOptions,
    alignmentMode: config.alignmentMode,
    archetypePoolMode: config.archetypePoolMode,
  });

  const nextTraits = {
    ...existingTraits,
    [fieldKey]: rolled.value,
    ...(rolled.extraUpdates || {}),
  };
  const nextProvenance: Record<string, FieldProvenanceState> = {
    ...config.fieldProvenance,
    [fieldKey]: 'GENERATED',
  };

  const coherenceReport = resolvePsychologicalCoherence({
    traits: nextTraits,
    changedParents: [fieldKey],
    fieldProvenance: nextProvenance,
    fieldRerollCounters: nextRerollCounters,
    masterSeed,
    generatorVersion,
    entropy: Number(options?.entropy ?? 60),
    trust: Number(options?.trust ?? 50),
    alignmentMode: config.alignmentMode,
    archetypePoolMode: config.archetypePoolMode,
  });

  const causalityMap = compileBehavioralCausalityMap({
    traits: coherenceReport.traits,
    entropy: Number(options?.entropy ?? 60),
    trust: Number(options?.trust ?? 50),
  });

  return {
    traits: { ...coherenceReport.traits, behavioralCausalityMap: causalityMap },
    nextProvenance: coherenceReport.nextProvenance,
    nextRerollCounters,
    coherenceReport,
    causalityMap,
    blockedByLock: false,
  };
}

/**
 * Backwards-compatible wrapper that delegates to getRandomProfile while preserving
 * callers that explicitly request a female default unless options.genderPreference overrides it.
 */
export function getRandomFemaleProfile(options?: any, seed?: string, rngOptions?: any) {
  return getRandomProfile(
    {
      ...options,
      genderPreference: options?.genderPreference || 'female',
    },
    seed,
    rngOptions
  );
}
