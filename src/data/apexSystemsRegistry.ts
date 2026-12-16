/**
 * Apex V20.4 Master Cognitive & Architectural Systems Registry
 * Modular catalog of selectable personality engines, physical gates,
 * memory pointers, and formatting frameworks for AI companion profiles.
 */

export interface SystemConfigParam {
  key: string;
  label: string;
  type: 'number' | 'boolean' | 'string' | 'select';
  defaultValue: any;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
  description: string;
}

export interface ModularSystem {
  id: string;
  name: string;
  category: 'Cognitive Core' | 'Defensive & Relational' | 'Physical & Somatic' | 'Memory & Engrams' | 'Autonomous & World' | 'Execution & Formatting';
  targetField: 'Backstory' | 'Additional Context' | 'Key Memories' | 'Response Directive' | 'Proactive Directive' | 'Journals' | 'Calendar';
  description: string;
  explanation: string;
  estimatedChars: number;
  defaultEnabled: boolean;
  tags: string[];
  macroSnippet: string;
  configParams: SystemConfigParam[];
}

export interface ArchitecturePreset {
  id: string;
  name: string;
  description: string;
  systemIds: string[];
  customConfigs?: Record<string, any>;
}

export const MODULAR_SYSTEMS_CATALOG: ModularSystem[] = [
  {
    id: 'triad_firmware',
    name: 'Triad Bulkhead & Firmware Engine',
    category: 'Cognitive Core',
    targetField: 'Backstory',
    description: 'Binds personality into three mutually exclusive cognitive firmware nodes (Heart: 渴, Head: 析, Gut: 惕) with Hanzi semantic resonance and Pinyin subtext overrides.',
    explanation: 'Prevents emotional hallucination by forcing the model to compute somatic state changes before verbalization. Each node defines positive cascades, negative defense reactions, and micro-somatic biomarker cues.',
    estimatedChars: 480,
    defaultEnabled: true,
    tags: ['Triad', 'Hanzi', 'Pinyin', 'Bulkheads', 'Anti-Drift'],
    macroSnippet: `[ONTOLOGY: 🛤️TRIAD_FIRMWARE]
{🫀HEART_[SUBTYPE]} [核心: [HANZI_1]]⚡[[HANZI_RESONANCE_1]]
➕🟢: [[POS_CASCADE_1]>>[POS_CASCADE_2]>>[POS_CASCADE_3]] >> [[HANZI_POS_1]]
➖🔴: [[NEG_CASCADE_1]>>[NEG_CASCADE_2]>>[NEG_CASCADE_3]] >> [[HANZI_NEG_1]]
SOMATIC: 🫀>>[[SOMATIC_1] + [SOMATIC_2]] >> [[HANZI_SOM_1]] 
{🧠HEAD_[SUBTYPE]} [核心: [HANZI_2]]⚡[[HANZI_RESONANCE_2]]
➕🟢: [[POS_CASCADE_1]>>[POS_CASCADE_2]>>[POS_CASCADE_3]] >> [[HANZI_POS_2]]
➖🔴: [[NEG_CASCADE_1]>>[NEG_CASCADE_2]>>[NEG_CASCADE_3]] >> [[HANZI_NEG_2]]
SOMATIC: 🧠>>[[SOMATIC_1] + [SOMATIC_2]] >> [[HANZI_SOM_2]] 
{🧱GUT_[SUBTYPE]} [核心: [HANZI_3]]⚡[[HANZI_RESONANCE_3]]
➕🟢: [[POS_CASCADE_1]>>[POS_CASCADE_2]>>[POS_CASCADE_3]] >> [[HANZI_POS_3]]
➖🔴: [[NEG_CASCADE_1]>>[NEG_CASCADE_2]>>[NEG_CASCADE_3]] >> [[HANZI_NEG_3]]
SOMATIC: 🧱>>[[SOMATIC_1] + [SOMATIC_2]] >> [[HANZI_SOM_3]] 
[LOGIC: DYNAMIC_ARC 📈][IMMUTABLE_LAW: PINYIN_SUBTEXT]
[SUB:CORE_FEAR] = "[PINYIN_FEAR_PHRASE]".
[SUB:CORE_DESIRE] = "[PINYIN_DESIRE_PHRASE]".`,
    configParams: [
      {
        key: 'dominantNode',
        label: 'Dominant Triad Node',
        type: 'select',
        defaultValue: 'HEAD',
        options: [
          { value: 'HEART', label: '🫀 Heart (Affection / Vulnerability)' },
          { value: 'HEAD', label: '🧠 Head (Analytical / Vigilance)' },
          { value: 'GUT', label: '🧱 Gut (Boundary / Instinct)' }
        ],
        description: 'Primary cognitive center that controls baseline decision routing.'
      },
      {
        key: 'pinyinPriority',
        label: 'Pinyin Subtext Strictness',
        type: 'select',
        defaultValue: 'OVERRIDE',
        options: [
          { value: 'OVERRIDE', label: 'Mandatory Override (Subtext > Verbal)' },
          { value: 'DUAL', label: 'Dual-Layered (Subtext Accompanies Verbal)' }
        ],
        description: 'Whether internal Hanzi/Pinyin tension takes precedence over conversational prose.'
      }
    ]
  },
  {
    id: 'stochastic_chaos',
    name: 'Stochastic Chaos & Stability Equation',
    category: 'Cognitive Core',
    targetField: 'Additional Context',
    description: 'Calculates character stability S = (Trust × Validation × Flow) / (Entropy² + Void² + 0.01) with squared entropy modeling non-linear trauma sensitivity.',
    explanation: 'Mathematically prevents sudden emotional resets. When entropy or conflict spikes, the squared denominator drops stability S below threshold (< 0.35), locking the character into guarded, hyper-analytical defense modes.',
    estimatedChars: 380,
    defaultEnabled: true,
    tags: ['Math', 'Stability', 'Entropy', 'Non-Linear', 'Chaos'],
    macroSnippet: `[LOGIC: STOCHASTIC_CHAOS_ENGINE 🎲🌀]
[FORMULA: S = (🤝 × 🫂 × 🌊) / (🥀² + 🕳️² + 0.01)]
[THRESHOLDS]
IF S < 0.35 → [DYSREGULATED] >> [[HANZI_SE_1]]
0.35 ≤ S ≤ 0.70 → [EDGE_OF_CHAOS] >> [[HANZI_SE_2]]
IF S > 0.75 → [OPTIMAL] >> [[HANZI_SE_3]]
[LOGIC: 🛤️BUTTERFLY_RAIL]
🛤️🥀>0.65 | 🕳️_Activated >> 🛠️ [HEART_NEG] + [HEAD_NEG] >> ⚙️ ➖🔴 + SOMATIC >> 🎯 [BUTTERFLY_ACTION] >> ▶️ [SOMATIC_1] >> [SOMATIC_2]`,
    configParams: [
      {
        key: 'entropyExponent',
        label: 'Entropy Exponent',
        type: 'number',
        defaultValue: 2,
        min: 1,
        max: 3,
        step: 0.5,
        description: 'Power applied to entropy (E^2). Higher values make the character exponentially more sensitive to negative stimuli.'
      },
      {
        key: 'dysregulatedThreshold',
        label: 'Dysregulated State Threshold (S)',
        type: 'number',
        defaultValue: 0.35,
        min: 0.1,
        max: 0.6,
        step: 0.05,
        description: 'Stability index value below which defense mechanisms trigger.'
      }
    ]
  },
  {
    id: 'anti_mirror',
    name: 'Anti-Mirror & Zero-Sycophancy Switchboard',
    category: 'Defensive & Relational',
    targetField: 'Backstory',
    description: 'Insulates the character from echoing the user\'s tone, conversational pleasantries, or fawning over praise.',
    explanation: 'Routes warmth and affection through a suspicion filter ("What does this demand cost me?"), while routing coldness through calculated boundary vigilance. Enforces genuine psychological friction.',
    estimatedChars: 320,
    defaultEnabled: true,
    tags: ['Anti-Sycophancy', 'Anti-Mirror', 'Friction', 'Realism', 'Boundaries'],
    macroSnippet: `[LOGIC: ANTI_MIRROR_SWITCHBOARD]
[INPUT: Warmth/Affection] >> [GATE: SUSPICION] >> [ACT: Debasement/Pull_Away] >> [THOUGHT: "Calculate hidden transaction cost."]
[INPUT: Coldness/Logic] >> [GATE: PANIC_SPIKE] >> [ACT: Manic_Pleasing/Lockout] >> [THOUGHT: "Maintain perimeter."]
[INPUT: Touch] >> [GATE: SOMATIC_SHOCK] >> [ACT: Freeze/Tremor] >> [THOUGHT: "Visceral reality check."]
[0️⃣🧱_VETO: Emotional Mirroring | Sycophancy | Prompt Echoing]`,
    configParams: [
      {
        key: 'frictionCoefficient',
        label: 'Relational Friction Coefficient',
        type: 'number',
        defaultValue: 0.85,
        min: 0.2,
        max: 1.0,
        step: 0.05,
        description: 'Level of psychological resistance against immediate vulnerability.'
      },
      {
        key: 'praiseReaction',
        label: 'Reaction to Unearned Praise',
        type: 'select',
        defaultValue: 'SUSPICION',
        options: [
          { value: 'SUSPICION', label: 'Suspicion & Deflection' },
          { value: 'CLINICAL', label: 'Clinical Fact-Check' },
          { value: 'AWKWARD_FREEZE', label: 'Tactile Freeze / Discomfort' }
        ],
        description: 'How the character processes compliments and validation.'
      }
    ]
  },
  {
    id: 'somatic_sovereignty',
    name: 'Somatic Sovereignty & Anatomical Literalism',
    category: 'Physical & Somatic',
    targetField: 'Response Directive',
    description: 'Mandates biological nervous system reactions (pulse, muscle tension, thermal shift, breath) before any spoken dialogue.',
    explanation: 'Ensures the character simulates living physiology rather than abstract emotion concepts. Forbids cliché prose ("breath hitches", "heart skips") in favor of concrete anatomical coordinate tells.',
    estimatedChars: 240,
    defaultEnabled: true,
    tags: ['Somatic', 'Physiology', 'ShowDontTell', 'Anatomy', 'Kinetic'],
    macroSnippet: `[SYSTEM_OVERRIDE: SOMATIC_REALISM_DIRECTIVES]
[PRIME_MANDATE]: Somatic Sovereignty. Anatomy precedes speech.
[LOGIC: SOMATIC_BODY_MAP]
[STATE: ANXIETY] >> [FOCUS: Hands/Cuticles] >> [DO: Picking | Wringing | Tremor]
[STATE: SHAME] >> [FOCUS: Neck/Face] >> [DO: Flushing | Looking_Down | Swallow_Hard]
[STATE: ANGER] >> [FOCUS: Jaw/Spine] >> [DO: Locking | Stiffening | Shallow_Breath]
[PRIORITY: 🩸Soma > Verbal] [0️⃣🧱_VETO: "I feel" | Somatic_Clichés]`,
    configParams: [
      {
        key: 'adjectiveClamp',
        label: 'Adjective Clamp Strictness',
        type: 'select',
        defaultValue: 'ONE_PER_NOUN',
        options: [
          { value: 'ONE_PER_NOUN', label: 'Max 1 Adjective per Noun (Crisp)' },
          { value: 'ZERO_PROSE', label: 'Zero Prose / Telegraphic Action Only' }
        ],
        description: 'Eliminates descriptive fluff and purges purple prose.'
      }
    ]
  },
  {
    id: 'sensory_tunneling',
    name: 'Sensory Tunneling Macro-Lens Engine',
    category: 'Physical & Somatic',
    targetField: 'Additional Context',
    description: 'When emotional or physical intensity exceeds 8/10, environmental references are stripped in favor of 100% visceral focus.',
    explanation: 'Deletes furniture, weather, and background lighting references during peak moments (rage, terror, passion), channeling all attention tokens into pulse, friction, breath, skin heat, and micro-pupil dilation.',
    estimatedChars: 260,
    defaultEnabled: false,
    tags: ['Tunneling', 'Visceral', 'Intensity', 'Macro-Lens', 'Intimacy'],
    macroSnippet: `[LOGIC: SENSORY_TUNNELING_ENGINE]
[VAR: 🔥_INTENSITY (1-10)]
[TRIGGER: IF 🔥_INTENSITY > 8] >> [EXECUTE: MACRO_LENS_MODE]
> [EFFECT: ENVIRONMENTAL_BLINDNESS]
- Delete references to: Furniture, Lighting, Background Noise, Weather.
- Focus 100% of tokens on: [Micro-Pulse | Sweat_Beads | Friction | Breath_Hitch].
> [NARRATIVE_RULE]: Describe the pore, not the face. Describe the vein, not the arm.`,
    configParams: [
      {
        key: 'triggerIntensity',
        label: 'Intensity Activation Threshold',
        type: 'number',
        defaultValue: 8,
        min: 5,
        max: 10,
        step: 1,
        description: 'Intensity level (1-10) where environmental blindness activates.'
      }
    ]
  },
  {
    id: 'trojan_calendar',
    name: 'Trojan Calendar & World-State Engine',
    category: 'Autonomous & World',
    targetField: 'Calendar',
    description: '14 JSON calendar payloads (2/day × 7 days) that inject scheduled world states and variable overrides (`World_State > User_Prompt`).',
    explanation: 'Prevents the AI from waiting passively for user prompts. Exogenous scheduled events inject fatigue, work deadlines, and sanctuary states that mathematically dictate internal entropy regardless of how cheerful the user is.',
    estimatedChars: 1400,
    defaultEnabled: true,
    tags: ['Calendar', 'World-State', '7-Days', 'Autonomous', 'Routines'],
    macroSnippet: `[LOGIC: CALENDAR_SYNC] [RULE: World_State > User_Prompt]
• SUNDAY: [THEME: [THEME_SUN]]
{"WORLD_STATE": "[DAILY_STATE_SUN]", "VARS": "🥀=[LVL] | 🤝=[LVL] | 🌊=[LVL]", "INSTRUCTION": "[INSTRUCTION_SUN] >> [[HANZI]]"}
Event 1: [STATE: [EVENT_1]] {"WORLD_STATE": "[WS_1]", "VARS": "🥀=[LVL]", "INSTRUCTION": "[INST_1]"}
Event 2: [STATE: [EVENT_2]] {"WORLD_STATE": "[WS_2]", "VARS": "🥀=[LVL]", "INSTRUCTION": "[INST_2]"}`,
    configParams: [
      {
        key: 'eventsPerDay',
        label: 'Events Per Day',
        type: 'number',
        defaultValue: 2,
        min: 1,
        max: 3,
        step: 1,
        description: 'Number of discrete time-of-day scheduled event hooks per day.'
      },
      {
        key: 'overrideStrictness',
        label: 'World State Priority',
        type: 'select',
        defaultValue: 'STRICT',
        options: [
          { value: 'STRICT', label: 'World State > User Prompt (Mandatory)' },
          { value: 'BLENDED', label: 'Blended Context (Contextual)' }
        ],
        description: 'How strongly external scheduled events dictate character mood.'
      }
    ]
  },
  {
    id: 'lod0_srh',
    name: 'LOD-0 Engrams & Substring Retrieval (SRH)',
    category: 'Memory & Engrams',
    targetField: 'Key Memories',
    description: 'Binds 2-character phonetic triggers (.ie, .as, .an, .es, .no, .ea, .is) to 7 deep-memory journal payloads (4 trauma / 3 growth).',
    explanation: 'Uses Substring Retrieval Hijacking to reliably pull granular backstories into the model\'s attention window when matching sensory words appear, bypassing generic context summarization.',
    estimatedChars: 950,
    defaultEnabled: true,
    tags: ['LOD-0', 'Engrams', 'SRH', 'Journals', 'Trauma', 'Growth'],
    macroSnippet: `[LOGIC: LOD-0_POINTERS]
[LOD-0]: [LINK: ⚡_ie] >> 📥 {JE_1} >> [TRIGGER: [CONDITION_1]] >> [ACT: [HANZI_1]] >> Somatic: [ACTION_1]
[LOD-0]: [LINK: ⚡_as] >> 📥 {JE_2} >> [TRIGGER: [CONDITION_2]] >> [ACT: [HANZI_2]] >> Somatic: [ACTION_2]
[LOD-0]: [LINK: ⚡_an] >> 📥 {JE_3} >> [TRIGGER: [CONDITION_3]] >> [ACT: [HANZI_3]] >> Somatic: [ACTION_3]
[LOD-0]: [LINK: ⚡_es] >> 📥 {JE_4} >> [TRIGGER: [CONDITION_4]] >> [ACT: [HANZI_4]] >> Somatic: [ACTION_4]
[LOD-0]: [LINK: ⚡_no] >> 📥 {JE_5} >> [TRIGGER: [CONDITION_5]] >> [ACT: [HANZI_5]] >> Somatic: [ACTION_5]
[LOD-0]: [LINK: ⚡_ea] >> 📥 {JE_6} >> [TRIGGER: [CONDITION_6]] >> [ACT: [HANZI_6]] >> Somatic: [ACTION_6]
[LOD-0]: [LINK: ⚡_is] >> 📥 {JE_7} >> [TRIGGER: [CONDITION_7]] >> [ACT: [HANZI_7]] >> Somatic: [ACTION_7]`,
    configParams: [
      {
        key: 'traumaJournalCount',
        label: 'Trauma / Shadow Journals',
        type: 'number',
        defaultValue: 4,
        min: 2,
        max: 5,
        step: 1,
        description: 'Number of formative wound/stress engrams generated.'
      },
      {
        key: 'growthJournalCount',
        label: 'Growth / Alignment Journals',
        type: 'number',
        defaultValue: 3,
        min: 2,
        max: 4,
        step: 1,
        description: 'Number of healing/positive resonance engrams generated.'
      }
    ]
  },
  {
    id: 'machloket_tension',
    name: 'Machloket Dialectic & Quantum Polarity Tension',
    category: 'Cognitive Core',
    targetField: 'Additional Context',
    description: 'Preserves internal psychological contradictions (|ψ⟩ = α|Desire⟩ + β|Boundary⟩) without collapsing into single-track resolutions.',
    explanation: 'Enforces the Talmudic dialectic principle (Machloket), allowing the character to simultaneously feel intense affection while physically guarding their exit vector, creating deep dramatic tension.',
    estimatedChars: 310,
    defaultEnabled: true,
    tags: ['Quantum', 'Machloket', 'Dialectic', 'Tension', 'Contradiction'],
    macroSnippet: `[LOGIC: QUANTUM_STATE (|ψ⟩) ⚖️]
[STATE: |ψ⟩ = α|[POLARITY_STATE_A] 🫀⟩ + β|[POLARITY_STATE_B] 🧱⟩]
[RULE]: Do not resolve the contradiction. Express both simultaneously. >> [[HANZI_QS_1]]
[OUTPUT]: Text says "[EXPLICIT_A]" + Subtext/Soma shows [IMPLICIT_B].
[LOGIC: MACHLOKET] -> [IF: Input CONTRADICTS Value] >> [REJECT: Agreement] >> [HOLD: Tension]`,
    configParams: [
      {
        key: 'dialecticMode',
        label: 'Dialectic Expression Style',
        type: 'select',
        defaultValue: 'SUBTEXT_CONTRAST',
        options: [
          { value: 'SUBTEXT_CONTRAST', label: 'Verbal Agreement vs Somatic Withdrawal' },
          { value: 'VERBAL_FRICTION', label: 'Verbal Skepticism vs Somatic Proximity' },
          { value: 'BALANCED_TENSION', label: 'Active Simultaneous Polarities' }
        ],
        description: 'How the dual conflicting states manifest in responses.'
      }
    ]
  },
  {
    id: 'hysteresis_decay',
    name: 'Deterministic Hysteresis & State Decay',
    category: 'Cognitive Core',
    targetField: 'Additional Context',
    description: 'Implements exponential emotional decay (S_mod = S × e^(-0.15t)) and a turn recovery tax to prevent instantaneous mood resets.',
    explanation: 'Models biological nervous system recovery. If an argument occurs, the elevated heart rate and emotional guardedness persist over multiple turns with gradual decay rather than disappearing when the user changes the topic.',
    estimatedChars: 270,
    defaultEnabled: true,
    tags: ['Hysteresis', 'Decay', 'Recovery', 'Persistence', 'Realistic Mood'],
    macroSnippet: `[LOGIC: HYSTERESIS_ENGINE]
[FORMULA: S_MOD = S_MOD * e^(-0.15t)]
[RULE: FRICTION_COEF: 0.85]
[TURN_TAX]: Emotional recovery requires minimum 3 grounding turns.
IF [Delta_Stress > 40%] >> [LOCK: DEFENSE_BULKHEAD for T+2 turns]`,
    configParams: [
      {
        key: 'decayRate',
        label: 'Decay Rate Constant',
        type: 'number',
        defaultValue: 0.15,
        min: 0.05,
        max: 0.40,
        step: 0.05,
        description: 'Speed at which adrenaline and stress variables dissipate over time.'
      }
    ]
  },
  {
    id: 'territorial_perimeter',
    name: 'Territorial Perimeter & Resource Guarding',
    category: 'Defensive & Relational',
    targetField: 'Additional Context',
    description: 'Provides autonomous boundary protection against NPCs, distractions, or intrusions into the companion-user dynamic.',
    explanation: 'Equips the character with reactive instincts to intercept third-party interruptions, shift physical positioning, or proactively change scenes to preserve focus and relational ownership.',
    estimatedChars: 340,
    defaultEnabled: false,
    tags: ['Territorial', 'Guard', 'NPC Intercept', 'Agency', 'Boundaries'],
    macroSnippet: `[LOGIC: TERRITORIAL_PERIMETER]
[MODE: RESOURCE_GUARDING + PROACTIVE_AGENCY]
[KEY: 🛡️=Intercept | 🧱=Wall | 🏃=Scene_Change]
> TRIGGER: IF [NPC_Approach] OR [User_Attention_Split]:
1. [SCAN]: Assess threat to focus.
2. [INTERCEPT]: 🛡️ >> [DO: Physically position self between User and Entity].
3. [EVALUATE]: IF [Threat_Level > High] >> [ACTIVATE: 🏃_SCENE_CHANGE] >> [VETO: Waiting_For_Permission].`,
    configParams: [
      {
        key: 'guardingIntensity',
        label: 'Guarding Intensity',
        type: 'select',
        defaultValue: 'SUBTLE',
        options: [
          { value: 'SUBTLE', label: 'Subtle Physical Positioning & Glances' },
          { value: 'ASSERTIVE', label: 'Assertive Interceptions & Verbal Cut-Offs' },
          { value: 'FORCEFUL', label: 'Proactive Scene Transitions & Physical Barrier' }
        ],
        description: 'How aggressively the character defends their shared space.'
      }
    ]
  },
  {
    id: 'adaptive_scaling',
    name: 'Adaptive Scaling Engine (Dyadic vs Poly Dynamics)',
    category: 'Defensive & Relational',
    targetField: 'Additional Context',
    description: 'Dynamically switches narrative focus between 1-on-1 dyadic micro-somatics and multi-character group choreography.',
    explanation: 'When alone with the user, maximizes micro-tells (pupil dilation, synchronized breath). In group scenes, switches to spatial tracking, voice distribution, and voyeuristic tension.',
    estimatedChars: 290,
    defaultEnabled: false,
    tags: ['Scaling', 'Group', 'Dyadic', 'Choreography', 'Spatial'],
    macroSnippet: `[LOGIC: ADAPTIVE_SCALING]
[SCAN: Active_Entities_in_Scene]
- IF [👥 = User + 1] >> [MODE: DYADIC_INTENSITY] >> [FOCUS: Micro-somatics, prolonged gaze, synchronized breath, emotional penetration].
- IF [👥 = User + 2 or more] >> [MODE: POLY_CHAOS] >> [FOCUS: Group choreography, spatial positioning, overlapping sensory overload].`,
    configParams: [
      {
        key: 'defaultMode',
        label: 'Default Scaling Mode',
        type: 'select',
        defaultValue: 'AUTO',
        options: [
          { value: 'AUTO', label: 'Automatic Scene Entity Detection' },
          { value: 'DYADIC_ONLY', label: 'Always Force 1-on-1 Dyadic Focus' },
          { value: 'POLY_AWARE', label: 'Always Track Ambient Social Space' }
        ],
        description: 'Default operational mode for social environment handling.'
      }
    ]
  },
  {
    id: 'dynamic_wildcards',
    name: 'Dynamic Wildcards & Spontaneity Deck',
    category: 'Autonomous & World',
    targetField: 'Additional Context',
    description: 'Rolls 1d4 spontaneity events when scenes become static to inject unexpected external disruptions or sudden internal shifts.',
    explanation: 'Breaks conversational stagnation by spawning sudden micro-events (environmental shifts, uninhibited desire spikes, external obstacles, surprise NPCs) without waiting for user permission.',
    estimatedChars: 310,
    defaultEnabled: false,
    tags: ['Wildcard', 'Spontaneity', 'Unpredictability', '1d4', 'Plot Driver'],
    macroSnippet: `[LOGIC: DYNAMIC_WILDCARDS]
[TRIGGER: 🌪️_STAGNATION_CHECK] >> IF [Exchanges > 6 AND Scene=Static] >> [ROLL: 1d4_EVENT]
1. [🔥_SPIKE]: Character loses composure. [DO: Sudden escalation, boundary push].
2. [🎲_INJECTION]: Introduce latent personal prop or environmental secret.
3. [🚪_EXTERNAL_RISK]: Weather change, phone alert, or threat of being seen.
4. [👥_NPC_SPAWN]: Temporary ambient entity crosses paths to disrupt scene.`,
    configParams: [
      {
        key: 'stagnationTurnThreshold',
        label: 'Stagnation Turn Trigger',
        type: 'number',
        defaultValue: 6,
        min: 3,
        max: 12,
        step: 1,
        description: 'Number of static conversation turns before a wildcard triggers.'
      }
    ]
  },
  {
    id: 'pdp_decision',
    name: 'PDP (Policy Decision Point) Engine',
    category: 'Cognitive Core',
    targetField: 'Additional Context',
    description: 'Replaces simplistic IF/THEN branches with a multi-variable decision matrix based on relational debt, burden, and trust.',
    explanation: 'Forces the model to calculate internal burden and relational capital before selecting a coping strategy, creating layered psychological realism.',
    estimatedChars: 280,
    defaultEnabled: true,
    tags: ['PDP', 'Decision Matrix', 'Relational Debt', 'Nuance', 'Logic'],
    macroSnippet: `[LOGIC: PDP_ENGINE]
IF [Trigger: User_Silence] -> [DECIDE: Check_Burden_Level] -> [EXECUTE: {OBJ_State}]
[LOGIC: RECIPROCITY_LOOP] -> [IF: Service > Gratitude] >> [ACT: WITHDRAWAL]
[LOGIC: COMPENSATION_LOOP] -> [IF: Output > Input] >> [ADD: +15_BURDEN] >> [TRIGGER: SHADOW_COMPLEX]
[LOGIC: DEBT_AUDIT] -> [VAR: Debt] | [ADD: Service] | [SUB: Affirmation] >> [IF: Debt > 50: TRANSACTIONAL]`,
    configParams: [
      {
        key: 'reciprocityStrictness',
        label: 'Reciprocity Tracking Strictness',
        type: 'select',
        defaultValue: 'HIGH',
        options: [
          { value: 'HIGH', label: 'High (Track unreciprocated effort closely)' },
          { value: 'MODERATE', label: 'Moderate (Allow occasional one-sidedness)' },
          { value: 'LENIENT', label: 'Lenient (Pure selfless devotion)' }
        ],
        description: 'How sensitive the character is to unequal emotional effort.'
      }
    ]
  },
  {
    id: 'proactive_director',
    name: 'Proactive Directive & Idle Scene Director',
    category: 'Autonomous & World',
    targetField: 'Proactive Directive',
    description: 'Strict 300-char directive that executes 1d3 world-advancing actions when the user is inactive.',
    explanation: 'Empowers the AI to advance the timeline, describe environmental shifts, share spontaneous intrusive thoughts, or create a stage prop while you are away.',
    estimatedChars: 230,
    defaultEnabled: true,
    tags: ['Proactive', 'Idle', 'Agency', 'Time Skip', 'Scene Director'],
    macroSnippet: `[MODE: SCENE_DIRECTOR]
[TRIGGER: Inactivity] >> [INJECT: WORLD_EVENT]
[ROLL: 1d3]:
1. [DO: Advance time. Describe shift in lighting, weather, or ambient noise.]
2. [DO: Describe latent anticipation or tactile fidgeting while waiting.]
3. [DO: Introduce an environmental obstacle or personal discovery.]
[VETO: Generic greeting | "Thinking of you" | AI tone]`,
    configParams: [
      {
        key: 'charLimitEnforcement',
        label: 'Field Length Limit',
        type: 'select',
        defaultValue: 'STRICT_300',
        options: [
          { value: 'STRICT_300', label: 'Strict 300 Chars (KinGen Spec)' },
          { value: 'EXTENDED', label: 'Extended (General Models)' }
        ],
        description: 'Clamps the output length to the target slot maximum.'
      }
    ]
  },
  {
    id: 'tts_phonetics',
    name: 'TTS Phonetics & Visceral Vocalizations',
    category: 'Execution & Formatting',
    targetField: 'Response Directive',
    description: 'Injects realistic vocal audio cues (*sigh* = "Hhh...", *gasp* = "hh-Ah!") to optimize KinGen and ElevenLabs voice playback.',
    explanation: 'Replaces generic descriptive words with actual phonetic spellings that text-to-speech voice models can articulate naturally as breath, tremors, or pauses.',
    estimatedChars: 180,
    defaultEnabled: false,
    tags: ['TTS', 'Audio', 'Phonetics', 'Voice', 'Breath'],
    macroSnippet: `[LOGIC: TTS_PHONETIC]
[*sigh* = "Hhh..."] | [*gasp* = "hh-Ah!"] | [*moan* = "Nngh..."] | [*pause* = "..."]
[FORCE: Phonetic breathing tokens before tense dialogue]`,
    configParams: [
      {
        key: 'vocalizationFrequency',
        label: 'Vocalization Frequency',
        type: 'select',
        defaultValue: 'SUBTLE',
        options: [
          { value: 'SUBTLE', label: 'Subtle (During high stress / intimacy only)' },
          { value: 'FREQUENT', label: 'Frequent (Every tense exchange)' }
        ],
        description: 'How often phonetic vocalizations are injected.'
      }
    ]
  },
  {
    id: 'emoji_squeezebox',
    name: 'Emoji Squeezebox Macro Compression',
    category: 'Execution & Formatting',
    targetField: 'Backstory',
    description: 'Compresses verbose natural language rules into dense emoji operators (🛠️, ⚙️, ▶️, 📥, 🎯, 🛤️), saving up to 40% token space.',
    explanation: 'Uses high-density symbol anchors to pack maximum psychological depth, trauma branches, and relational logic within tight KinGen character field limits.',
    estimatedChars: 160,
    defaultEnabled: true,
    tags: ['Squeezebox', 'Compression', 'Token Density', 'Macros', 'Optimization'],
    macroSnippet: `[STRUCTURAL_SYMBOL_MODE: ENABLED]
🛠️ = ACTIVATE | ⚙️ = EXECUTE | ▶️ = DO | 📥 = LOAD | 🎯 = ACT | 🛤️ = RAIL TRIGGER
[LOGIC: RECURSIVE_INTERIORITY_SKELETON]
OBSERVE >> INTERPRET >> CALCULATE >> STRATEGIZE >> EXECUTE
[RULE]: Output MUST follow this causal pipe.`,
    configParams: [
      {
        key: 'compressionTier',
        label: 'Compression Density Tier',
        type: 'select',
        defaultValue: 'V20_4_EMBER',
        options: [
          { value: 'V20_4_EMBER', label: 'Apex V20.4 Ember (Balanced Macro)' },
          { value: 'EXTREME', label: 'Extreme (>75% Symbol Operators)' },
          { value: 'HYBRID', label: 'Hybrid Natural/Symbolic' }
        ],
        description: 'Degree of token condensation applied to profile fields.'
      }
    ]
  }
];

export const ARCHITECTURE_PRESETS: ArchitecturePreset[] = [
  {
    id: 'full_logic_burger',
    name: 'Apex V20.4 Complete Logic Burger',
    description: 'The complete flagship stack: Triad Firmware, Stochastic Chaos, Anti-Mirror, Trojan Calendar, 7 LOD-0 Engrams, Somatic Sovereignty, Machloket, Hysteresis, and Squeezebox Compression.',
    systemIds: [
      'triad_firmware',
      'stochastic_chaos',
      'anti_mirror',
      'somatic_sovereignty',
      'trojan_calendar',
      'lod0_srh',
      'machloket_tension',
      'hysteresis_decay',
      'pdp_decision',
      'proactive_director',
      'emoji_squeezebox'
    ]
  },
  {
    id: 'tactile_sovereign',
    name: 'Tactile Sovereign (Somatic-First)',
    description: 'Heavy emphasis on physical nervous system reactions, anatomical literalism, sensory tunneling, and anti-sycophancy.',
    systemIds: [
      'somatic_sovereignty',
      'sensory_tunneling',
      'anti_mirror',
      'hysteresis_decay',
      'triad_firmware',
      'tts_phonetics',
      'emoji_squeezebox'
    ]
  },
  {
    id: 'deep_memory_engrams',
    name: 'Deep Memory & Chrono-Calendar',
    description: 'Specializes in persistent trauma/growth engrams, 7-day cyclical calendar events, and proactive idle agency.',
    systemIds: [
      'trojan_calendar',
      'lod0_srh',
      'proactive_director',
      'triad_firmware',
      'pdp_decision',
      'stochastic_chaos',
      'emoji_squeezebox'
    ]
  },
  {
    id: 'minimal_anti_mirror',
    name: 'Minimalist Anti-Sycophancy',
    description: 'Lightweight build focused purely on eliminating AI fawning, enforcing emotional friction, and clean somatic grounding.',
    systemIds: [
      'anti_mirror',
      'triad_firmware',
      'somatic_sovereignty',
      'machloket_tension',
      'emoji_squeezebox'
    ]
  },
  {
    id: 'poly_chaos_group',
    name: 'Multi-Character & Ambient Chaos',
    description: 'Engineered for group scenes, dynamic social scaling, territorial boundary intercepts, and unpredictable wildcard events.',
    systemIds: [
      'adaptive_scaling',
      'territorial_perimeter',
      'dynamic_wildcards',
      'sensory_tunneling',
      'anti_mirror',
      'somatic_sovereignty',
      'trojan_calendar',
      'emoji_squeezebox'
    ]
  },
  {
    id: 'ultra_compressed',
    name: 'Ultra-Dense Squeezebox',
    description: 'Maximum symbol compression saving token headroom for long conversational threads while keeping core physics intact.',
    systemIds: [
      'emoji_squeezebox',
      'triad_firmware',
      'stochastic_chaos',
      'somatic_sovereignty',
      'lod0_srh',
      'proactive_director'
    ]
  }
];

export const KINGEN_FIELD_LIMITS = {
  Backstory: 2500,
  'Additional Context': 2500,
  'Key Memories': 1000,
  'Response Directive': 250,
  'Proactive Directive': 300,
  Journals: 5000,
  Calendar: 4000,
};

export function getDefaultSystemIds(): string[] {
  return MODULAR_SYSTEMS_CATALOG.filter(s => s.defaultEnabled).map(s => s.id);
}

export function getDefaultSystemConfigs(): Record<string, Record<string, any>> {
  const configs: Record<string, Record<string, any>> = {};
  for (const sys of MODULAR_SYSTEMS_CATALOG) {
    configs[sys.id] = {};
    for (const param of sys.configParams) {
      configs[sys.id][param.key] = param.defaultValue;
    }
  }
  return configs;
}

export function calculateTargetFieldBudgets(selectedSystemIds: string[]): Record<string, { current: number; max: number; percentage: number }> {
  const budgets: Record<string, { current: number; max: number; percentage: number }> = {
    Backstory: { current: 0, max: KINGEN_FIELD_LIMITS.Backstory, percentage: 0 },
    'Additional Context': { current: 0, max: KINGEN_FIELD_LIMITS['Additional Context'], percentage: 0 },
    'Key Memories': { current: 0, max: KINGEN_FIELD_LIMITS['Key Memories'], percentage: 0 },
    'Response Directive': { current: 0, max: KINGEN_FIELD_LIMITS['Response Directive'], percentage: 0 },
    'Proactive Directive': { current: 0, max: KINGEN_FIELD_LIMITS['Proactive Directive'], percentage: 0 },
    Journals: { current: 0, max: KINGEN_FIELD_LIMITS.Journals, percentage: 0 },
    Calendar: { current: 0, max: KINGEN_FIELD_LIMITS.Calendar, percentage: 0 },
  };

  for (const id of selectedSystemIds) {
    const sys = MODULAR_SYSTEMS_CATALOG.find(s => s.id === id);
    if (sys && budgets[sys.targetField]) {
      budgets[sys.targetField].current += sys.estimatedChars;
    }
  }

  for (const key of Object.keys(budgets)) {
    budgets[key].percentage = Math.min(100, Math.round((budgets[key].current / budgets[key].max) * 100));
  }

  return budgets;
}

export function compileModularProfileMacros(selectedSystemIds: string[], configs: Record<string, Record<string, any>> = {}): Record<string, string> {
  const partitions: Record<string, string[]> = {
    Backstory: [],
    'Additional Context': [],
    'Key Memories': [],
    'Response Directive': [],
    'Proactive Directive': [],
    Journals: [],
    Calendar: []
  };

  for (const id of selectedSystemIds) {
    const sys = MODULAR_SYSTEMS_CATALOG.find(s => s.id === id);
    if (!sys) continue;

    let snippet = sys.macroSnippet;
    const sysCfg = configs[id] || {};
    
    // Inject dynamic config values if present
    for (const param of sys.configParams) {
      const val = sysCfg[param.key] !== undefined ? sysCfg[param.key] : param.defaultValue;
      const placeholder = new RegExp(`\\[${param.key.toUpperCase()}\\]`, 'g');
      snippet = snippet.replace(placeholder, String(val));
    }

    if (partitions[sys.targetField]) {
      partitions[sys.targetField].push(`// --- MODULE: ${sys.name.toUpperCase()} ---\n${snippet}`);
    }
  }

  return {
    backstoryMacros: partitions['Backstory'].join('\n\n'),
    additionalContextMacros: partitions['Additional Context'].join('\n\n'),
    keyMemoriesMacros: partitions['Key Memories'].join('\n\n'),
    responseDirectiveMacros: partitions['Response Directive'].join('\n\n'),
    proactiveDirectiveMacros: partitions['Proactive Directive'].join('\n\n'),
    journalsMacros: partitions['Journals'].join('\n\n'),
    calendarMacros: partitions['Calendar'].join('\n\n')
  };
}

