export function calculateHexacoOverlap(hex1: Record<string, number>, hex2: Record<string, number>) {
  let hexacoOverlap = 0;
  let hexacoClash = 0;
  for (const key in hex1) {
    if (hex2[key] !== undefined) {
      if ((key.includes('High') && hex1[key] > 1 && hex2[key] > 1) || (key.includes('Low') && hex1[key] > 1 && hex2[key] > 1)) {
        hexacoOverlap++;
      }
    } else {
      const baseKey = key.replace('High ', '').replace('Low ', '');
      const opposeKey = key.includes('High') ? `Low ${baseKey}` : `High ${baseKey}`;
      if (hex2[opposeKey]) {
        hexacoClash++;
      }
    }
  }
  return { hexacoOverlap, hexacoClash };
}

export function evaluateHexacoAffinity(hexacoConfig: any, traitAffinities: Record<string, number>) {
  let multiplier = 1.0;
  if (hexacoConfig && typeof hexacoConfig === 'object') {
    const hObj = hexacoConfig as Record<string, number>;
    for (const [key, val] of Object.entries(hObj)) {
      if (val >= 4 && traitAffinities[`High ${key}`]) multiplier *= traitAffinities[`High ${key}`];
      if (val <= 2 && traitAffinities[`Low ${key}`]) multiplier *= traitAffinities[`Low ${key}`];
    }
  } else if (hexacoConfig && typeof hexacoConfig === 'string' && traitAffinities[hexacoConfig]) {
    multiplier *= traitAffinities[hexacoConfig];
  }
  return multiplier;
}

export function calculateBaseSigma(sValue: number, sigmoidKValue: number) {
  return (0.1 + (1 - sValue) * 0.2) * (5.0 / Math.max(1, sigmoidKValue));
}

export function randomNormal(randomFn: () => number, mean: number, stdDev: number, kValue: number) {
  let u = 0, v = 0, safety = 0;
  while(u === 0 && safety++ < 100) u = randomFn();
  safety = 0;
  while(v === 0 && safety++ < 100) v = randomFn();

  if (u === 0) u = 0.001;
  if (v === 0) v = 0.001;

  let num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  const sensitiveNum = num * (1 + (kValue - 5) * 0.1);
  return sensitiveNum * stdDev + mean;
}

export interface WeightMutationResult {
  finalWeight: number;
  epsilon: number;
  W_raw: number;
  mutatedLog?: string;
  isAnomaly: boolean;
}

export interface SigmoidWeightOverrides {
  gatingSourceMode?: 'hardcoded_baseline' | 'deterministic_custom' | 'stochastic_hybrid';
  deterministicGatingMode?: 'deterministic_custom' | 'stochastic_hybrid';
  customNoiseFloor?: number;
  sigmoidMidpoint?: number;
  anomalyTriggerCutoff?: number;
  anomalyDecayRate?: number;
  anomalyPreserveRate?: number;
  baseVarianceNoise?: number;
}

export function evaluateSigmoidWeight(
  baseWeight: number,
  affinityMultiplier: number,
  sValue: number,
  sigmoidKValue: number,
  randomFn: () => number,
  isLegendary: boolean,
  enableRareAnomalyPenalty: boolean,
  traitId: string,
  overrides?: SigmoidWeightOverrides
): WeightMutationResult {
  const sourceMode = overrides?.gatingSourceMode;
  const isHardcodedBaseline = sourceMode === 'hardcoded_baseline';
  const gatingMode: 'deterministic_custom' | 'stochastic_hybrid' = isHardcodedBaseline
    ? 'stochastic_hybrid'
    : sourceMode === 'deterministic_custom' || sourceMode === 'stochastic_hybrid'
      ? sourceMode
      : (overrides?.deterministicGatingMode ?? 'stochastic_hybrid');
  const noiseFloor = Math.max(0, Math.min(0.3, overrides?.customNoiseFloor ?? 0.05));
  const baseNoise = isHardcodedBaseline ? undefined : overrides?.baseVarianceNoise;
  const adjustedSigma =
    typeof baseNoise === 'number'
      ? Math.max(0.005, baseNoise * (0.5 + (1 - sValue)) * (5.0 / Math.max(1, sigmoidKValue)))
      : calculateBaseSigma(sValue, sigmoidKValue);

  let epsilon: number;
  if (gatingMode === 'deterministic_custom') {
    if (noiseFloor === 0) {
      epsilon = 0;
    } else {
      const rawEps = randomNormal(randomFn, 0, Math.min(adjustedSigma, noiseFloor), sigmoidKValue);
      epsilon = Math.max(-noiseFloor, Math.min(noiseFloor, rawEps));
    }
  } else {
    epsilon = randomNormal(randomFn, 0, adjustedSigma, sigmoidKValue);
  }

  const W_raw = baseWeight * affinityMultiplier + epsilon;

  const configuredMidpoint = isHardcodedBaseline ? 0.5 : (overrides?.sigmoidMidpoint ?? 0.5);
  const dynamicMidpoint =
    gatingMode === 'deterministic_custom'
      ? configuredMidpoint
      : configuredMidpoint + epsilon * 0.1;
  const W_final = 1 / (1 + Math.exp(-sigmoidKValue * (W_raw - dynamicMidpoint)));

  let W_final_prime = W_final;
  let mutatedLog: string | undefined;

  const preserveRate = isHardcodedBaseline ? 0.05 : (overrides?.anomalyPreserveRate ?? 0.05);
  const triggerCutoff = isHardcodedBaseline ? 0.9 : (overrides?.anomalyTriggerCutoff ?? 0.9);
  const decayRate = isHardcodedBaseline ? 3.0 : (overrides?.anomalyDecayRate ?? 3.0);

  const RARE_ANOMALY =
    isLegendary || (gatingMode === 'stochastic_hybrid' && randomFn() < preserveRate);
  if (RARE_ANOMALY) {
    W_final_prime = W_final;
    mutatedLog = `Anomaly preserved for ${traitId} (mode=${sourceMode ?? gatingMode}, p=${preserveRate.toFixed(2)})`;
  } else if (W_final >= triggerCutoff && enableRareAnomalyPenalty) {
    W_final_prime = W_final * Math.exp(-decayRate * (W_final - triggerCutoff));
    mutatedLog = `Penalty applied to ${traitId} (cutoff=${triggerCutoff.toFixed(2)}, λ=${decayRate.toFixed(1)})`;
  }

  return {
    finalWeight: W_final_prime,
    epsilon,
    W_raw,
    mutatedLog,
    isAnomaly: RARE_ANOMALY
  };
}

const HANZI_POOL = ['寒', '虚', '狂', '寂', '渊', '烬', '刃', '缚', '幻', '蚀', '碎', '隐', '灭', '噬', '逆', '绝'];
const EMOJI_POOL = ['🪬', '🧿', '🩸', '🕸️', '🦂', '🥀', '🪞', '🗝️', '⛓️', '⚖️', '⏳', '👁️‍🗨️', '🎭', '🪆', '📿', '🧬', '🦠', '🌑', '☄️', '⚡', '🔕', '✂️', '🪡', '🧵', '🧲', '🪓', '🛡️', '🗡️', '🕯️', '🕰️'];
const RAIL_POOL = ['RAIL_OBSIDIAN', 'RAIL_CRIMSON', 'RAIL_VOID_WALK', 'RAIL_ECHO_CHAMBER', 'RAIL_FRACTURE', 'RAIL_SYNAPSE_SNAP', 'RAIL_GHOST_WIRE', 'RAIL_NEURAL_ROT'];
const ENGINE_POOL = ['ENGINE_VOID_HEART', 'ENGINE_PULSE_DRIVE', 'ENGINE_ECHO_DYNAMIC', 'ENGINE_FRACTAL_MIND', 'ENGINE_CHRONO_SLIP', 'ENGINE_QUANTUM_DRIFT'];
const VAR_POOL = ['[VAR_ALPHA, VAR_OMEGA]', '[VAR_SIGMA, VAR_TAU]', '[VAR_NULL, VAR_VOID]', '[VAR_ECHO, VAR_FADE]', '[VAR_ZENITH, VAR_NADIR]'];
const SOMATIC_POOL = ['[Pulse_Spike>>Breath_Catch]', '[Muscle_Tense>>Eye_Dart]', '[Jaw_Clench>>Fist_Tighten]', '[Skin_Chill>>Pupil_Dilate]', '[Tremor>>Stillness]'];
const THRESH_POOL = ['THRESH_CRITICAL_88', 'THRESH_VOID_12', 'THRESH_ECHO_45', 'THRESH_SNAP_99', 'THRESH_FRACTURE_77'];
const JOURNAL_POOL = ['_ix', '_um', '_ex', '_us', '_os', '_is', '_al', '_ic', '_en', '_ar'];

export function generateStructuralMutations(randomFn: () => number): string[] {
  const selectedHanzi = HANZI_POOL[Math.floor(randomFn() * HANZI_POOL.length)];
  const shuffledEmojis = [...EMOJI_POOL].sort(() => randomFn() - 0.5);
  const selectedEmojis = shuffledEmojis.slice(0, 5).join('');
  const selectedRail = RAIL_POOL[Math.floor(randomFn() * RAIL_POOL.length)];
  const selectedEngine = ENGINE_POOL[Math.floor(randomFn() * ENGINE_POOL.length)];
  const selectedVar = VAR_POOL[Math.floor(randomFn() * VAR_POOL.length)];
  const selectedSomatic = SOMATIC_POOL[Math.floor(randomFn() * SOMATIC_POOL.length)];
  const selectedThresh = THRESH_POOL[Math.floor(randomFn() * THRESH_POOL.length)];
  const selectedJournal = JOURNAL_POOL[Math.floor(randomFn() * JOURNAL_POOL.length)];

  return [
    `Hanzi Anchor: ${selectedHanzi}, Emoji Set: ${selectedEmojis}`,
    `Rail Name: ${selectedRail}, Engine Name: ${selectedEngine}`,
    `Variable Scheme: ${selectedVar}, Somatic Chain: ${selectedSomatic}`,
    `Threshold: ${selectedThresh}, Journal Ending: ${selectedJournal}`
  ];
}
