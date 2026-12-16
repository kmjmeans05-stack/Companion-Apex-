import { TEMPLATE_SKELETONS } from '../constants/templates';
import {
  resolveUniversalBaseTemplate,
  UniversalRuleContext,
  UniversalTemplateResult,
} from './universalRuleRng';

/**
 * Auto-Template Synthesizer
 * Dynamically resolves the optimal template structure based on entropy, trust,
 * rule-processing RNG context, and user-selected preferences.
 */
export function resolveAutoTemplate(
  entropy: number,
  customTemplate?: string | null,
  userSelectedTemplateId?: string | null,
  ruleContext?: Partial<UniversalRuleContext>
): {
  templateId: string;
  structure: string;
  reason: string;
  universalRuleOutput?: UniversalTemplateResult;
} {
  // If user provided an explicit custom template string, use it
  if (customTemplate && customTemplate.trim()) {
    return {
      templateId: 'custom',
      structure: customTemplate,
      reason: 'User Custom Blueprint',
    };
  }

  // If Universal Base RNG skeleton is selected or conditional rules are authored without another manual override
  const hasDynamicRules = Boolean(ruleContext?.conditionalLogic && ruleContext.conditionalLogic.trim());
  if (
    userSelectedTemplateId === 'universal-base-rng' ||
    (hasDynamicRules && (!userSelectedTemplateId || userSelectedTemplateId === 'auto'))
  ) {
    const compiled = resolveUniversalBaseTemplate({
      entropy,
      trust: ruleContext?.trust ?? 30,
      intensity: ruleContext?.intensity ?? 5,
      seed: ruleContext?.seed,
      algorithm: ruleContext?.algorithm,
      sValue: ruleContext?.sValue,
      mbti: ruleContext?.mbti,
      alignment: ruleContext?.alignment,
      activeTraitIds: ruleContext?.activeTraitIds,
      conditionalLogic: ruleContext?.conditionalLogic,
      customWeightings: ruleContext?.customWeightings,
      name: ruleContext?.name,
      age: ruleContext?.age,
      role: ruleContext?.role,
      location: ruleContext?.location,
      tritype: ruleContext?.tritype,
      instinct: ruleContext?.instinct,
    });

    return {
      templateId: 'universal-base-rng',
      structure: compiled.compiledStructure,
      reason: `Universal Base Rule Engine (Seed 0x${compiled.seedHash.toString(16).toUpperCase()} · ${compiled.matchedRuleCount}/${compiled.totalRuleCount} rules matched -> ${compiled.slotValues.triadBias})`,
      universalRuleOutput: compiled,
    };
  }

  // If user manually selected a specific template other than default/auto, respect it
  if (userSelectedTemplateId && userSelectedTemplateId !== 'auto' && userSelectedTemplateId !== 'apex-v20-ember') {
    const found = TEMPLATE_SKELETONS.find((t) => t.id === userSelectedTemplateId);
    if (found) {
      return {
        templateId: found.id,
        structure: found.structure,
        reason: `Manual Override: ${found.name}`,
      };
    }
  }

  // Dynamic Synthesis by Entropy thresholds
  if (entropy > 75) {
    const evolutionaryTemplate =
      TEMPLATE_SKELETONS.find((t) => t.id === 'apex-v20-evolutionary') || TEMPLATE_SKELETONS[0];
    return {
      templateId: 'apex-v20-evolutionary',
      structure: evolutionaryTemplate.structure,
      reason: `High Entropy (${entropy}% > 75%) -> Triggered Apex V20.5 Quantum/Evolutionary Drift Architecture`,
    };
  }

  if (entropy < 30) {
    const strictTemplate =
      TEMPLATE_SKELETONS.find((t) => t.id === 'logic-burger-strict') || TEMPLATE_SKELETONS[0];
    return {
      templateId: 'logic-burger-strict',
      structure: strictTemplate.structure,
      reason: `Low Entropy (${entropy}% < 30%) -> Triggered Rigid Triad / Strict Logic Burger`,
    };
  }

  // Default Sovereign Standard
  const emberTemplate =
    TEMPLATE_SKELETONS.find((t) => t.id === 'apex-v20-ember') || TEMPLATE_SKELETONS[0];
  return {
    templateId: 'apex-v20-ember',
    structure: emberTemplate.structure,
    reason: `Balanced Entropy (${entropy}%) -> Triggered Apex V20.4 Ember Sovereign Architecture`,
  };
}
