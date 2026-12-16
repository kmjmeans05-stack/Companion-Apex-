/**
 * Apex Hive Index 20.4 Legacy Schema Migration Service
 *
 * Pure, synchronous, deterministic crosswalk normalizing outdated character JSON structures
 * (Apex V1–V20.3, KinGen / legacy card exports, and Chara Card V2 / Tavern V2 payloads) into
 * canonical Apex Hive Index 20.4 compliance prior to validation and state hydration.
 */

import type { Apex_Hive_Index } from '../hooks/useSchemaVersionValidation';

export type LegacyProfileFormat =
  | 'hive_20_4'
  | 'apex_v3_or_hybrid'
  | 'apex_legacy'
  | 'kingen_export'
  | 'kindroid_export'
  | 'chara_card_v2'
  | 'unknown_object';

export interface SchemaMigrationResult {
  migratedProfile: Apex_Hive_Index & Record<string, any>;
  sourceFormat: LegacyProfileFormat;
  originalVersion: string;
  targetVersion: '20.4' | '3.0' | 'hybrid';
  wasMigrated: boolean;
  mappedFields: string[];
  synthesizedDefaults: string[];
  warnings: string[];
}

export const APEX_HIVE_INDEX_VERSION = '20.4';

const ACTIVE_HIVE_VERSIONS = new Set(['20.4', '3.0', 'hybrid']);

const KNOWN_LEGACY_ALIAS_KEYS = new Set([
  'spec',
  'spec_version',
  'data',
  'char_name',
  'char_persona',
  'world_scenario',
  'char_greeting',
  'example_dialogue',
  'first_mes',
  'mes_example',
  'personality',
  'system_prompt',
  'post_history_instructions',
  'creator_notes',
  'character_book',
  'alternate_greetings',
  'description',
  'directives',
  'instructions',
  'exampleDialogue',
  'memories',
  'scenario',
  'firstMessage',
  'response_directive',
  'example_message',
  'key_memories',
  'additional_context',
  'proactive_directive',
  'greeting_message',
  'somatic_priority',
  'trojan_state',
  'kinetic_biomarkers',
  'interlocking_state',
  'entropy_metrics',
  'aiName',
  'aiBackstory',
  'directive',
  'greeting',
  'customContext',
  'backstoryText',
  'version',
  'schema_version',
  'kingen_partitions',
  'kindroid_partitions',
]);

function coerceString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : JSON.stringify(item)))
      .filter(Boolean)
      .join('\n');
  }
  if (value !== null && value !== undefined && typeof value === 'object') {
    return JSON.stringify(value);
  }
  return fallback;
}

function coerceSomaticPriority(value: unknown): 'low' | 'medium' | 'high' {
  if (typeof value !== 'string') return 'high';
  const normalized = value.trim().toLowerCase();
  if (normalized === 'low') return 'low';
  if (normalized === 'medium' || normalized === 'med' || normalized === 'balanced') return 'medium';
  return 'high';
}

function coerceRecord(value: unknown): Record<string, any> | null {
  if (!value) return null;
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, any>;
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeTraitsArray(rawTraits: unknown): string[] | undefined {
  if (Array.isArray(rawTraits)) {
    const cleaned = rawTraits.map((t) => (typeof t === 'string' ? t : t?.name || t?.id)).filter(Boolean);
    return cleaned.length > 0 ? cleaned : undefined;
  }
  if (typeof rawTraits === 'string' && rawTraits.trim().length > 0) {
    return rawTraits
      .split(/[,;\n|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return undefined;
}

/**
 * Inspects a raw JSON profile object and identifies its source schema dialect.
 */
export function detectLegacyProfileFormat(rawProfile: any): LegacyProfileFormat {
  if (!rawProfile || typeof rawProfile !== 'object') {
    return 'unknown_object';
  }

  const version = String(
    rawProfile.schemaVersion ?? rawProfile.schema_version ?? rawProfile.version ?? ''
  ).trim();

  if (version === '3.0' || version === 'hybrid') {
    return 'apex_v3_or_hybrid';
  }

  if (
    rawProfile.spec === 'chara_card_v2' ||
    (rawProfile.data && typeof rawProfile.data === 'object' && ('first_mes' in rawProfile.data || 'mes_example' in rawProfile.data)) ||
    'first_mes' in rawProfile ||
    'mes_example' in rawProfile ||
    'char_persona' in rawProfile ||
    'world_scenario' in rawProfile
  ) {
    return 'chara_card_v2';
  }

  if ('kingen_partitions' in rawProfile) {
    return 'kingen_export';
  }

  if (
    'kindroid_partitions' in rawProfile ||
    'response_directive' in rawProfile ||
    'key_memories' in rawProfile ||
    'example_message' in rawProfile ||
    'aiBackstory' in rawProfile ||
    'backstoryText' in rawProfile
  ) {
    // Legacy import compatibility fallback: normalize both 'kingen_export' | 'kindroid_export'
    return 'kindroid_export';
  }

  if (
    version === '20.4' &&
    typeof rawProfile.backstory === 'string' &&
    typeof rawProfile.responseDirective === 'string' &&
    typeof rawProfile.greetingMessage === 'string'
  ) {
    return 'hive_20_4';
  }

  if (
    version !== '' ||
    'description' in rawProfile ||
    'directives' in rawProfile ||
    'instructions' in rawProfile ||
    'exampleDialogue' in rawProfile ||
    'memories' in rawProfile ||
    'firstMessage' in rawProfile ||
    'trojan_state' in rawProfile ||
    'backstory' in rawProfile
  ) {
    return 'apex_legacy';
  }

  return 'unknown_object';
}

/**
 * Formally maps legacy profile structures (Apex V1–V20.3, KinGen JSON exports,
 * Chara Card V2 / Tavern V2) into canonical Apex Hive Index 20.4 compliance.
 */
export function migrateToApexHive204(rawInput: any): SchemaMigrationResult {
  if (!rawInput || typeof rawInput !== 'object') {
    return {
      migratedProfile: {
        backstory: '',
        responseDirective: '',
        exampleMessage: '',
        keyMemories: '',
        additionalContext: '',
        proactiveDirective: '',
        greetingMessage: '',
        schemaVersion: APEX_HIVE_INDEX_VERSION,
        somaticPriority: 'high',
        trojanState: { injectedRules: 3, calendarRails: true, hysteresisFloor: 20 },
        kineticBiomarkers: { proximity: 5.0, stabilityScore: 0.85, entropyNorm: 0.60 },
        interlockingState: {
          baseInstinct: 'sp/sx',
          somaticPriority: 'High',
          bleedOver: 'Emotional states manifest as explicit physiological reactions.',
        },
        entropyMetrics: { shannonEntropy: 3.42, compressionRatio: 0.68, entropyNorm: 0.60 },
      },
      sourceFormat: 'unknown_object',
      originalVersion: 'invalid',
      targetVersion: '20.4',
      wasMigrated: true,
      mappedFields: [],
      synthesizedDefaults: ['all_core_hive_20_4_fields'],
      warnings: ['Input payload was null or non-object; synthesized baseline Hive Index 20.4 skeleton.'],
    };
  }

  const sourceFormat = detectLegacyProfileFormat(rawInput);
  // Unwrap Chara Card V2 nested `data` block or KinGen / legacy partitions when present
  const nestedPartitions =
    rawInput.kingen_partitions && typeof rawInput.kingen_partitions === 'object'
      ? rawInput.kingen_partitions
      : rawInput.kindroid_partitions && typeof rawInput.kindroid_partitions === 'object'
        ? rawInput.kindroid_partitions
        : null;
  const cardData: Record<string, any> =
    rawInput.data && typeof rawInput.data === 'object' && !Array.isArray(rawInput.data)
      ? { ...rawInput, ...rawInput.data }
      : nestedPartitions
        ? { ...rawInput, ...nestedPartitions }
        : rawInput;

  const originalVersion = String(
    cardData.schemaVersion ??
      cardData.schema_version ??
      cardData.version ??
      cardData.spec_version ??
      (sourceFormat === 'chara_card_v2'
        ? 'chara_v2'
        : sourceFormat === 'kingen_export' || sourceFormat === 'kindroid_export'
          ? 'kingen_partition_v1'
          : 'unversioned')
  );

  const mappedFields: string[] = [];
  const synthesizedDefaults: string[] = [];
  const warnings: string[] = [];

  const pickString = (
    canonicalKey: string,
    aliases: Array<{ key: string; val: unknown }>
  ): string => {
    const direct = cardData[canonicalKey];
    if (typeof direct === 'string' && direct.trim().length > 0) {
      return direct;
    }
    if (Array.isArray(direct) && direct.length > 0) {
      mappedFields.push(`${canonicalKey} (array->string)`);
      return coerceString(direct);
    }
    for (const candidate of aliases) {
      const coerced = coerceString(candidate.val);
      if (coerced.trim().length > 0) {
        mappedFields.push(`${candidate.key}->${canonicalKey}`);
        return coerced;
      }
    }
    synthesizedDefaults.push(canonicalKey);
    return '';
  };

  // Canonical narrative & directive crosswalk
  let backstory = pickString('backstory', [
    { key: 'backstoryText', val: cardData.backstoryText },
    { key: 'aiBackstory', val: cardData.aiBackstory },
    { key: 'description', val: cardData.description },
    { key: 'char_persona', val: cardData.char_persona },
    { key: 'personality', val: cardData.personality },
  ]);

  if (
    sourceFormat === 'chara_card_v2' &&
    cardData.personality &&
    typeof cardData.description === 'string' &&
    cardData.description.trim().length > 0 &&
    !backstory.includes(String(cardData.personality).slice(0, 24))
  ) {
    backstory = `${backstory}\n[Core Personality]: ${coerceString(cardData.personality)}`.trim();
  }

  const responseDirective = pickString('responseDirective', [
    { key: 'response_directive', val: cardData.response_directive },
    { key: 'directive', val: cardData.directive },
    { key: 'directives', val: cardData.directives },
    { key: 'instructions', val: cardData.instructions },
    { key: 'system_prompt', val: cardData.system_prompt },
    { key: 'post_history_instructions', val: cardData.post_history_instructions },
  ]);

  const exampleMessage = pickString('exampleMessage', [
    { key: 'example_message', val: cardData.example_message },
    { key: 'exampleDialogue', val: cardData.exampleDialogue },
    { key: 'example_dialogue', val: cardData.example_dialogue },
    { key: 'mes_example', val: cardData.mes_example },
  ]);

  const keyMemories = pickString('keyMemories', [
    { key: 'key_memories', val: cardData.key_memories },
    { key: 'memories', val: cardData.memories },
    { key: 'creator_notes', val: cardData.creator_notes },
  ]);

  const additionalContext = pickString('additionalContext', [
    { key: 'additional_context', val: cardData.additional_context },
    { key: 'customContext', val: cardData.customContext },
    { key: 'world_scenario', val: cardData.world_scenario },
    { key: 'scenario', val: cardData.scenario },
  ]);

  const proactiveDirective = pickString('proactiveDirective', [
    { key: 'proactive_directive', val: cardData.proactive_directive },
  ]);

  const greetingMessage = pickString('greetingMessage', [
    { key: 'greeting_message', val: cardData.greeting_message },
    { key: 'firstMessage', val: cardData.firstMessage },
    { key: 'first_mes', val: cardData.first_mes },
    { key: 'char_greeting', val: cardData.char_greeting },
    { key: 'greeting', val: cardData.greeting },
  ]);

  const somaticPriority = coerceSomaticPriority(
    cardData.somaticPriority ??
      cardData.somatic_priority ??
      cardData.extensions?.somaticPriority
  );
  if (!cardData.somaticPriority) {
    if (cardData.somatic_priority || cardData.extensions?.somaticPriority) {
      mappedFields.push('somatic_priority->somaticPriority');
    } else {
      synthesizedDefaults.push('somaticPriority');
    }
  }

  // Coerce state & biomarker sub-objects safely
  const rawTrojan = coerceRecord(cardData.trojanState ?? cardData.trojan_state);
  if (!cardData.trojanState && cardData.trojan_state) mappedFields.push('trojan_state->trojanState');
  if (!rawTrojan) synthesizedDefaults.push('trojanState');
  const trojanState = {
    injectedRules: 3,
    calendarRails: true,
    hysteresisFloor: 20,
    ...(rawTrojan || {}),
  };

  const legacyEntropyPct =
    typeof cardData.entropy === 'number'
      ? Math.min(1, Math.max(0, cardData.entropy > 1 ? cardData.entropy / 100 : cardData.entropy))
      : typeof cardData.extensions?.parameters?.entropy === 'number'
        ? Math.min(1, Math.max(0, cardData.extensions.parameters.entropy / 100))
        : 0.6;

  const rawBiomarkers = coerceRecord(cardData.kineticBiomarkers ?? cardData.kinetic_biomarkers);
  if (!cardData.kineticBiomarkers && cardData.kinetic_biomarkers) {
    mappedFields.push('kinetic_biomarkers->kineticBiomarkers');
  }
  if (!rawBiomarkers) synthesizedDefaults.push('kineticBiomarkers');
  const kineticBiomarkers = {
    proximity: 5.0,
    stabilityScore: 0.85,
    entropyNorm: legacyEntropyPct,
    ...(rawBiomarkers || {}),
  };

  const rawInterlocking = coerceRecord(cardData.interlockingState ?? cardData.interlocking_state);
  if (!cardData.interlockingState && cardData.interlocking_state) {
    mappedFields.push('interlocking_state->interlockingState');
  }
  if (!rawInterlocking) synthesizedDefaults.push('interlockingState');
  const interlockingState = {
    baseInstinct: 'sp/sx',
    somaticPriority: somaticPriority === 'low' ? 'Low' : somaticPriority === 'medium' ? 'Medium' : 'High',
    bleedOver: 'Emotional states manifest as explicit physiological reactions.',
    ...(rawInterlocking || {}),
  };

  const rawEntropyMetrics = coerceRecord(cardData.entropyMetrics ?? cardData.entropy_metrics);
  if (!cardData.entropyMetrics && cardData.entropy_metrics) {
    mappedFields.push('entropy_metrics->entropyMetrics');
  }
  if (!rawEntropyMetrics) synthesizedDefaults.push('entropyMetrics');
  const entropyMetrics = {
    shannonEntropy: 3.42,
    compressionRatio: 0.68,
    entropyNorm: kineticBiomarkers.entropyNorm ?? legacyEntropyPct,
    ...(rawEntropyMetrics || {}),
  };

  const targetVersion: '20.4' | '3.0' | 'hybrid' =
    originalVersion === '3.0'
      ? '3.0'
      : originalVersion === 'hybrid'
        ? 'hybrid'
        : APEX_HIVE_INDEX_VERSION;

  const normalizedName =
    typeof cardData.name === 'string' && cardData.name.trim()
      ? cardData.name.trim()
      : typeof cardData.char_name === 'string' && cardData.char_name.trim()
        ? cardData.char_name.trim()
        : typeof cardData.aiName === 'string' && cardData.aiName.trim()
          ? cardData.aiName.trim()
          : undefined;

  if (!cardData.name && normalizedName) {
    mappedFields.push('char_name/aiName->name');
  }

  const normalizedTraits = normalizeTraitsArray(cardData.traits);
  const normalizedAge =
    typeof cardData.age === 'string' && /^\d+$/.test(cardData.age.trim())
      ? Number(cardData.age.trim())
      : typeof cardData.age === 'number'
        ? cardData.age
        : undefined;

  const migratedProfile: Apex_Hive_Index & Record<string, any> = {
    backstory,
    responseDirective,
    exampleMessage,
    keyMemories,
    additionalContext,
    proactiveDirective,
    greetingMessage,
    schemaVersion: targetVersion,
    somaticPriority,
    trojanState,
    kineticBiomarkers,
    interlockingState,
    entropyMetrics,
  };

  if (normalizedName) migratedProfile.name = normalizedName;
  if (normalizedAge !== undefined) migratedProfile.age = normalizedAge;
  if (normalizedTraits) migratedProfile.traits = normalizedTraits;
  if (Array.isArray(cardData.generatedTraits)) migratedProfile.generatedTraits = cardData.generatedTraits;
  if (typeof cardData.archetype === 'string') migratedProfile.archetype = cardData.archetype;
  if (typeof cardData.gender === 'string') migratedProfile.gender = cardData.gender;
  if (typeof cardData.occupation === 'string') migratedProfile.occupation = cardData.occupation;
  if (typeof cardData.avatarUrl === 'string') migratedProfile.avatarUrl = cardData.avatarUrl;
  if (typeof cardData.voiceName === 'string') migratedProfile.voiceName = cardData.voiceName;
  if (typeof cardData.generatedAt === 'string') migratedProfile.generatedAt = cardData.generatedAt;
  if (typeof cardData._evolvedAt === 'number') migratedProfile._evolvedAt = cardData._evolvedAt;
  if (typeof cardData.engineMode === 'string') migratedProfile.engineMode = cardData.engineMode;
  if (cardData.alFramework && typeof cardData.alFramework === 'object') {
    migratedProfile.alFramework = cardData.alFramework;
  }
  if (cardData.allostaticV3 && typeof cardData.allostaticV3 === 'object') {
    migratedProfile.allostaticV3 = cardData.allostaticV3;
  }
  if (cardData.invariants && typeof cardData.invariants === 'object') {
    migratedProfile.invariants = cardData.invariants;
  }

  // Preserve safe custom V20.4-compatible keys not belonging to deprecated aliases
  for (const key of Object.keys(rawInput)) {
    if (migratedProfile[key] !== undefined) continue;
    if (KNOWN_LEGACY_ALIAS_KEYS.has(key)) continue;
    if (key === 'entropy' || key === 'trust' || key === 'extensions' || key === 'tags') {
      continue;
    }
    migratedProfile[key] = rawInput[key];
  }

  if (sourceFormat === 'chara_card_v2' && rawInput.extensions?.apexEmojiMacro && !migratedProfile.additionalContext) {
    migratedProfile.additionalContext = String(rawInput.extensions.apexEmojiMacro);
    mappedFields.push('extensions.apexEmojiMacro->additionalContext');
  }

  const versionNeedsMigration = !ACTIVE_HIVE_VERSIONS.has(originalVersion);
  const wasMigrated =
    versionNeedsMigration ||
    mappedFields.length > 0 ||
    synthesizedDefaults.length > 0 ||
    sourceFormat === 'chara_card_v2' ||
    sourceFormat === 'kingen_export' ||
    sourceFormat === 'kindroid_export';

  if (wasMigrated && mappedFields.length === 0 && versionNeedsMigration) {
    warnings.push(`Upgraded schemaVersion from '${originalVersion}' to Hive Index ${targetVersion}.`);
  }

  return {
    migratedProfile,
    sourceFormat,
    originalVersion,
    targetVersion,
    wasMigrated,
    mappedFields,
    synthesizedDefaults,
    warnings,
  };
}
