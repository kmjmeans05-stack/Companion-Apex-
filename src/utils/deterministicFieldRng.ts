import { sfc32 } from './rng';

export const FOUNDATION_GENERATOR_VERSION = 'genome-21.0';

export interface FieldRngStreamDescriptor {
  masterSeed: string;
  generatorVersion: string;
  fieldId: string;
  rerollCount: number;
}

export interface DeterministicFieldStream {
  readonly descriptor: Readonly<FieldRngStreamDescriptor>;
  readonly streamKey: string;
  readonly seedVector: readonly [number, number, number, number];
  next: () => number;
  nextInt: (min: number, maxInclusive: number) => number;
  pick: <T>(items: readonly T[]) => T;
}

/**
 * 32-bit FNV-1a with avalanche mixing and explicit lane salt to produce
 * four independent 32-bit state words for sfc32.
 */
function hashLane32(input: string, laneSalt: number): number {
  let h = (0x811c9dc5 ^ laneSalt) >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // Murmur3 fmix32 finalizer for full bit avalanche across neighboring fieldIds/counters
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Derives an independently seeded deterministic RNG stream for a single foundational field.
 * Changing or rerolling another field (or adding new fields) has zero effect on this stream.
 */
export function deriveFieldRngStream(params: {
  masterSeed: string;
  generatorVersion?: string;
  fieldId: string;
  rerollCount?: number;
}): DeterministicFieldStream {
  const masterSeed = String(params.masterSeed || 'APEX-DEFAULT-SEED').trim();
  const generatorVersion = String(params.generatorVersion || FOUNDATION_GENERATOR_VERSION).trim();
  const fieldId = String(params.fieldId).trim();
  const rerollCount = Math.max(0, Math.floor(Number(params.rerollCount ?? 0)));

  const streamKey = `v=${generatorVersion}|seed=${masterSeed}|field=${fieldId}|n=${rerollCount}`;
  const a = hashLane32(streamKey, 0x9e3779b9);
  const b = hashLane32(streamKey, 0x85ebca6b);
  const c = hashLane32(streamKey, 0xc2b2ae35);
  const d = hashLane32(streamKey, 0x27d4eb2f);

  const prng = sfc32(a, b, c, d);
  // Warm up 8 rounds to decorrelate initial low-entropy seed patterns
  for (let i = 0; i < 8; i++) {
    prng();
  }

  const next = () => prng();

  const nextInt = (min: number, maxInclusive: number): number => {
    const lo = Math.ceil(Math.min(min, maxInclusive));
    const hi = Math.floor(Math.max(min, maxInclusive));
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const pick = <T>(items: readonly T[]): T => {
    if (!items || items.length === 0) {
      throw new Error(`Cannot pick from empty pool for field stream "${fieldId}"`);
    }
    const idx = Math.min(items.length - 1, Math.max(0, Math.floor(next() * items.length)));
    return items[idx];
  };

  return {
    descriptor: Object.freeze({
      masterSeed,
      generatorVersion,
      fieldId,
      rerollCount,
    }),
    streamKey,
    seedVector: Object.freeze([a, b, c, d] as const),
    next,
    nextInt,
    pick,
  };
}
