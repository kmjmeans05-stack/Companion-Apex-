export interface PulseTelemetry {
  bpm: number;
  thresholdBpm: number;
  chatIntensity: number;
  hysteresisStrain: number;
  hysteresisReserve: number;
  isPulsing: boolean;
  isBaselineRecovery: boolean;
  pulseIntervalMs: number;
  lastSource: 'idle' | 'user_chat' | 'model_reply' | 'action' | 'rng';
  lastPulseAt: number;
}

export interface SimulationPulseEventDetail {
  text: string;
  source: PulseTelemetry['lastSource'];
  stress: number;
  entropy: number;
  trust: number;
  arousal: number;
  intensity: number;
  stateDelta?: number;
}

export const SIMULATION_PULSE_EVENT = 'apex:simulation-pulse';
export const DEFAULT_PULSE_THRESHOLD_BPM = 100;
export const BASELINE_RECOVERY_HYSTERESIS_CAP = 20;

export function clampMetric(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeHysteresisStrain(
  stress: number,
  entropy: number,
  trust: number
): number {
  return clampMetric(Math.round(stress * 0.4 + entropy * 0.2 - trust * 0.2), 0, 100);
}

export function measureChatIntensity(
  text: string,
  gameIntensity: number,
  stateDelta = 0
): number {
  const trimmed = (text || '').trim();
  const baseFlow = clampMetric(gameIntensity / 10, 0, 1) * 0.24;
  if (!trimmed) {
    return Number(clampMetric(baseFlow + clampMetric(stateDelta / 35, 0, 0.28), 0, 1).toFixed(3));
  }

  const lengthScore = clampMetric(trimmed.length / 180, 0, 1) * 0.26;
  const exclamations = (trimmed.match(/[!?]/g) || []).length;
  const punctuationScore = clampMetric(exclamations / 4, 0, 1) * 0.18;

  const words = trimmed.split(/\s+/).filter(Boolean);
  const uppercaseWords = words.filter(
    (w) => w.length >= 2 && w === w.toUpperCase() && /[A-Z]/.test(w)
  ).length;
  const capsScore = words.length > 0 ? clampMetric(uppercaseWords / Math.max(2, words.length * 0.4), 0, 1) * 0.14 : 0;

  const highArousalCues = /\b(stop|leave|panic|noise|hurt|break|fracture|why|alone|threat|run|afraid|now|urgent|spiral|trauma|spike|stress|overload)\b/i;
  const lexicalScore = highArousalCues.test(trimmed) ? 0.16 : 0;
  const deltaScore = clampMetric(Math.abs(stateDelta) / 35, 0, 0.25);

  return Number(
    clampMetric(
      baseFlow + lengthScore + punctuationScore + capsScore + lexicalScore + deltaScore,
      0,
      1
    ).toFixed(3)
  );
}

export function computeHeartbeatTelemetry(params: {
  stress: number;
  entropy: number;
  trust: number;
  arousal?: number;
  chatIntensity: number;
  thresholdBpm?: number;
  lastSource?: PulseTelemetry['lastSource'];
  lastPulseAt?: number;
}): PulseTelemetry {
  const stress = clampMetric(params.stress, 0, 100);
  const entropy = clampMetric(params.entropy, 0, 100);
  const trust = clampMetric(params.trust, 0, 100);
  const arousal = clampMetric(params.arousal ?? 0, 0, 100);
  const chatIntensity = clampMetric(params.chatIntensity, 0, 1);
  const thresholdBpm = params.thresholdBpm ?? DEFAULT_PULSE_THRESHOLD_BPM;

  const hysteresisStrain = computeHysteresisStrain(stress, entropy, trust);
  const hysteresisReserve = clampMetric(100 - hysteresisStrain, 5, 100);

  const bpm = clampMetric(
    Math.round(
      62 +
        hysteresisStrain * 0.68 +
        stress * 0.28 +
        arousal * 0.16 +
        chatIntensity * 26
    ),
    58,
    178
  );

  const isPulsing = bpm >= thresholdBpm;
  const isBaselineRecovery = hysteresisStrain < BASELINE_RECOVERY_HYSTERESIS_CAP;
  const pulseIntervalMs = Math.round(60000 / Math.max(58, bpm));

  return {
    bpm,
    thresholdBpm,
    chatIntensity: Number(chatIntensity.toFixed(3)),
    hysteresisStrain,
    hysteresisReserve,
    isPulsing,
    isBaselineRecovery,
    pulseIntervalMs,
    lastSource: params.lastSource ?? 'idle',
    lastPulseAt: params.lastPulseAt ?? Date.now(),
  };
}

export function emitSimulationPulse(detail: SimulationPulseEventDetail): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<SimulationPulseEventDetail>(SIMULATION_PULSE_EVENT, {
      detail,
    })
  );
}
