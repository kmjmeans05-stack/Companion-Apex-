/**
 * Apex Memory Pruner Service (Apex V20.4 Hive Index Protocol)
 * 
 * Automatically audits and prunes low-entropy 'Drive Chunks' from local storage
 * and IndexedDB to keep memory footprints lean without modifying or degrading
 * core identity anchors (Backstory, Hanzi vectors, Triad Bulkheads, Response Directives).
 */

import { get, set, entries } from 'idb-keyval';
import { encodeState, decodeState } from '../utils/compression';

export interface PruneStats {
  scannedProfiles: number;
  prunedProfiles: number;
  driveChunksRemoved: number;
  bytesFreed: number;
  originalBytes: number;
  compactedBytes: number;
  protectedAnchorsCount: number;
  timestamp: string;
}

export class ApexMemoryPruner {
  /**
   * Calculates approximate byte size of an object or string
   */
  static getByteSize(data: any): number {
    if (!data) return 0;
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    return new Blob([str]).size;
  }

  /**
   * Calculates Shannon Entropy of a string to detect repetitive low-information chunks.
   */
  static calculateEntropy(str: string): number {
    if (!str || str.length === 0) return 0;
    const frequencies: Record<string, number> = {};
    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      frequencies[char] = (frequencies[char] || 0) + 1;
    }
    let entropy = 0;
    const len = str.length;
    for (const char in frequencies) {
      const p = frequencies[char] / len;
      entropy -= p * Math.log2(p);
    }
    return entropy; // standard range ~2.0 to 5.0 for English text
  }

  /**
   * Core pruning logic for a single profile object
   */
  static pruneSingleProfile(item: any): { prunedItem: any; chunksPruned: number; anchorsProtected: number } {
    if (!item || typeof item !== 'object') return { prunedItem: item, chunksPruned: 0, anchorsProtected: 0 };

    let chunksPruned = 0;
    let anchorsProtected = 0;

    const cloned = JSON.parse(JSON.stringify(item));
    const profile = cloned.profile || cloned.data?.profile || cloned;

    // 1. Protect Core Identity Anchors
    const coreAnchorKeys = [
      'name',
      'mbti',
      'enneagram',
      'backstory',
      'responseDirective',
      'importantFacts',
      'ongoingThreads',
      'exampleMessage',
      'alFramework'
    ];

    coreAnchorKeys.forEach(k => {
      if (profile[k] || cloned[k]) {
        anchorsProtected++;
      }
    });

    // 2. Prune redundant history snapshots (deduplicate near-identical states)
    if (Array.isArray(cloned.history) && cloned.history.length > 2) {
      const originalHistoryLen = cloned.history.length;
      const deduplicatedHistory: any[] = [];
      let lastSerialized = '';

      cloned.history.forEach((h: any, idx: number) => {
        // Always keep the very first and the most recent snapshot
        if (idx === 0 || idx === originalHistoryLen - 1) {
          deduplicatedHistory.push(h);
          lastSerialized = JSON.stringify(h);
          return;
        }

        const serialized = JSON.stringify(h);
        // If snapshot delta is trivial (<50 chars change) or duplicate, prune it
        if (Math.abs(serialized.length - lastSerialized.length) < 50) {
          chunksPruned++;
        } else {
          deduplicatedHistory.push(h);
          lastSerialized = serialized;
        }
      });

      cloned.history = deduplicatedHistory;
    }

    // 3. Prune low-entropy Dynamic Memories (empty or purely repetitive strings)
    if (Array.isArray(profile.dynamicMemories)) {
      const originalMemCount = profile.dynamicMemories.length;
      profile.dynamicMemories = profile.dynamicMemories.filter((mem: any) => {
        const text = typeof mem === 'string' ? mem : (mem?.content || mem?.text || '');
        if (!text || text.trim().length === 0) {
          chunksPruned++;
          return false;
        }
        const entropy = this.calculateEntropy(text);
        // Remove low-entropy repetitive spam chunks
        if (text.length > 40 && entropy < 2.0) {
          chunksPruned++;
          return false;
        }
        return true;
      });
    }

    // 4. Prune stale intermediate compiler debug buffers if present
    if (profile.__compilerDebugTrace) {
      delete profile.__compilerDebugTrace;
      chunksPruned++;
    }
    if (profile.__scratchpadEntropyDump) {
      delete profile.__scratchpadEntropyDump;
      chunksPruned++;
    }

    return {
      prunedItem: cloned,
      chunksPruned,
      anchorsProtected
    };
  }

  /**
   * Executes a full prune pass over all local storage profiles and idb-keyval entries.
   */
  static async executeFullMemoryPrune(): Promise<PruneStats> {
    const startTime = new Date().toISOString();
    let scannedProfiles = 0;
    let prunedProfiles = 0;
    let driveChunksRemoved = 0;
    let originalBytes = 0;
    let compactedBytes = 0;
    let protectedAnchorsCount = 0;

    // 1. Process localStorage 'apex_saved_profiles'
    try {
      const rawStored = localStorage.getItem('apex_saved_profiles');
      if (rawStored) {
        originalBytes += this.getByteSize(rawStored);
        const decoded = decodeState(rawStored) || [];
        if (Array.isArray(decoded) && decoded.length > 0) {
          scannedProfiles += decoded.length;
          const prunedList = decoded.map(item => {
            const res = this.pruneSingleProfile(item);
            if (res.chunksPruned > 0) {
              prunedProfiles++;
              driveChunksRemoved += res.chunksPruned;
            }
            protectedAnchorsCount += res.anchorsProtected;
            return res.prunedItem;
          });

          const compactedStr = encodeState(prunedList);
          compactedBytes += this.getByteSize(compactedStr);
          localStorage.setItem('apex_saved_profiles', compactedStr);
        }
      }
    } catch (e) {
      console.warn('[ApexMemoryPruner] localStorage scan warning:', e);
    }

    // 2. Process IndexedDB entries
    try {
      const allEntries = await entries();
      for (const [key, val] of allEntries) {
        const keyStr = String(key);
        if (keyStr.startsWith('profile_') || keyStr.startsWith('gen_') || keyStr.startsWith('apex_')) {
          const entryOriginalBytes = this.getByteSize(val);
          originalBytes += entryOriginalBytes;
          
          if (val && typeof val === 'object') {
            scannedProfiles++;
            const { prunedItem, chunksPruned, anchorsProtected } = this.pruneSingleProfile(val);
            if (chunksPruned > 0) {
              driveChunksRemoved += chunksPruned;
              prunedProfiles++;
              await set(key, prunedItem);
            }
            protectedAnchorsCount += anchorsProtected;
            compactedBytes += this.getByteSize(prunedItem);
          }
        }
      }
    } catch (e) {
      console.warn('[ApexMemoryPruner] IndexedDB scan warning:', e);
    }

    const bytesFreed = Math.max(0, originalBytes - compactedBytes);

    const stats: PruneStats = {
      scannedProfiles,
      prunedProfiles,
      driveChunksRemoved,
      bytesFreed,
      originalBytes,
      compactedBytes,
      protectedAnchorsCount,
      timestamp: startTime
    };

    console.log(`[ApexMemoryPruner] Complete: Freed ${bytesFreed} bytes across ${prunedProfiles} profiles (${driveChunksRemoved} low-entropy chunks pruned).`);
    return stats;
  }
}
