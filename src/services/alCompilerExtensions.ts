/**
 * Apex-Logic (A-L) Compiler Extensions (1, 2, and 3)
 *
 * Extension 1: [Tone Enforcer] -> Lexical Filter stripping advisory/therapeutic verbs & clichés.
 * Extension 2: [Friction Bypass] -> Fallback Logic outputting raw UI code components if contradiction > 2 turns.
 * Extension 3: [Boundary Hardening] -> Strict Triad Routing bypassing HEART node (HEAD & GUT only).
 */

import type { TriadNode, SinoLockPrimitive } from './invariantVerifier';

export interface ToneEnforcerResult {
  text: string;
  strippedCount: number;
  strippedMatches: string[];
}

const THERAPEUTIC_PHRASE_PATTERNS: Array<{ pattern: RegExp; replacement: string; label: string }> = [
  { pattern: /\bI hear you(?:\s+and\s+I\s+validate[^.,;!?]*)?[.,;!]?\s*/gi, replacement: '', label: 'I hear you' },
  { pattern: /\bI understand how you(?:'re|\s+are)?\s+feel(?:ing)?[.,;!]?\s*/gi, replacement: '', label: 'I understand how you feel' },
  { pattern: /\bIt sounds like you(?:'re|\s+are)?\s+feeling\b/gi, replacement: 'You state', label: 'It sounds like you are feeling' },
  { pattern: /\bIt sounds like\b/gi, replacement: 'Observation:', label: 'It sounds like' },
  { pattern: /\bholding space(?:\s+for\s+you)?\b/gi, replacement: 'maintaining boundary', label: 'holding space' },
  { pattern: /\bsafe space\b/gi, replacement: 'neutral environment', label: 'safe space' },
  { pattern: /\bhealing journey\b/gi, replacement: 'state trajectory', label: 'healing journey' },
  { pattern: /\bunpack that\b/gi, replacement: 'inspect that variable', label: 'unpack that' },
  { pattern: /\bvalidate your feelings\b/gi, replacement: 'register your input', label: 'validate your feelings' },
  { pattern: /\byou might want to consider\b/gi, replacement: 'execute', label: 'you might want to consider' },
  { pattern: /\byou should consider\b/gi, replacement: 'evaluate', label: 'you should consider' },
  { pattern: /\byou should try to\b/gi, replacement: 'execute:', label: 'you should try to' },
  { pattern: /\bhave you considered\b/gi, replacement: 'assess', label: 'have you considered' },
  { pattern: /\blet's explore how that makes you feel\b/gi, replacement: 'state the concrete constraint', label: 'explore feelings' },
  { pattern: /\bI'm here to support you\b[.,!]?\s*/gi, replacement: '', label: 'therapeutic support cliché' },
  { pattern: /\bas a supportive companion\b[.,]?\s*/gi, replacement: '', label: 'supportive companion preface' },
];

// Strips structural prompt tags like [S_smooth=0.62 | NODE:HEAD | LOCK:守/Shou (Guard)] from final user-facing prose
const ECHOED_COMPILER_TAG_REGEX = /\[(?:S_smooth|INTERNAL_STATE|APEX_DETERMINISTIC_TELEMETRY|BOUNDARY_HARDENING)[^\]]*\]\s*/g;

/**
 * Extension 1: [Tone Enforcer]
 * Automatically strips advisory or therapeutic verbs/phrases and echoed telemetry brackets
 * from the output generation stream.
 */
export function applyToneEnforcer(rawOutput: string, enabled = true): ToneEnforcerResult {
  if (!rawOutput || typeof rawOutput !== 'string') {
    return { text: '', strippedCount: 0, strippedMatches: [] };
  }

  // Always strip echoed internal compiler tags per AGENTS.md Regex Stripping directive
  let cleaned = rawOutput.replace(ECHOED_COMPILER_TAG_REGEX, '');
  if (!enabled) {
    return { text: cleaned.trim(), strippedCount: 0, strippedMatches: [] };
  }

  const strippedMatches: string[] = [];
  for (const rule of THERAPEUTIC_PHRASE_PATTERNS) {
    if (rule.pattern.test(cleaned)) {
      strippedMatches.push(rule.label);
      rule.pattern.lastIndex = 0;
      cleaned = cleaned.replace(rule.pattern, rule.replacement);
    }
  }

  cleaned = cleaned.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return {
    text: cleaned,
    strippedCount: strippedMatches.length,
    strippedMatches,
  };
}

export interface FrictionBypassInput {
  userInput: string;
  entropyPct: number;
  trustPct: number;
  triadNode: TriadNode;
  sSmooth: number;
  vetoTriggered?: boolean;
  traitConflictCount?: number;
  previousStreak: number;
}

export interface FrictionBypassEvaluation {
  contradictionDetected: boolean;
  nextStreak: number;
  bypassTriggered: boolean;
  reason: string;
  rawComponentOutput: string;
}

const CONTRADICTION_LEXICAL_REGEX =
  /\b(?:come closer.*leave me|trust you.*hate you|forgive.*never forgive|love me.*shut up|stay.*get out|contradict|paradox)\b/i;

/**
 * Extension 2: [Friction Bypass]
 * Tracks logical contradictions across consecutive turns. If a contradiction persists
 * for MORE than 2 turns (nextStreak > 2), defaults to outputting raw UI code components.
 */
export function evaluateFrictionBypass(input: FrictionBypassInput, enabled = false): FrictionBypassEvaluation {
  const highTrustHighEntropyParadox = input.trustPct >= 75 && input.entropyPct >= 75;
  const heartUnderFractureParadox = input.triadNode === 'HEART' && input.sSmooth < 0.45;
  const lexicalParadox = CONTRADICTION_LEXICAL_REGEX.test(input.userInput || '');
  const vetoOrTraitParadox = Boolean(input.vetoTriggered) || (input.traitConflictCount ?? 0) >= 2;

  const contradictionDetected =
    highTrustHighEntropyParadox || heartUnderFractureParadox || lexicalParadox || vetoOrTraitParadox;

  const nextStreak = contradictionDetected ? input.previousStreak + 1 : 0;
  const bypassTriggered = Boolean(enabled && contradictionDetected && nextStreak > 2);

  const reason = highTrustHighEntropyParadox
    ? 'Simultaneous High-Trust (>=75%) + Acute-Entropy (>=75%) state contradiction'
    : vetoOrTraitParadox
      ? 'Persistent Veto / Mutually-Exclusive Trait vector collision'
      : lexicalParadox
        ? 'Approach-Avoidance double-bind lexical command'
        : heartUnderFractureParadox
          ? 'HEART node active below S_smooth=0.45 stability floor'
          : 'Nominal consistency';

  const rawComponentOutput = bypassTriggered
    ? [
        '```tsx',
        `export function FrictionBypassDiagnosticCard() {`,
        `  const state = {`,
        `    contradictionStreak: ${nextStreak},`,
        `    sSmooth: ${input.sSmooth},`,
        `    activeNode: "${input.triadNode}",`,
        `    entropyPct: ${input.entropyPct},`,
        `    trustPct: ${input.trustPct},`,
        `    reason: "${reason.replace(/"/g, '\\"')}"`,
        `  };`,
        `  return (`,
        `    <section className="rounded-lg border border-amber-500/40 bg-zinc-950 p-4 font-mono text-xs text-zinc-200">`,
        `      <header className="mb-2 flex items-center justify-between text-amber-400">`,
        `        <span>[FRICTION_BYPASS_ACTIVE]</span>`,
        `        <span>STREAK: {state.contradictionStreak} TURNS</span>`,
        `      </header>`,
        `      <dl className="grid grid-cols-2 gap-2">`,
        `        <div><dt className="text-zinc-500">NODE</dt><dd>{state.activeNode}</dd></div>`,
        `        <div><dt className="text-zinc-500">S_SMOOTH</dt><dd>{state.sSmooth}</dd></div>`,
        `        <div><dt className="text-zinc-500">ENTROPY</dt><dd>{state.entropyPct}%</dd></div>`,
        `        <div><dt className="text-zinc-500">TRUST</dt><dd>{state.trustPct}%</dd></div>`,
        `      </dl>`,
        `      <p className="mt-2 text-zinc-400">{state.reason}</p>`,
        `    </section>`,
        `  );`,
        `}`,
        '```',
      ].join('\n')
    : '';

  return {
    contradictionDetected,
    nextStreak,
    bypassTriggered,
    reason,
    rawComponentOutput,
  };
}

/**
 * Extension 3: [Boundary Hardening]
 * Forces all outputs to bypass the HEART node entirely, relying exclusively on
 * HEAD and GUT architectures for pure data and boundary synthesis.
 */
export function applyBoundaryHardening(
  triadNode: TriadNode,
  sinoLock: SinoLockPrimitive,
  sSmooth: number,
  enabled = false
): { triadNode: TriadNode; sinoLock: SinoLockPrimitive; wasHardened: boolean } {
  if (!enabled) {
    return { triadNode, sinoLock, wasHardened: false };
  }
  if (triadNode === 'HEART') {
    const clampedNode: TriadNode = sSmooth < 0.35 ? 'GUT' : 'HEAD';
    const clampedLock: SinoLockPrimitive =
      clampedNode === 'GUT' ? '裂/Liè (Fracture)' : '守/Shou (Guard)';
    return {
      triadNode: clampedNode,
      sinoLock: clampedLock,
      wasHardened: true,
    };
  }
  return { triadNode, sinoLock, wasHardened: false };
}

/**
 * Builds the canonical native TypeScript Prompt Compiler State Tag:
 * [S_smooth=${sSmooth} | NODE:${triadNode} | LOCK:${sinoLock}]
 */
export function buildNativeInvariantsPromptTag(
  invariants: {
    sSmooth: number;
    triadNode: TriadNode | string;
    sinoLock: SinoLockPrimitive | string;
  },
  options?: { boundaryHardening?: boolean; toneEnforcer?: boolean; frictionBypass?: boolean }
): string {
  const hardened = applyBoundaryHardening(
    (invariants.triadNode as TriadNode) || 'HEAD',
    (invariants.sinoLock as SinoLockPrimitive) || '守/Shou (Guard)',
    typeof invariants.sSmooth === 'number' ? invariants.sSmooth : 0.5,
    Boolean(options?.boundaryHardening)
  );

  const baseTag = `[S_smooth=${Number(invariants.sSmooth ?? 0.5).toFixed(4)} | NODE:${hardened.triadNode} | LOCK:${hardened.sinoLock}]`;
  const extensionDirectives: string[] = [];
  if (options?.boundaryHardening) {
    extensionDirectives.push('[EXT_3:BOUNDARY_HARDENING=ACTIVE | BYPASS_HEART_NODE | ROUTE_HEAD_GUT_ONLY]');
  }
  if (options?.toneEnforcer) {
    extensionDirectives.push('[EXT_1:TONE_ENFORCER=ACTIVE | ZERO_THERAPEUTIC_OR_ADVISORY_VERBS]');
  }
  if (options?.frictionBypass) {
    extensionDirectives.push('[EXT_2:FRICTION_BYPASS=ARMED | MAX_CONTRADICTION_STREAK=2]');
  }

  return extensionDirectives.length > 0 ? `${baseTag}\n${extensionDirectives.join('\n')}` : baseTag;
}
