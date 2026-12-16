/**
 * Recursion Diagnostic Monitor
 * Pure module-scoped ring-buffer sampling setState invocations per second
 * outside React/Zustand state to prevent observer-induced recursion loops.
 */

export interface RecursionSamplePoint {
  secondEpoch: number;
  label: string;
  opsPerSec: number;
  storeOps: number;
  profileOps: number;
  simOps: number;
  status: 'NOMINAL' | 'ELEVATED' | 'RUNAWAY_RISK';
}

export interface RecursionTelemetrySnapshot {
  currentOpsPerSec: number;
  peakOpsPerSec: number;
  totalMutations: number;
  status: 'NOMINAL' | 'ELEVATED' | 'RUNAWAY_RISK';
  samples: RecursionSamplePoint[];
  lastSource: string;
}

const WINDOW_SECONDS = 30;
const ELEVATED_THRESHOLD = 12;
const RUNAWAY_THRESHOLD = 25;

interface BucketCounts {
  total: number;
  store: number;
  profile: number;
  sim: number;
}

const buckets = new Map<number, BucketCounts>();
let totalMutations = 0;
let peakOpsPerSec = 0;
let lastSource = 'BOOT';
const listeners = new Set<(snap: RecursionTelemetrySnapshot) => void>();

function classifyStatus(ops: number): 'NOMINAL' | 'ELEVATED' | 'RUNAWAY_RISK' {
  if (ops >= RUNAWAY_THRESHOLD) return 'RUNAWAY_RISK';
  if (ops >= ELEVATED_THRESHOLD) return 'ELEVATED';
  return 'NOMINAL';
}

function pruneOldBuckets(nowSec: number): void {
  const cutoff = nowSec - WINDOW_SECONDS - 5;
  for (const key of buckets.keys()) {
    if (key < cutoff) {
      buckets.delete(key);
    }
  }
}

export function recordSetStateCall(source: 'generatorStore' | 'ProfileContext' | 'Simulation' | string): void {
  const nowSec = Math.floor(Date.now() / 1000);
  pruneOldBuckets(nowSec);

  const existing = buckets.get(nowSec) || { total: 0, store: 0, profile: 0, sim: 0 };
  existing.total += 1;
  if (source === 'generatorStore') existing.store += 1;
  else if (source === 'ProfileContext') existing.profile += 1;
  else existing.sim += 1;

  buckets.set(nowSec, existing);
  totalMutations += 1;
  lastSource = source;
  if (existing.total > peakOpsPerSec) {
    peakOpsPerSec = existing.total;
  }
}

export function getRecursionTelemetrySnapshot(): RecursionTelemetrySnapshot {
  const nowSec = Math.floor(Date.now() / 1000);
  pruneOldBuckets(nowSec);

  const samples: RecursionSamplePoint[] = [];
  for (let i = WINDOW_SECONDS - 1; i >= 0; i--) {
    const sec = nowSec - i;
    const b = buckets.get(sec) || { total: 0, store: 0, profile: 0, sim: 0 };
    const date = new Date(sec * 1000);
    const label = date.toLocaleTimeString([], { minute: '2-digit', second: '2-digit' });
    samples.push({
      secondEpoch: sec,
      label,
      opsPerSec: b.total,
      storeOps: b.store,
      profileOps: b.profile,
      simOps: b.sim,
      status: classifyStatus(b.total),
    });
  }

  const currentBucket = buckets.get(nowSec) || { total: 0, store: 0, profile: 0, sim: 0 };
  const currentOpsPerSec = currentBucket.total;

  return {
    currentOpsPerSec,
    peakOpsPerSec,
    totalMutations,
    status: classifyStatus(currentOpsPerSec),
    samples,
    lastSource,
  };
}

let tickerHandle: ReturnType<typeof setInterval> | null = null;

function ensureTickerRunning(): void {
  if (tickerHandle !== null || typeof window === 'undefined') return;
  tickerHandle = setInterval(() => {
    if (listeners.size === 0) {
      if (tickerHandle !== null) {
        clearInterval(tickerHandle);
        tickerHandle = null;
      }
      return;
    }
    const snap = getRecursionTelemetrySnapshot();
    listeners.forEach((fn) => fn(snap));
  }, 1000);
}

export function subscribeRecursionMonitor(listener: (snap: RecursionTelemetrySnapshot) => void): () => void {
  listeners.add(listener);
  listener(getRecursionTelemetrySnapshot());
  ensureTickerRunning();
  return () => {
    listeners.delete(listener);
  };
}
