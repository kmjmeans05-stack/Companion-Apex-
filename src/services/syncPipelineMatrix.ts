/**
 * Apex V20.4 SyncPipelineMatrix & Mutation Retry Engine
 *
 * Provides offline state detection, deterministic queued mutation logging,
 * timestamp-ordered re-application upon reconnection, and synchronization diagnostics.
 */

import { get as idbGet, set as idbSet } from 'idb-keyval';

export interface SyncMutation {
  id: string;
  timestamp: number; // Original timestamp of operation
  type: 'PROFILE_DELTA' | 'PROFILE_SAVE' | 'TRAIT_UPDATE' | 'CUSTOM_MUTATION';
  path: string; // Target storage / Firestore path
  payload: any;
  retryCount: number;
  status: 'PENDING' | 'RETRYING' | 'APPLIED' | 'FAILED';
  lastAttempt?: number;
  error?: string;
}

const STORAGE_KEY = 'apex_sync_retry_queue';
let isFlushing = false;
const listeners: Array<(queue: SyncMutation[]) => void> = [];

export const SyncPipelineMatrix = {
  /**
   * Diagnostic logging with environment filtering
   */
  logState: (stage: string, payload: any) => {
    if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
      console.log(`[SyncPipelineMatrix] -> [${stage}] -> `, payload);
    }
  },

  /**
   * Dedicated audit logger for high hysteresis spikes
   */
  logHighHysteresis: (deltaKeys: string[]) => {
    if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
      console.warn(`[SyncPipelineMatrix: AUDIT] High Hysteresis Spike Detected! Sources of somatic entropy divergence:`, deltaKeys);
    }
  },

  /**
   * Retrieves all mutations currently queued in offline storage
   */
  getPendingMutations: async (): Promise<SyncMutation[]> => {
    try {
      if (typeof window === 'undefined') return [];
      const queue = (await idbGet<SyncMutation[]>(STORAGE_KEY)) || [];
      // Strictly sort by timestamp ascending (FIFO causality order)
      return queue.sort((a, b) => a.timestamp - b.timestamp);
    } catch (e) {
      console.warn('[SyncPipelineMatrix] Failed to read retry queue from IDB:', e);
      return [];
    }
  },

  /**
   * Persists the retry queue to IndexedDB and notifies subscribers
   */
  saveQueue: async (queue: SyncMutation[]): Promise<void> => {
    try {
      if (typeof window === 'undefined') return;
      await idbSet(STORAGE_KEY, queue);
      listeners.forEach(fn => fn(queue));
    } catch (e) {
      console.warn('[SyncPipelineMatrix] Failed to save retry queue:', e);
    }
  },

  /**
   * Enqueues a failed mutation or offline state update with its original operation timestamp
   */
  enqueueMutation: async (mutation: {
    type: 'PROFILE_DELTA' | 'PROFILE_SAVE' | 'TRAIT_UPDATE' | 'CUSTOM_MUTATION';
    path: string;
    payload: any;
    timestamp?: number;
  }): Promise<SyncMutation> => {
    const queue = await SyncPipelineMatrix.getPendingMutations();
    const newMutation: SyncMutation = {
      id: `mut_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: mutation.timestamp || Date.now(),
      type: mutation.type,
      path: mutation.path,
      payload: mutation.payload,
      retryCount: 0,
      status: 'PENDING'
    };

    queue.push(newMutation);
    // Sort strictly in timestamp order
    queue.sort((a, b) => a.timestamp - b.timestamp);
    await SyncPipelineMatrix.saveQueue(queue);

    SyncPipelineMatrix.logState('Offline Mutation Enqueued', {
      id: newMutation.id,
      timestamp: newMutation.timestamp,
      type: newMutation.type,
      totalPending: queue.length
    });

    return newMutation;
  },

  /**
   * Flushes and re-applies all pending mutations in strict chronological order
   */
  flushRetryQueue: async (): Promise<{ applied: number; failed: number; remaining: number }> => {
    if (isFlushing) {
      SyncPipelineMatrix.logState('Flush In Progress', 'Skipping duplicate concurrent flush.');
      const q = await SyncPipelineMatrix.getPendingMutations();
      return { applied: 0, failed: 0, remaining: q.length };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      SyncPipelineMatrix.logState('Flush Aborted', 'Network is offline. Re-application deferred.');
      const q = await SyncPipelineMatrix.getPendingMutations();
      return { applied: 0, failed: 0, remaining: q.length };
    }

    isFlushing = true;
    let appliedCount = 0;
    let failedCount = 0;

    try {
      const queue = await SyncPipelineMatrix.getPendingMutations();
      if (queue.length === 0) {
        isFlushing = false;
        return { applied: 0, failed: 0, remaining: 0 };
      }

      SyncPipelineMatrix.logState('Flush Initiated', { pendingCount: queue.length });

      const updatedQueue: SyncMutation[] = [];

      // Re-apply mutations sequentially in original timestamp order (FIFO)
      for (const mutation of queue) {
        if (mutation.status === 'APPLIED') continue;

        mutation.status = 'RETRYING';
        mutation.lastAttempt = Date.now();

        try {
          // Dynamic execution based on mutation payload
          if (mutation.type === 'PROFILE_DELTA' || mutation.type === 'PROFILE_SAVE') {
            // Apply to local IDB state
            const existing = (await idbGet<any>('apex_profile')) || {};
            const merged = { ...existing, ...mutation.payload, _lastReplayed: Date.now() };
            await idbSet('apex_profile', merged);
            await idbSet('apex_last_saved', Date.now());

            // Only push to remote Firestore if Opt-In Firebase Cloud Sync is enabled
            try {
              const { useGeneratorStore } = await import('../store/generatorStore');
              if (useGeneratorStore.getState().options.enableFirebaseSync) {
                const { auth, writeUserVaultDocument } = await import('../firebase');
                if (auth.currentUser) {
                  await writeUserVaultDocument('profile', 'profile', merged);
                  SyncPipelineMatrix.logState('Remote Sync Replay Success', {
                    mutationId: mutation.id,
                    path: mutation.path,
                    timestamp: mutation.timestamp
                  });
                }
              }
            } catch (fbErr: any) {
              console.warn('[SyncPipelineMatrix] Remote re-sync postponed (will retry):', fbErr?.message);
              throw fbErr;
            }
          }

          mutation.status = 'APPLIED';
          appliedCount++;

          // Record sync history event in Generator Store if running in browser
          if (typeof window !== 'undefined') {
            import('../store/generatorStore').then(({ useGeneratorStore }) => {
              useGeneratorStore.getState().addSyncHistory({
                type: `RETRY_QUEUE_REPLAY_${mutation.type}`,
                status: 'SUCCESS',
                impacts: [
                  {
                    field: mutation.type,
                    before: `Queued @ ${new Date(mutation.timestamp).toLocaleTimeString()}`,
                    after: `Applied @ ${new Date().toLocaleTimeString()}`,
                    evolutionaryImplication: 'Timestamp-ordered offline mutation successfully converged to active consensus.'
                  }
                ]
              });
            }).catch(() => {});
          }
        } catch (err: any) {
          mutation.retryCount += 1;
          mutation.error = err?.message || 'Re-application error';
          if (mutation.retryCount >= 5) {
            mutation.status = 'FAILED';
            failedCount++;
          } else {
            mutation.status = 'PENDING';
          }
          updatedQueue.push(mutation);
          SyncPipelineMatrix.logState('Mutation Replay Failed', {
            id: mutation.id,
            retryCount: mutation.retryCount,
            error: mutation.error
          });
        }
      }

      // Filter out successfully applied mutations from the queue
      const finalQueue = updatedQueue.filter(m => m.status !== 'APPLIED');
      await SyncPipelineMatrix.saveQueue(finalQueue);

      SyncPipelineMatrix.logState('Flush Completed', {
        applied: appliedCount,
        failed: failedCount,
        remaining: finalQueue.length
      });

      return { applied: appliedCount, failed: failedCount, remaining: finalQueue.length };
    } finally {
      isFlushing = false;
    }
  },

  /**
   * Clears all queued mutations
   */
  clearQueue: async (): Promise<void> => {
    await SyncPipelineMatrix.saveQueue([]);
    SyncPipelineMatrix.logState('Queue Cleared', 'Retry queue purged.');
  },

  /**
   * Subscribes to changes in the retry queue
   */
  subscribe: (callback: (queue: SyncMutation[]) => void): (() => void) => {
    listeners.push(callback);
    return () => {
      const idx = listeners.indexOf(callback);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  },

  /**
   * Performs deep JSON comparison between local IndexedDB 'apex_profile' and Firestore remote copy
   */
  getConflictState: async (): Promise<{
    hasConflict: boolean;
    localProfile: any;
    remoteProfile: any;
    diffKeys: string[];
    driftPercentage: number;
  }> => {
    let localProfile: any = null;
    let remoteProfile: any = null;

    try {
      if (typeof window !== 'undefined') {
        localProfile = (await idbGet<any>('apex_profile')) || {};
      }
    } catch (e) {
      console.warn('[SyncPipelineMatrix] Error reading local apex_profile for diff:', e);
      localProfile = {};
    }

    try {
      const { useGeneratorStore } = await import('../store/generatorStore');
      if (useGeneratorStore.getState().options.enableFirebaseSync) {
        const { auth, readUserVaultDocument } = await import('../firebase');
        if (auth.currentUser) {
          remoteProfile = await Promise.race([
            readUserVaultDocument('profile'),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500))
          ]);
        }
      }
    } catch (e) {
      console.warn('[SyncPipelineMatrix] Error fetching remote profile for diff:', e);
    }

    if (!remoteProfile) {
      return {
        hasConflict: false,
        localProfile,
        remoteProfile: null,
        diffKeys: [],
        driftPercentage: 0
      };
    }

    const allKeys = Array.from(new Set([
      ...Object.keys(localProfile || {}),
      ...Object.keys(remoteProfile || {})
    ]));

    const diffKeys = allKeys.filter(key => {
      const lVal = JSON.stringify(localProfile?.[key]);
      const rVal = JSON.stringify(remoteProfile?.[key]);
      return lVal !== rVal;
    });

    const driftPercentage = allKeys.length > 0 ? (diffKeys.length / allKeys.length) * 100 : 0;

    return {
      hasConflict: diffKeys.length > 0,
      localProfile,
      remoteProfile,
      diffKeys,
      driftPercentage: Math.round(driftPercentage * 10) / 10
    };
  },

  /**
   * Manual Conflict Resolution: Force Local State Override
   * Overwrites remote Firestore document with local IndexedDB apex_profile
   */
  forceLocalResolution: async (): Promise<{ success: boolean; profile: any }> => {
    const localProfile = (await idbGet<any>('apex_profile')) || {};
    SyncPipelineMatrix.logState('Manual Conflict Resolution', 'Executing FORCE LOCAL override...');

    try {
      const { useGeneratorStore } = await import('../store/generatorStore');
      if (useGeneratorStore.getState().options.enableFirebaseSync) {
        const { auth, writeUserVaultDocument } = await import('../firebase');
        if (auth.currentUser) {
          await writeUserVaultDocument('profile', 'profile', localProfile);
        }
      }

      await idbSet('apex_last_saved', Date.now());

      if (typeof window !== 'undefined') {
        const { useGeneratorStore } = await import('../store/generatorStore');
        useGeneratorStore.getState().setSyncStatus('Synced');
        useGeneratorStore.getState().addSyncHistory({
          type: 'MANUAL_CONFLICT_FORCE_LOCAL',
          status: 'SUCCESS',
          impacts: [
            {
              field: 'Conflict Resolution Protocol',
              before: 'Remote Divergence Detected',
              after: 'Local IndexedDB Authoritative Consensus',
              evolutionaryImplication: 'Forced local profile overwrote remote Firestore copy completely.'
            }
          ]
        });
      }

      return { success: true, profile: localProfile };
    } catch (err: any) {
      console.error('[SyncPipelineMatrix] Force local resolution failed:', err);
      throw err;
    }
  },

  /**
   * Manual Conflict Resolution: Force Remote State Override
   * Overwrites local IndexedDB apex_profile with remote Firestore copy
   */
  forceRemoteResolution: async (): Promise<{ success: boolean; profile: any }> => {
    SyncPipelineMatrix.logState('Manual Conflict Resolution', 'Executing FORCE REMOTE override...');
    try {
      const { useGeneratorStore } = await import('../store/generatorStore');
      let remoteProfile: any = null;

      if (useGeneratorStore.getState().options.enableFirebaseSync) {
        const { auth, readUserVaultDocument } = await import('../firebase');
        if (auth.currentUser) {
          remoteProfile = await Promise.race([
            readUserVaultDocument('profile'),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500))
          ]);
        }
      }

      if (!remoteProfile) {
        throw new Error('No remote profile found in opt-in Firestore vault to restore.');
      }

      await idbSet('apex_profile', remoteProfile);
      await idbSet('apex_last_saved', Date.now());

      if (typeof window !== 'undefined') {
        const { useGeneratorStore } = await import('../store/generatorStore');
        useGeneratorStore.getState().setSyncStatus('Synced');
        useGeneratorStore.getState().addSyncHistory({
          type: 'MANUAL_CONFLICT_FORCE_REMOTE',
          status: 'SUCCESS',
          impacts: [
            {
              field: 'Conflict Resolution Protocol',
              before: 'Local State Divergence',
              after: 'Remote Firestore Consensus',
              evolutionaryImplication: 'Local IndexedDB state overwritten by remote Firestore authority.'
            }
          ]
        });
      }

      return { success: true, profile: remoteProfile };
    } catch (err: any) {
      console.error('[SyncPipelineMatrix] Force remote resolution failed:', err);
      throw err;
    }
  },

  /**
   * Manual Conflict Resolution: Granular Merged State Application
   */
  resolveGranular: async (mergedState: any): Promise<void> => {
    await idbSet('apex_profile', mergedState);
    await idbSet('apex_last_saved', Date.now());

    try {
      const { useGeneratorStore } = await import('../store/generatorStore');
      if (useGeneratorStore.getState().options.enableFirebaseSync) {
        const { auth, writeUserVaultDocument } = await import('../firebase');
        if (auth.currentUser) {
          await writeUserVaultDocument('profile', 'profile', mergedState);
        }
      }

      if (typeof window !== 'undefined') {
        const { useGeneratorStore } = await import('../store/generatorStore');
        useGeneratorStore.getState().setSyncStatus('Synced');
        useGeneratorStore.getState().addSyncHistory({
          type: 'MANUAL_CONFLICT_GRANULAR_MERGE',
          status: 'SUCCESS',
          impacts: [
            {
              field: 'Conflict Resolution Protocol',
              before: 'Multi-field divergence',
              after: 'Granular Custom Merged Matrix',
              evolutionaryImplication: 'Field-by-field consensus committed to both local and remote nodes.'
            }
          ]
        });
      }
    } catch (err: any) {
      console.error('[SyncPipelineMatrix] Granular merge commit failed:', err);
      throw err;
    }
  }
};

// Automatically listen for browser online events to trigger immediate timestamp-ordered flush
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    SyncPipelineMatrix.logState('Network Event', 'Connection restored. Triggering retry-queue flush.');
    SyncPipelineMatrix.flushRetryQueue();
  });
}
