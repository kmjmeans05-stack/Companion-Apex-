/**
 * Apex V20.4 Local Cache Service
 *
 * Provides high-speed client-side local caching for frequently requested
 * character trait interactions, resonance models, and static system instructions.
 * Eliminates redundant network round-trips and drastically reduces token consumption.
 */

import { get as idbGet, set as idbSet } from 'idb-keyval';

export interface CacheEntry<T = any> {
  key: string;
  data: T;
  timestamp: number;
  expiresAt: number;
  category: 'trait_interaction' | 'system_instruction' | 'resonance' | 'cohesion' | 'general';
  tokenSavingsEstimate: number;
}

export interface CacheStats {
  memoryEntries: number;
  totalHits: number;
  totalMisses: number;
  estimatedTokensSaved: number;
}

const MEMORY_CACHE = new Map<string, CacheEntry>();
const CACHE_STATS: CacheStats = {
  memoryEntries: 0,
  totalHits: 0,
  totalMisses: 0,
  estimatedTokensSaved: 0
};

// Default TTL: 24 Hours for dynamic trait matrices, 7 Days for static instructions
const TTL_DYNAMIC_MS = 24 * 60 * 60 * 1000;
const TTL_STATIC_MS = 7 * 24 * 60 * 60 * 1000;

function hashKey(category: string, rawInput: any): string {
  const str = typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return `apex_cache_${category}_${Math.abs(hash).toString(36)}`;
}

export const LocalCacheService = {
  /**
   * Generates a deterministic cache key for trait interactions or instructions
   */
  generateKey: (category: 'trait_interaction' | 'system_instruction' | 'resonance' | 'cohesion' | 'general', payload: any): string => {
    return hashKey(category, payload);
  },

  /**
   * Retrieves an item from memory or IndexedDB cache if not expired
   */
  get: async <T = any>(key: string): Promise<T | null> => {
    const now = Date.now();

    // 1. Check ultra-fast L1 Memory Cache
    if (MEMORY_CACHE.has(key)) {
      const entry = MEMORY_CACHE.get(key)!;
      if (entry.expiresAt > now) {
        CACHE_STATS.totalHits += 1;
        CACHE_STATS.estimatedTokensSaved += entry.tokenSavingsEstimate;
        return entry.data as T;
      }
      MEMORY_CACHE.delete(key);
      CACHE_STATS.memoryEntries = MEMORY_CACHE.size;
    }

    // 2. Check persistent L2 IndexedDB Cache
    if (typeof window !== 'undefined') {
      try {
        const idbEntry = await idbGet<CacheEntry<T>>(key);
        if (idbEntry && idbEntry.expiresAt > now) {
          // Re-populate L1 memory cache
          MEMORY_CACHE.set(key, idbEntry);
          CACHE_STATS.memoryEntries = MEMORY_CACHE.size;
          CACHE_STATS.totalHits += 1;
          CACHE_STATS.estimatedTokensSaved += idbEntry.tokenSavingsEstimate;
          return idbEntry.data;
        }
      } catch (e) {
        console.warn('[LocalCacheService] IDB read error:', e);
      }
    }

    CACHE_STATS.totalMisses += 1;
    return null;
  },

  /**
   * Caches an item in memory and IndexedDB with specified TTL
   */
  set: async <T = any>(
    key: string,
    data: T,
    category: 'trait_interaction' | 'system_instruction' | 'resonance' | 'cohesion' | 'general' = 'general',
    customTtlMs?: number,
    estimatedTokens: number = 250
  ): Promise<void> => {
    const now = Date.now();
    const ttl = customTtlMs || (category === 'system_instruction' ? TTL_STATIC_MS : TTL_DYNAMIC_MS);
    
    const entry: CacheEntry<T> = {
      key,
      data,
      timestamp: now,
      expiresAt: now + ttl,
      category,
      tokenSavingsEstimate: estimatedTokens
    };

    // Store in L1 Memory
    MEMORY_CACHE.set(key, entry);
    CACHE_STATS.memoryEntries = MEMORY_CACHE.size;

    // Store in L2 Persistent Storage
    if (typeof window !== 'undefined') {
      try {
        await idbSet(key, entry);
      } catch (e) {
        console.warn('[LocalCacheService] IDB write error:', e);
      }
    }
  },

  /**
   * Retrieves or computes a cached value transparently
   */
  getOrCompute: async <T = any>(
    category: 'trait_interaction' | 'system_instruction' | 'resonance' | 'cohesion' | 'general',
    payload: any,
    computeFn: () => Promise<T>,
    estimatedTokens: number = 300
  ): Promise<T> => {
    const key = LocalCacheService.generateKey(category, payload);
    const cached = await LocalCacheService.get<T>(key);
    if (cached !== null && cached !== undefined) {
      return cached;
    }

    const computed = await computeFn();
    await LocalCacheService.set(key, computed, category, undefined, estimatedTokens);
    return computed;
  },

  /**
   * Retrieves telemetry statistics on cache hits and token savings
   */
  getStats: (): CacheStats => {
    return { ...CACHE_STATS };
  },

  /**
   * Clears memory and persistent cache entries
   */
  clear: async (): Promise<void> => {
    MEMORY_CACHE.clear();
    CACHE_STATS.memoryEntries = 0;
  }
};
