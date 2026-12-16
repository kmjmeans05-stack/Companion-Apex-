/**
 * Core RNG Logic for Apex V12 Profile Generator
 */
import MersenneTwister from 'mersenne-twister';

export const MBTI_TYPES = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP'
];

export const ENNEAGRAM_TYPES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
export const WINGS = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9'];
export const INSTINCTS = ['sx/sp', 'sp/sx', 'so/sx', 'sx/so', 'sp/so', 'so/sp'];
export const ALIGNMENTS = [
  'Lawful Good', 'Neutral Good', 'Chaotic Good',
  'Lawful Neutral', 'True Neutral', 'Chaotic Neutral',
  'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'
];

export function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

export function generateRandomEnneagram(): string {
  const types = [...ENNEAGRAM_TYPES];
  const t1 = types.splice(Math.floor(Math.random() * types.length), 1)[0];
  const t2 = types.splice(Math.floor(Math.random() * types.length), 1)[0];
  const t3 = types.splice(Math.floor(Math.random() * types.length), 1)[0];
  
  const w1 = getRandomElement(WINGS);
  const w2 = getRandomElement(WINGS);
  const w3 = getRandomElement(WINGS);
  
  return `${t1}${w1}-${t2}${w2}-${t3}${w3}`;
}

export function generateSkeletonTraits() {
  return {
    mbti: getRandomElement(MBTI_TYPES),
    enneagram: generateRandomEnneagram(),
    instinct: getRandomElement(INSTINCTS),
    alignment: getRandomElement(ALIGNMENTS),
    age: Math.floor(Math.random() * (60 - 18) + 18).toString(),
  };
}

// Seeded RNG (mulberry32)
export function mulberry32(a: number) {
  return function() {
    var t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}

// Seeded RNG (sfc32)
export function sfc32(a: number, b: number, c: number, d: number) {
  return function() {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0; 
    var t = (a + b | 0) + d | 0;
    d = d + 1 | 0;
    a = b ^ b >>> 9;
    b = c + (c << 3) | 0;
    c = (c << 21 | c >>> 11);
    c = c + t | 0;
    return (t >>> 0) / 4294967296;
  }
}

// Seeded RNG (xoshiro128+)
export function xoshiro128(a: number, b: number, c: number, d: number) {
  return function() {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = b << 9;
    let r = (a + d) >>> 0;
    c = (c ^ a) >>> 0;
    d = (d ^ b) >>> 0;
    b = (b ^ c) >>> 0;
    a = (a ^ d) >>> 0;
    c = (c ^ t) >>> 0;
    d = ((d << 11) | (d >>> 21)) >>> 0;
    return r / 4294967296;
  }
}

// Seeded RNG (xorshift128+)
export function xorshift128plus(a: number, b: number) {
  let s0 = a >>> 0;
  let s1 = b >>> 0;
  return function() {
    let x = s0;
    const y = s1;
    s0 = y;
    x ^= x << 23; 
    s1 = x ^ y ^ (x >>> 17) ^ (y >>> 26);
    return ((s1 + y) >>> 0) / 4294967296;
  }
}

// Seeded RNG (sfc64) using math and numbers
export function sfc64(a: number, b: number, c: number, d: number) {
  let a_n = (a >>> 0);
  let b_n = (b >>> 0);
  let c_n = (c >>> 0);
  let d_n = (d >>> 0);
  
  return function() {
    let t = (a_n + b_n + d_n) >>> 0;
    d_n = (d_n + 1) >>> 0;
    a_n = b_n ^ (b_n >>> 11);
    b_n = (c_n + (c_n << 3)) >>> 0;
    c_n = ((c_n << 24) | (c_n >>> 8)) >>> 0;
    c_n = (c_n + t) >>> 0;
    return (t >>> 0) / 4294967296;
  }
}

// Seeded RNG (PCG32)
export function pcg32(seed: number) {
  let state = (seed * 747796405 + 2891336453) >>> 0;
  let inc = ((seed << 1) | 1) >>> 0;
  return function() {
    let oldstate = state;
    state = (Math.imul(oldstate, 747796405) + inc) >>> 0;
    let word = ((oldstate >>> ((oldstate >>> 28) + 4)) ^ oldstate) >>> 0;
    word = Math.imul(word, 277803737) >>> 0;
    return (((word >>> 22) ^ word) >>> 0) / 4294967296;
  }
}

export function generateSeedFromString(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = h << 13 | h >>> 19;
  }
  return function() {
    h = Math.imul(h ^ h >>> 16, 2246822507);
    h = Math.imul(h ^ h >>> 13, 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }();
}

// Linear Congruential Generator (LCG)
export function lcg(seed: number) {
  let state = seed ? seed : Math.floor(Math.random() * 0xFFFFFFFF);
  const m = 0x80000000;
  const a = 1103515245;
  const c = 12345;
  return function() {
    state = (a * state + c) % m;
    return state / (m - 1);
  }
}

// Mersenne Twister (compatible across Vite ESM and Node/Jest CommonJS)
const MersenneTwisterCtor: new (seed?: number) => { random: () => number } =
  ((MersenneTwister as unknown as { default?: new (seed?: number) => { random: () => number } })?.default ??
    MersenneTwister);

export function mersenneTwisterRNG(seed: number) {
  const mt = new MersenneTwisterCtor(seed);
  return function() {
    return mt.random();
  };
}

export function deriveTemperatureFromRNG(rngOptions: any): number {
  if (!rngOptions?.seed) return 0.8; // sane default

  // Simple stable hash of seed + algorithm + distribution
  const str = `${rngOptions.seed}|${rngOptions.algorithm}|${rngOptions.distribution}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  const normalized = (Math.abs(hash) % 1000) / 1000; // 0..1

  // Map to temperature range — tune these bounds to taste
  // Low entropy profiles stay crisp; high-chaos profiles get more creative
  return 0.4 + normalized * 1.2; // → 0.4 … 1.6
}
