// Deep Diff Service supporting Worker offloading with synchronous fallback

let workerInstance: Worker | null = null;
let pendingWorkerCallbacks: Map<string, (delta: Record<string, any> | null) => void> = new Map();

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || !window.Worker) return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('../workers/deepDiff.worker.ts', import.meta.url), { type: 'module' });
      workerInstance.onmessage = (e: MessageEvent<{ id: string; delta: Record<string, any> | null }>) => {
        const callback = pendingWorkerCallbacks.get(e.data.id);
        if (callback) {
          pendingWorkerCallbacks.delete(e.data.id);
          callback(e.data.delta);
        }
      };
      workerInstance.onerror = (err) => {
        console.warn('[DeepDiff Worker] Worker error, falling back to sync:', err);
      };
    } catch (e) {
      console.warn('[DeepDiff Worker] Failed to spawn worker, using synchronous mode', e);
      workerInstance = null;
    }
  }
  return workerInstance;
}

export function performDeepDiff(current: any, previous: any): Record<string, any> | null {
  if (current === previous) return null;
  if (!current && previous) return null;
  if (!previous) return current;

  const delta: Record<string, any> = {};
  let hasChanges = false;

  const checkEquality = (val1: any, val2: any) => {
    return JSON.stringify(val1) === JSON.stringify(val2);
  };

  const keys = Object.keys(current || {});
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!checkEquality(current[key], previous ? previous[key] : undefined)) {
      delta[key] = current[key];
      hasChanges = true;
    }
  }

  return hasChanges ? delta : null;
}

export async function performDeepDiffAsync(current: any, previous: any): Promise<Record<string, any> | null> {
  const worker = getWorker();
  if (!worker) {
    return performDeepDiff(current, previous);
  }

  const id = `diff_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  return new Promise((resolve) => {
    pendingWorkerCallbacks.set(id, resolve);
    worker.postMessage({ id, current, previous });
    
    // Safety timeout in case worker hangs
    setTimeout(() => {
      if (pendingWorkerCallbacks.has(id)) {
        pendingWorkerCallbacks.delete(id);
        resolve(performDeepDiff(current, previous));
      }
    }, 1000);
  });
}

/**
 * Exports the latest successful sync delta as a JSON payload
 * formatted according to the Apex V20 Hive Index schema.
 */
export function exportSyncDelta(currentProfile: any, previousProfile: any, entropySpike: number = 0): string {
  const delta = performDeepDiff(currentProfile, previousProfile);
  
  const apexV20Payload = {
    schemaVersion: 'Apex-V20.5',
    exportTimestamp: new Date().toISOString(),
    syncResolution: 'SUCCESS',
    deltaSize: delta ? Object.keys(delta).length : 0,
    mutationTarget: 'apex_profile',
    entropySpike,
    changes: delta || {}
  };

  return JSON.stringify(apexV20Payload, null, 2);
}
