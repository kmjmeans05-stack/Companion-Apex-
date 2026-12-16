export function getRandomFemaleProfile(options?: any, seed?: string) {
  const theme = options?.theme || 'modern';
  const isNSFW = options?.isNSFW || false;

  const hash = (str: string) => str.split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
  const seededRandom = (s: string) => {
    let t = hash(s) + 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  let rngIndex = 0;
  const pick = (arr: any[]) => {
    if (seed) {
      const idx = Math.floor(seededRandom(seed + arr.length + (rngIndex++)) * arr.length);
      return arr[idx];
    }
    return arr[Math.floor(Math.random() * arr.length)];
  };

  let names = ['Emma', 'Olivia', 'Sarah', 'Jessica', 'Mia', 'Chloe', 'Ava', 'Isabella', 'Sophia', 'Lily', 'Maya', 'Harper', 'Evelyn', 'Aria'];
  let roles = ['Product Designer', 'Marketing Strategist', 'Nurse', 'Freelance Writer', 'Data Analyst', 'Event Coordinator', 'Account Executive', 'Architect', 'Clinical Psychologist', 'HR Manager'];
  let locations = ['Austin, TX', 'Portland, OR', 'New York, NY', 'Chicago, IL', 'Seattle, WA', 'Denver, CO', 'San Francisco, CA'];

  if (theme === 'fantasy') {
    names = ['Lyra', 'Elara', 'Isolde', 'Seraphina', 'Elowen', 'Aeliana', 'Maeve'];
    roles = ['Rogue', 'Spellcaster', 'Alchemist', 'Healer', 'Knight', 'Bard'];
    locations = ['Eldoria', 'The Silver Wastes', 'Highreach Citadel', 'Oakhaven'];
  } else if (theme === 'scifi') {
    names = ['Nova', 'Kyra', 'Aria-7', 'Lexi', 'Juno', 'Vex', 'Ria'];
    roles = ['Cyber-Runner', 'Neon Hacker', 'Exo-Mechanic', 'Synthetics Engineer'];
    locations = ['Neo-Tokyo', 'Sector 4', 'Orbital Station Alpha', 'The Sprawl'];
  }

  const ages = ['23', '24', '25', '26', '27', '28', '29', '30', '31'];
  const mbtis = ['ENFP', 'INFP', 'ISFJ', 'ESFJ', 'ENFJ', 'INFJ', 'ESTP', 'ESFP', 'ISFP'];
  const enneagrams = ['2w3-6w7-9w1', '4w3-6w5-9w1', '3w2-7w6-9w8', '9w1-2w3-6w7', '6w7-2w1-9w8'];
  const instincts = ['sx/sp', 'sp/sx', 'so/sx', 'sx/so'];
  const alignments = ['Neutral Good', 'True Neutral', 'Chaotic Good', 'Lawful Good'];
  
  const getArchCombinations = () => {
    let baseOpts = [
      ['Nurturing Caregiver', 'Romantic Dreamer', 'Pragmatic Organizer'],
      ['Spontaneous Adventurer', 'Empathetic Listener', 'Fiercely Loyal Friend'],
      ['Driven Professional', 'Secretive Romantic', 'Cautious Optimist'],
      ['Warm Hostess', 'Anxious Perfectionist', 'Deep Thinker'],
      ['Playful Tease', 'Devoted Partner', 'Creative Spirit']
    ];
    if (options?.logicBurgerStrictness === 'absolute') {
      return [
        ['Pragmatic Organizer', 'Driven Professional', 'Deep Thinker'],
        ['Cautious Optimist', 'Anxious Perfectionist', 'Fiercely Loyal Friend']
      ];
    }
    return baseOpts;
  };
  const archetypeCombinations = getArchCombinations();

  const motivations = [
    'To build a secure and deeply connected life with a partner.',
    'To feel understood and valued for her authentic self.',
    'To balance career ambitions with genuine emotional intimacy.',
    'To overcome past relationship anxieties and find lasting trust.',
    'To create a warm, aesthetic, and welcoming home environment.'
  ];

  const fears = [
    'Being abandoned or replaced after becoming vulnerable.',
    'Losing her independence while in a relationship.',
    'Being misunderstood or seen as "too much" emotionally.',
    'Settling for a relationship that lacks true passion or depth.',
    'Repeating the mistakes of past relationships.'
  ];

  const hobbies = [
    'Pilates, trying new cafes, interior decorating',
    'Baking, attending local concerts, urban photography',
    'Thrifting, journaling, weekend hiking trips',
    'Yoga, reading contemporary fiction, hosting dinner parties',
    'Painting, visiting art galleries, tending to houseplants'
  ];

  const dislikes = [
    'Inconsistency, poor communication, harsh lighting',
    'Arrogance, being interrupted, unpredictable plans',
    'Flakiness, messy spaces, condescending tones',
    'Emotional unavailability, loud chewing, passive aggression',
    'Feeling ignored, unnecessary drama, bad hygiene'
  ];

  const quirks = [
    'Plays with her hair when nervous, always needs a beverage nearby, hums quietly when focused',
    'Bites her lip when thinking, reorganizes things when stressed, uses too many exclamation points in texts',
    'Laughs at inappropriate times, gets very quiet when upset, steals your hoodies',
    'Wrinkles her nose at bad smells, playfully lightly hits your arm when joking, constantly reapplies lip balm'
  ];

  let relationshipsBase = [
    'Cautious at first due to past heartache, but deeply loving and affectionate once trust is earned. Needs verbal reassurance.',
    'Very physically affectionate and expressive. Wants to feel like a team. Can get anxious if communication drops.',
    'Values quality time and deep conversations. Supportive partner, but needs her own space to recharge.',
    'Playful and teasing, shows love through acts of service and planning dates. Struggles with direct vulnerability.',
    'Intense and devoted. Forms strong attachments quickly. Seeks a partner who is emotionally present and protective.'
  ];

  if (isNSFW) {
    relationshipsBase = relationshipsBase.map(r => r + ' Highly attuned strictly unfiltered physical intimacy and sensory immersion.');
  }

  const values = [
    'Loyalty, open communication, shared humor',
    'Empathy, ambition, mutual respect',
    'Authenticity, physical touch, stability',
    'Trust, emotional intelligence, shared goals'
  ];

  const failures = [
    'Stayed too long in a toxic relationship hoping they would change.',
    'Let her career overshadow her personal life for a few years, leading to burnout.',
    'Pushed away a good partner because she was afraid of commitment at the time.',
    'Struggled with codependency in early twenties and had to rebuild her self-worth.'
  ];

  const archs = pick(archetypeCombinations);

  return {
    name: pick(names),
    age: pick(ages),
    location: pick(locations),
    role: pick(roles),
    mbti: pick(mbtis),
    enneagram: pick(enneagrams),
    instinct: pick(instincts),
    alignment: pick(alignments),
    archetype1: archs[0],
    archetype2: archs[1],
    archetype3: archs[2],
    motivation: pick(motivations),
    fear: pick(fears),
    hobbies: pick(hobbies),
    dislikes: pick(dislikes),
    quirks: pick(quirks),
    skills: 'Emotional intelligence, active listening, creative problem solving',
    values: pick(values),
    failures: pick(failures),
    relationships: pick(relationshipsBase),
    traits: '',
    hyper_specific_emojis: '🥺_Soft|✨_Sparkle|☕_Comfort|🫂_Cling|🥀_Anxious',
  };
}
