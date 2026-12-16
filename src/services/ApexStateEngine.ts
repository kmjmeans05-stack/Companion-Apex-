import { smoothHysteresisScalar } from '../utils/hysteresisSmoothing';

export interface InputVariables {
  trust_T: number;        // [0.00, 1.00] Relational baseline
  validation_V: number;   // [0.00, 1.00] Immediate user input quality
  entropy_E: number;      // [0.00, 1.00] Stress / trauma load
  abandonment_A: number;  // [0.00, 1.00] Elapsed silence / distance penalty
  friction_coef?: number; // Default 0.85
  elapsed_ms?: number;    // Optional inter-turn elapsed ms for rapid-cadence damping
}

export type TriadNode = "HEART" | "HEAD" | "GUT";
export type HanziAnchor = "守" | "融" | "裂" | "析" | "惕" | "真" | "渴";

export interface TelemetryPhysics {
  S_raw: number;
  S_MOD: number;
  S_smooth: number;
  activeNode: TriadNode;
  anchor: HanziAnchor;
  deadbandLocked: boolean;
  slewClamped?: boolean;
}

export class ApexDeterministicStateEngine {
  private currentS_MOD: number = 0.72;
  private emaSlowS_MOD: number = 0.72;
  private currentNode: TriadNode = "HEAD";
  private deadbandLocked: boolean = false;
  private lockTurnsRemaining: number = 0;
  private readonly decayLambda: number;
  private currentTurn: number = 0;

  constructor(clinicalMode: boolean = true) {
    // 0.035 for realistic 20-turn half-life; 0.15 for fast entertainment pacing
    this.decayLambda = clinicalMode ? 0.035 : 0.15;
  }

  public computeStep(vars: InputVariables, turnsElapsed: number = 1): TelemetryPhysics {
    this.currentTurn += turnsElapsed;
    const trust_T = Math.min(1, Math.max(0, vars.trust_T));
    const validation_V = Math.min(1, Math.max(0, vars.validation_V));
    const entropy_E = Math.min(1, Math.max(0, vars.entropy_E));
    const abandonment_A = Math.min(1, Math.max(0, vars.abandonment_A));
    const friction = vars.friction_coef ?? 0.85;

    // 1. Non-linear Stochastic Chaos Core (E^2 Volatility Hammer)
    const denominator = Math.pow(entropy_E, 2) + abandonment_A + 0.05 * friction + 0.01;
    const S_raw = (trust_T * validation_V) / denominator;

    // 2. Stricter Hysteresis Curve Smoothing (Slew-Rate + Double-EMA Damper)
    // Eliminates sudden vertical 0.0 cliff drops on single high-entropy turns
    const isAcuteShock = entropy_E > 0.80 && validation_V < 0.20;
    const rawTarget = isAcuteShock
      ? Math.max(0.08, this.currentS_MOD * 0.48)
      : Math.min(1.0, Math.max(0.0, S_raw * 0.28));

    const expBlend = Math.exp(-this.decayLambda * Math.max(1, turnsElapsed));
    const asymptoticTarget = rawTarget * (1.0 - expBlend) + this.currentS_MOD * expBlend;

    // Rapid cadence tightening when elapsed_ms < 4500ms
    const rapidScale =
      typeof vars.elapsed_ms === 'number' && vars.elapsed_ms < 4500
        ? Math.max(0.50, vars.elapsed_ms / 4500)
        : 1.0;

    const smoothed = smoothHysteresisScalar(
      this.currentS_MOD,
      isAcuteShock ? rawTarget : asymptoticTarget,
      this.emaSlowS_MOD,
      {
        maxDrop: (isAcuteShock ? 0.22 : 0.12) * rapidScale,
        maxRise: 0.09 * rapidScale,
        alphaFast: isAcuteShock ? 0.52 : 0.36,
        alphaSlow: 0.22,
        min: 0.04,
        max: 1.0,
      }
    );

    this.currentS_MOD = smoothed.value;
    this.emaSlowS_MOD = smoothed.nextEmaSlow;

    // 3. Sigmoid Activation Smoothing Gate
    const S_smooth = 1.0 / (1.0 + Math.exp(-8.0 * (this.currentS_MOD - 0.50)));

    // 4. Hysteresis Deadband Arbitration (0.32 - 0.35) + Minimum 3-Turn Asymmetric Recovery Tax
    let anchor: HanziAnchor = "析";
    if (S_smooth < 0.32) {
      this.currentNode = "GUT";
      this.deadbandLocked = true;
      this.lockTurnsRemaining = Math.max(this.lockTurnsRemaining, 3);
      anchor = "惕";
    } else if (this.deadbandLocked) {
      this.lockTurnsRemaining = Math.max(0, this.lockTurnsRemaining - 1);
      if (this.lockTurnsRemaining === 0 && S_smooth > 0.35 && entropy_E < 0.55) {
        this.deadbandLocked = false;
        this.currentNode = S_smooth > 0.78 ? "HEART" : "HEAD";
        anchor = S_smooth > 0.78 ? "融" : "析";
      } else {
        this.currentNode = "GUT";
        anchor = "惕";
      }
    } else if (S_smooth > 0.35) {
      if (S_smooth > 0.78) {
        this.currentNode = "HEART";
        anchor = "融";
      } else {
        this.currentNode = "HEAD";
        anchor = "析";
      }
    } else {
      // Inside Deadband [0.32, 0.35]: Retain previous node to prevent state-flicker
      anchor = this.currentNode === "GUT" ? "惕" : "析";
    }

    return {
      S_raw: Number(S_raw.toFixed(4)),
      S_MOD: Number(this.currentS_MOD.toFixed(4)),
      S_smooth: Number(S_smooth.toFixed(4)),
      activeNode: this.currentNode,
      anchor,
      deadbandLocked: this.deadbandLocked,
      slewClamped: smoothed.wasClamped,
    };
  }

  public getTurn() {
    return this.currentTurn;
  }
}

