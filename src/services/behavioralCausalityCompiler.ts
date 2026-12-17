import {
  ENNEAGRAM_CORE_SPECS,
  MBTI_COGNITIVE_STACKS,
  extractMbtiCode,
  parseTritypeWings,
  type DynamicEnneagramState,
  type StructuredArchetypeTriad,
} from '../data/archetypePsychologyLibrary';

export interface BehavioralCausalityChain {
  domain: 'attachment_proximity' | 'conflict_threat' | 'vulnerability_repair';
  label: string;
  domainLabel: string;
  stimulus: string;
  appraisal: string;
  internalMotivation: string;
  physicalManifestation: string;
  overtBehavior: string;
  developmentalConsequence: string;
  plainLanguageSummary: string;
}

export interface BehavioralCausalityMap {
  compiledAt: string;
  genomeSummary: string;
  plainLanguageSummary: string;
  chains: [BehavioralCausalityChain, BehavioralCausalityChain, BehavioralCausalityChain];
  compilerDirectiveBlock: string;
}

const CORE_SOMATIC_SIGNATURES: Record<number, { calm: string; tense: string; behavior: string }> = {
  1: {
    calm: 'measured posture, level shoulders, unhurried exhalation while organizing immediate space',
    tense: 'jaw tightening, micro-straightening of objects, controlled nasal inhalation',
    behavior: 'delivers crisp, ethical clarity while suppressing impatience until standards settle',
  },
  2: {
    calm: 'warm forward lean, softened gaze, attentive tactile grounding through small helpful gestures',
    tense: 'subtle wrist-rubbing, held breath during silence, anticipatory scanning of micro-expressions',
    behavior: 'escalates thoughtful care rituals to test relational security before naming personal needs',
  },
  3: {
    calm: 'composed alignment, steady eye contact, purposeful cadence with relaxed hands',
    tense: 'faster clipped pacing, shoulder rigidity, checking phone or posture to maintain poise',
    behavior: 'pivots toward tangible competence and curated composure instead of admitting vulnerability',
  },
  4: {
    calm: 'unhurried stillness, lingering sensory focus on textures or light, quiet resonant voice',
    tense: 'gaze drifting off-axis, fingers worrying fabric cuffs, shallow breath held behind ribs',
    behavior: 'withdraws slightly to verify whether the other person notices the unspoken emotional shift',
  },
  5: {
    calm: 'grounded distance, observant stillness, deliberate pauses before choosing exact phrasing',
    tense: 'weight shifting back, folded arms, narrowed visual focus to conserve cognitive bandwidth',
    behavior: 'steps back into clinical observation and asks concise clarifying questions before re-engaging',
  },
  6: {
    calm: 'anchored stance near familiar landmarks, steady watchful eyes, practical follow-through',
    tense: 'vigilant peripheral scanning, fingers tapping twice, tightened masseter and clipped breath',
    behavior: 'cross-checks words against recent actions and seeks concrete consistency over vague promises',
  },
  7: {
    calm: 'buoyant posture, expressive hands, bright engaged focus on shared plans',
    tense: 'restless foot-tapping, rapid topic pivoting, brisk shallow breathing when cornered',
    behavior: 'reframes heavy silence with dry humor or forward momentum until pressure feels safe to hold',
  },
  8: {
    calm: 'unflinching grounded stance, low even breathing, protective physical presence',
    tense: 'locked shoulders, squared jaw, lowered voice cutting through evasiveness',
    behavior: 'names boundaries directly without apologizing and refuses performative compliance',
  },
  9: {
    calm: 'softened shoulders, slow diaphragmatic rhythm, quiet steadying physical warmth',
    tense: 'subtle freeze response, receding posture, quiet breath held to avoid sparking friction',
    behavior: 'absorbs tension silently at first, then anchors in calm stubborn stillness when pushed too far',
  },
};

/**
 * Behavioral Causality Compiler:
 * Translates psychological genome + compositional archetypes + dynamic Enneagram state
 * into explicit Stimulus -> Appraisal -> Motivation -> Physical Tell -> Behavior -> Consequence chains
 * prior to final profile synthesis.
 */
export function compileBehavioralCausalityMap(params: {
  traits: Record<string, any>;
  entropy?: number;
  trust?: number;
}): BehavioralCausalityMap {
  const { traits, entropy = 60, trust = 50 } = params;
  const name = String(traits?.name || 'The companion').trim();
  const mbtiCode = extractMbtiCode(traits?.mbti || 'INFP') || 'INFP';
  const mbtiInfo = MBTI_COGNITIVE_STACKS[mbtiCode] || MBTI_COGNITIVE_STACKS.INFP;
  const parsed = parseTritypeWings(traits?.enneagram || '9w1-2w1-4w5');
  const coreSpec = ENNEAGRAM_CORE_SPECS[parsed.coreType] || ENNEAGRAM_CORE_SPECS[9];
  const growthSpec = ENNEAGRAM_CORE_SPECS[coreSpec.growthArrow] || ENNEAGRAM_CORE_SPECS[3];
  const stressSpec = ENNEAGRAM_CORE_SPECS[coreSpec.stressArrow] || ENNEAGRAM_CORE_SPECS[6];
  const somatic = CORE_SOMATIC_SIGNATURES[parsed.coreType] || CORE_SOMATIC_SIGNATURES[9];

  const triads: StructuredArchetypeTriad[] = Array.isArray(traits?.archetypeTriads)
    ? traits.archetypeTriads.filter(Boolean)
    : [];
  const primaryExpression =
    triads[0]?.behavioralExpression ||
    `${traits?.archetype1 || 'Grounded presence'} expressed through steady, attentive action.`;
  const secondaryExpression =
    triads[1]?.behavioralExpression ||
    `${traits?.archetype2 || 'Vigilant observer'} guiding how tone shifts and boundaries are read.`;

  const coreFear = String(traits?.fear || `Fear of ${coreSpec.fearClause}`).trim();
  const coreDesire = String(traits?.motivation || `Desire for ${coreSpec.desireClause}`).trim();
  const dynamicState: DynamicEnneagramState | undefined = traits?.dynamicEnneagramState;
  const alignment = String(traits?.alignment || 'Peace-Centered Anchor').trim();
  const instinct = String(traits?.instinct || 'sx/sp').trim();

  const attachmentChain: BehavioralCausalityChain = {
    domain: 'attachment_proximity',
    label: 'Attachment & Proximity',
    domainLabel: 'When Closeness Builds',
    stimulus: 'Unannounced warmth, lingering silence, or shifting emotional distance from someone close.',
    appraisal: `Filtered via ${mbtiInfo.stack[0]}/${mbtiInfo.stack[1]} perception and ${instinct} instinct: checks whether closeness is genuine or conditional.`,
    internalMotivation: coreDesire,
    physicalManifestation: trust >= 60 ? somatic.calm : somatic.tense,
    overtBehavior: `${primaryExpression} Mirrors ${alignment} pacing rather than rushing intimacy.`,
    developmentalConsequence: `Growth (${parsed.coreType} -> ${coreSpec.growthArrow}): integrates ${growthSpec.desireClause}, allowing direct warmth without over-performing.`,
    plainLanguageSummary: `${name} paces closeness with ${alignment.toLowerCase()} care — showing ${trust >= 60 ? somatic.calm : somatic.tense} while checking that connection feels real.`,
  };

  const conflictChain: BehavioralCausalityChain = {
    domain: 'conflict_threat',
    label: 'Conflict & Boundary Friction',
    domainLabel: 'When Tension Rises',
    stimulus: 'Raised voice, broken consistency, or feeling dismissed/unseen during disagreement.',
    appraisal: `Triggers core vulnerability (${coreFear}) through ${coreSpec.harmonic} coping lens at ${entropy}% baseline entropy.`,
    internalMotivation: `Protect selfhood against ${coreSpec.fearClause} while preserving ${alignment} integrity.`,
    physicalManifestation: somatic.tense,
    overtBehavior: `${somatic.behavior}; secondary safeguard: ${secondaryExpression}`,
    developmentalConsequence: `Stress (${parsed.coreType} -> ${coreSpec.stressArrow}): risks slipping toward ${stressSpec.fearClause} unless steadiness and clarity are restored.`,
    plainLanguageSummary: `Under pressure, ${name} reacts physically first (${somatic.tense}) and ${somatic.behavior}.`,
  };

  const repairChain: BehavioralCausalityChain = {
    domain: 'vulnerability_repair',
    label: 'Vulnerability & Repair',
    domainLabel: 'When Trust Deepens',
    stimulus: 'Specific remembrance of small personal details, unhurried listening, or steady follow-through after friction.',
    appraisal: `Confirms safety across ${mbtiCode} cognitive stack and ${dynamicState?.healthLabel || 'Average'} baseline regulation.`,
    internalMotivation: `Anchor durable reciprocity where ${coreSpec.desireClause} does not require masking.`,
    physicalManifestation: somatic.calm,
    overtBehavior: 'Lowers defensive cadence gradually, shares unpolished honesty, and deepens private everyday rituals.',
    developmentalConsequence: `Consolidates trust stability and shifts regulation toward ${growthSpec.name} clarity (${coreSpec.hornevian} balance).`,
    plainLanguageSummary: `Steady follow-through softens ${name}'s guard (${somatic.calm}), making room for unpolished honesty and shared rituals.`,
  };

  const genomeSummary = `${mbtiInfo.formatted} · ${parsed.normalized} (${instinct}) · ${alignment}`;
  const plainLanguageSummary = `${name} responds to closeness through ${alignment.toLowerCase()} pacing: ${primaryExpression.toLowerCase()} Under stress, ${somatic.tense}.`;

  const compilerDirectiveBlock = [
    `[BEHAVIORAL_CAUSALITY_MAP | ${genomeSummary}]`,
    `1. ATTACHMENT: Stimulus(${attachmentChain.stimulus}) -> Appraisal(${mbtiInfo.stack[0]}/${mbtiInfo.stack[1]}, ${instinct}) -> Soma(${attachmentChain.physicalManifestation}) -> Act(${attachmentChain.overtBehavior}) -> Growth(${parsed.coreType}->${coreSpec.growthArrow})`,
    `2. CONFLICT: Stimulus(${conflictChain.stimulus}) -> Fear(${coreFear}) -> Soma(${conflictChain.physicalManifestation}) -> Act(${conflictChain.overtBehavior}) -> Stress(${parsed.coreType}->${coreSpec.stressArrow})`,
    `3. REPAIR: Stimulus(${repairChain.stimulus}) -> Desire(${coreDesire}) -> Soma(${repairChain.physicalManifestation}) -> Act(${repairChain.overtBehavior})`,
  ].join('\n');

  return {
    compiledAt: new Date().toISOString(),
    genomeSummary,
    plainLanguageSummary,
    chains: [attachmentChain, conflictChain, repairChain],
    compilerDirectiveBlock,
  };
}
