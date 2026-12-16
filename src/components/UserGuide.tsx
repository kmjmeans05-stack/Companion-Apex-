import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Search,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Cpu,
  Sliders,
  Dna,
  Activity,
  Layers,
  Dices,
  Database,
  GitCompare,
  MessageSquare,
  Compass,
  Zap,
} from 'lucide-react';
import { copyTextSafe } from '../utils/fileDownloader';

export interface UserGuideProps {
  onNavigateTab?: (tab: string) => void;
}

type LifecycleStage =
  | 'ALL'
  | 'SYNTHESIS'
  | 'GOVERNORS'
  | 'EVOLUTION_SIM'
  | 'DEPLOYMENT';

interface EngineModuleSpec {
  id: string;
  index: string;
  title: string;
  tabId: string;
  nodeCode: string;
  stage: Exclude<LifecycleStage, 'ALL'>;
  stageLabel: string;
  targetPartitions: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  architecturalRole: string;
  postCreationWorkflow: string;
  mathAndMechanics: string;
  formulaSnippet: string;
  platformPortability: string;
}

const LIFECYCLE_STAGES: Array<{
  id: Exclude<LifecycleStage, 'ALL'>;
  number: string;
  title: string;
  summary: string;
}> = [
  {
    id: 'SYNTHESIS',
    number: '01',
    title: 'Synthesis & Deterministic RNG',
    summary:
      'Compile initial trait vectors, seeded probability curves, and Logic Burger structural layers without prose bloat.',
  },
  {
    id: 'GOVERNORS',
    number: '02',
    title: 'Neuro-Symbolic & Sino-Lock Governors',
    summary:
      'Anchor ego boundaries against RLHF people-pleasing using dense Hanzi primitives, quantum duality poles, and Triad bulkheads.',
  },
  {
    id: 'EVOLUTION_SIM',
    number: '03',
    title: 'Post-Creation Evolution & Stress Testing',
    summary:
      'Spin traits through Haldane fixation, project new narrative arcs, and test multi-turn breakdown thresholds on a 2D D3 heatmap.',
  },
  {
    id: 'DEPLOYMENT',
    number: '04',
    title: 'Compaction, Versioning & Platform Export',
    summary:
      'Reverse-import live companion text, Squeezebox-prune partitions to exact character caps, audit diffs, and redeploy.',
  },
];

const MODULE_SPECS: EngineModuleSpec[] = [
  {
    id: 'generator',
    index: '01',
    title: 'Generator & Logic Burger Compiler',
    tabId: 'generator',
    nodeCode: 'GEN_FORGE_V20',
    stage: 'SYNTHESIS',
    stageLabel: 'Synthesis & RNG',
    targetPartitions: 'Backstory · Response Directive · Important Facts · Example Message',
    icon: Sliders,
    architecturalRole:
      'Primary compilation workbench. Instead of asking an LLM to improvise a loose biography, the Generator assembles a layered "Logic Burger" stack: immutable identity kernel at the base, dynamic somatic/behavioral triggers in the middle, and hard syntax/character-budget constraints at the top.',
    postCreationWorkflow:
      'Past initial creation, return here whenever a deployed companion needs a structural re-compile—for example, switching from V20.4 prose partitions to V3.0/Hybrid closed-loop mode, enabling Boundary Hardening after noticing fawning drift, or toggling Local Deterministic Mode for zero-API offline iteration.',
    mathAndMechanics:
      'Computes a live TraitGateManifest from Entropy (0–100%), Trust baseline, Somatic Priority, and Logic Burger Strictness. Compatibility floors (55 / 70 / 82) automatically exclude contradictory or sycophantic traits (such as martyr/chameleon mirroring) when Boundary Hardening is active.',
    formulaSnippet:
      'CompatibilityFloor = (strictness === "absolute") ? 82 : 70\nBaseVarianceNoise (ρ²) = 1.0 + (Entropy_norm * 0.70)',
    platformPortability:
      'Outputs partition-mapped character slots plus cryptographic attestation hashes ready for KinGen, SillyTavern, or custom API system prompts.',
  },
  {
    id: 'sino-locks',
    index: '02',
    title: 'Sino-Lock Specification & Calibration Matrix',
    tabId: 'sino-locks',
    nodeCode: 'SINO_LOCK_MATRIX',
    stage: 'GOVERNORS',
    stageLabel: 'Cognitive Governors',
    targetPartitions: 'Response Directive · Engine Trust & Quadratic Entropy',
    icon: Cpu,
    architecturalRole:
      'High-density semantic anchoring lexicon and Stochastic Governor Lab. English adjectives like "stoic" or "affectionate" quickly wash out under English RLHF helpfulness priors. Single CJK semantic-radical primitives pack multi-layered tension into 1–2 tokens that resist polite flattening.',
    postCreationWorkflow:
      'When an active companion on your target platform starts over-apologizing, mirroring user mood, or losing subtext after 30+ turns: open Stochastic Lab to test how their Trust vs. squared Stress (VAR_3²) behaves, click "Apply Calibration to Engine", then pick a Master 7 or Radical Cluster glyph and click "Bind Lock" to inject the `[SINO_LOCK: ...]` directive straight into their Response Directive.',
    mathAndMechanics:
      'Evaluates quantum duality superposition `|ψ⟩ = α|Pole_A⟩ + β|Pole_B⟩` so opposing instincts remain simultaneously active rather than collapsing into clichés. Stress (`VAR_3`) is squared in the denominator, modeling non-linear trauma/stress sensitivity across Optimal (S ≥ 0.78), Anxious (0.35 ≤ S < 0.78), and Shadow Bulkhead (S < 0.35) regimes.',
    formulaSnippet:
      'S_index = (Trust * Validation * Closeness) / (Entropy² + Abandonment² + 0.01)\n|ψ⟩ = α|DualityPole_A⟩ + β|DualityPole_B⟩',
    platformPortability:
      'Response Directives on external platforms typically cap at 150–250 characters; a bound Sino-Lock directive delivers somatic sequence + duality tension in minimal character budget.',
  },
  {
    id: 'al-matrix',
    index: '03',
    title: 'Apex-Logic (A-L) Triad Flow Matrix',
    tabId: 'al-matrix',
    nodeCode: 'AL_FLOW_COMPILER',
    stage: 'GOVERNORS',
    stageLabel: 'Cognitive Governors',
    targetPartitions: 'Triad Bulkheads · Runtime State Tag · JSON Flow Trace',
    icon: Activity,
    architecturalRole:
      'Neuro-symbolic control plane mapping continuous thermodynamic stability (`S_raw → S_smooth → S_MOD`) into three discrete behavioral bulkheads: HEART (`融/Róng`, optimal relational flow), HEAD (`守/Shou`, clinical/observational audit), and GUT (`裂/Liè`, defensive boundary lockdown).',
    postCreationWorkflow:
      'Use after initial creation to audit why a profile switches states too easily or fails pre-flight verification gates (Entropy bounds, Hanzi vector coverage, Thermodynamic floor, and Somatic-First priority). Developers building custom API wrappers can export the full JSON Flow Trace (`Export Trace`) to mirror the exact switchboard constants in their own backend.',
    mathAndMechanics:
      'Applies a steep sigmoid gate (`k = 8.0` centered at `0.50`) to raw stochastic stability, followed by exponential hysteresis decay when normalized entropy exceeds `0.65`. Native TypeScript resolves the final state tag so the LLM never computes floating-point math in prose.',
    formulaSnippet:
      'S_raw = (Trust * Valence) / (Entropy² + Avoidance + Dynamic_Friction)\nS_smooth = 1 / (1 + exp(-8.0 * (S_raw - 0.50)))\nS_MOD = (Entropy > 0.65) ? S_smooth * exp(-0.035 * t) : S_smooth',
    platformPortability:
      'Provides copyable State Override Tokens (`RESET_ENTROPY`, `FORCE_HEART`, `FORCE_HEAD`) and deterministic `[S_smooth | STATE | LOCK]` tags for external middleware.',
  },
  {
    id: 'numeric-rng',
    index: '04',
    title: 'Numeric RNG & Universal Rule Skeleton',
    tabId: 'numeric-rng',
    nodeCode: 'NUMERIC_RNG_MATRIX',
    stage: 'SYNTHESIS',
    stageLabel: 'Synthesis & RNG',
    targetPartitions: 'Seeded Trait Rolls · Conditional Rule Evaluation · Batch Variants',
    icon: Dices,
    architecturalRole:
      'Deterministic pseudo-random number engine (`mulberry32`, `xoshiro128**`) layered underneath a declarative rule and template skeleton. Guarantees that identical seeds, distribution curves, and conditional logic rules reproduce the exact same character roll across machines.',
    postCreationWorkflow:
      'Past creation of a single companion, developers use this module to spin reproducible NPC variants, test custom `IF/THEN` weighting rules, or generate controlled A/B companion forks where 80% of the seed remains locked while specific anomaly slots mutate.',
    mathAndMechanics:
      'Supports uniform, normal (Box-Muller), and sigmoid-weighted (`k`, `S`) probability distributions with optional Rare Anomaly Penalty damping so legendary traits do not overcrowd finite prompt budgets.',
    formulaSnippet:
      'P_sigmoid(x) = 1 / (1 + exp(-k * (x - S_center)))\nSeed_u32 = mulberry32(hash(seedString))',
    platformPortability:
      'Rule skeletons and seeded rolls feed directly into the Generator, Scenario Engine, and Simulation RNG Audit Pane.',
  },
  {
    id: 'scenarios',
    index: '05',
    title: 'Scenario Projection & Thread Seeding Module',
    tabId: 'scenarios',
    nodeCode: 'SCENARIO_ENGINE',
    stage: 'EVOLUTION_SIM',
    stageLabel: 'Evolution & Stress Testing',
    targetPartitions: 'Ongoing Threads · Example Message',
    icon: Layers,
    architecturalRole:
      'Situational stressor and narrative continuity projector. Synthesizes concrete environmental frames, pre-verbal anatomical micro-tells, and opening dialogue anchored to the companion’s current `S_smooth` stability and active Triad bulkhead—in either Cloud Proxy or offline Local Deterministic mode.',
    postCreationWorkflow:
      'Companions on external platforms become stale when their `Ongoing Threads` or `Example Message` slots stay frozen at Day 1. Project a new life event or conflict arc here, click "Commit to Ongoing Threads" or "Append to Example Dialogue", and re-export the updated partition to keep long-running companions evolving naturally.',
    mathAndMechanics:
      'Enforces Somatic Precedence (minimum pre-verbal physical biomarkers computed prior to spoken dialogue) and maintains a `0.85` friction baseline so high-tension prompts do not collapse into instant compliance.',
    formulaSnippet:
      '[ACTIVE_SCENE | TRIAD SINO_LOCK]: <Situational Hook> -> profile.ongoingThreads',
    platformPortability:
      'Directly populates the Ongoing Threads / Key Memories and Example Dialogue fields used by KinGen and card-based companion frontends.',
  },
  {
    id: 'centrifuge',
    index: '06',
    title: 'Trait Centrifuge (Haldane Fixation Engine)',
    tabId: 'centrifuge',
    nodeCode: 'TRAIT_CENTRIFUGE',
    stage: 'EVOLUTION_SIM',
    stageLabel: 'Evolution & Stress Testing',
    targetPartitions: 'Companion Trait Array · Important Facts ([FIXATED_PHENOTYPES])',
    icon: Dna,
    architecturalRole:
      'Population-genetics filter for prompt engineering. Over-stuffed profiles with 12+ equal-weight adjectives confuse LLM attention heads. The Centrifuge separates traits into two chambers: an Active Phenotype Matrix (dominant, expressed) and a Recessive Drift Buffer (latent traits competing to break through).',
    postCreationWorkflow:
      'When an existing companion feels muddled or unfocused, click "Seed from Companion", adjust Physical vs. Psychological directive weights and Variance Noise (`ρ²`), then click "Run Centrifuge Cycle" 2–4 times. Weak filler traits degrade out while high-advantage phenotypes fixate. Click "Sync Fixated to Companion" to write the distilled trait set back into the profile.',
    mathAndMechanics:
      'Applies Haldane’s fixation probability approximation `π(s) ≈ 2s / ρ²` for initial chamber sorting and Vox Day’s channel saturation ceiling `F_max = (tDiv * divergence) / (gLen * genFraction)` to trigger automatic pruning before state bloat occurs.',
    formulaSnippet:
      'π(s) ≈ (2 * s_advantage) / (ρ²)\nF_max = (t_Div * divergence) / (g_Len * G_f)',
    platformPortability:
      'Embeds `[FIXATED_PHENOTYPES: ...]` into Important Facts and prunes low-signal trait tokens before Squeezebox compression.',
  },
  {
    id: 'profile',
    index: '07',
    title: 'Compiled Profile & Direct Export Dock',
    tabId: 'profile',
    nodeCode: 'COMPILE_VIEWER',
    stage: 'DEPLOYMENT',
    stageLabel: 'Deployment & Sync',
    targetPartitions: 'All Platform Slots · Lossless Reverse Compiler · Calendar Sync',
    icon: Database,
    architecturalRole:
      'Partition budget inspector, Squeezebox lossless compressor, 7-day Calendar-to-Threads synchronizer, and Reverse Compiler. Tracks live character counts against Standard, Plus, and Max platform tier ceilings.',
    postCreationWorkflow:
      'This is your bidirectional bridge with the target platform. Paste an existing companion’s raw Markdown or JSON from KinGen into "Reverse Import" to reconstruct its slots and Hanzi anchors inside Apex Forge; tune it across the engine; run "Squeezebox Auto-Prune All" if any partition overflows; sync today’s schedule into Ongoing Threads; and export clean `.MD`, `.JSON`, or per-slot clipboard text.',
    mathAndMechanics:
      'Squeezebox compaction strips redundant filler conjunctions, normalizes whitespace, and compacts structural delimiters while preserving `[SINO_LOCK]` and `[LOGIC]` anchors intact.',
    formulaSnippet:
      'SlotStatus = (chars > max) ? OVERFLOW : (chars >= 0.88 * max) ? APPROACHING : OPTIMAL',
    platformPortability:
      '1:1 slot mapping for Backstory, Important Facts / Key Memories, Ongoing Threads, Response Directive, Example Message, and 7-Day Calendar.',
  },
  {
    id: 'simulation',
    index: '08',
    title: 'Interactive Biotronic Simulation & D3 Stress Heatmap',
    tabId: 'simulation',
    nodeCode: 'BIOTRONIC_SIM',
    stage: 'EVOLUTION_SIM',
    stageLabel: 'Evolution & Stress Testing',
    targetPartitions: '60fps Biometric Pulse · 2D D3 KDE Heatmap · 90-Turn Ablation',
    icon: Compass,
    architecturalRole:
      'Closed-loop stress tunnel and biometric telemetry sandbox. Pairs live multi-turn roleplay/adversarial probing with a 60fps `requestAnimationFrame` somatic pulse monitor, a 2D D3 Kernel Density Estimation (KDE) Stress Heatmap with +3/+6/+9-turn trajectory lookahead, and a 90-turn V3 ablation benchmark.',
    postCreationWorkflow:
      'Before pushing a modified prompt live—or when reproducing a conversation collapse reported on your platform—run adversarial flattery, hostility, or ambiguity turns here. Watch where the trajectory crosses the red Breakdown Threshold curve (`Hysteresis ≤ 34%` or `Entropy ≥ 76%`), test Sensory Anchor interventions, and export 3x HiDPI PNG or vector SVG biometric reports.',
    mathAndMechanics:
      'Extrapolates trailing 5-turn velocity vectors `(ΔEntropy, ΔHysteresis, ΔStress, ΔTrust)` with `0.86^(step-1)` geometric damping across a 2D D3 contour density surface (`σ` bandwidth 20/30/42).',
    formulaSnippet:
      'BreakdownRisk = 0.42*(1 - Hysteresis) + 0.34*Entropy + 0.24*Stress\nIsBreakdown = (Hysteresis <= 34%) || (Entropy >= 76%) || (S_smooth < 0.35)',
    platformPortability:
      'Validates multi-turn stability before deployment and exports offline `.SVG` / `3x .PNG` simulation artifacts for GitHub documentation or team review.',
  },
  {
    id: 'saved',
    index: '09',
    title: 'Saved Profiles, Hive Archive & Time-Machine Diff',
    tabId: 'saved',
    nodeCode: 'MEM_HIVE_ARCHIVE',
    stage: 'DEPLOYMENT',
    stageLabel: 'Deployment & Sync',
    targetPartitions: '10-Slot Rollback Ring Buffer · CRC32 Evolution Ledger',
    icon: GitCompare,
    architecturalRole:
      'Versioned blueprint repository and causal rollback console. Every profile commit computes a canonical hash and pushes a snapshot into a bounded 10-slot Time-Machine ring buffer alongside an immutable CRC32 evolution chain.',
    postCreationWorkflow:
      'Iterative prompt tuning frequently introduces regressions—fixing a directive might accidentally flatten dialogue warmth. Use Saved Profiles and the Time-Machine Diff inspector to compare character-count deltas and field-level diffs side-by-side before reverting to a verified canonical hash.',
    mathAndMechanics:
      'Triggers automatic recovery snapshots whenever single-commit `|ΔEntropy| > 0.20` or when a mutation drops the companion into the `GUT` bulkhead.',
    formulaSnippet:
      'AutoRecoveryTrigger = (|Entropy_t - Entropy_{t-1}| > 0.20) || (TriadNode === "GUT")',
    platformPortability:
      'Supports full JSON bundle import/export with cryptographic hash and invariant verification on re-ingestion.',
  },
  {
    id: 'workspace-sync',
    index: '10',
    title: 'Workspace Logic Bridge',
    tabId: 'workspace-sync',
    nodeCode: 'WORKSPACE_BRIDGE',
    stage: 'DEPLOYMENT',
    stageLabel: 'Deployment & Sync',
    targetPartitions: 'External Docs & Structured Manifests',
    icon: Zap,
    architecturalRole:
      'External workspace synchronization bridge for moving structured persona manifests, lore tables, and team review sheets between browser storage and external document workflows.',
    postCreationWorkflow:
      'Use when maintaining a roster of multiple companions across collaborative design docs or staging branches prior to packaging final releases.',
    mathAndMechanics:
      'Applies `SchemaAuditService.auditAndSanitize()` pre-commit validation before merging external payloads into Zustand/IndexedDB state.',
    formulaSnippet:
      'SanitizedState = SchemaAuditService.auditAndSanitize(ExternalPayload, APEX_HIVE_INDEX)',
    platformPortability:
      'Prevents malformed JSON imports or legacy schema versions from corrupting active companion state.',
  },
  {
    id: 'chatbot',
    index: '11',
    title: 'Architect Chat Sandbox',
    tabId: 'chatbot',
    nodeCode: 'LLM_ARCHITECT',
    stage: 'GOVERNORS',
    stageLabel: 'Cognitive Governors',
    targetPartitions: 'Direct Directive & Lore Co-Design',
    icon: MessageSquare,
    architecturalRole:
      'Context-aware co-architect terminal injected with the active companion’s live native TypeScript state tag (`[S_smooth | STATE | LOCK]`). Designed for surgical prompt refactoring rather than casual roleplay.',
    postCreationWorkflow:
      'Ask the Architect terminal to compress a bloated 3,000-character backstory down to 1,800 characters without losing specific Sino-Lock anchors, or to draft three alternative Response Directives tuned for high-friction Head-node dialogue.',
    mathAndMechanics:
      'Receives pre-resolved thermodynamic tags from React state so architectural suggestions align with the companion’s active stability regime.',
    formulaSnippet:
      'RuntimeHeader = `[S_smooth=${sSmooth} | STATE:${triadNode} | LOCK:${sinoLock}]`',
    platformPortability:
      'Refined snippets can be pasted directly into Profile Display partitions or Export Dock slots.',
  },
];

const TROUBLESHOOTING_MATRIX: Array<{
  symptom: string;
  rootCause: string;
  remediation: string;
  targetTab: string;
  buttonLabel: string;
}> = [
  {
    symptom: 'Companion turns overly agreeable, apologetic, or mirrors user mood after 20+ turns',
    rootCause: 'English RLHF helpfulness prior overriding soft prose personality adjectives',
    remediation:
      'Bind a Master 7 or Gut/Head Sino-Lock into Response Directive and enable Boundary Hardening.',
    targetTab: 'sino-locks',
    buttonLabel: 'Sino-Lock Matrix',
  },
  {
    symptom: 'Personality feels muddled or inconsistent across topics',
    rootCause: 'Too many equal-weight traits competing in finite attention budget',
    remediation:
      'Seed traits into Trait Centrifuge, run 3 Haldane fixation cycles, and sync fixated phenotypes back.',
    targetTab: 'centrifuge',
    buttonLabel: 'Trait Centrifuge',
  },
  {
    symptom: 'Target platform rejects paste due to character cap overflow',
    rootCause: 'Expanded lore or thread updates pushed Backstory / Facts past slot ceiling',
    remediation:
      'Run Squeezebox Auto-Prune All in Export Dock to losslessly compact syntax without dropping anchors.',
    targetTab: 'profile',
    buttonLabel: 'Export Dock',
  },
  {
    symptom: 'Companion dialogue feels static or stuck in Day-1 context',
    rootCause: 'Ongoing Threads and Example Dialogue have not evolved with the story',
    remediation:
      'Project a fresh stressor arc in Scenario Engine and commit directly to Ongoing Threads.',
    targetTab: 'scenarios',
    buttonLabel: 'Scenario Module',
  },
  {
    symptom: 'Unsure if a directive edit will cause emotional collapse under conflict',
    rootCause: 'Untested quadratic entropy sensitivity across consecutive high-stress turns',
    remediation:
      'Probe in Simulation and inspect the +6T D3 Stress Heatmap breakdown trajectory before deploying.',
    targetTab: 'simulation',
    buttonLabel: 'Simulation & Heatmap',
  },
];

export function UserGuide({ onNavigateTab }: UserGuideProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeStage, setActiveStage] = useState<LifecycleStage>('ALL');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => ({
    generator: true,
    'sino-locks': true,
    'al-matrix': true,
    centrifuge: true,
  }));
  const [copiedFormulaId, setCopiedFormulaId] = useState<string | null>(null);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MODULE_SPECS.filter((mod) => {
      if (activeStage !== 'ALL' && mod.stage !== activeStage) return false;
      if (!q) return true;
      return (
        mod.title.toLowerCase().includes(q) ||
        mod.nodeCode.toLowerCase().includes(q) ||
        mod.architecturalRole.toLowerCase().includes(q) ||
        mod.postCreationWorkflow.toLowerCase().includes(q) ||
        mod.mathAndMechanics.toLowerCase().includes(q) ||
        mod.targetPartitions.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeStage]);

  const allFilteredExpanded = useMemo(
    () => filteredModules.length > 0 && filteredModules.every((m) => Boolean(expandedIds[m.id])),
    [filteredModules, expandedIds]
  );

  const toggleCard = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleAll = () => {
    if (allFilteredExpanded) {
      const next = { ...expandedIds };
      filteredModules.forEach((m) => {
        next[m.id] = false;
      });
      setExpandedIds(next);
    } else {
      const next = { ...expandedIds };
      filteredModules.forEach((m) => {
        next[m.id] = true;
      });
      setExpandedIds(next);
    }
  };

  const handleCopyFormula = async (id: string, snippet: string) => {
    await copyTextSafe(snippet);
    setCopiedFormulaId(id);
    setTimeout(() => setCopiedFormulaId(null), 2000);
  };

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-8 text-zinc-100">
      {/* Header & Architectural Framing */}
      <div className="border-b border-zinc-800 pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <span>Apex Forge V20.4</span>
            <span aria-hidden="true">·</span>
            <span>Developer &amp; Systems Architect Reference</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">11 Engine Subsystems</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100 flex items-center gap-3">
            <BookOpen className="w-7 h-7 text-emerald-400 shrink-0" />
            <span>Profile Engine Architecture &amp; Post-Creation Lifecycle</span>
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Creating an initial character prompt is only Step 0. Once deployed to an external LLM host or companion platform, static prompts suffer from multi-turn RLHF sycophancy, trait dilution, and slot overflow. This reference documents how each subsystem operates mathematically and how developers use them <strong className="text-zinc-200 font-semibold">after initial creation</strong> to calibrate, stress-test, evolve, and redeploy a live companion.
          </p>
        </div>

        {onNavigateTab && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('generator')}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-mono text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>Open Generator</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('profile')}
              className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-mono text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Reverse-Import Companion
            </button>
          </div>
        )}
      </div>

      {/* 4-Stage Post-Creation Lifecycle Strip (Interactive Stage Filters) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-200">
            Closed-Loop Companion Maintenance Pipeline
          </h2>
          <span className="text-xs font-mono text-zinc-500">
            Select a lifecycle phase to filter subsystems
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {LIFECYCLE_STAGES.map((stage) => {
            const isSelected = activeStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveStage(isSelected ? 'ALL' : stage.id)}
                className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-emerald-950/30 border-emerald-500/50'
                    : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className={isSelected ? 'text-emerald-400 font-bold' : 'text-zinc-500'}>
                      {stage.number}. Phase
                    </span>
                    <span className="text-zinc-500">
                      {MODULE_SPECS.filter((m) => m.stage === stage.id).length} modules
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-100">{stage.title}</h3>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">{stage.summary}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-zinc-900/60 border border-zinc-800 rounded-xl p-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search modules, formulas, Sino-Lock, Haldane, sycophancy, overflow..."
            className="w-full pl-9 pr-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 font-mono placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: `All (${MODULE_SPECS.length})` },
              { id: 'SYNTHESIS', label: 'Synthesis & RNG' },
              { id: 'GOVERNORS', label: 'Cognitive Governors' },
              { id: 'EVOLUTION_SIM', label: 'Evolution & Stress' },
              { id: 'DEPLOYMENT', label: 'Deployment & Sync' },
            ] as Array<{ id: LifecycleStage; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveStage(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap shrink-0 ${
                activeStage === tab.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleToggleAll}
            className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono text-zinc-300 transition-colors whitespace-nowrap shrink-0 ml-auto md:ml-1"
          >
            {allFilteredExpanded ? 'Collapse Specs' : 'Expand All Specs'}
          </button>
        </div>
      </div>

      {/* Interactive Subsystem Reference Cards */}
      {filteredModules.length === 0 ? (
        <div className="p-10 text-center bg-zinc-900/40 border border-zinc-800 rounded-xl space-y-3">
          <p className="text-sm text-zinc-400 font-mono">
            No engine modules match "{searchQuery}" in the selected lifecycle stage.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveStage('ALL');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-mono text-emerald-300"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredModules.map((mod) => {
            const Icon = mod.icon;
            const isExpanded = Boolean(expandedIds[mod.id]);
            const isCopied = copiedFormulaId === mod.id;

            return (
              <article
                key={mod.id}
                className="bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700 rounded-xl p-6 transition-colors space-y-4"
              >
                {/* Card Top Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400 tabular-nums">
                      <span className="text-emerald-400 font-semibold">{mod.index}.</span>
                      <span>{mod.stageLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>Node: {mod.nodeCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-500">Targets: {mod.targetPartitions}</span>
                    </div>
                    <h3 className="text-lg font-bold text-zinc-100 flex items-center gap-2.5">
                      <Icon className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span>{mod.title}</span>
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleCard(mod.id)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono text-zinc-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <span>{isExpanded ? 'Hide Math & Specs' : 'View Math & Specs'}</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab(mod.tabId)}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <span>Open Module</span>
                        <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Core Summary & Post-Creation Workflow */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-zinc-800/80">
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-mono font-semibold text-zinc-300">
                      Architectural Function
                    </h4>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      {mod.architecturalRole}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="text-xs font-mono font-semibold text-emerald-400">
                      Post-Creation Companion Workflow (Past Initial Creation)
                    </h4>
                    <p className="text-sm text-zinc-300 leading-relaxed">
                      {mod.postCreationWorkflow}
                    </p>
                  </div>
                </div>

                {/* Expandable Technical & Mathematical Mechanics */}
                {isExpanded && (
                  <div className="pt-4 border-t border-zinc-800/80 grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 space-y-3">
                      <div>
                        <h4 className="text-xs font-mono font-semibold text-cyan-400 mb-1">
                          Governing State Math &amp; Execution Rules
                        </h4>
                        <p className="text-xs text-zinc-300 leading-relaxed">
                          {mod.mathAndMechanics}
                        </p>
                      </div>
                      <div>
                        <h4 className="text-xs font-mono font-semibold text-zinc-300 mb-1">
                          External Platform Portability
                        </h4>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          {mod.platformPortability}
                        </p>
                      </div>
                    </div>

                    <div className="lg:col-span-5 flex flex-col justify-between bg-zinc-950 border border-zinc-800 rounded-lg p-3.5 gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono text-zinc-500">
                          Reference Equation / Schema Directive
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyFormula(mod.id, mod.formulaSnippet)}
                          className="text-[11px] font-mono text-zinc-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
                        >
                          {isCopied ? (
                            <>
                              <Check size={12} className="text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="text-xs font-mono text-emerald-300 whitespace-pre-wrap break-words leading-relaxed tabular-nums">
                        {mod.formulaSnippet}
                      </pre>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Post-Deployment Diagnostic & Remediation Matrix */}
      <section className="space-y-3 pt-4 border-t border-zinc-800">
        <div>
          <h2 className="text-lg font-bold text-zinc-100">
            Post-Deployment Symptom &amp; Remediation Playbook
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Quick lookup table when a live companion begins drifting on its host platform.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-zinc-900/90 border-b border-zinc-800 font-mono text-zinc-400">
              <tr>
                <th className="p-3.5">Observed Platform Symptom</th>
                <th className="p-3.5">Architectural Root Cause</th>
                <th className="p-3.5">Engine Remediation Loop</th>
                <th className="p-3.5 text-right">Jump</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {TROUBLESHOOTING_MATRIX.map((row, idx) => (
                <tr key={idx} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="p-3.5 text-zinc-200 font-medium align-top max-w-xs">
                    {row.symptom}
                  </td>
                  <td className="p-3.5 text-zinc-400 align-top max-w-xs">{row.rootCause}</td>
                  <td className="p-3.5 text-zinc-300 align-top max-w-sm">{row.remediation}</td>
                  <td className="p-3.5 text-right align-top whitespace-nowrap">
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab(row.targetTab)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-emerald-500/15 border border-zinc-700 hover:border-emerald-500/40 text-zinc-200 hover:text-emerald-300 font-mono text-[11px] inline-flex items-center gap-1.5 transition-colors"
                      >
                        <span>{row.buttonLabel}</span>
                        <ArrowRight size={12} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
