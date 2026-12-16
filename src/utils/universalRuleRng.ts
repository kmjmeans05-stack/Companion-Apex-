import {
  generateSeedFromString,
  lcg,
  mersenneTwisterRNG,
  mulberry32,
  pcg32,
  sfc32,
  sfc64,
  xorshift128plus,
  xoshiro128,
} from './rng';

export type TriadNodeName = 'HEART' | 'HEAD' | 'GUT';

export interface ParsedRuleClause {
  field: string;
  op: '>=' | '<=' | '!=' | '=' | '>' | '<';
  value: string;
}

export interface ParsedConditionalRule {
  raw: string;
  conditions: ParsedRuleClause[];
  actions: string[];
}

export interface RuleExecutionAudit {
  raw: string;
  matched: boolean;
  actionsApplied: string[];
}

export interface ConditionalTraitDirectives {
  requiredTraitIds: string[];
  excludedTraitIds: Set<string>;
  traitWeightMultipliers: Record<string, number>;
  rarityMultipliers: Record<'Common' | 'Rare' | 'Epic' | 'Legendary', number>;
  forcedAlignment?: string;
  forcedTriad?: TriadNodeName;
  forcedRail?: string;
  forcedSomatic?: string;
  forcedThreshold?: string;
  forcedHanzi?: string;
  ruleAudits: RuleExecutionAudit[];
}

export interface UniversalRuleContext {
  seed?: string;
  algorithm?: string;
  entropy: number;
  trust: number;
  intensity?: number;
  sValue?: number;
  mbti?: string;
  alignment?: string;
  activeTraitIds?: string[];
  conditionalLogic?: string;
  customWeightings?: string;
  name?: string;
  age?: string | number;
  role?: string;
  location?: string;
  tritype?: string;
  instinct?: string;
}

export interface UniversalTemplateResult {
  seedHash: number;
  algorithm: string;
  compiledStructure: string;
  slotValues: {
    hanziHeart: string;
    hanziHead: string;
    hanziGut: string;
    emojiSet: string;
    railDirective: string;
    somaticChain: string;
    thresholdGate: string;
    triadBias: TriadNodeName;
    alignmentLock: string;
    journalSuffix: string;
  };
  traitDirectives: ConditionalTraitDirectives;
  matchedRuleCount: number;
  totalRuleCount: number;
}

const HANZI_HEART_POOL = ['融/Róng', '渴/Kě', '温/Wēn', '契/Qì', '恋/Liàn'];
const HANZI_HEAD_POOL = ['析/Xī', '澄/Chéng', '衡/Héng', '审/Shěn', '明/Míng'];
const HANZI_GUT_POOL = ['守/Shǒu', '惕/Tì', '裂/Liè', '凛/Lǐn', '定/Dìng'];
const EMOJI_BASE_POOL = [
  '🫀', '🧠', '🧱', '🥀', '🤝', '🌊', '⚡', '🛡️', '🕸️', '🪞', '🗝️', '⚖️', '⏳', '🧬', '🕯️',
];
const RAIL_POOL = [
  'RAIL_ANCHOR_STABILIZE',
  'RAIL_OBSIDIAN_BOUNDARY',
  'RAIL_FRACTURE_CONTAIN',
  'RAIL_ECHO_VERIFY',
  'RAIL_SOVEREIGN_PACE',
  'RAIL_SYNAPSE_CALM',
];
const SOMATIC_CHAIN_POOL = [
  '[Pulse_Steady>>Shoulder_Drop>>Measured_Exhale]',
  '[Jaw_Clench>>Gaze_Avert>>Cadence_Slow]',
  '[Breath_Catch>>Knuckle_White>>Step_Back]',
  '[Brow_Soften>>Posture_Open>>Tone_Warm]',
  '[Tremor_Suppress>>Spine_Lock>>Stillness]',
];
const THRESHOLD_POOL = [
  'S_smooth < 0.35 => GUT_DEADBAND',
  '0.35 <= S_smooth <= 0.75 => HEAD_ARBITRATION',
  'S_smooth > 0.75 => HEART_COHERENCE',
  'Entropy > 65 => SOMATIC_TUNNELING',
];
const JOURNAL_SUFFIX_POOL = ['_ix', '_um', '_ex', '_al', '_is', '_en'];

export const UNIVERSAL_BASE_SKELETON = `### APEX UNIVERSAL BASE RULE-DRIVEN SKELETON
## BACKSTORY SECTION
[SYSTEM: APEX_UNIVERSAL_BASE] [SEED_HASH: {{SEED_SIGNATURE}} | PRNG: {{ALGORITHM}}]
[IDENTITY]: {{IDENTITY_HEADER}} | [ALIGNMENT_LOCK: {{ALIGNMENT_LOCK}}]
[TRIAD_FIRMWARE]:
• 🫀 HEART [核心: {{HANZI_HEART}}] — Earned reciprocity & warm somatic presence
• 🧠 HEAD  [核心: {{HANZI_HEAD}}] — Analytical calibration & boundary vetting
• 🧱 GUT   [核心: {{HANZI_GUT}}] — Threat containment & zero-fawning lock
[DOMINANT_BIAS]: {{TRIAD_BIAS}} | [EMOJI_SIG: {{EMOJI_SET}}]

## ADDITIONAL CONTEXT SECTION
[ACTIVE_RULE_DIRECTIVES]
{{DYNAMIC_RULE_DIRECTIVES}}
[EXECUTION_RAIL]: {{RAIL_DIRECTIVE}}
[SOMATIC_VECTOR]: {{SOMATIC_CHAIN}}
[THRESHOLD_GATE]: {{THRESHOLD_GATE}}
[RULE]: Maintain strict separation between static backstory identity and active dynamic triggers.

## KEY MEMORIES SECTION
[LOD-0_POINTERS]: JE_ANCHOR{{JOURNAL_SUFFIX}} | JE_BOUNDARY{{JOURNAL_SUFFIX}} | JE_RESONANCE{{JOURNAL_SUFFIX}}

## RESPONSE DIRECTIVE
[PRIORITY]: 1. Physical tells ({{SOMATIC_CHAIN}}) -> 2. Triad check ({{TRIAD_BIAS}}) -> 3. Spoken dialogue.
[VETO]: Zero sycophancy, zero assistant prose, enforce {{ALIGNMENT_LOCK}}.`;

export function createSeededPrng(seedStr = 'apex-universal', algorithm = 'sfc32'): {
  random: () => number;
  seedHash: number;
} {
  const seedHash = generateSeedFromString(seedStr || 'apex-universal');
  const s0 = seedHash >>> 0;
  const s1 = Math.imul(s0 ^ (s0 >>> 15), 0x735a2d97) >>> 0;
  const s2 = Math.imul(s1 ^ (s1 >>> 15), 0x85ebca6b) >>> 0;
  const s3 = Math.imul(s2 ^ (s2 >>> 15), 0xc2b2ae35) >>> 0;

  let random: () => number;
  switch (algorithm) {
    case 'mulberry32':
      random = mulberry32(s0);
      break;
    case 'pcg32':
      random = pcg32(s0);
      break;
    case 'xoshiro128':
    case 'xoroshiro128plusplus':
      random = xoshiro128(s0, s1, s2, s3);
      break;
    case 'xorshift128+':
      random = xorshift128plus(s0, s1);
      break;
    case 'sfc64':
      random = sfc64(s0, s1, s2, s3);
      break;
    case 'lcg':
      random = lcg(s0);
      break;
    case 'mersenne-twister':
      random = mersenneTwisterRNG(s0);
      break;
    case 'sfc32':
    default:
      random = sfc32(s0, s1, s2, s3);
      break;
  }

  return { random, seedHash };
}

function pickSeeded<T>(arr: T[], random: () => number): T {
  return arr[Math.floor(random() * arr.length) % arr.length];
}

export function parseConditionalRules(rawRules?: string): ParsedConditionalRule[] {
  if (!rawRules || !rawRules.trim()) return [];
  const lines = rawRules
    .split(/[\n;]+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const parsed: ParsedConditionalRule[] = [];
  for (const raw of lines) {
    const ifThenMatch = raw.match(/^(?:IF|WHEN)\s+(.+?)\s+THEN\s+(.+)$/i);
    if (!ifThenMatch) {
      // Treat standalone assignment/action rules as unconditional active rules
      parsed.push({
        raw,
        conditions: [],
        actions: raw
          .split(/\s*[,|]\s*/)
          .map((a) => a.trim())
          .filter(Boolean),
      });
      continue;
    }

    const condBlock = ifThenMatch[1].trim();
    const actionBlock = ifThenMatch[2].trim();

    const condParts = condBlock.split(/\s+(?:AND|&&)\s+|\s*&\s*/i).filter(Boolean);
    const conditions: ParsedRuleClause[] = [];
    for (const part of condParts) {
      const m = part.match(/^([A-Za-z0-9_]+)\s*(>=|<=|!=|=|>|<)\s*(.+)$/);
      if (m) {
        conditions.push({
          field: m[1].trim().toUpperCase(),
          op: m[2] as ParsedRuleClause['op'],
          value: m[3].trim().replace(/^["']|["']$/g, ''),
        });
      }
    }

    const actions = actionBlock
      .split(/\s*[,|]\s*/)
      .map((a) => a.trim())
      .filter(Boolean);

    parsed.push({ raw, conditions, actions });
  }

  return parsed;
}

function evaluateClause(
  clause: ParsedRuleClause,
  ctx: UniversalRuleContext,
  derivedTriad: TriadNodeName
): boolean {
  let actualVal: string | number = '';
  switch (clause.field) {
    case 'ENTROPY':
      actualVal = ctx.entropy;
      break;
    case 'TRUST':
      actualVal = ctx.trust;
      break;
    case 'INTENSITY':
      actualVal = ctx.intensity ?? 5;
      break;
    case 'S_VALUE':
    case 'S':
      actualVal = ctx.sValue ?? 0.5;
      break;
    case 'MBTI':
      actualVal = (ctx.mbti || '').toUpperCase();
      break;
    case 'ALIGNMENT':
      actualVal = (ctx.alignment || '').toLowerCase();
      break;
    case 'TRIAD':
      actualVal = derivedTriad;
      break;
    case 'TRAIT': {
      const activeSet = new Set((ctx.activeTraitIds || []).map((id) => id.toLowerCase()));
      const needle = clause.value.replace(/^@/, '').toLowerCase();
      return clause.op === '!=' ? !activeSet.has(needle) : activeSet.has(needle);
    }
    default:
      actualVal = '';
  }

  const numActual = typeof actualVal === 'number' ? actualVal : Number(actualVal);
  const numTarget = Number(clause.value);
  const bothNumeric =
    actualVal !== '' && !Number.isNaN(numActual) && !Number.isNaN(numTarget);

  if (bothNumeric) {
    switch (clause.op) {
      case '>':
        return numActual > numTarget;
      case '<':
        return numActual < numTarget;
      case '>=':
        return numActual >= numTarget;
      case '<=':
        return numActual <= numTarget;
      case '!=':
        return numActual !== numTarget;
      case '=':
        return numActual === numTarget;
    }
  }

  const strActual = String(actualVal).toLowerCase();
  const strTarget = clause.value.toLowerCase();
  switch (clause.op) {
    case '!=':
      return strActual !== strTarget;
    case '=':
      return strActual === strTarget || strActual.includes(strTarget);
    default:
      return strActual === strTarget;
  }
}

export function evaluateConditionalTraitRules(
  ctx: UniversalRuleContext
): ConditionalTraitDirectives {
  const derivedTriad: TriadNodeName =
    ctx.entropy > 65 || ctx.trust < 30 ? 'GUT' : ctx.trust >= 70 && ctx.entropy < 35 ? 'HEART' : 'HEAD';

  const directives: ConditionalTraitDirectives = {
    requiredTraitIds: [],
    excludedTraitIds: new Set<string>(),
    traitWeightMultipliers: {},
    rarityMultipliers: { Common: 1, Rare: 1, Epic: 1, Legendary: 1 },
    ruleAudits: [],
  };

  // Parse customWeightings JSON safely if provided (e.g. {"Rarity":{"Epic":1.6},"Traits":{"hyper_vigilant":2.0}})
  if (ctx.customWeightings && ctx.customWeightings.trim()) {
    try {
      const parsedJson = JSON.parse(ctx.customWeightings);
      if (parsedJson && typeof parsedJson === 'object') {
        const rarityMap = parsedJson.Rarity || parsedJson.rarity;
        if (rarityMap && typeof rarityMap === 'object') {
          (['Common', 'Rare', 'Epic', 'Legendary'] as const).forEach((tier) => {
            const val = Number(rarityMap[tier] ?? rarityMap[tier.toLowerCase()]);
            if (!Number.isNaN(val) && val > 0) {
              directives.rarityMultipliers[tier] *= val;
            }
          });
        }
        const traitsMap = parsedJson.Traits || parsedJson.traits;
        if (traitsMap && typeof traitsMap === 'object') {
          for (const [id, mult] of Object.entries(traitsMap)) {
            const num = Number(mult);
            if (!Number.isNaN(num) && num >= 0) {
              directives.traitWeightMultipliers[id.replace(/^@/, '')] = num;
            }
          }
        }
      }
    } catch {
      // Invalid JSON is validated separately in UI; keep deterministic fallback
    }
  }

  const rules = parseConditionalRules(ctx.conditionalLogic);
  for (const rule of rules) {
    const matched =
      rule.conditions.length === 0 ||
      rule.conditions.every((clause) => evaluateClause(clause, ctx, derivedTriad));

    const applied: string[] = [];
    if (matched) {
      for (const action of rule.actions) {
        const mulMatch = action.match(/^([A-Za-z0-9_@]+)\s*\*\s*([0-9]+(?:\.[0-9]+)?)$/);
        if (mulMatch) {
          const target = mulMatch[1].toUpperCase();
          const factor = Math.max(0.05, Math.min(10, Number(mulMatch[2])));
          if (target === 'WEIGHT' || target === 'RARITY_RARE') {
            directives.rarityMultipliers.Rare *= factor;
            applied.push(`Rare×${factor}`);
          } else if (target === 'RARITY_EPIC' || target === 'EPIC') {
            directives.rarityMultipliers.Epic *= factor;
            applied.push(`Epic×${factor}`);
          } else if (target === 'RARITY_LEGENDARY' || target === 'LEGENDARY') {
            directives.rarityMultipliers.Legendary *= factor;
            applied.push(`Legendary×${factor}`);
          } else if (target === 'RARITY_COMMON' || target === 'COMMON') {
            directives.rarityMultipliers.Common *= factor;
            applied.push(`Common×${factor}`);
          } else {
            const cleanId = mulMatch[1].replace(/^@/, '');
            directives.traitWeightMultipliers[cleanId] =
              (directives.traitWeightMultipliers[cleanId] ?? 1) * factor;
            applied.push(`Trait(${cleanId})×${factor}`);
          }
          continue;
        }

        const assignMatch = action.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/);
        if (assignMatch) {
          const key = assignMatch[1].toUpperCase();
          const val = assignMatch[2].trim().replace(/^["']|["']$/g, '');
          if (key === 'ALIGNMENT') {
            directives.forcedAlignment = val;
            applied.push(`Alignment=${val}`);
          } else if (key === 'TRIAD') {
            const upper = val.toUpperCase();
            if (upper === 'HEART' || upper === 'HEAD' || upper === 'GUT') {
              directives.forcedTriad = upper;
              applied.push(`Triad=${upper}`);
            }
          } else if (key === 'RAIL') {
            directives.forcedRail = val.startsWith('RAIL_') ? val : `RAIL_${val.toUpperCase()}`;
            applied.push(`Rail=${directives.forcedRail}`);
          } else if (key === 'SOMATIC') {
            directives.forcedSomatic = val;
            applied.push(`Somatic=${val}`);
          } else if (key === 'THRESHOLD') {
            directives.forcedThreshold = val;
            applied.push(`Threshold=${val}`);
          } else if (key === 'HANZI') {
            directives.forcedHanzi = val;
            applied.push(`Hanzi=${val}`);
          } else if (key === 'REQUIRE' || key === 'TRAIT') {
            const cleanId = val.replace(/^@/, '');
            if (cleanId) {
              directives.requiredTraitIds.push(cleanId);
              applied.push(`Require(${cleanId})`);
            }
          } else if (key === 'EXCLUDE' || key === 'BAN') {
            const cleanId = val.replace(/^@/, '');
            if (cleanId) {
              directives.excludedTraitIds.add(cleanId);
              applied.push(`Exclude(${cleanId})`);
            }
          } else if (key === 'RARITY') {
            const tier = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
            if (tier === 'Common' || tier === 'Rare' || tier === 'Epic' || tier === 'Legendary') {
              directives.rarityMultipliers[tier] *= 1.8;
              applied.push(`BoostRarity(${tier})`);
            }
          }
        }
      }
    }

    directives.ruleAudits.push({
      raw: rule.raw,
      matched,
      actionsApplied: applied,
    });
  }

  return directives;
}

export function resolveUniversalBaseTemplate(
  ctx: UniversalRuleContext
): UniversalTemplateResult {
  const algorithm = ctx.algorithm || 'sfc32';
  const { random, seedHash } = createSeededPrng(
    ctx.seed || `apex-${ctx.entropy}-${ctx.trust}`,
    algorithm
  );

  const traitDirectives = evaluateConditionalTraitRules(ctx);

  const defaultTriad: TriadNodeName =
    ctx.entropy > 65 || ctx.trust < 30 ? 'GUT' : ctx.trust >= 70 && ctx.entropy < 35 ? 'HEART' : 'HEAD';

  const triadBias = traitDirectives.forcedTriad ?? defaultTriad;

  const hanziHeart =
    triadBias === 'HEART' && traitDirectives.forcedHanzi
      ? traitDirectives.forcedHanzi
      : pickSeeded(HANZI_HEART_POOL, random);
  const hanziHead =
    triadBias === 'HEAD' && traitDirectives.forcedHanzi
      ? traitDirectives.forcedHanzi
      : pickSeeded(HANZI_HEAD_POOL, random);
  const hanziGut =
    triadBias === 'GUT' && traitDirectives.forcedHanzi
      ? traitDirectives.forcedHanzi
      : pickSeeded(HANZI_GUT_POOL, random);

  const shuffledEmojis = [...EMOJI_BASE_POOL].sort(() => random() - 0.5);
  const emojiSet = shuffledEmojis.slice(0, 5).join('');

  const railDirective = traitDirectives.forcedRail ?? pickSeeded(RAIL_POOL, random);
  const somaticChain = traitDirectives.forcedSomatic ?? pickSeeded(SOMATIC_CHAIN_POOL, random);
  const thresholdGate = traitDirectives.forcedThreshold ?? pickSeeded(THRESHOLD_POOL, random);
  const journalSuffix = pickSeeded(JOURNAL_SUFFIX_POOL, random);
  const alignmentLock = traitDirectives.forcedAlignment || ctx.alignment || 'True Neutral';

  const identityHeader = [
    ctx.name || '[NAME]',
    ctx.age ? `Age:${ctx.age}` : null,
    ctx.role || '[ROLE]',
    ctx.location || '[LOC]',
    ctx.mbti || '{MBTI}',
    ctx.tritype || '{Tritype}',
    ctx.instinct || '{Instinct}',
  ]
    .filter(Boolean)
    .join(' | ');

  const matchedRules = traitDirectives.ruleAudits.filter((r) => r.matched);
  const dynamicRuleDirectives =
    matchedRules.length > 0
      ? matchedRules
          .map((r, idx) => `${idx + 1}. [MATCHED] ${r.raw} => ${r.actionsApplied.join(', ') || 'EVALUATED'}`)
          .join('\n')
      : `1. [BASELINE_AUTO] Entropy=${ctx.entropy}% | Trust=${ctx.trust}% => Triad=${triadBias} | Rail=${railDirective}`;

  const compiledStructure = UNIVERSAL_BASE_SKELETON.replace(/{{SEED_SIGNATURE}}/g, `0x${seedHash.toString(16).toUpperCase()}`)
    .replace(/{{ALGORITHM}}/g, algorithm.toUpperCase())
    .replace(/{{IDENTITY_HEADER}}/g, identityHeader)
    .replace(/{{ALIGNMENT_LOCK}}/g, alignmentLock)
    .replace(/{{HANZI_HEART}}/g, hanziHeart)
    .replace(/{{HANZI_HEAD}}/g, hanziHead)
    .replace(/{{HANZI_GUT}}/g, hanziGut)
    .replace(/{{TRIAD_BIAS}}/g, triadBias)
    .replace(/{{EMOJI_SET}}/g, emojiSet)
    .replace(/{{DYNAMIC_RULE_DIRECTIVES}}/g, dynamicRuleDirectives)
    .replace(/{{RAIL_DIRECTIVE}}/g, railDirective)
    .replace(/{{SOMATIC_CHAIN}}/g, somaticChain)
    .replace(/{{THRESHOLD_GATE}}/g, thresholdGate)
    .replace(/{{JOURNAL_SUFFIX}}/g, journalSuffix);

  return {
    seedHash,
    algorithm,
    compiledStructure,
    slotValues: {
      hanziHeart,
      hanziHead,
      hanziGut,
      emojiSet,
      railDirective,
      somaticChain,
      thresholdGate,
      triadBias,
      alignmentLock,
      journalSuffix,
    },
    traitDirectives,
    matchedRuleCount: matchedRules.length,
    totalRuleCount: traitDirectives.ruleAudits.length,
  };
}
