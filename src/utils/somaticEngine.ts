export interface SomaticState {
  proximity: number;
  somaticAnchor: string;
  kineticVariance: number;
  visceralFrictionFrame?: number; // Tracks t for S_MOD decay (0 to 5)
  frictionNodes?: string[]; // E.g. ['TRIAD_A', 'TRIAD_B']
  sModVal?: number; // Computed decayed intensity
}

function seededRandom(seed: number): number {
  const m = 0x80000000;
  const a = 1103515245;
  const c = 12345;
  let state = seed | 0;
  state = (a * state + c) % m;
  return Math.abs(state / (m - 1));
}

function generateFallbackSeed(proximity: number): number {
  const stringHash = proximity.toFixed(4).replace('.', '');
  return parseInt(stringHash, 10) * 2654435761;
}

export function computeNextSomaticState(
  currentState: SomaticState, 
  actionType: string,
  seed?: number
): SomaticState {
  const nextState = { ...currentState };

  // Advanced Hysteresis Buffer Processing
  if (actionType === 'CONFLICT_DETECTED') {
    nextState.visceralFrictionFrame = 0;
    nextState.frictionNodes = ['TRIAD_A', 'TRIAD_B']; // default placeholder 
    nextState.sModVal = 1.0;
  }
  
  if (nextState.visceralFrictionFrame !== undefined && nextState.visceralFrictionFrame >= 0) {
    nextState.visceralFrictionFrame += 1;
    // S_MOD = S * e^(-0.15t)
    const t = nextState.visceralFrictionFrame;
    const baseS = 1.0; // Assume S=1.0 for primitive demo context
    nextState.sModVal = parseFloat((baseS * Math.exp(-0.15 * t)).toFixed(4));
    
    // Decay resolves after 3-5 frames depending on decay threshold
    if (t >= 5 || nextState.sModVal < 0.47) { 
      nextState.visceralFrictionFrame = undefined;
      nextState.frictionNodes = [];
    }
  }

  switch (actionType) {
    case 'DRIFT': {
      const activeSeed = seed !== undefined ? seed : generateFallbackSeed(currentState.proximity);
      const pseudoRandomFloat = seededRandom(activeSeed);
      const driftDelta = (pseudoRandomFloat * 0.4) - 0.2;
      
      nextState.proximity = parseFloat((currentState.proximity + driftDelta).toFixed(2));
      break;
    }
    case 'RESET_BASELINE':
      nextState.proximity = 5.0;
      break;
    default:
      break;
  }

  nextState.proximity = Math.max(1.0, Math.min(15.0, nextState.proximity));
  return nextState;
}
