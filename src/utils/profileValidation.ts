import { TRAIT_POOL, Trait } from '../data/traits';
import { SUPPORTED_PRNG_ALGORITHMS } from '../services/schemaAuditService';
import { SyntaxValidator } from '../services/syntaxValidator';
import { STATIC_EXCLUSIONS, TraitValidator } from '../services/traitValidator';

export interface GeneratorValidationInput {
  traits: Record<string, any>;
  options: {
    entropy: number;
    trust: number;
    intensity: number;
    customRules?: string;
    [key: string]: any;
  };
  rngOptions: {
    algorithm?: string;
    minAge?: number;
    maxAge?: number;
    minTraits?: number;
    maxTraits?: number;
    customWeightings?: string;
    conditionalLogic?: string;
    traitGating?: {
      enforcePrerequisites?: boolean;
      enforceExclusions?: boolean;
      [key: string]: any;
    };
    [key: string]: any;
  };
}

export interface GeneratorValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

export const PROFILE_FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  gender: 'Gender',
  age: 'Age',
  location: 'Location',
  role: 'Role',
  mbti: 'MBTI',
  enneagram: 'Enneagram',
  instinct: 'Instinct',
  alignment: 'Alignment',
  archetype1: 'Core Archetype',
  archetype2: 'Secondary Archetype',
  archetype3: 'Tertiary Archetype',
  motivation: 'Primary Motivation',
  fear: 'Primary Fear',
  hobbies: 'Hobbies & Interests',
  dislikes: 'Dislikes & Pet Peeves',
  quirks: 'Quirks & Habits',
  skills: 'Skills & Talents',
  values: 'Core Values',
  failures: 'Past Failures & Regrets',
  relationships: 'Relationships & Interactions',
  traits: 'Additional Traits',
  hyper_specific_emojis: 'Hyper-Specific Emojis',
  entropy: 'Entropy Slider',
  trust: 'Trust Slider',
  intensity: 'Intensity Slider',
  customRules: 'Custom Rules',
  algorithm: 'RNG Algorithm',
  minAge: 'RNG Min Age',
  maxAge: 'RNG Max Age',
  minTraits: 'RNG Min Traits',
  maxTraits: 'RNG Max Traits',
  customWeightings: 'Custom Weightings (JSON)',
  conditionalLogic: 'Conditional Logic',
  traits_validation: 'Generated Traits',
};

export function getValidationFieldLabel(key: string): string {
  if (PROFILE_FIELD_LABELS[key]) return PROFILE_FIELD_LABELS[key];
  const matchedTrait = TRAIT_POOL.find((t) => t.id === key);
  if (matchedTrait) return `Trait: ${matchedTrait.name}`;
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function validateRngOptionsState(
  rngOptions: GeneratorValidationInput['rngOptions']
): GeneratorValidationResult {
  const errors: Record<string, string> = {};
  let isValid = true;

  if (rngOptions?.algorithm) {
    if (!(SUPPORTED_PRNG_ALGORITHMS as readonly string[]).includes(rngOptions.algorithm)) {
      errors.algorithm = 'Invalid algorithm selected';
      isValid = false;
    }
  }

  const minAge = rngOptions?.minAge;
  const maxAge = rngOptions?.maxAge;
  if (minAge !== undefined && maxAge !== undefined && !Number.isNaN(minAge) && !Number.isNaN(maxAge)) {
    if (minAge < 1) {
      errors.minAge = 'Min age must be at least 1';
      isValid = false;
    }
    if (maxAge > 120) {
      errors.maxAge = 'Max age must be at most 120';
      isValid = false;
    }
    if (minAge > maxAge) {
      errors.minAge = 'Min age cannot be greater than max age';
      errors.maxAge = 'Max age cannot be less than min age';
      isValid = false;
    }
  }

  const minTraits = rngOptions?.minTraits;
  const maxTraits = rngOptions?.maxTraits;
  if (minTraits !== undefined && maxTraits !== undefined && !Number.isNaN(minTraits) && !Number.isNaN(maxTraits)) {
    if (minTraits < 1) {
      errors.minTraits = 'Min traits must be at least 1';
      isValid = false;
    }
    if (maxTraits > 20) {
      errors.maxTraits = 'Max traits must be at most 20';
      isValid = false;
    }
    if (minTraits > maxTraits) {
      errors.minTraits = 'Min traits cannot be greater than max traits';
      errors.maxTraits = 'Max traits cannot be less than min traits';
      isValid = false;
    }
  }

  if (rngOptions?.customWeightings && rngOptions.customWeightings.trim().length > 0) {
    try {
      JSON.parse(rngOptions.customWeightings);
    } catch {
      errors.customWeightings = 'Must be valid JSON';
      isValid = false;
    }
  }

  if (rngOptions?.conditionalLogic && rngOptions.conditionalLogic.trim().length > 0) {
    const condCheck = SyntaxValidator.validatePromptStructure(rngOptions.conditionalLogic, 'conditional', 6000);
    if (!condCheck.isValid) {
      errors.conditionalLogic =
        condCheck.errors[0] || 'Invalid format. Use: IF [condition] THEN [action]*[value]';
      isValid = false;
    }
  }

  return { isValid, errors };
}

/**
 * Validates only explicit core requirements, non-empty formatted fields, RNG bounds,
 * and active trait dependency rules—never failing silently on optional or unrendered keys.
 */
export function validateGeneratorProfileState({
  traits,
  options,
  rngOptions,
}: GeneratorValidationInput): GeneratorValidationResult {
  const errors: Record<string, string> = {};
  let isValid = true;
  const safeTraits = traits || {};

  // Only core identity fields are strictly required; secondary narrative fields are optional
  if (typeof safeTraits.name !== 'string' || safeTraits.name.trim() === '') {
    errors.name = 'Required';
    isValid = false;
  }
  if (typeof safeTraits.role !== 'string' || safeTraits.role.trim() === '') {
    errors.role = 'Required';
    isValid = false;
  }

  if (typeof options?.entropy === 'number' && (options.entropy < 0 || options.entropy > 100)) {
    errors.entropy = 'Must be between 0 and 100';
    isValid = false;
  }
  if (typeof options?.trust === 'number' && (options.trust < 0 || options.trust > 100)) {
    errors.trust = 'Must be between 0 and 100';
    isValid = false;
  }
  if (typeof options?.intensity === 'number' && (options.intensity < 1 || options.intensity > 10)) {
    errors.intensity = 'Must be between 1 and 10';
    isValid = false;
  }

  // Optional formatted fields: validate only when populated
  const ageStr = safeTraits.age !== undefined && safeTraits.age !== null ? String(safeTraits.age).trim() : '';
  if (ageStr !== '') {
    const ageNum = Number(ageStr);
    if (Number.isNaN(ageNum) || ageNum < 18 || ageNum > 120 || !Number.isInteger(ageNum)) {
      errors.age = 'Must be a valid whole number (18-120)';
      isValid = false;
    }
  }

  const mbtiStr = typeof safeTraits.mbti === 'string' ? safeTraits.mbti.trim() : '';
  if (mbtiStr !== '' && !/^[IE][SN][TF][JP]$/i.test(mbtiStr)) {
    errors.mbti = 'Must be a valid MBTI type (e.g., INTJ, ESFP)';
    isValid = false;
  }

  const enneagramStr = typeof safeTraits.enneagram === 'string' ? safeTraits.enneagram.trim() : '';
  if (
    enneagramStr !== '' &&
    !/^[1-9](?:w[1-9])?(?:\s*-\s*[1-9](?:w[1-9])?\s*-\s*[1-9](?:w[1-9])?)?$/i.test(enneagramStr)
  ) {
    errors.enneagram = 'Use a valid Enneagram or Tritype (e.g., 5w4 or 4w5-8w7-2w1)';
    isValid = false;
  }

  const instinctStr = typeof safeTraits.instinct === 'string' ? safeTraits.instinct.trim() : '';
  if (instinctStr !== '' && !/^(sx|sp|so)\/(sx|sp|so)(?:\/(sx|sp|so))?$/i.test(instinctStr)) {
    errors.instinct = 'Must be a valid instinct stacking (e.g., sx/sp, so/sx)';
    isValid = false;
  }

  const emojiStr =
    typeof safeTraits.hyper_specific_emojis === 'string' ? safeTraits.hyper_specific_emojis.trim() : '';
  if (emojiStr !== '') {
    const emojiRegex = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu;
    const match = emojiStr.match(emojiRegex);
    if (!match || match.length < 1) {
      errors.hyper_specific_emojis = 'Include at least 1 emoji or leave blank';
      isValid = false;
    }
  }

  // Validate Generated Traits while honoring custom trait gating switches
  if (Array.isArray(safeTraits.generatedTraits) && safeTraits.generatedTraits.length > 0) {
    const enforcePrerequisites = rngOptions?.traitGating?.enforcePrerequisites ?? true;
    const enforceExclusions = rngOptions?.traitGating?.enforceExclusions ?? true;
    const validationResult = TraitValidator.validate(safeTraits.generatedTraits, TRAIT_POOL);
    if (!validationResult.isValid && validationResult.errors) {
      const relevantErrors = validationResult.errors.filter((err) => {
        if (!enforcePrerequisites && (err.includes('Dependency Missing') || err.includes('mandates'))) {
          return false;
        }
        if (!enforceExclusions && err.includes('Critical Structural Conflict')) {
          return false;
        }
        return true;
      });

      if (relevantErrors.length > 0) {
        relevantErrors.forEach((err, idx) => {
          const errorId =
            (validationResult.errorIds && validationResult.errorIds[idx]) ||
            (idx === 0 ? 'traits_validation' : `traits_validation_${idx}`);
          errors[errorId] = err;
        });
        isValid = false;
      }
    }
  }

  if (options?.customRules && options.customRules.trim().length > 0) {
    const rulesAudit = SyntaxValidator.validatePromptStructure(options.customRules, 'rules', 8000);
    if (!rulesAudit.isValid) {
      errors.customRules = rulesAudit.errors[0];
      isValid = false;
    }
  }

  const rngValidation = validateRngOptionsState(rngOptions);
  const combinedErrors = { ...errors, ...rngValidation.errors };
  return {
    isValid: isValid && rngValidation.isValid,
    errors: combinedErrors,
  };
}

/**
 * Repairs common validation blockers in one pass (missing core identity, out-of-range
 * numeric bounds, invalid JSON/rules, duplicate/blacklisted/conflicting generated traits).
 */
export function autoRepairValidationBlockers<
  TOptions extends GeneratorValidationInput['options'] = GeneratorValidationInput['options'],
  TRngOptions extends GeneratorValidationInput['rngOptions'] = GeneratorValidationInput['rngOptions']
>({
  traits,
  options,
  rngOptions,
}: {
  traits: Record<string, any>;
  options: TOptions;
  rngOptions: TRngOptions;
}): {
  traits: Record<string, any>;
  options: TOptions;
  rngOptions: TRngOptions;
  repairedFields: string[];
} {
  const repairedFields: string[] = [];
  const nextTraits = { ...(traits || {}) };
  const nextOptions = { ...(options || ({ entropy: 60, trust: 50, intensity: 5 } as TOptions)) };
  const nextRng = { ...(rngOptions || ({} as TRngOptions)) };

  if (typeof nextTraits.name !== 'string' || nextTraits.name.trim() === '') {
    nextTraits.name = 'Aria';
    repairedFields.push('Name');
  }
  if (typeof nextTraits.role !== 'string' || nextTraits.role.trim() === '') {
    nextTraits.role = 'Systems Architect';
    repairedFields.push('Role');
  }

  const ageStr = nextTraits.age !== undefined && nextTraits.age !== null ? String(nextTraits.age).trim() : '';
  if (ageStr !== '') {
    const ageNum = Number(ageStr);
    if (Number.isNaN(ageNum) || !Number.isInteger(ageNum) || ageNum < 18 || ageNum > 120) {
      nextTraits.age = String(Math.min(120, Math.max(18, Math.round(Number.isNaN(ageNum) ? 26 : ageNum))));
      repairedFields.push('Age');
    }
  }

  if (typeof nextTraits.mbti === 'string' && nextTraits.mbti.trim() !== '' && !/^[IE][SN][TF][JP]$/i.test(nextTraits.mbti.trim())) {
    nextTraits.mbti = 'INTJ';
    repairedFields.push('MBTI');
  }

  if (
    typeof nextTraits.enneagram === 'string' &&
    nextTraits.enneagram.trim() !== '' &&
    !/^[1-9](?:w[1-9])?(?:\s*-\s*[1-9](?:w[1-9])?\s*-\s*[1-9](?:w[1-9])?)?$/i.test(nextTraits.enneagram.trim())
  ) {
    nextTraits.enneagram = '5w4-8w9-2w1';
    repairedFields.push('Enneagram');
  }

  if (
    typeof nextTraits.instinct === 'string' &&
    nextTraits.instinct.trim() !== '' &&
    !/^(sx|sp|so)\/(sx|sp|so)(?:\/(sx|sp|so))?$/i.test(nextTraits.instinct.trim())
  ) {
    nextTraits.instinct = 'sp/sx';
    repairedFields.push('Instinct');
  }

  if (typeof nextTraits.hyper_specific_emojis === 'string' && nextTraits.hyper_specific_emojis.trim() !== '') {
    const emojiRegex = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu;
    if (!nextTraits.hyper_specific_emojis.match(emojiRegex)) {
      nextTraits.hyper_specific_emojis = '';
      repairedFields.push('Hyper-Specific Emojis');
    }
  }

  if (nextOptions.entropy < 0 || nextOptions.entropy > 100) {
    nextOptions.entropy = Math.min(100, Math.max(0, nextOptions.entropy));
    repairedFields.push('Entropy Slider');
  }
  if (nextOptions.trust < 0 || nextOptions.trust > 100) {
    nextOptions.trust = Math.min(100, Math.max(0, nextOptions.trust));
    repairedFields.push('Trust Slider');
  }
  if (nextOptions.intensity < 1 || nextOptions.intensity > 10) {
    nextOptions.intensity = Math.min(10, Math.max(1, nextOptions.intensity));
    repairedFields.push('Intensity Slider');
  }

  if (nextRng.algorithm && !(SUPPORTED_PRNG_ALGORITHMS as readonly string[]).includes(nextRng.algorithm)) {
    nextRng.algorithm = 'sfc32';
    repairedFields.push('RNG Algorithm');
  }
  if (nextRng.minAge !== undefined && nextRng.maxAge !== undefined) {
    const clampedMin = Math.min(120, Math.max(18, nextRng.minAge));
    const clampedMax = Math.min(120, Math.max(clampedMin, nextRng.maxAge));
    if (clampedMin !== nextRng.minAge || clampedMax !== nextRng.maxAge) {
      nextRng.minAge = clampedMin;
      nextRng.maxAge = clampedMax;
      repairedFields.push('RNG Age Range');
    }
  }
  if (nextRng.minTraits !== undefined && nextRng.maxTraits !== undefined) {
    const clampedMin = Math.min(20, Math.max(1, nextRng.minTraits));
    const clampedMax = Math.min(20, Math.max(clampedMin, nextRng.maxTraits));
    if (clampedMin !== nextRng.minTraits || clampedMax !== nextRng.maxTraits) {
      nextRng.minTraits = clampedMin;
      nextRng.maxTraits = clampedMax;
      repairedFields.push('RNG Trait Range');
    }
  }
  if (nextRng.customWeightings && nextRng.customWeightings.trim() !== '') {
    try {
      JSON.parse(nextRng.customWeightings);
    } catch {
      nextRng.customWeightings = '';
      repairedFields.push('Custom Weightings (JSON)');
    }
  }
  if (nextRng.conditionalLogic && nextRng.conditionalLogic.trim() !== '') {
    const condCheck = SyntaxValidator.validatePromptStructure(nextRng.conditionalLogic, 'conditional', 6000);
    if (!condCheck.isValid) {
      nextRng.conditionalLogic = '';
      repairedFields.push('Conditional Logic');
    }
  }
  if (nextOptions.customRules && nextOptions.customRules.trim() !== '') {
    const rulesAudit = SyntaxValidator.validatePromptStructure(nextOptions.customRules, 'rules', 8000);
    if (!rulesAudit.isValid) {
      nextOptions.customRules = '';
      repairedFields.push('Custom Rules');
    }
  }

  if (Array.isArray(nextTraits.generatedTraits) && nextTraits.generatedTraits.length > 0) {
    const initialValidation = TraitValidator.validate(nextTraits.generatedTraits, TRAIT_POOL);
    if (!initialValidation.isValid) {
      const seen = new Set<string>();
      const cleaned: Trait[] = [];
      for (const raw of nextTraits.generatedTraits as Trait[]) {
        if (!raw || !raw.id || STATIC_EXCLUSIONS.includes(raw.id) || seen.has(raw.id)) continue;
        // Skip traits mutually exclusive with already accepted traits
        const conflicts = cleaned.some(
          (c) =>
            (raw.mutuallyExclusive && raw.mutuallyExclusive.includes(c.id)) ||
            (c.mutuallyExclusive && c.mutuallyExclusive.includes(raw.id))
        );
        if (conflicts) continue;
        seen.add(raw.id);
        cleaned.push(raw);
      }

      // Add missing prerequisites when non-conflicting
      let changed = true;
      let guard = 0;
      while (changed && guard < 10) {
        changed = false;
        guard++;
        for (const item of [...cleaned]) {
          for (const reqId of item.prerequisites || []) {
            if (!seen.has(reqId)) {
              const reqTrait = TRAIT_POOL.find((t) => t.id === reqId);
              if (
                reqTrait &&
                !STATIC_EXCLUSIONS.includes(reqTrait.id) &&
                !cleaned.some(
                  (c) =>
                    (reqTrait.mutuallyExclusive && reqTrait.mutuallyExclusive.includes(c.id)) ||
                    (c.mutuallyExclusive && c.mutuallyExclusive.includes(reqTrait.id))
                )
              ) {
                seen.add(reqTrait.id);
                cleaned.push(reqTrait);
                changed = true;
              }
            }
          }
        }
      }

      // Drop any remaining trait whose prerequisite could not be satisfied
      const finalTraits = cleaned.filter((t) =>
        (t.prerequisites || []).every((reqId) => seen.has(reqId))
      );

      nextTraits.generatedTraits = finalTraits;
      repairedFields.push('Generated Traits');
    }
  }

  return {
    traits: nextTraits,
    options: nextOptions,
    rngOptions: nextRng,
    repairedFields,
  };
}
