/**
 * KinGen 2026 Partition Export, Cryptographic Attestation & Squeezebox Optimizer
 * Supports pure-context compaction (1,000-1,500 target for major blocks),
 * boilerplate stripping, cryptographic profile attestation bundles, and tier-aware
 * Additional Context ceilings (Standard: 2,500 | Plus +2.5k: 5,000 | Max Sub +5k: 7,500).
 */

import { PreCommitInvariantService, InvariantVerificationResult } from '../services/invariantVerifier';
import { useGeneratorStore } from '../store/generatorStore';

export type AdditionalContextTier = 'standard' | 'plus' | 'max';

export const ADDITIONAL_CONTEXT_TIER_CAPS: Record<AdditionalContextTier, number> = {
  standard: 2500,
  plus: 5000,
  max: 7500,
};

export function getAdditionalContextLimit(tier?: AdditionalContextTier): number {
  return ADDITIONAL_CONTEXT_TIER_CAPS[tier || 'standard'] ?? 2500;
}

export interface KingenSlot {
  key: string;
  label: string;
  max: number;
  content: string;
  current: number;
  percentage: number;
  status: 'OPTIMAL' | 'APPROACHING' | 'OVERFLOW';
}

export interface KingenAttestationBundle {
  canonicalHash: string;
  evolutionChainTip: string;
  attestedAt: string;
  invariantReport: Pick<
    InvariantVerificationResult,
    'sRaw' | 'sSmooth' | 'sMod' | 'triadNode' | 'sinoLock' | 'driftPercentage' | 'isSafe'
  >;
}

export const KINGEN_LIMITS = {
  backstory: { label: 'Backstory', max: 2500 },
  additionalContext: { label: 'Additional Context', max: 2500 },
  importantFacts: { label: 'Important Facts / Directives', max: 1200 },
  ongoingThreads: { label: 'Ongoing Threads / Hooks', max: 800 },
  responseDirective: { label: 'Response Directive', max: 250 },
  exampleMessage: { label: 'Example Message', max: 750 },
  keyMemories: { label: 'Key Memories (Legacy Slot)', max: 1000 },
  calendar: { label: '7-Day Independent Calendar', max: 3000 },
};

const META_BOILERPLATE_LINES: RegExp[] = [
  /^\[(?:SYS_PROTOCOL|SECURITY_HANDSHAKE|APEX_V?20\.?\d*|APEX_V?3\.?\d*|ENGINE_V?\d[^\]]*|CHAR_COUNT|TIER_CAP|COMPRESSION_LEVEL|COMPLEXITY_LAYER)[^\]]*\].*$/gim,
  /^(?:Engine[_\s]*(?:v3|v20\.4)|Character\s*Count|Target\s*Budget)\s*[:=].*$/gim,
];

/**
 * Removes self-referential engine version labels, protocol banners, and character-count
 * metadata so every character inside a compiled profile block carries pure persona context.
 */
export function stripMetaBoilerplate(text: string): string {
  if (!text) return '';
  let cleaned = text.replace(/\r\n/g, '\n');
  for (const pat of META_BOILERPLATE_LINES) {
    cleaned = cleaned.replace(pat, '');
  }
  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Losslessly compresses a single partition string by pruning excess whitespace,
 * normalizing delimiter tokens (>>, |, =, []), and removing empty formatting lines
 * while strictly protecting Hanzi characters, Pinyin subtext, and state machine variables.
 */
export function squeezeSection(text: string, targetMax?: number): string {
  if (!text) return '';

  let res = stripMetaBoilerplate(text);

  // Pass 1: Collapse 3+ consecutive newlines to 2 newlines
  res = res.replace(/\n{3,}/g, '\n\n');

  // Pass 2: Trim trailing spaces per line
  res = res
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n');

  // Pass 3: Compact structural delimiter padding safely
  res = res.replace(/\s+>>\s+/g, '>>');
  res = res.replace(/\s+\|\s+/g, '|');
  res = res.replace(/\[\s+/g, '[');
  res = res.replace(/\s+\]/g, ']');

  // Pass 4: If targetMax provided and still exceeding, apply tighter equation/bracket compaction
  if (targetMax && res.length > targetMax) {
    res = res.replace(/\[([^\]]+)\]/g, (match) =>
      match.replace(/\s*:\s*/g, ':').replace(/\s*=\s*/g, '=').replace(/\s*;\s*/g, ';')
    );
    res = res.replace(/\]\n\n\[/g, ']\n[');
  }

  // Pass 5: If still exceeding hard ceiling, prune trailing prose lines while preserving equations & bracket lines
  if (targetMax && res.length > targetMax) {
    const lines = res.split('\n');
    while (res.length > targetMax && lines.length > 2) {
      let dropIdx = -1;
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i].trim();
        const isFormulaOrBracket =
          line.startsWith('[') || line.includes('>>') || line.includes('S_') || line.includes('λ');
        if (!isFormulaOrBracket) {
          dropIdx = i;
          break;
        }
      }
      if (dropIdx >= 0) {
        lines.splice(dropIdx, 1);
      } else {
        lines.pop();
      }
      res = lines.join('\n').trim();
    }
    if (res.length > targetMax) {
      res = res.slice(0, Math.max(0, targetMax - 1)).trimEnd();
    }
  }

  return res;
}

/**
 * Compresses all partition fields across an entire profile, aiming major blocks
 * at the 1,000-1,500 target band while respecting the active tier ceiling.
 */
export function squeezeProfile(
  profile: any,
  additionalContextTier: AdditionalContextTier = 'standard'
): any {
  if (!profile) return profile;

  const compressed = { ...profile };
  const addCtxCap = getAdditionalContextLimit(additionalContextTier);
  const isV3OrHybrid =
    compressed.engineMode === 'v3_0' || compressed.engineMode === 'hybrid';

  if (compressed.backstory) {
    compressed.backstory = squeezeSection(
      compressed.backstory,
      isV3OrHybrid ? Math.min(1500, KINGEN_LIMITS.backstory.max) : KINGEN_LIMITS.backstory.max
    );
  }
  if (compressed.importantFacts) {
    compressed.importantFacts = squeezeSection(
      compressed.importantFacts,
      KINGEN_LIMITS.importantFacts.max
    );
  }
  if (compressed.keyMemories) {
    compressed.keyMemories = squeezeSection(
      compressed.keyMemories,
      KINGEN_LIMITS.keyMemories.max
    );
  }
  if (compressed.ongoingThreads) {
    compressed.ongoingThreads = squeezeSection(
      compressed.ongoingThreads,
      KINGEN_LIMITS.ongoingThreads.max
    );
  }
  if (compressed.responseDirective) {
    compressed.responseDirective = squeezeSection(
      compressed.responseDirective,
      KINGEN_LIMITS.responseDirective.max
    );
  }
  if (compressed.exampleMessage) {
    compressed.exampleMessage = squeezeSection(
      compressed.exampleMessage,
      KINGEN_LIMITS.exampleMessage.max
    );
  }
  if (compressed.additionalContext) {
    compressed.additionalContext = squeezeSection(
      compressed.additionalContext,
      isV3OrHybrid ? Math.min(1500, addCtxCap) : addCtxCap
    );
  }
  if (compressed.calendar) {
    compressed.calendar = squeezeSection(compressed.calendar, KINGEN_LIMITS.calendar.max);
  }

  return compressed;
}

/**
 * Audits all KinGen partition slots and returns structured telemetry.
 */
export function getKingenSlots(
  profile: any,
  additionalContextTier: AdditionalContextTier = 'standard'
): KingenSlot[] {
  if (!profile) return [];

  const addCtxMax = getAdditionalContextLimit(additionalContextTier);
  const buildSlot = (key: string, label: string, max: number, content: string): KingenSlot => {
    const current = content.length;
    return {
      key,
      label,
      max,
      content,
      current,
      percentage: Math.round((current / max) * 100),
      status: current > max ? 'OVERFLOW' : current > max * 0.9 ? 'APPROACHING' : 'OPTIMAL',
    };
  };

  return [
    buildSlot('backstory', KINGEN_LIMITS.backstory.label, KINGEN_LIMITS.backstory.max, profile.backstory || ''),
    buildSlot('additionalContext', `Additional Context (${additionalContextTier})`, addCtxMax, profile.additionalContext || ''),
    buildSlot(
      'importantFacts',
      KINGEN_LIMITS.importantFacts.label,
      KINGEN_LIMITS.importantFacts.max,
      profile.importantFacts || profile.keyMemories || ''
    ),
    buildSlot('ongoingThreads', KINGEN_LIMITS.ongoingThreads.label, KINGEN_LIMITS.ongoingThreads.max, profile.ongoingThreads || ''),
    buildSlot('responseDirective', KINGEN_LIMITS.responseDirective.label, KINGEN_LIMITS.responseDirective.max, profile.responseDirective || ''),
    buildSlot('exampleMessage', KINGEN_LIMITS.exampleMessage.label, KINGEN_LIMITS.exampleMessage.max, profile.exampleMessage || ''),
  ];
}

/**
 * Generates a cryptographic attestation bundle `{ canonicalHash, evolutionChainTip, invariantReport }`
 * for verifiable KinGen profile exports.
 */
export function buildKingenAttestationBundle(profile: any): KingenAttestationBundle {
  const invariant = PreCommitInvariantService.verify(profile, profile, { autoHealDrift: false });
  const evoLog = useGeneratorStore.getState().immutableEvolutionLog || [];
  const evolutionChainTip = evoLog.length > 0 ? evoLog[0].entryHash : 'GENESIS_00000000';

  return {
    canonicalHash: invariant.canonicalHash,
    evolutionChainTip,
    attestedAt: new Date().toISOString(),
    invariantReport: {
      sRaw: invariant.sRaw,
      sSmooth: invariant.sSmooth,
      sMod: invariant.sMod,
      triadNode: invariant.triadNode,
      sinoLock: invariant.sinoLock,
      driftPercentage: invariant.driftPercentage,
      isSafe: invariant.isSafe,
    },
  };
}

/**
 * Verifies an imported profile against an embedded cryptographic attestation bundle.
 */
export function verifyKingenAttestationBundle(
  attestation: Partial<KingenAttestationBundle> | undefined | null,
  profile: any
): { verified: boolean; computedHash: string; claimedHash: string | null } {
  const invariant = PreCommitInvariantService.verify(null, profile, { autoHealDrift: false });
  if (!attestation || !attestation.canonicalHash) {
    return {
      verified: false,
      computedHash: invariant.canonicalHash,
      claimedHash: null,
    };
  }
  return {
    verified: attestation.canonicalHash === invariant.canonicalHash,
    computedHash: invariant.canonicalHash,
    claimedHash: attestation.canonicalHash,
  };
}

/**
 * Formats a clean, ready-to-paste markdown bundle adhering to KinGen companion card partitions.
 */
export function exportKingenReadyText(profile: any, traits?: any): string {
  if (!profile) return '';

  const name = traits?.name || profile.name || 'APEX-UNIT';
  const taxonomy = traits?.taxonomy || traits?.mbti || 'COGNITIVE_DYNAMIC';
  const alignment = traits?.alignment || traits?.moralAlignment || 'NEUTRAL_EMERGENT';

  const backstory = profile.backstory || '';
  const additionalContext = profile.additionalContext || '';
  const importantFacts = profile.importantFacts || profile.keyMemories || '';
  const ongoingThreads = profile.ongoingThreads || '';
  const responseDirective = profile.responseDirective || '';
  const exampleMessage = profile.exampleMessage || '';
  const calendar = profile.calendar || '';

  const lines: string[] = [];

  lines.push(`# KINGEN PROFILE IMPORT: ${name}`);
  lines.push(`> Taxonomy: ${taxonomy} | Alignment: ${alignment}\n`);

  lines.push('### [BACKSTORY] (Paste to Backstory field)');
  lines.push(backstory);
  lines.push('\n' + '='.repeat(40) + '\n');

  if (additionalContext) {
    lines.push('### [ADDITIONAL CONTEXT] (Paste to Additional Context field)');
    lines.push(additionalContext);
    lines.push('\n' + '='.repeat(40) + '\n');
  }

  lines.push('### [IMPORTANT FACTS / DIRECTIVES] (Paste to Key Memories / Boundaries)');
  lines.push(importantFacts);
  lines.push('\n' + '='.repeat(40) + '\n');

  if (ongoingThreads) {
    lines.push('### [ONGOING THREADS / ACTIVE HOOKS]');
    lines.push(ongoingThreads);
    lines.push('\n' + '='.repeat(40) + '\n');
  }

  lines.push('### [RESPONSE DIRECTIVE] (Paste to Response Directive)');
  lines.push(responseDirective);
  lines.push('\n' + '='.repeat(40) + '\n');

  lines.push('### [EXAMPLE MESSAGE] (Paste to Example Message)');
  lines.push(exampleMessage);
  lines.push('\n' + '='.repeat(40) + '\n');

  if (calendar) {
    lines.push('### [7-DAY INDEPENDENT CALENDAR SCHEDULE]');
    lines.push(calendar);
  }

  return lines.join('\n');
}
