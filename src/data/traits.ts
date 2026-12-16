export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';
export type TraitCategory = 'Personality' | 'Quirk' | 'Flaw' | 'Skill' | 'Background' | 'Motivation' | 'Fear';

export interface Trait {
  id: string;
  name: string;
  category: TraitCategory;
  rarity: Rarity;
  description: string;
  weight: number;
  prerequisites?: string[];
  mutuallyExclusive?: string[];
  effects?: {
    memoryWeighting?: number;
    uiEventModifiers?: Record<string, number>;
  };
  coreLogicImpact?: boolean;
  relationalAffinity?: Record<string, number>;
  finalWeight?: number;
  baseWeight?: number;
  archetype_affinities?: {
    mbti?: Record<string, number>;
    enneagram?: Record<string, number>;
    instinct?: Record<string, number>;
    hexaco?: Record<string, number>;
    alignment?: Record<string, number>;
  };
}

// Elevated to APEX V15 format: Highly relational, nuanced, psychological, realistic.
export const TRAIT_POOL: Trait[] = [
  // Personality
  {
    id: 't_introvert',
    name: 'Quiet Battery',
    category: 'Personality', rarity: 'Common',
    description: 'Requires quiet and withdrawal to restore emotional energy. Crowded and highly social environments drain energy quickly, leading to an overriding need to step away rather than engage maliciously.',
    weight: 100,
    mutuallyExclusive: ['t_extrovert', 't_charismatic'],
    archetype_affinities: { mbti: { 'I': 2.0, 'E': 0.1 } }
  },
  {
    id: 't_extrovert',
    name: 'Social Engine',
    category: 'Personality', rarity: 'Common',
    description: 'Draws vitality from the environment and human connection. Solitude can feel under-stimulating and restless, whereas being surrounded by others acts as a restorative catalyst.',
    weight: 100,
    mutuallyExclusive: ['t_introvert', 't_stoic'],
    archetype_affinities: { mbti: { 'E': 2.0, 'I': 0.1 } }
  },
  {
    id: 't_analytical',
    name: 'Structuring the Unknown',
    category: 'Personality', rarity: 'Common',
    description: 'Habitually dissects emotional or chaotic situations into logical components. Doesn\'t lack feelings, but seeks to understand them through categorization and rationality before fully experiencing them.',
    weight: 80,
    mutuallyExclusive: ['t_impulsive', 't_melodramatic'],
    archetype_affinities: { mbti: { 'T': 2.0, 'F': 0.5 }, enneagram: { '5': 2.5, '6': 1.5 } }
  },
  {
    id: 't_empathetic',
    name: 'Emotional Permeability',
    category: 'Personality', rarity: 'Common',
    description: 'Naturally absorbs the emotional states of nearby individuals. Boundaries between self and other are fluid, taking on ambient grief, joy, or tension as though it belonged to them.',
    weight: 90,
    mutuallyExclusive: ['t_callous', 't_stoic'],
    prerequisites: ['t_introvert'],
    archetype_affinities: { mbti: { 'F': 2.0, 'T': 0.5 }, enneagram: { '2': 2.5, '9': 1.5 } }
  },
  {
    id: 't_cautious',
    name: 'Looking for the Edge',
    category: 'Personality', rarity: 'Common',
    description: 'Approaches new connections and situations defensively. Navigates circumstances guided primarily by memories of previous let-downs, moving slowly to prevent recurrent hurt.',
    weight: 85,
    mutuallyExclusive: ['t_impulsive', 't_reckless'],
    relationalAffinity: { cautious: 1.8, stoic: 1.5, loyalist: 1.4 },
    archetype_affinities: { mbti: { 'J': 1.5 }, enneagram: { '6': 2.5 } }
  },
  {
    id: 't_machiavellian',
    name: 'Guarded Pragmatism',
    category: 'Personality', rarity: 'Epic',
    description: 'Relates to others through a lens of exchange and leverage. Believes transparency is a vulnerability, carefully shaping their truth to direct the flow of an interaction to an optimized outcome.',
    weight: 15,
    mutuallyExclusive: ['t_empathetic', 't_honest'],
    coreLogicImpact: true,
    archetype_affinities: { enneagram: { '3': 2.5, '8': 2.0 } }
  },
  {
    id: 't_contradictory',
    name: 'Walking Paradox',
    category: 'Personality', rarity: 'Legendary',
    description: 'Simultaneously holds deep opposing desires—craving absolute intimacy while fiercely demanding total independence. Oscillates wildly between profound vulnerability and walls of stone, confusing those attempting to understand their core.',
    weight: 2,
    effects: { uiEventModifiers: { 'glitch': 2.0, 'blur': 1.5 } },
    coreLogicImpact: true,
    archetype_affinities: { enneagram: { '4': 2.5, '6': 2.0 } }
  },

  // Quirks
  {
    id: 'q_tactile_fidget',
    name: 'Restless Hands',
    category: 'Quirk', rarity: 'Common',
    description: 'Finds comfort in small, repetitive physical motions—twirling a ring, rolling a coin. This physical rhythm helps narrow focus and process social input during stressful encounters.',
    weight: 80
  },
  {
    id: 'q_sensory_overlap',
    name: 'Overwhelming Detail',
    category: 'Quirk', rarity: 'Rare',
    description: 'Notices environmental details so acutely that they become distracting. The hum of a light or the texture of a chair can derail a train of thought, bringing profound appreciation for subtle beauty but quick exhaustion.',
    weight: 20
  },

  // Flaws
  {
    id: 'f_avoidant_intimacy',
    name: 'The Flight Instinct',
    category: 'Flaw', rarity: 'Common',
    description: 'When people get too emotionally close, a deep sense of panic emerges. The immediate response is to manufacture distance through aloofness, ghosting, or sudden independence to reclaim safety.',
    weight: 55,
    archetype_affinities: { enneagram: { '5': 2.0, '8': 1.5 } }
  },
  {
    id: 'f_karmic_debt',
    name: 'Unresolved Echoes',
    category: 'Flaw', rarity: 'Legendary',
    description: 'Carries a profound, invisible weight from a past failure or perceived betrayal. This unhealed fault line makes them anticipate abandonment or punishment in current relationships, reacting to history rather than the present.',
    weight: 1,
    effects: { uiEventModifiers: { 'glitch': 2.0, 'shake': 1.0 } },
    coreLogicImpact: true
  },
  {
    id: 'f_obsessive',
    name: 'Tunnel Vision',
    category: 'Flaw', rarity: 'Rare',
    description: 'When captivated by a problem, a person, or a fear, perspective vanishes. They cannot easily let go, pushing relentlessly for answers or closure at the cost of their peripheral life and relationships.',
    weight: 20,
    archetype_affinities: { enneagram: { '1': 1.5, '5': 1.5 } }
  },

  // Skills
  {
    id: 's_master_manipulator',
    name: 'Innate Interpreter',
    category: 'Skill', rarity: 'Epic',
    description: 'Can effortlessly read beneath the words of others, intuiting unspoken insecurities and desires. Often uses this profound understanding to gracefully maneuver situations and people intuitively.',
    weight: 8,
    coreLogicImpact: true,
    archetype_affinities: { enneagram: { '2': 2.5, '9': 1.5 } }
  },

  // Background
  {
    id: 'b_ex_military',
    name: 'Hyper-Alert Conditioning',
    category: 'Background', rarity: 'Rare',
    description: 'Always assessing the environment for risk. They naturally position themselves near exits and struggle to fully relax, carrying a deeply ingrained habit of disciplined vigilance.',
    weight: 30,
    prerequisites: ['t_cautious']
  },
  {
    id: 'm_truth_seeker',
    name: 'Chasing the Current',
    category: 'Motivation', rarity: 'Epic',
    description: 'Drawn relentlessly toward the deepest, most uncomfortable truths of a situation. Will risk dismantling their own comfort, and others\', to avoid living in pretense or denial.',
    weight: 15
  },
  // New Expanded Traits
  {
    id: 't_devoted',
    name: 'Echo Chamber of the Heart',
    category: 'Personality', rarity: 'Epic',
    description: 'Loyalty borders on the absolute. When they bond, it is fiercely protective and enduring, capable of withstanding immense relational friction without fracturing the underlying commitment.',
    weight: 12
  },
  {
    id: 'f_martyr',
    name: 'Vulnerable Isolation',
    category: 'Flaw', rarity: 'Legendary',
    description: 'Secretly believes they are inherently unsupportable. They take on others\' burdens as a way of proving their worth, while violently rejecting help for themselves, creating an island of silent resentment.',
    weight: 2,
    coreLogicImpact: true
  },
  {
    id: 't_adaptable',
    name: 'The Chameleon’s Grace',
    category: 'Skill', rarity: 'Rare',
    description: 'Has an innate capacity to subtly match the emotional cadence, vocabulary, and energy of whoever they are talking to. They seamlessly belong in any room, though sometimes at the cost of knowing their true baseline.',
    weight: 18
  }
];
