import type { MathBaselineVersion } from '../constants/mathBaselines';
import type { BehavioralCausalityMap } from './behavioralCausalityCompiler';
import type { CoherenceResolutionReport } from './psychologicalCoherenceResolver';

export interface ImmutableGenerationSnapshot {
  readonly generationId: string;
  readonly capturedAt: string;
  readonly genomeVersion: string;
  readonly baselineVersion: MathBaselineVersion;
  readonly traits: Readonly<Record<string, any>>;
  readonly options: Readonly<Record<string, any>>;
  readonly rngOptions: Readonly<Record<string, any>>;
  readonly coherenceReport?: Readonly<CoherenceResolutionReport>;
  readonly causalityMap?: Readonly<BehavioralCausalityMap>;
}

function deepCloneAndFreeze<T>(value: T): Readonly<T> {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  const cloned = JSON.parse(JSON.stringify(value));
  const freezeRec = (obj: any): any => {
    if (obj && typeof obj === 'object') {
      Object.freeze(obj);
      for (const k of Object.keys(obj)) {
        freezeRec(obj[k]);
      }
    }
    return obj;
  };
  return freezeRec(cloned);
}

/**
 * Captures a completely immutable deep-frozen snapshot of all generator inputs
 * right before asynchronous profile synthesis begins.
 */
export function createImmutableGenerationSnapshot(params: {
  generationId?: string;
  genomeVersion: string;
  baselineVersion: MathBaselineVersion;
  traits: Record<string, any>;
  options: Record<string, any>;
  rngOptions: Record<string, any>;
  coherenceReport?: CoherenceResolutionReport;
  causalityMap?: BehavioralCausalityMap;
}): ImmutableGenerationSnapshot {
  const generationId =
    params.generationId ||
    `gen_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  return Object.freeze({
    generationId,
    capturedAt: new Date().toISOString(),
    genomeVersion: params.genomeVersion,
    baselineVersion: params.baselineVersion,
    traits: deepCloneAndFreeze(params.traits),
    options: deepCloneAndFreeze(params.options),
    rngOptions: deepCloneAndFreeze(params.rngOptions),
    coherenceReport: params.coherenceReport ? deepCloneAndFreeze(params.coherenceReport) : undefined,
    causalityMap: params.causalityMap ? deepCloneAndFreeze(params.causalityMap) : undefined,
  });
}

export interface CommitAttemptResult<T> {
  committed: boolean;
  reason?: 'STALE_GENERATION_ID' | 'NO_ACTIVE_GENERATION';
  payload?: T;
}

/**
 * Guards asynchronous generation commits so out-of-order or stale responses
 * from superseded generation requests are strictly rejected, and valid results
 * are committed atomically.
 */
export class GenerationCommitGuard {
  private activeGenerationId: string | null = null;
  private lastCommittedGenerationId: string | null = null;

  begin(snapshot: ImmutableGenerationSnapshot): string {
    this.activeGenerationId = snapshot.generationId;
    return snapshot.generationId;
  }

  getActiveId(): string | null {
    return this.activeGenerationId;
  }

  getLastCommittedId(): string | null {
    return this.lastCommittedGenerationId;
  }

  isCurrent(generationId: string): boolean {
    return this.activeGenerationId !== null && this.activeGenerationId === generationId;
  }

  tryCommit<T>(generationId: string, payload: T, onAtomicCommit: (data: T) => void): CommitAttemptResult<T> {
    if (!this.activeGenerationId) {
      return { committed: false, reason: 'NO_ACTIVE_GENERATION' };
    }
    if (this.activeGenerationId !== generationId) {
      return { committed: false, reason: 'STALE_GENERATION_ID' };
    }
    onAtomicCommit(payload);
    this.lastCommittedGenerationId = generationId;
    return { committed: true, payload };
  }

  cancel(generationId?: string): void {
    if (!generationId || this.activeGenerationId === generationId) {
      this.activeGenerationId = null;
    }
  }
}
