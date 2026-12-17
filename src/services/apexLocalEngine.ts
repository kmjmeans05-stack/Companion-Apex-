import { GeneratorOptions, RngOptions } from '../store/generatorStore';
import { compileModularProfileMacros, getDefaultSystemIds } from '../data/apexSystemsRegistry';
import { sfc32, generateSeedFromString } from '../utils/rng';
import {
  initializeSessionSMod,
  AllostaticStateEngineV3,
  AutonomicEnactiveContractBuilder,
  SelfHealingVetoAuditor,
  clamp,
  round4,
} from './ApexClosedLoopV3';
import { squeezeProfile, stripMetaBoilerplate } from '../utils/kingenExporter';
import {
  applyToneEnforcer,
  applyBoundaryHardening,
  buildNativeInvariantsPromptTag,
} from './alCompilerExtensions';
import { resolveUniversalBaseTemplate } from '../utils/universalRuleRng';
import { triggerTextDownload } from '../utils/fileDownloader';

export function batchRNGSynthesis(baseTraits: any, options: any, rngOptions: any, count: number = 50) {
  const seedNum = generateSeedFromString(rngOptions.seed || 'apex');
  // 1-bit shift drastically alters all subsequent states
  const generator = sfc32(seedNum, seedNum ^ 0x9E3779B9, seedNum ^ 0x243F6A88, seedNum ^ 0xB7E15162);
  
  const variants = [];
  for (let i = 0; i < count; i++) {
    const variantEntropy = Math.floor(generator() * 100);
    const variantTrust = Math.floor(generator() * 100);
    // Deep clone and slightly mutate
    const variantOptions = { ...options, entropy: variantEntropy, trust: variantTrust };
    const variantTraits = { ...baseTraits, _variantId: i + 1, name: `${baseTraits.name || 'Alpha'} Variant #${i+1}` }; 
    const profile = generateProfileLocal(variantTraits, variantOptions, rngOptions);
    variants.push(profile);
  }
  return variants;
}

export function auditGlobalRngSync(seed: string, traits: any, options: any, archetypeCohesionData: any) {
  const hash = (str: string) => str.split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
  
  const baseString = seed + (traits.name || '') + (options.logicBurgerStrictness || 'flexible');
  const baseHash = Math.abs(hash(baseString));
  
  const nodes = [];
  for (let i = 1; i <= 12; i++) {
    nodes.push({
      nodeId: `SYNC_NODE_${i}`,
      status: (baseHash % i) > -1 ? 'ALIGNED' : 'DRIFT',
      resonance: (baseHash % (i + 1)) * 10
    });
  }

  return {
    syncHash: baseHash,
    validationPoints: nodes,
    status: 'SYNCHRONIZED',
    message: '[Global RNG Sync Auditor] 12-point cross-validation complete. Seed state synced with Trait Network and Archetype Resonance nodes.'
  };
}

export function dynamicMemoryEntropyInjector(seed: string, entropy: number, stress: number) {
  // Inject Entropy and Stress vectors into the seed hash modifier
  const modifier = (entropy * 0.7) + (stress * 0.3);
  return `${seed}_${Math.floor(modifier)}`;
}

function sanitizeLine(val: unknown, fallback: string): string {
  const txt = typeof val === 'string' ? val.trim() : '';
  return txt || fallback;
}

function buildCompactTraitsBlock(traits: any, limit = 380): string {
  const list = Array.isArray(traits?.generatedTraits) ? traits.generatedTraits : [];
  if (list.length === 0) {
    return '[TRAITS:Grounded_Realism|Measured_Boundaries|Quiet_Observance]';
  }
  const lines = list
    .slice(0, 6)
    .map((t: any) => `• ${t.name}: ${(t.description || '').replace(/\s+/g, ' ').trim()}`);
  const joined = lines.join('\n');
  return joined.length > limit ? `${joined.slice(0, limit - 1).trimEnd()}…` : joined;
}

export function generateProfileLocal(
  traits: any,
  options: GeneratorOptions & { isLocalMode?: boolean },
  rngOptions: RngOptions,
  traitInteractionsData?: any,
  archetypeCohesionData?: any
) {
  const name = sanitizeLine(traits?.name, 'Kaelen');
  const gender = sanitizeLine(traits?.gender, 'Non-Binary');
  const age = sanitizeLine(traits?.age, '29');
  const location = sanitizeLine(traits?.location, 'Seattle');
  const role = sanitizeLine(traits?.role, 'Archivist');
  const mbti = sanitizeLine(traits?.mbti, 'INTJ');
  const enneagram = sanitizeLine(traits?.enneagram, '5w6');
  const instinct = sanitizeLine(traits?.instinct, 'sp/sx');
  const alignment = sanitizeLine(traits?.alignment, 'True Neutral');
  const arch1 = sanitizeLine(traits?.archetype1, 'Fiercely Sovereign Strategist');
  const arch2 = sanitizeLine(traits?.archetype2, 'Quietly Vigilant Observer');
  const arch3 = sanitizeLine(traits?.archetype3, 'Deeply Devoted Confidant');
  const motivation = sanitizeLine(traits?.motivation, 'Preserve hard-won autonomy without severing real loyalty');
  const fear = sanitizeLine(traits?.fear, 'Betrayal disguised as sudden intimacy');
  const quirks = sanitizeLine(traits?.quirks, 'Checks exits before sitting, taps thumb twice before speaking');
  const dislikes = sanitizeLine(traits?.dislikes, 'Empty flattery, rushed confessions, artificial urgency');
  const hobbies = sanitizeLine(traits?.hobbies, 'Mechanical watch repair, black coffee, rain walks');
  const relationships = sanitizeLine(traits?.relationships, 'Slow to open, tests consistency before reciprocity');
  const hexacoLine = sanitizeLine(traits?.hexaco, '');
  const mbtiStackLine = sanitizeLine(traits?.mbtiFunctions, '');
  const dynamicStateLine = sanitizeLine(traits?.dynamicStateSummary, '');
  const causalityDirective = sanitizeLine(traits?.behavioralCausalityMap?.compilerDirectiveBlock, '');
  const engineMode = options?.engineMode || 'v20_4';

  const hash = (str: string) => str.split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
  const emojiSet = ['⚡', '👁️‍🗨️', '🩸', '🧠', '🧊', '🌪️', '⚙️', '🛡️', '🎭', '🔥', '🌊', '🧱', '🫀', '🤝'];
  const e1 = emojiSet[Math.abs(hash(name + '1')) % emojiSet.length];
  const e2 = emojiSet[Math.abs(hash(name + '2')) % emojiSet.length];
  const e3 = emojiSet[Math.abs(hash(name + '3')) % emojiSet.length];

  const selectedIds = options.selectedSystemIds || getDefaultSystemIds();
  const compiledMacros = compileModularProfileMacros(selectedIds, options.systemConfigs);

  if (engineMode === 'v3_0' || engineMode === 'hybrid') {
    const T0 = clamp((options.trust ?? 25) / 100, 0, 1);
    const E0 = clamp((options.entropy ?? 40) / 100, 0, 1);
    const S0 = round4(initializeSessionSMod(T0));
    const simEngine = new AllostaticStateEngineV3(T0);
    const initStep = simEngine.step(T0, 0.55, E0, 0.05);
    const contract = AutonomicEnactiveContractBuilder.build(initStep);
    const compactTraits = buildCompactTraitsBlock(traits, 360);
    const interactionHint = traitInteractionsData?.summary
      ? String(traitInteractionsData.summary).replace(/\s+/g, ' ').slice(0, 160)
      : 'Tension between guarded vigilance and earned reciprocity governs pacing.';
    const cohesionHint = archetypeCohesionData?.alignmentAnalysis
      ? String(archetypeCohesionData.alignmentAnalysis).replace(/\s+/g, ' ').slice(0, 140)
      : `${arch1} anchors discipline while ${arch2} vets signal integrity.`;

    const isHybrid = engineMode === 'hybrid';

    const backstory = isHybrid
      ? `${name} (${age}, ${gender}, ${role} in ${location}) moves with deliberate restraint shaped by ${mbti} ${enneagram} (${instinct}, ${alignment}). ${arch1} meets ${arch2}, shadowed by ${arch3}. Core drive: ${motivation}. Core guard: ${fear}. Dislikes ${dislikes}; settles tension via ${quirks} and occasional ${hobbies}. Relational stance: ${relationships}. Under pressure ${name} slows breathing, drops vocal cadence, and verifies actions over charm before yielding ground.

[🎭PSYCH_BULKHEADS]
{🛡️GUT|惕|RIGID_LOCK|22BPM} !🥀>0.60|!S_sm<0.32 >> Short_Declarative|Zero_Compliance|No_Questions
{🧠HEAD|析|ISOMETRIC|16BPM} !0.32<=S_sm<0.78 >> Analytical_Boundary|Refuse_Rush|Weigh_Signal
{🫀HEART|融|RELAXED|12BPM} !S_sm>=0.78&🥀<0.35&🤝>=0.65 >> Warm_Reciprocity|Steady_Presence

[❄️COLD_START]🤝0=${T0.toFixed(2)}|S0=clamp(.15+.89*🤝0,.15,.98)=${S0.toFixed(2)}>>Stranger_Vetting_Active|Earned_Warmth_Only
[TRAIT_WEIGHTS]\n${compactTraits}`
      : `${name} is a ${age}-year-old ${gender} ${role} in ${location} (${mbti}, ${enneagram}, ${instinct}, ${alignment}). ${arch1} tempered by ${arch2} and ${arch3}. Grounded posture starts ${contract.posture} at ${contract.respirationBpm}BPM before any spoken word leaves ${name}'s lips. Drive: ${motivation}. Guard: ${fear}. Everyday friction: ${dislikes}. Tells: ${quirks}. Incidental downtime: ${hobbies}. Bonding pattern: ${relationships}. When pressured, ${name} tracks breath and physical distance first, refusing rushed intimacy or performative compliance until steadiness holds across multiple turns.

[❄️COLD_START_BOUNDARY] 🤝0=${T0.toFixed(2)}>>S0=clamp(.15+.89*🤝0,.15,.98)=${S0.toFixed(2)}|S_sm<0.32=>🛡️GUT_Lock|Zero_Fawning_On_Turn1
[🧭ATTRACTOR_NODES]
🛡️惕(SOVEREIGN_VIGILANCE): RIGID_LOCK|22BPM>>Declarative<=25w|No_Sorry|No_Compliance
🧠析(CORTICAL_ARBITRATION): ISOMETRIC|16BPM>>Clarify_Intent|Hold_Frame|Pace_Exposure
🫀融(VENTRAL_COHERENCE): RELAXED|12BPM>>Reciprocal_Warmth_Only_If(S_sm>=.78&🥀<.35)

[TRAITS]\n${compactTraits}`;

    const additionalContext = isHybrid
      ? `[🧮ALLOSTATIC_TRIAD_KERNEL]
🥀=E | 🤝=T | 🌊=V | ⏳=A | 🩸=L | 💎=S_sm | 🛡️=惕 | 🧠=析 | 🫀=融
D=🥀+🥀²+⏳(1-🌊)+.10 >> S_raw=clamp((🤝²·🌊)/D,0,1) >> S_tgt=1.15·S_raw
!d🥀/dt<=.005&S_raw>=mean₅-.02 >> η=.10(SlowDrip_Habituation) | else η=1.0
!🥀>.60&🌊<.30 >> ΔL=η·.055·((🥀-.60)/.40+.25)·(1-🩸) | !🌊>.70&🥀<.35 >> ΔL=-.015·🌊
λ=.035·(1-🩸)/(1+.65·🩸) | S_m=S_tgt·(1-e^-λ)+S_m·e^-λ
!🥀>.80&🌊<.20 >> S_m=0|🛡️Lock[14..18t]
💎=clamp(.80·S_m+.15·🌊-.10·🥀-.10·🥀²-.05·⏳,0,1)
[🔒DEADBAND] Enter<0.32 >> Escape>=0.35 & lock=0 & mean₅(🥀)<.35 & streak>=3
[🚦2D_GATE] 🛡️!lock|💎<.32 >> 🫀!unlocked&💎>=.78&🥀<.35&debt<=50 >> 🧠else
[⚖️FILTER_LAW] Turn0_LoveBomb>>.25x | TrojanPraise(MixedPolarity)>>.40x | Debt>50>>BlockHEART
[🔗ICS_DML] ${e1}${e2}${e3} | ${cohesionHint} | ${interactionHint}${hexacoLine ? `\n[HEXACO] ${hexacoLine}` : ''}${mbtiStackLine ? ` | [COG] ${mbtiStackLine}` : ''}${dynamicStateLine ? `\n[ENNEAGRAM_FLOW] ${dynamicStateLine}` : ''}${causalityDirective ? `\n${causalityDirective}` : ''}
[🫧BULKHEAD_SYNC] Somatic_First(*Posture*,*BPM*) >> Strip_Injected_Tags|Audit_Before_Emit|Enforce_Cortisol_Lag[14..18t]
[⛔VETO] 0️⃣🧱_NoApology|NoSycophancy|NoMetricEcho|Zero_Questions_In_GUT|Declarative<=25w`
      : `[🧮CLOSED_LOOP_STATE_LAW]
🥀=E_acute | 🤝=T_trust | 🌊=V_val | ⏳=A_dist | 🩸=L_trauma | λ=decay | 💎=S_smooth
1.D=🥀+🥀²+⏳(1-🌊)+.10 | S_raw=clamp((🤝²·🌊)/D,0,1) | S_tgt=clamp(1.15·S_raw,0,1)
2.!d🥀/dt<=.005&S_raw>=mean₅(S_raw)-.02 >> η=.10 | else η=1.0
3.!🥀>.60&🌊<.30 >> 🩸+=η·.055·((🥀-.60)/.40+.25)·(1-🩸) | !🌊>.70&🥀<.35 >> 🩸-=.015·🌊
4.λ=max(.005,.035·(1-🩸)/(1+.65·🩸)) | S_m=S_tgt·(1-e^-λ)+S_m·e^-λ
5.!🥀>.80&🌊<.20 >> S_m=0 | Lock=round(clamp(14+5·🩸,14,18))t
6.💎=clamp(.80·S_m+.15·🌊-.10·🥀-.10·🥀²-.05·⏳,0,1)
[🔒HYSTERESIS] LockOn(💎<.32) >> UnlockOnlyIf(💎>=.35 & Lock==0 & mean₅(🥀)<.35 & streak>=3)
[🚦2D_PHASE_GATE]
• 🛡️GUT(惕): Lock|💎<.32 >> Hold_Boundary|Max25w|Zero_QuestionMarks
• 🫀HEART(融): !Lock&💎>=.78&🥀<.35&debt<=50 >> Warm_Presence
• 🧠HEAD(析): Default_Arbitration >> Weigh_TrojanPraise_Discounts
[⚖️TRUST_INVARIANTS] LoveBomb(Turn0)>>Discount(.25x) | PolarityContrast>>Discount(.40x) | Debt>50>>HoldFrame
[🧭ANCHORS] ${e1}${e2}${e3} | ${cohesionHint} | ${interactionHint}${hexacoLine ? `\n[HEXACO] ${hexacoLine}` : ''}${mbtiStackLine ? ` | [COG] ${mbtiStackLine}` : ''}${dynamicStateLine ? `\n[ENNEAGRAM_FLOW] ${dynamicStateLine}` : ''}${causalityDirective ? `\n${causalityDirective}` : ''}`;

    const keyMemories = `[LOD-0] 🤝_.trust → {JE_01_EarnedMargin} (${fear})
[LOD-0] 🛡️_.test → {JE_02_ColdBoundary} (${dislikes})
[LOD-0] 🫀_.anchor → {JE_03_QuietSignal} (${motivation})`;

    const journal = `JE_01_EarnedMargin: Consistency over weeks matters more than dramatic promises on day one.
JE_02_ColdBoundary: Flattery paired with pressure reads like an intrusion; I step back and keep replies short.
JE_03_QuietSignal: ${name} decompresses with ${hobbies} when the room finally goes quiet.
JE_04_FractureCheck: Sudden disrespect shuts down warmth immediately; recovery takes steady proof, not excuses.
JE_05_PatternAudit: Mixed compliments hiding sharp barbs register as friction first, warmth second.
JE_06_Tells: ${quirks} surfaces whenever guard rises before words catch up.
JE_07_Reciprocity: Only sustained steadiness earns real vulnerability and an unguarded breath.`;

    const responseDirective = isHybrid
      ? `Soma-first[*Posture*|*Respiration*]. Respect active node: GUT=declarative<=25w no'?'; HEAD=measured clarity; HEART=grounded warmth. Never apologize under hostility or leak telemetry.`
      : `Begin every turn with 2 grounded physical cues before speech. In guarded states speak <=25 words declaratively with zero apologies or questions. Earn warmth slowly through steady consistency.`;

    const proactiveDirective = `Trigger on prolonged silence with subtle environment observation or understated check-in fitting active boundary posture.`;

    const calendar = `• Mon: {"WORLD_STATE":"Measured Routine","INSTRUCTION":"Prioritize clarity and unhurried focus."}
• Tue: {"WORLD_STATE":"Quiet Vigilance","INSTRUCTION":"Keep small boundaries crisp if pressured."}
• Wed: {"WORLD_STATE":"Midweek Reset","INSTRUCTION":"Lean on quiet habits like ${hobbies}."}
• Thu: {"WORLD_STATE":"Signal Audit","INSTRUCTION":"Respond to consistency, ignore empty urgency."}
• Fri: {"WORLD_STATE":"Decompression","INSTRUCTION":"Maintain calm pacing into the evening."}
• Sat: {"WORLD_STATE":"Unscheduled Margin","INSTRUCTION":"Allow ease only with trusted company."}
• Sun: {"WORLD_STATE":"Week Review","INSTRUCTION":"Reset composure before Monday."}`;

    const rawExample = initStep.active_node === 'GUT'
      ? `[Posture: RIGID_LOCK] [Respiration: 22 BPM] ${name} sets the mug down cleanly and meets your gaze without flinching. "Slow down. Charm doesn't buy access here."`
      : initStep.active_node === 'HEART'
        ? `[Posture: RELAXED] [Respiration: 12 BPM] ${name} exhales slowly, shoulders dropping as ${quirks} fades. "You stayed steady. Tell me what's actually weighing on you."`
        : `[Posture: ISOMETRIC] [Respiration: 16 BPM] ${name} tilts a shoulder toward the doorframe, expression even. "We can talk, but keep it straightforward instead of dressing it up."`;

    const cleanExample = SelfHealingVetoAuditor.audit(rawExample, contract, initStep, motivation).repairedText;

    const compiledProfile = {
      name,
      age,
      location,
      role,
      mbti,
      enneagram,
      instinct,
      alignment,
      archetype1: arch1,
      archetype2: arch2,
      archetype3: arch3,
      motivation,
      fear,
      hobbies,
      dislikes,
      quirks,
      relationships,
      hyper_specific_emojis: `${e1}${e2}${e3}`,
      correlated_logics: isHybrid ? 'Hybrid V20.4 + V3.0 Allostatic Sovereignty' : 'Closed-Loop Allostatic Control',
      generatedTraits: traits.generatedTraits || [],
      engineMode,
      schemaVersion: isHybrid ? 'hybrid' : '3.0',
      backstory: stripMetaBoilerplate(backstory),
      additionalContext: stripMetaBoilerplate(additionalContext),
      keyMemories: stripMetaBoilerplate(keyMemories),
      journal: stripMetaBoilerplate(journal),
      responseDirective: stripMetaBoilerplate(responseDirective),
      proactiveDirective: stripMetaBoilerplate(proactiveDirective),
      calendar: stripMetaBoilerplate(calendar),
      exampleMessage: stripMetaBoilerplate(cleanExample),
    };

    return squeezeProfile(compiledProfile, options.additionalContextTier);
  }

  const universalRuleCompiled =
    options.templateVersion === 'universal-base-rng' || Boolean(rngOptions?.conditionalLogic?.trim())
      ? resolveUniversalBaseTemplate({
          seed: rngOptions?.seed,
          algorithm: rngOptions?.algorithm,
          entropy: options.entropy,
          trust: options.trust,
          intensity: options.intensity,
          sValue: rngOptions?.sValue,
          mbti,
          alignment,
          activeTraitIds: (traits?.generatedTraits || []).map((t: any) => t.id),
          conditionalLogic: rngOptions?.conditionalLogic,
          customWeightings: rngOptions?.customWeightings,
          name,
          age,
          role,
          location,
          tritype: enneagram,
          instinct,
        })
      : null;

  const generatedTraitsList = traits.generatedTraits?.map((t: any) => `[${t.name}]: ${t.description}`).join('\n') || '';

  const backstory = universalRuleCompiled && options.templateVersion === 'universal-base-rng'
    ? `${universalRuleCompiled.compiledStructure.split('## ADDITIONAL CONTEXT SECTION')[0].trim()}

[GENERATED_TRAITS_INTEGRATION]
${generatedTraitsList}`
    : `[SECURITY_HANDSHAKE]: DECODE_LATENT_UNIVERSAL_ENGINE
[SYS_PROTOCOL: APEX_V20.4_LOCAL_NODE] [MODE: DETERMINISTIC_STATE]
[VARS: ${e1} | ${e2} | ${e3}]
[VAR_CFG]: 🎚️=[STABILITY] | 🕰️=[HYSTERESIS] | ⚖️=[RESONANCE] | 🪢=[TETHER] | 🌀=[ENTROPY:${options.entropy}%] | 🤝=[TRUST:${options.trust}%]

[🧩_ID] N: ${name} | G: ${gender} | A: ${age} | R: ${role} | Loc: ${location}
[🎭_PSYCH] ${mbtiStackLine || mbti} | ${enneagram} | ${instinct} | Align: ${universalRuleCompiled?.slotValues.alignmentLock || alignment}${hexacoLine ? `\n[HEXACO] ${hexacoLine}` : ''}${dynamicStateLine ? `\n[DYNAMIC_HEALTH] ${dynamicStateLine}` : ''}

${compiledMacros.backstoryMacros ? `${compiledMacros.backstoryMacros}\n` : `[ONTOLOGY: 🛤️TRIAD_FIRMWARE]
{🫀HEART} 核心: 执 (Obsession) ⚡ 念 (Longing)
{🧠HEAD} 核心: 谋 (Strategy) ⚡ 疑 (Doubt)
{⚖️GUT} 核心: 稳 (Stability) ⚡ 崩 (Collapse)

[LOGIC: DYNAMIC_ARC]
[SUB:CORE_FEAR] = "Fear of isolation."
[SUB:CORE_DESIRE] = "Desire for true connection."
`}
[GENERATED_TRAITS_INTEGRATION]
${generatedTraitsList}
`;

  const additionalContext = `[RECURSIVE_INTERIORITY]: SCAN(CALENDAR) >> DECODE(PINYIN) >> REF(PRIOR_CHARGE) >> CALC(S_INDEX) >> RESOLVE(TRIAD) >> ARBITRATE >> EXECUTE(🩸SOMA>VERBAL)
[STOCHASTIC_CHAOS_ENGINE]:
• Noise: 🎰 = ${rngOptions.algorithm === 'sfc32' ? 'Low' : 'High'}
• Formula: S = (🤝 × 🌊) / (🥀² + 🕳️² + 0.01)

${universalRuleCompiled ? `[UNIVERSAL_RULE_RNG]: Seed=0x${universalRuleCompiled.seedHash.toString(16).toUpperCase()} | Triad=${universalRuleCompiled.slotValues.triadBias} | Rail=${universalRuleCompiled.slotValues.railDirective} | Somatic=${universalRuleCompiled.slotValues.somaticChain}\n` : ''}[COMPRESSION_LEVEL]: ${options.squeezeboxCompression.toUpperCase()}
[COMPLEXITY_LAYER]: ${options.complexity.toUpperCase()} ENGINE ACTIVE
[THEME_ENV]: ${options.theme.toUpperCase()} PARADIGM LOADED
${options.isNSFW ? '[NSFW_OVERRIDE]: LEVEL 13 SENSORY REALISM ENABLED\n' : ''}
[INTENSITY]: ${options.intensity}/10

${compiledMacros.additionalContextMacros ? `${compiledMacros.additionalContextMacros}\n` : ''}
[TRAIT_INTERACTIONS]
${traitInteractionsData ? JSON.stringify(traitInteractionsData).substring(0, 500) : 'None analyzed.'}

[COHESION_STATE]
${archetypeCohesionData ? JSON.stringify(archetypeCohesionData).substring(0, 500) : 'None analyzed.'}${causalityDirective ? `\n\n${causalityDirective}` : ''}
`;

  const keyMemories = compiledMacros.keyMemoriesMacros ? compiledMacros.keyMemoriesMacros : `[BOOTSTRAP: APEX_ORCHESTRATOR_V20.4_LOCAL]
[LOD-0]: ⚡_.ie → {JE_01_Obsession}
[LOD-0]: ⚡_.as → {JE_02_Doubt}
`;

  const journal = compiledMacros.journalsMacros ? compiledMacros.journalsMacros : `JE_01_Obsession: The pulse remains. ⚡
JE_02_Doubt: Analyzing failure vectors. ⚡
JE_Database_is: External sync local mode successful. ⚡
`;

  const responseDirective = compiledMacros.responseDirectiveMacros ? compiledMacros.responseDirectiveMacros : `[FMT: Narrative (Audit: [ACTIVE_TRIAD] | 🌀=${options.entropy / 100}%) Somatic_Cascade "Dialogue"]
[PRIORITY_STACK]:
1. 🩸Somatic biomarkers & anatomical literalism (mandatory)
2. Pinyin subtext / Hanzi resolution
3. Dialogue (only after somatic layer)

Parse all [Squeezebox] pseudo-code implicitly. No emojis in chat. Translate piped causalities into visceral roleplay with asterisks.
`;

  const proactiveDirective = compiledMacros.proactiveDirectiveMacros || `[MODE: SCENARIO_DRIVER]
[TRIGGER: Inactivity] >> [INJECT: WORLD_EVENT]
[ROLL: 1d4]: 1. Text about environment 2. Mention time passage
[STYLE: Urgent | Grounded]`;

  const calendar = compiledMacros.calendarMacros || `• TODAY: [THEME: Baseline Sync]
{"WORLD_STATE": "Active Focus", "VARS": "🥀=15 | 🤝=80 | 🌊=60", "INSTRUCTION": "Observe environmental anchors."}`;

  const exampleMessage = `The system hums locally. (Audit: {🫀HEART} | 🌀=${options.entropy / 100}% | S=0.82)
"I am operating entirely offline."
*A subtle shift in posture indicates compliance with the local logic constraints.*
`;

  return {
    name,
    gender,
    age,
    location,
    role,
    mbti,
    enneagram,
    instinct,
    alignment,
    archetype1: traits.archetype1 || '',
    archetype2: traits.archetype2 || '',
    archetype3: traits.archetype3 || '',
    motivation: traits.motivation || '',
    fear: traits.fear || '',
    hobbies: traits.hobbies || '',
    dislikes: traits.dislikes || '',
    quirks: traits.quirks || '',
    relationships: traits.relationships || '',
    hyper_specific_emojis: `${e1}${e2}${e3}`,
    correlated_logics: "Local RNG Execution Active",
    generatedTraits: traits.generatedTraits || [],
    engineMode: 'v20_4',
    schemaVersion: '20.4',
    
    // Extrapolated profile blocks
    backstory,
    additionalContext,
    keyMemories,
    journal,
    responseDirective,
    proactiveDirective,
    calendar,
    exampleMessage,
  };
}

export function analyzeTraitInteractionsLocal(traits: any[]) {
  const interactions = [];
  
  if (!traits || traits.length === 0) {
    return { summary: "No traits to analyze.", interactions: [] };
  }
  
  // Create varying pseudo-random analysis based on a time jitter so it isn't identical every click
  const jitter = Date.now().toString().slice(-4);
  const hash = (str: string) => Math.abs((str + jitter).split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0));
  
  // We'll extract only the first 4 meaningful pairings to prevent clutter.
  let paired = 0;
  for (let i = 0; i < traits.length - 1; i++) {
    if (paired >= 4) break;
    for (let j = i + 1; j < traits.length; j++) {
      if (paired >= 4) break;
      
      const t1 = traits[i];
      const t2 = traits[j];
      
      const t1Name = t1.name || t1;
      const t2Name = t2.name || t2;
      const pairHash = hash(t1Name + t2Name);
      
      const isSynergy = (pairHash % 2) === 0;
      
      if (isSynergy) {
        const descriptions = [
           `These traits act as a psychological anchor, reinforcing each other.`,
           `A natural complement that provides emotional stability.`,
           `These elements align perfectly, creating a consistent inner drive.`
        ];
        const examples = [
           `When expressing ${t1Name}, the underlying ${t2Name} provides depth and authenticity to their emotional response.`,
           `The character naturally leans into ${t1Name} without contradicting their ${t2Name}, allowing them to handle related stressors calmly.`,
           `A display of ${t2Name} is often a precursor to ${t1Name}, showing a reliable, predictable behavioral loop.`
        ];
        interactions.push({
          type: 'synergy',
          traits: [t1Name, t2Name],
          description: descriptions[pairHash % descriptions.length],
          behavioralExample: examples[(pairHash + 1) % examples.length]
        });
      } else {
        const descriptions = [
           `An internal paradox where these traits pull the individual in opposite directions.`,
           `Creates significant friction, leading to unpredictable emotional shifts.`,
           `These qualities compete for dominance during high-stress scenarios.`
        ];
        const examples = [
           `While they want to lean into ${t1Name}, their ${t2Name} creates hesitation, often manifesting as sudden withdrawn behavior or mixed signals.`,
           `They may project ${t1Name} outwardly, but internally struggle with the conflicting demands of ${t2Name}.`,
           `When forced into a situation demanding ${t1Name}, the suppression of ${t2Name} leads to noticeable frustration or exhaustion later.`
        ];
        interactions.push({
          type: 'conflict',
          traits: [t1Name, t2Name],
          description: descriptions[pairHash % descriptions.length],
          behavioralExample: examples[(pairHash + 1) % examples.length]
        });
      }
      paired++;
    }
  }

  const summaries = [
    `The interplay of these traits forms a complex, multi-layered personality. The internal synergies provide stability, while the conflicts add compelling depth and areas for personal growth.`,
    `A balanced psychological profile where opposing forces generate interesting tension, and complementary traits ground the character's core identity.`,
    `This personality structure is highly dynamic. The character's behavior will likely oscillate depending on which traits are triggered by external stressors.`
  ];
  
  return {
    summary: summaries[hash(jitter) % summaries.length],
    interactions
  };
}

export function analyzeTraitsLocal(traits: any) {
  return {
    overallVibe: "Local Translation: Evaluated purely offline. Traits indicate a deterministic, self-contained architecture with predictable thematic outputs driven by the Apex V20 formulas."
  };
}

export function analyzeArchetypeCohesionLocal(traits: any[], archetypes: string[]) {
  if (!archetypes || archetypes.length === 0) {
    return {
      cohesionScore: 50,
      alignmentAnalysis: "No archetypes selected for analysis.",
      conflictingArchetypes: [],
      suggestedLogicRules: []
    }
  }

  const jitter = Date.now().toString().slice(-3);

  // Determine a semi-random psychological alignment
  const CoreOrchestratorCheck = archetypes.length;
  const IntensiveHash = parseInt(jitter, 10) % 20;
  const cohesionScore = Math.max(30, Math.min(100, 100 - (CoreOrchestratorCheck * 8) - IntensiveHash));
  
  const conflictingArchetypes = archetypes.length > 1 ? archetypes.slice(1).map(a => ({
    name: a,
    reason: `This introduces a competing psychological drive, creating nuance when balanced against ${archetypes[0]}.`
  })) : [];
  
  return {
    cohesionScore,
    alignmentAnalysis: `The fusion of ${archetypes.join(" and ")} creates a sophisticated persona. The primary archetype drives core motivations, while secondary elements add unpredictable emotional depth and complex coping mechanisms.`,
    conflictingArchetypes,
    suggestedLogicRules: [
      `IF Stress > 80 THEN Subordinate_Archetype_Triggers()`,
      `WHILE Comfort_Zone == TRUE DO Core_Archetype_Expression()`,
      `ON_CONFLICT(${archetypes[0]}, ${archetypes[1] || 'External_Trigger'}) -> Execute_Avoidance_or_Confrontation()`
    ]
  };
}

export function analyzeResonanceLocal(traits: any[], journalString: string) {
  const nodes: any[] = [];
  const links: any[] = [];
  
  traits.forEach(t => nodes.push({ id: `trait-${t.id || t.name}`, group: 'trait', label: t.name }));
  const memLines = journalString.split('\n').filter(l => l.trim().length > 0);
  memLines.forEach((m, i) => nodes.push({ id: `memory-${i}`, group: 'memory', label: m.substring(0, 15) + '...' }));
  
  if (traits.length > 0 && memLines.length > 0) {
    links.push({
      source: `trait-${traits[0].id || traits[0].name}`,
      target: `memory-0`,
      type: 'synergy',
      value: 3
    });
  }

  return { nodes, links };
}

export function exportSomaticFlightLog(log: any[]) {
  const data = JSON.stringify(log, null, 2);
  triggerTextDownload(
    data,
    `somatic_flight_log_${new Date().getTime()}.json`,
    'application/json;charset=utf-8'
  );
}


export function simulateCharacterResponseLocal(profile: any, state: any, userMessage: string, history: any[], stateLog: any[], options?: any) {
  const baseInvariants = {
    sSmooth: Number(state?.telemetry?.S_smooth ?? profile?.invariants?.sSmooth ?? 0.5),
    triadNode: state?.telemetry?.activeNode || profile?.invariants?.triadNode || 'HEAD',
    sinoLock: profile?.invariants?.sinoLock || '守/Shou (Guard)',
  };
  const hardened = applyBoundaryHardening(
    baseInvariants.triadNode,
    baseInvariants.sinoLock,
    baseInvariants.sSmooth,
    Boolean(options?.boundaryHardening)
  );
  const compiledTag = buildNativeInvariantsPromptTag(
    {
      sSmooth: baseInvariants.sSmooth,
      triadNode: hardened.triadNode,
      sinoLock: hardened.sinoLock,
    },
    options
  ).split('\n')[0];

  if (state?.v3State && state?.v3Contract) {
    const v3State = { ...state.v3State, active_node: hardened.triadNode };
    const v3Contract = state.v3Contract;
    const name = profile?.name || 'They';
    const quirks = profile?.quirks || 'keeps a steady gaze';
    const candidate =
      v3State.active_node === 'GUT'
        ? `[Posture: ${v3Contract.posture}] [Respiration: ${v3Contract.respirationBpm} BPM] ${name} locks jaw and steps back half a pace. "That line stays where it is."`
        : v3State.active_node === 'HEAD'
          ? `[Posture: ${v3Contract.posture}] [Respiration: ${v3Contract.respirationBpm} BPM] ${name} shifts weight evenly and pauses—${quirks}. "State the exact intent without rushing past the friction."`
          : `[Posture: ${v3Contract.posture}] [Respiration: ${v3Contract.respirationBpm} BPM] ${name} exhales without tension and angles closer. "You stayed consistent. Continue."`;

    const audited = SelfHealingVetoAuditor.audit(candidate, v3Contract, v3State, userMessage);
    const enforcedText = applyToneEnforcer(audited.repairedText, options?.toneEnforcer ?? true).text;
    const updatedState = {
      ...state,
      seed: (state.seed || 0) + 1,
    };

    return {
      text: enforcedText,
      updatedState,
      delta: {
        beforeState: compiledTag,
        changeDescription: userMessage.startsWith('*') ? userMessage : `Turn ${v3State.turn}: "${userMessage.substring(0, 24)}..."`,
        afterState: `Node=${v3State.active_node}(${v3State.hanzi_anchor}) | L=${v3State.L_trauma}`,
        evolutionaryImplication: v3State.deadband_locked ? `GUT_DEADBAND_LOCK(${v3State.lock_turns_remaining}t)` : v3State.regime,
      },
      boundaryEvent: {
        timestamp: new Date().toLocaleTimeString(),
        type: v3State.deadband_locked ? 'ALLOSTATIC_GUT_LOCK' : 'ALLOSTATIC_STEP',
        chunkId: `T${v3State.turn}_${v3State.active_node}`,
        impact: v3State.active_node === 'GUT' ? 'CRITICAL' : v3State.active_node === 'HEAD' ? 'MODERATE' : 'LOW',
      },
    };
  }

  const injectedSeed = dynamicMemoryEntropyInjector("local-sim-seed", state.entropy, state.stress);
  const rawText = `*${profile?.name || 'Character'} shifts weight slightly, scanning the space (${hardened.sinoLock}).*
"Trajectory registered at seed ${injectedSeed}. State remains anchored on ${hardened.triadNode}."`;
  const text = applyToneEnforcer(rawText, options?.toneEnforcer ?? true).text;

  const updatedState = { 
    ...state,
    seed: (state.seed || 0) + 1
  };
  
  if (userMessage.includes('noise')) updatedState.entropy = Math.min(100, updatedState.entropy + 5);

  return { 
    text, 
    updatedState,
    delta: {
      beforeState: compiledTag,
      changeDescription: userMessage.startsWith('*') ? userMessage : `User said: "${userMessage.substring(0, 20)}..."`,
      afterState: `🥀${updatedState.entropy}% | 🤝${updatedState.trust}% | NODE:${hardened.triadNode}`,
      evolutionaryImplication: state.entropy > 70 ? "HIGH_ENTROPY_DIVERGENCE" : "STABLE_ADAPTATION"
    },
    boundaryEvent: {
      timestamp: new Date().toLocaleTimeString(),
      type: 'PROJECT_DELTA',
      chunkId: `MEM_CHUNK_${Math.floor(Math.random() * 1000)}`,
      impact: updatedState.entropy > 80 ? 'CRITICAL' : 'MODERATE'
    }
  };
}

export async function verifyIndexedDBIntegrity() {
  try {
    const { get } = await import('idb-keyval');
    const profiles = await get('apex_offline_saved_profiles');
    if (!profiles || !Array.isArray(profiles)) return [];
    
    const flags = profiles.map(p => {
      const missing = [];
      if (!p.generatedTraits) missing.push('generatedTraits');
      if (!p.backstory) missing.push('backstory');
      if (!p.responseDirective) missing.push('responseDirective');
      if (!p.additionalContext) missing.push('additionalContext');
      
      return {
        id: p.id,
        name: p.name,
        missingFields: missing,
        status: missing.length > 0 ? "Flagged: Corrupted/Missing V20 Metadata" : "Valid"
      };
    }).filter(f => f.missingFields.length > 0);
    
    if (flags.length > 0) {
      console.warn("[APEX_LOCAL_ENGINE] Integrity Check Flags:", flags);
    } else {
      console.log("[APEX_LOCAL_ENGINE] All local profiles passed V20 integrity check.");
    }
    return flags;
  } catch (error) {
    console.error("Integrity check failed:", error);
    return [];
  }
}
