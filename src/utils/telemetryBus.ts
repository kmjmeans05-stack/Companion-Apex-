/**
 * Lightweight deterministic event bus for:
 * 1. Local IndexedDB persistence completion pulses (`apex:idb-persist-complete`)
 * 2. Opening the Hysteresis Telemetry Drawer with Sino-Lock dependency highlights (`apex:open-hysteresis-drawer`)
 */

export interface LocalPersistenceEventDetail {
  key: string;
  source: string;
  byteEstimate: number;
  timestamp: number;
}

export interface HysteresisDrawerOpenDetail {
  highlightSinoDependencies: boolean;
  sinoLock?: string;
  triadNode?: string;
  source?: string;
}

const PERSIST_EVENT_NAME = 'apex:idb-persist-complete';
const DRAWER_EVENT_NAME = 'apex:open-hysteresis-drawer';

export function emitLocalPersistenceComplete(detail: {
  key: string;
  source: string;
  byteEstimate?: number;
}): void {
  if (typeof window === 'undefined') return;
  const payload: LocalPersistenceEventDetail = {
    key: detail.key,
    source: detail.source,
    byteEstimate: detail.byteEstimate ?? 0,
    timestamp: Date.now(),
  };
  window.dispatchEvent(new CustomEvent<LocalPersistenceEventDetail>(PERSIST_EVENT_NAME, { detail: payload }));
}

export function onLocalPersistenceComplete(
  handler: (detail: LocalPersistenceEventDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<LocalPersistenceEventDetail>;
    if (custom.detail) {
      handler(custom.detail);
    }
  };
  window.addEventListener(PERSIST_EVENT_NAME, listener);
  return () => window.removeEventListener(PERSIST_EVENT_NAME, listener);
}

export function openHysteresisDrawerWithSinoHighlight(detail?: {
  highlightSinoDependencies?: boolean;
  sinoLock?: string;
  triadNode?: string;
  source?: string;
}): void {
  if (typeof window === 'undefined') return;
  const payload: HysteresisDrawerOpenDetail = {
    highlightSinoDependencies: detail?.highlightSinoDependencies ?? true,
    sinoLock: detail?.sinoLock,
    triadNode: detail?.triadNode,
    source: detail?.source,
  };
  window.dispatchEvent(new CustomEvent<HysteresisDrawerOpenDetail>(DRAWER_EVENT_NAME, { detail: payload }));
}

export function onOpenHysteresisDrawer(
  handler: (detail: HysteresisDrawerOpenDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<HysteresisDrawerOpenDetail>;
    handler(
      custom.detail || {
        highlightSinoDependencies: true,
      }
    );
  };
  window.addEventListener(DRAWER_EVENT_NAME, listener);
  return () => window.removeEventListener(DRAWER_EVENT_NAME, listener);
}

export interface EntropyRecalcEventDetail {
  source: string;
  timestamp: number;
}

const ENTROPY_RECALC_EVENT_NAME = 'apex:entropy-recalc-trigger';

export function emitEntropyRecalcTrigger(source = 'floating_toolbar'): void {
  if (typeof window === 'undefined') return;
  const payload: EntropyRecalcEventDetail = {
    source,
    timestamp: Date.now(),
  };
  window.dispatchEvent(
    new CustomEvent<EntropyRecalcEventDetail>(ENTROPY_RECALC_EVENT_NAME, { detail: payload })
  );
}

export function onEntropyRecalcTrigger(
  handler: (detail: EntropyRecalcEventDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<EntropyRecalcEventDetail>;
    handler(
      custom.detail || {
        source: 'unknown',
        timestamp: Date.now(),
      }
    );
  };
  window.addEventListener(ENTROPY_RECALC_EVENT_NAME, listener);
  return () => window.removeEventListener(ENTROPY_RECALC_EVENT_NAME, listener);
}

