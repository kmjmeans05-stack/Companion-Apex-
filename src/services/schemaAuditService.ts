import { GeneratorOptions, RngOptions } from '../store/generatorStore';

export interface AuditProperty {
  type: 'number' | 'string' | 'boolean' | 'object' | 'array';
  required?: boolean;
  min?: number;
  max?: number;
  allowedValues?: any[];
}

export const GENERATOR_OPTIONS_SCHEMA: Record<keyof GeneratorOptions, AuditProperty> = {
  entropy: { type: 'number', min: 0, max: 100 },
  trust: { type: 'number', min: 0, max: 100 },
  intensity: { type: 'number', min: 1, max: 10 },
  isNSFW: { type: 'boolean' },
  useThinking: { type: 'boolean' },
  complexity: { type: 'string', allowedValues: ['low', 'medium', 'high', 'extreme'] },
  theme: { type: 'string' },
  genderPreference: { type: 'string', allowedValues: ['any', 'female', 'male', 'non-binary'] },
  customRules: { type: 'string' },
  squeezeboxCompression: { type: 'string', allowedValues: ['minimal', 'standard', 'extreme', 'advanced'] },
  logicBurgerStrictness: { type: 'string', allowedValues: ['flexible', 'strict', 'absolute'] },
  hybridApexDepth: { type: 'string', allowedValues: ['standard', 'deep', 'level13'] },
  somaticPriority: { type: 'string', allowedValues: ['low', 'medium', 'high'] },
  mathGateStrictness: { type: 'string', allowedValues: ['flexible', 'strict'] },
  templateVersion: { type: 'string' },
  isKipActive: { type: 'boolean' },
  advancedCompression: { type: 'boolean' },
  useGoogleSearch: { type: 'boolean' },
  compilerModel: {
    type: 'string',
    allowedValues: [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-3-flash-preview',
      'gemini-3.1-pro-preview',
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.7-flash',
      'gemini-4-hydrogen',
      'gemini-4-neon',
      'gemini-4-carbon',
      'gemma-4-31b-it',
      'gemma-4-26b-a4b-it'
    ]
  },
  isLocalMode: { type: 'boolean' },
  enableFirebaseSync: { type: 'boolean' },
  customApiKey: { type: 'string' },
  isAutoSyncActive: { type: 'boolean' },
  sessionBudget: { type: 'number', min: 0 },
  debugMode: { type: 'boolean' },
  engineMode: { type: 'string', allowedValues: ['v20_4', 'v3_0', 'hybrid'] },
  additionalContextTier: { type: 'string', allowedValues: ['standard', 'plus', 'max'] },
  selectedSystemIds: { type: 'array' },
  systemConfigs: { type: 'object' },
  toneEnforcer: { type: 'boolean' },
  frictionBypass: { type: 'boolean' },
  boundaryHardening: { type: 'boolean' },
  requireManualSerialization: { type: 'boolean' },
  costAlertThresholdUsd: { type: 'number', min: 0.01, max: 1000 },
  tokenWarnRatio: { type: 'number', min: 0.1, max: 1.0 }
};

export const SUPPORTED_PRNG_ALGORITHMS = [
  'mulberry32',
  'sfc32',
  'sfc64',
  'xoshiro128',
  'xoroshiro128plusplus',
  'xorshift128+',
  'pcg32',
  'lcg',
  'mersenne-twister'
];

export const RNG_OPTIONS_SCHEMA: Record<keyof RngOptions, AuditProperty> = {
  seed: { type: 'string' },
  baselineVersion: { type: 'string', allowedValues: ['apex-baseline-v20.4', 'apex-baseline-v21.0'] },
  distribution: { type: 'string', allowedValues: ['uniform', 'normal', 'gaussian', 'pareto', 'sigmoid'] },
  algorithm: { type: 'string', allowedValues: SUPPORTED_PRNG_ALGORITHMS },
  minAge: { type: 'number', min: 0 },
  maxAge: { type: 'number', min: 0 },
  minTraits: { type: 'number', min: 1 },
  maxTraits: { type: 'number', min: 1 },
  rarityBias: { type: 'string', allowedValues: ['balanced', 'common', 'rare', 'epic', 'legendary'] },
  customWeightings: { type: 'string' },
  conditionalLogic: { type: 'string' },
  includeTraits: { type: 'boolean' },
  enableRareAnomalyPenalty: { type: 'boolean' },
  sigmoidKValue: { type: 'number' },
  sValue: { type: 'number' },
  traitGating: { type: 'object' }
};

export const PROFILE_SCHEMA: Record<string, AuditProperty> = {
  backstory: { type: 'string' },
  responseDirective: { type: 'string' },
  exampleMessage: { type: 'string' },
  keyMemories: { type: 'string' },
  additionalContext: { type: 'string' },
  importantFacts: { type: 'string' },
  ongoingThreads: { type: 'string' },
  calendar: { type: 'string' },
  proactiveDirective: { type: 'string' },
  greetingMessage: { type: 'string' },
  schemaVersion: { type: 'string' },
  somaticPriority: { type: 'string' },
  generatedAt: { type: 'string' }
};

// Default safe fallbacks to prevent state corruption
const DEFAULT_OPTIONS: GeneratorOptions = {
  entropy: 60,
  trust: 50,
  intensity: 5,
  isNSFW: false,
  useThinking: true,
  complexity: 'high',
  theme: 'modern',
  customRules: '',
  squeezeboxCompression: 'extreme',
  logicBurgerStrictness: 'absolute',
  hybridApexDepth: 'level13',
  somaticPriority: 'high',
  mathGateStrictness: 'strict',
  templateVersion: 'Apex V20.4 Ember',
  isKipActive: false,
  advancedCompression: false,
  useGoogleSearch: false,
  compilerModel: 'gemini-3.1-pro-preview',
  isLocalMode: true,
  enableFirebaseSync: false,
  isAutoSyncActive: true,
  sessionBudget: 30000,
  engineMode: 'v20_4',
  additionalContextTier: 'standard',
  toneEnforcer: true,
  frictionBypass: false,
  boundaryHardening: false,
  requireManualSerialization: false,
  costAlertThresholdUsd: 0.5,
  tokenWarnRatio: 0.8,
};

const DEFAULT_RNG_OPTIONS: RngOptions = {
  seed: '',
  baselineVersion: 'apex-baseline-v20.4',
  distribution: 'uniform',
  algorithm: 'mulberry32',
  minAge: 18,
  maxAge: 60,
  minTraits: 5,
  maxTraits: 10,
  rarityBias: 'balanced',
  customWeightings: '',
  conditionalLogic: '',
  includeTraits: true,
  enableRareAnomalyPenalty: true,
  sigmoidKValue: 5.0,
  sValue: 0.85,
  traitGating: {
    enabled: true,
    gatingSourceMode: 'deterministic_custom',
    deterministicGatingMode: 'deterministic_custom',
    customNoiseFloor: 0.05,
    mathematicalThreshold: 0.75,
    enforcePrerequisites: true,
    enforceExclusions: true,
    somaticDriftTolerance: 0.2,
    physicalDirectiveWeight: 0.5,
    psychologicalDirectiveWeight: 0.5,
    sigmoidMidpoint: 0.50,
    sigmoidSlopeOverride: 8.0,
    anomalyTriggerCutoff: 0.90,
    anomalyDecayRate: 3.0,
    anomalyPreserveRate: 0.05,
    baseVarianceNoise: 0.20,
    preferredTraitBoost: 1.65,
    rarityWeights: { common: 0.60, rare: 0.25, epic: 0.10, legendary: 0.05 },
    categoryWeights: {
      Personality: 1.0,
      Quirk: 1.0,
      Flaw: 1.0,
      Skill: 1.0,
      Background: 1.0,
      Motivation: 1.0,
      Fear: 1.0
    },
    thermodynamics: {
      recoveryDecayLambda: 0.035,
      turnTaxLockTurns: 3,
      turnTaxFrictionMultiplier: 0.85,
      elevatedStressThreshold: 40,
      criticalStressThreshold: 70,
      gutLockStabilityCutoff: 0.35,
      heartFlowStabilityCutoff: 0.75,
      avoidanceBaseline: 0.20,
      dynamicFrictionBaseline: 0.15
    },
    secondaryBulkheadThresholds: {
      headMin: 0.35,
      gutMax: 0.35,
      structuralDriftCutoff: 0.14,
      failsafeDriftCutoff: 0.25
    },
    modules: {
      enableWeightCoefficients: true,
      enableSigmoidCalibration: true,
      enableThermodynamicRecovery: true,
      enableTurnTaxLock: true,
      enableStressDependencyFilter: true
    }
  }
};

const crcTable: number[] = [];
for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
        c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
    }
    crcTable[n] = c;
}

export class SchemaAuditService {
  private static readonly ALLOWED_V20_4_EXTENSION_TYPES: Record<string, AuditProperty['type']> = {
    trojanState: 'object',
    kineticBiomarkers: 'object',
    interlockingState: 'object',
    entropyMetrics: 'object',
    invariants: 'object',
    _evolvedAt: 'number',
    somaticPriority: 'string',
    generatedAt: 'string',
    name: 'string',
    age: 'number',
    archetype: 'string',
    gender: 'string',
    occupation: 'string',
    avatarUrl: 'string',
    voiceName: 'string',
    traits: 'array',
    generatedTraits: 'array',
    alFramework: 'object',
    engineMode: 'string',
    allostaticV3: 'object',
    _version: 'number',
    kingen_partitions: 'object',
    attestation: 'object',
    canonicalHash: 'string',
    evolutionChainTip: 'string',
    invariantReport: 'object'
  };

  private static purgeIndexedDBOrphan(key: string): void {
     if (typeof indexedDB === 'undefined') return;
     try {
       const req = indexedDB.open("SimulationCache");
       req.onsuccess = (e: any) => {
          const db = e.target?.result;
          try {
              if (db && db.objectStoreNames && db.objectStoreNames.contains("state")) {
                  const tx = db.transaction("state", "readwrite");
                  tx.objectStore("state").delete(key);
              }
          } catch (err) {
              // Failsafe if store is corrupted
          }
       };
     } catch {
       // Ignore IndexedDB access restrictions
     }
  }

  static generateCRC32(str: string): number {
    let crc = 0 ^ (-1);
    for (let i = 0; i < str.length; i++) {
        crc = (crc >>> 8) ^ crcTable[(crc ^ str.charCodeAt(i)) & 0xFF];
    }
    return (crc ^ (-1)) >>> 0;
  }

  static generateCRC32Delta(stateDelta: Partial<any>): number {
    const keys = Object.keys(stateDelta).sort();
    const orderedDelta: any = {};
    keys.forEach(k => orderedDelta[k] = stateDelta[k]);
    return this.generateCRC32(JSON.stringify(orderedDelta));
  }

  static async generateSHA256(str: string): Promise<string> {
    const msgBuffer = new TextEncoder().encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Validates target object against specified schema map
   */
  static validate(data: any, schema: Record<string, AuditProperty>): { isValid: boolean; errors: string[]; extraKeys: string[] } {
    const errors: string[] = [];
    const extraKeys: string[] = [];
    if (!data || typeof data !== 'object') {
      return { isValid: false, errors: ['Input data is not a valid object'], extraKeys: [] };
    }

    Object.keys(data).forEach((key) => {
      if (!schema[key]) {
        extraKeys.push(key);
      }
    });

    Object.keys(schema).forEach((key) => {
      const propSchema = schema[key];
      const val = data[key];

      if (val === undefined || val === null) {
        if (propSchema.required) {
          errors.push(`Missing required property: ${key}`);
        }
        return;
      }

      // Type checking
      const actualType = Array.isArray(val) ? 'array' : typeof val;
      if (actualType !== propSchema.type) {
        errors.push(`Type mismatch for ${key}: expected ${propSchema.type}, got ${actualType}`);
        return;
      }

      // Range validation for numbers
      if (propSchema.type === 'number') {
        if (propSchema.min !== undefined && val < propSchema.min) {
          errors.push(`Value underflow for ${key}: ${val} < min limit ${propSchema.min}`);
        }
        if (propSchema.max !== undefined && val > propSchema.max) {
          errors.push(`Value overflow for ${key}: ${val} > max limit ${propSchema.max}`);
        }
      }

      // Enum check
      if (propSchema.allowedValues && !propSchema.allowedValues.includes(val)) {
        errors.push(`Invalid enum value for ${key}: '${val}'. Expected one of [${propSchema.allowedValues.join(', ')}]`);
      }
    });

    return {
      isValid: errors.length === 0 && extraKeys.length === 0,
      errors,
      extraKeys
    };
  }

  /**
   * Validates the traitGateManifest against the APEX_HIVE_INDEX 20.3 requirements.
   */
  static validateTraitGateManifest(manifest: any): { isValid: boolean; sanitizedManifest: any; errors: string[] } {
    const errors: string[] = [];
    const sanitizedManifest = { ...manifest };

    if (!manifest || typeof manifest !== 'object') {
      return {
        isValid: false,
        sanitizedManifest: { version: '20.4', strictness: 'absolute', somaticPriority: 'high' },
        errors: ['traitGateManifest is missing or invalid object']
      };
    }

    const validVersions = ['20.4', '20.3', '3.0', 'hybrid'];
    if (!validVersions.includes(manifest.version)) {
      errors.push(`Invalid version: expected one of [${validVersions.join(', ')}], got '${manifest.version}'`);
      sanitizedManifest.version = '20.4';
    }

    const validStrictness = ['flexible', 'strict', 'absolute'];
    if (!validStrictness.includes(manifest.strictness)) {
      errors.push(`Invalid strictness: '${manifest.strictness}'. Expected one of [${validStrictness.join(', ')}]`);
      sanitizedManifest.strictness = 'absolute';
    }

    const validSomaticPriority = ['low', 'medium', 'high'];
    if (!validSomaticPriority.includes(manifest.somaticPriority)) {
      errors.push(`Invalid somaticPriority: '${manifest.somaticPriority}'. Expected one of [${validSomaticPriority.join(', ')}]`);
      sanitizedManifest.somaticPriority = 'high';
    }

    return {
      isValid: errors.length === 0,
      sanitizedManifest,
      errors
    };
  }

  /**
   * Intercepts and sanitizes State to prevent corruption during writes.
   */
  static auditAndSanitize(state: any, deltaKeys?: string[]): { isValid: boolean; sanitizedState: any; errors: string[]; checksum?: number } {
    const errors: string[] = [];
    const sanitized = { ...state };

    if (!state || typeof state !== 'object') {
      return {
        isValid: false,
        sanitizedState: { options: DEFAULT_OPTIONS, rngOptions: DEFAULT_RNG_OPTIONS },
        errors: ['Invalid root state payload']
      };
    }

    // Identify nested sub-components
    const optionsAudit = this.validate(state.options, GENERATOR_OPTIONS_SCHEMA);
    if (!optionsAudit.isValid || optionsAudit.extraKeys.length > 0) {
      errors.push(...optionsAudit.errors.map(err => `[Options] ${err}`));
      if (optionsAudit.extraKeys.length > 0) {
        console.warn(`[Schema Deviation] Extraneous options pruned (hallucination/injection): ${optionsAudit.extraKeys.join(', ')}`);
      }
      
      // Heal Options with safe defaults on type drift to prevent corruption
      sanitized.options = { ...DEFAULT_OPTIONS, ...state.options };
      
      // Auto-prune extra keys
      optionsAudit.extraKeys.forEach(key => {
        delete sanitized.options[key];
      });

      // Fallback each mismatched field back to its default value
      Object.keys(GENERATOR_OPTIONS_SCHEMA).forEach((key) => {
        const val = state.options?.[key];
        const propSchema = GENERATOR_OPTIONS_SCHEMA[key as keyof GeneratorOptions];
        const parsedType = Array.isArray(val) ? 'array' : typeof val;
        
        let needsFallback = false;
        if (val !== undefined) {
          if (parsedType !== propSchema.type) {
            needsFallback = true;
          } else if (propSchema.allowedValues && !propSchema.allowedValues.includes(val)) {
            needsFallback = true;
          } else if (propSchema.type === 'number' && typeof val === 'number') {
            if (propSchema.min !== undefined && val < propSchema.min) needsFallback = true;
            if (propSchema.max !== undefined && val > propSchema.max) needsFallback = true;
          }
        }
        
        if (needsFallback) {
          sanitized.options[key] = DEFAULT_OPTIONS[key as keyof GeneratorOptions];
        }
      });
    }

    const rngAudit = this.validate(state.rngOptions, RNG_OPTIONS_SCHEMA);
    if (!rngAudit.isValid || rngAudit.extraKeys.length > 0) {
      errors.push(...rngAudit.errors.map(err => `[RngOptions] ${err}`));
      if (rngAudit.extraKeys.length > 0) {
        console.warn(`[Schema Deviation] Extraneous rngOptions pruned (hallucination/injection): ${rngAudit.extraKeys.join(', ')}`);
      }

      sanitized.rngOptions = { ...DEFAULT_RNG_OPTIONS, ...state.rngOptions };
      
      // Auto-prune extra keys
      rngAudit.extraKeys.forEach(key => {
        delete sanitized.rngOptions[key];
      });

      // Fallback mismatched fields to default
      Object.keys(RNG_OPTIONS_SCHEMA).forEach((key) => {
        const val = state.rngOptions?.[key];
        const propSchema = RNG_OPTIONS_SCHEMA[key as keyof RngOptions];
        const parsedType = Array.isArray(val) ? 'array' : typeof val;

        let needsFallback = false;
        if (val !== undefined) {
          if (parsedType !== propSchema.type) {
            needsFallback = true;
          } else if (propSchema.allowedValues && !propSchema.allowedValues.includes(val)) {
            needsFallback = true;
          } else if (propSchema.type === 'number' && typeof val === 'number') {
            if (propSchema.min !== undefined && val < propSchema.min) needsFallback = true;
            if (propSchema.max !== undefined && val > propSchema.max) needsFallback = true;
          }
        }

        if (needsFallback) {
          sanitized.rngOptions[key] = DEFAULT_RNG_OPTIONS[key as keyof RngOptions];
        }
      });
    }

    let checksum: number;
    if (deltaKeys && deltaKeys.length > 0) {
      const stateDelta: any = {};
      deltaKeys.forEach(k => { stateDelta[k] = sanitized[k] || state[k]; });
      checksum = this.generateCRC32Delta(stateDelta);
    } else {
      checksum = this.generateCRC32(JSON.stringify(sanitized));
    }

    return {
      isValid: errors.length === 0,
      sanitizedState: sanitized,
      errors,
      checksum
    };
  }

  /**
   * Validates the profile object against a required JSON schema before persisting it.
   * Modifies the profile in-place to include the schemaVersion if not present.
   */
  static schemaValidator(profile: any, currentVersion: string = '20.4'): { isValid: boolean; sanitizedProfile: any; errors: string[]; repairPlan: any } {
    if (!profile || typeof profile !== 'object') {
      return { isValid: false, sanitizedProfile: null, errors: ['Profile is not a valid object'], repairPlan: { deletions: [], typeResets: [], isCritical: true } };
    }
    
    const sanitizedProfile = {
      ...profile,
      schemaVersion: profile.schemaVersion || currentVersion
    };

    const auditResult = this.validate(sanitizedProfile, PROFILE_SCHEMA);
    const repairPlan = { deletions: [] as string[], typeResets: [] as string[], isCritical: false };
    
    if (auditResult.extraKeys.length > 0) {
      auditResult.extraKeys.forEach(key => {
        const expectedExtType = SchemaAuditService.ALLOWED_V20_4_EXTENSION_TYPES[key];
        if (expectedExtType) {
           PROFILE_SCHEMA[key] = { type: expectedExtType };
        } else {
           repairPlan.deletions.push(key);
           delete sanitizedProfile[key];
           console.warn(`[Schema Deviation] Terminated anomalous node: ${key}`);
           SchemaAuditService.purgeIndexedDBOrphan(key);
        }
      });
    }

    // Fallback mismatched fields to safe defaults
    if (!auditResult.isValid || auditResult.extraKeys.length > 0) {
      Object.keys(PROFILE_SCHEMA).forEach((key) => {
        const val = sanitizedProfile[key];
        const propSchema = PROFILE_SCHEMA[key];
        const parsedType = Array.isArray(val) ? 'array' : typeof val;

        if (val !== undefined && parsedType !== propSchema.type) {
           repairPlan.typeResets.push(key);
           sanitizedProfile[key] = propSchema.type === 'string' ? '' : undefined;
        }
      });
    }

    repairPlan.isCritical = repairPlan.typeResets.length > 3 || repairPlan.deletions.length > 5;

    return {
      isValid: auditResult.errors.length === 0,
      sanitizedProfile,
      errors: auditResult.errors,
      repairPlan
    };
  }

  /**
   * Dry-run simulation for proposed profile state changes before they are committed.
   * Outputs the predicted Hysteresis impact to the console.
   */
  static simulateHysteresisImpact(currentState: any, proposedState: any): void {
    try {
      console.log('--- [DRY-RUN SIMULATION] Hysteresis Impact Prediction ---');
      
      const currentEntropy = currentState?.entropy ?? 50;
      const proposedEntropy = proposedState?.entropy ?? 50;
      
      const currentTrust = currentState?.trust ?? 50;
      const proposedTrust = proposedState?.trust ?? 50;
      
      const eDelta = proposedEntropy - currentEntropy;
      const tDelta = proposedTrust - currentTrust;
      
      // Basic simulation based on apex logic
      const V = 1.0;
      const A = 0.2;
      const W_drag = 0.05;
      
      const S_raw = ((proposedTrust / 100) * V) / (Math.pow((proposedEntropy / 100), 2) + A + W_drag + 0.01);
      const S_MOD = S_raw * Math.exp(-0.035 * 1); // 1 step
      const S_smooth = Number((1 / (1 + Math.exp(-8 * (S_MOD - 0.50)))).toFixed(3));
      
      console.log(`State Shift Detected: Entropy Delta [${eDelta > 0 ? '+' : ''}${eDelta}], Trust Delta [${tDelta > 0 ? '+' : ''}${tDelta}]`);
      console.log(`Predicted Stability (S_smooth): ${S_smooth}`);
      
      if (S_smooth > 0.78) console.log('Predicted Node Shift: HEART (Relational Fusion)');
      else if (S_smooth >= 0.35) console.log('Predicted Node Shift: HEAD (Clinical Scanning)');
      else if (S_smooth >= 0.25) console.log('Predicted Node Shift: GUT (Postural Standstill)');
      else console.log('Predicted Node Shift: TRUTH (Absolute Sovereignty)');
      
      console.log('---------------------------------------------------------');
    } catch (error) {
      console.error('Failed to simulate Hysteresis Impact:', error);
    }
  }

  /**
   * Generates and saves a 'recovery snapshot' to IndexedDB when significant delta is detected.
   */
  static async generateRecoverySnapshot(deltaState: any, timestamp: number = Date.now()): Promise<void> {
    try {
      const { set: idbSet, get: idbGet } = await import('idb-keyval');
      const snaps = (await idbGet('apex_recovery_snapshots') as any[]) || [];
      snaps.push({ deltaState, timestamp });
      
      // Keep only last 10 snapshots to prevent unbounded growth
      if (snaps.length > 10) {
        snaps.shift();
      }
      
      await idbSet('apex_recovery_snapshots', snaps);
      console.log('SchemaAuditService: Recovery snapshot generated and stored securely.');
    } catch (e) {
      console.error('SchemaAuditService failed to write recovery snapshot:', e);
    }
  }
}
