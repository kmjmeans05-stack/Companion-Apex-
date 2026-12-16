import { Trait } from '../data/traits';

// Progression System Levels & Capabilities
export enum ApexLogicLevel {
  NOVICE = 0,
  ADEPT = 10,
  ARCHITECT = 25,
  MASTER = 50,
}

export const CapabilityMatrix = {
  BASIC_RNG: ApexLogicLevel.NOVICE,
  TRAIT_GATING: ApexLogicLevel.ADEPT,
  COLLISION_RESOLVER: ApexLogicLevel.ARCHITECT,
  DYNAMIC_POINTER_INJECTION: ApexLogicLevel.ARCHITECT,
  D3_NETWORK_INSPECTOR: ApexLogicLevel.MASTER,
  SOMATIC_OVERRIDE: ApexLogicLevel.MASTER,
};

export function hasCapability(userLevel: number, capabilityLevel: number): boolean {
  return userLevel >= capabilityLevel;
}

/**
 * Executes a basic Hamming Distance check between two traits based on their metadata.
 * Lower distance means higher similarity.
 */
export function calculateHammingDistance(t1: Trait, t2: Trait): number {
  let distance = 0;
  // Weighting categories
  if (t1.category !== t2.category) distance += 0.3;
  if (t1.rarity !== t2.rarity) distance += 0.2;
  
  // Enneagram affinities
  const e1 = Object.keys(t1.archetype_affinities?.enneagram || {}).join();
  const e2 = Object.keys(t2.archetype_affinities?.enneagram || {}).join();
  if (e1 !== e2) distance += 0.25;

  // MBTI affinities
  const m1 = Object.keys(t1.archetype_affinities?.mbti || {}).join();
  const m2 = Object.keys(t2.archetype_affinities?.mbti || {}).join();
  if (m1 !== m2) distance += 0.25;

  return distance;
}

/**
 * Scans a proposed trait list for structural collisions.
 * Returns true if the set is valid (distance > tolerance), false if a re-roll is required.
 */
export function resolveCollisions(traits: Trait[], tolerance: number = 0.2): boolean {
  for (let i = 0; i < traits.length; i++) {
    for (let j = i + 1; j < traits.length; j++) {
      const distance = calculateHammingDistance(traits[i], traits[j]);
      if (distance < tolerance) {
        // Validation fails if traits are too structurally similar (redundant).
        return false;
      }
    }
  }
  return true;
}

export function detectCognitiveCollisions(traits: Trait[], dynamicState: any): string[] {
  const anomalies: string[] = [];
  
  const hasIntrovert = traits.some(t => t.id === 't_introvert');
  if (hasIntrovert && dynamicState.trust > 85) {
     anomalies.push("Trait 't_introvert' definition altered by acute state variance [HIGH TRUST]. Math overrides trait baseline.");
  }

  const hasStoic = traits.some(t => t.id === 't_stoic');
  if (hasStoic && dynamicState.entropy > 85) {
     anomalies.push("Trait 't_stoic' definition altered by acute state variance [HIGH ENTROPY]. Math overrides trait baseline.");
  }
  
  return anomalies;
}
