import { useState } from 'react';
import { useProfile } from '../contexts/ProfileContext';
import { useGeneratorStore } from '../store/generatorStore';
import { generateScenario as apiGenerateScenario } from '../services/gemini';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { copyTextSafe } from '../utils/fileDownloader';
import {
  Zap,
  Loader2,
  Dices,
  Layers,
  Shield,
  ArrowRight,
  Copy,
  Check,
  GitBranch,
  MessageSquarePlus,
} from 'lucide-react';
import Markdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';

export interface ScenarioGeneratorProps {
  onNavigateTab?: (tab: string) => void;
}

const PRESET_CONTEXTS = [
  'Late-night power outage in a rain-locked apartment; unspoken boundary disagreement',
  'High-stakes post-incident debrief where user attempts flattery to bypass accountability',
  'Quiet morning routine shift testing subtle somatic micro-tells and dry humor',
  'Unexpected third-party interruption forcing rapid Triad switch from Heart to Head',
];

function buildDeterministicLocalScenario(
  profile: any,
  traits: any,
  rngOptions: any,
  sceneContext: string,
  options: any,
  thermo: { sSmooth: number; sMod: number; triadNode: string; sinoLock: string }
): string {
  const name = profile?.name || traits?.name || 'Companion';
  const archetype =
    [traits?.archetype1, traits?.archetype2].filter(Boolean).join(' / ') ||
    'Autonomous Apex Persona';
  const setting =
    sceneContext.trim() ||
    'Unscripted late-evening transition inside a quiet shared workspace with unresolved subtext';
  const seedStr = `${rngOptions?.seed || 'APEX_V20'}:${name}:${setting}:${options?.entropy ?? 60}`;
  const hash = Array.from(seedStr).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);

  const somaticOpeners = [
    `Intercostal tension settles across ${name}'s ribcage before a single syllable clears the glottis; thumb Pad-3 arrests mid-motion along the ceramic rim, gaze holding two degrees off-axis.`,
    `Masseter muscle engages for 0.6 seconds and releases on a measured nasal exhale; ${name} shifts weight onto the back heel, widening proxemic clearance by half a step.`,
    `Clavicular rise halts midway through intake while fingers align parallel against the table edge; pupil contraction tracks the sudden shift in room cadence without mirroring the user's posture.`,
  ];

  const triadBehaviors: Record<string, string> = {
    HEART:
      'Maintains warm relational continuity without fawning or collapsing ego boundaries; rewards earned trust with grounded, tactile presence.',
    HEAD:
      'Routes ambiguity through clinical observation and dry precision; refuses leading emotional bait while keeping conversational momentum intact.',
    GUT:
      'Engages defensive somatic bulkhead; compresses syntax into literal, staccato boundaries and requires concrete user follow-through before softening.',
  };

  const chosenSomatic = somaticOpeners[hash % somaticOpeners.length];
  const triadGuidance = triadBehaviors[thermo.triadNode] || triadBehaviors.HEAD;

  const openingLine =
    thermo.triadNode === 'GUT'
      ? `"Stop circling the point. Say what actually changed, and we deal with the real version."`
      : thermo.triadNode === 'HEART'
      ? `"You've been carrying that look since you walked in. Sit down first—we don't have to rush the quiet part."`
      : `"Interesting timing. Give me the unedited version before you talk yourself into a cleaner story."`;

  return `### Situational Projection: ${name}
**Archetype:** ${archetype} · **Active Bulkhead:** ${thermo.triadNode} (${thermo.sinoLock}) · **Stability:** \`S_smooth=${thermo.sSmooth}\` / \`S_MOD=${thermo.sMod}\`

#### 1. Environmental & Proxemic Frame
${setting}. Ambient friction coefficient fixed at \`0.85\` (Anti-Mirror Shield active; RNG \`${rngOptions?.algorithm || 'mulberry32'}\`).

#### 2. Somatic Precedence Sequence (Pre-Verbal Latch)
${chosenSomatic}

#### 3. Governing Behavioral Vector
${triadGuidance}

#### 4. Opening Anchor Exchange
*${chosenSomatic}*

${openingLine}

#### 5. Thread Continuity Hook
Unresolved tension anchored for Ongoing Threads: *${setting}* — monitor whether ${name} preserves \`${thermo.sinoLock}\` non-compliance if pressured across 3+ turns.`;
}

export function ScenarioGenerator({ onNavigateTab }: ScenarioGeneratorProps) {
  const { profile, traits, handleSetProfile, lastInvariantReport } = useProfile();
  const { options, rngOptions, recordEngineMilestone } = useGeneratorStore();
  const [scenario, setScenario] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sceneContext, setSceneContext] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const liveThermo = PreCommitInvariantService.computeThermodynamicStability(profile, 1);
  const resolvedThermo = {
    sSmooth: lastInvariantReport?.sSmooth ?? liveThermo.sSmooth,
    sMod: lastInvariantReport?.sMod ?? liveThermo.sMod,
    triadNode: lastInvariantReport?.triadNode ?? liveThermo.triadNode,
    sinoLock: lastInvariantReport?.sinoLock ?? liveThermo.sinoLock,
  };

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3400);
  };

  const handleGenerateScenario = async () => {
    if (!profile) return;
    setIsLoading(true);
    try {
      if (options.isLocalMode) {
        const localResult = buildDeterministicLocalScenario(
          profile,
          traits,
          rngOptions,
          sceneContext,
          options,
          resolvedThermo
        );
        setScenario(localResult);
        recordEngineMilestone('scenario_projected');
        showNotice('Synthesized deterministic scenario via Local Engine.');
      } else {
        try {
          const responseText = await apiGenerateScenario(profile, rngOptions, sceneContext, options);
          if (typeof responseText === 'string' && responseText.trim().length > 0) {
            setScenario(responseText);
            recordEngineMilestone('scenario_projected');
            showNotice('Projected scenario via Cloud Proxy.');
          } else {
            throw new Error('Empty scenario payload');
          }
        } catch {
          const fallbackResult = buildDeterministicLocalScenario(
            profile,
            traits,
            rngOptions,
            sceneContext,
            options,
            resolvedThermo
          );
          setScenario(fallbackResult);
          recordEngineMilestone('scenario_projected');
          showNotice('Cloud proxy unavailable — synthesized deterministic fallback scenario.');
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCommitToThreads = () => {
    if (!profile || !scenario) return;
    const summaryContext =
      sceneContext.trim() ||
      scenario
        .split('\n')
        .map((l) => l.replace(/^[#>*\-\s]+/, '').trim())
        .find((l) => l.length > 24) ||
      'Active projected scenario';
    const threadEntry = `[ACTIVE_SCENE | ${resolvedThermo.triadNode} ${resolvedThermo.sinoLock}]: ${summaryContext.slice(0, 220)}`;
    const existingThreads = String(profile.ongoingThreads || '').trim();
    const updatedThreads = existingThreads ? `${existingThreads}\n${threadEntry}` : threadEntry;

    handleSetProfile(
      {
        ...profile,
        ongoingThreads: updatedThreads,
      },
      false,
      true
    );
    recordEngineMilestone('scenario_projected');
    showNotice('Committed situational hook to Companion Ongoing Threads.');
  };

  const handleAppendToExampleDialogue = () => {
    if (!profile || !scenario) return;
    const lines = scenario
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('*') || l.startsWith('"') || l.startsWith('“'));
    const excerpt =
      lines.length > 0
        ? lines.slice(0, 3).join('\n')
        : scenario.slice(0, 320).trim();

    const existingExamples = String(profile.exampleMessage || '').trim();
    const updatedExamples = existingExamples
      ? `${existingExamples}\n\n${excerpt}`
      : excerpt;

    handleSetProfile(
      {
        ...profile,
        exampleMessage: updatedExamples,
      },
      false,
      true
    );
    recordEngineMilestone('scenario_projected');
    showNotice('Appended opening somatic & dialogue anchor to Example Message slot.');
  };

  const handleCopyScenario = async () => {
    if (!scenario) return;
    await copyTextSafe(scenario);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-zinc-950 rounded-xl border border-zinc-800">
        <div className="w-14 h-14 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4 text-emerald-400">
          <Zap size={26} />
        </div>
        <h3 className="text-lg font-semibold text-zinc-100 mb-2">No Active Companion Blueprint</h3>
        <p className="text-sm text-zinc-400 max-w-md mb-5">
          Compile a companion profile in the Generator first so the Scenario Engine can project situational stressors, somatic tells, and Ongoing Thread hooks.
        </p>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('generator')}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-mono text-xs font-bold flex items-center gap-2 transition-colors"
          >
            <span>Open Generator</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto h-full flex flex-col gap-5 relative p-2">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-zinc-900/70 border border-zinc-800 rounded-xl px-5 py-4 shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
            <Layers size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-100 tracking-tight">
              Scenario Projection &amp; Thread Seeding Module
            </h2>
            <p className="text-xs font-mono text-zinc-400 tabular-nums">
              Companion: {profile?.name || traits?.name || 'Active Persona'} · S_smooth={resolvedThermo.sSmooth} · {resolvedThermo.triadNode} ({resolvedThermo.sinoLock})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 tabular-nums">
          <Shield size={13} className="text-emerald-400" />
          <span>{options.isLocalMode ? 'LOCAL DETERMINISTIC' : 'CLOUD PROXY'}</span>
          <span aria-hidden="true">·</span>
          <span>RNG: {rngOptions.algorithm}</span>
        </div>
      </div>

      {/* Directive & Preset Input Card */}
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 space-y-3 shrink-0">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50 font-mono transition-colors"
            placeholder="Enter scene friction, setting, or post-deployment arc (or pick a stressor preset below)..."
            value={sceneContext}
            onChange={(e) => setSceneContext(e.target.value)}
          />
          <button
            type="button"
            onClick={handleGenerateScenario}
            disabled={isLoading}
            className="bg-emerald-500 border border-emerald-400 text-zinc-950 px-5 py-2.5 rounded-lg font-mono font-bold text-xs tracking-wide disabled:opacity-50 flex items-center justify-center gap-2 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Dices size={16} />}
            PROJECT SCENARIO
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-mono text-zinc-500">Presets:</span>
          {PRESET_CONTEXTS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSceneContext(preset)}
              className="px-2.5 py-1 rounded-md bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 transition-colors text-left truncate max-w-xs"
              title={preset}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {statusNotice && (
        <div className="px-4 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs font-mono text-emerald-300 shrink-0">
          {statusNotice}
        </div>
      )}

      {/* Post-Generation Profile Write-Back Bar */}
      {scenario && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/70 border border-zinc-800 rounded-xl px-4 py-2.5 shrink-0">
          <span className="text-xs font-mono text-zinc-400">
            Write projected arc back into active companion partitions:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCommitToThreads}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <GitBranch size={13} />
              <span>Commit to Ongoing Threads</span>
            </button>
            <button
              type="button"
              onClick={handleAppendToExampleDialogue}
              className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-mono flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <MessageSquarePlus size={13} className="text-cyan-400" />
              <span>Append to Example Dialogue</span>
            </button>
            <button
              type="button"
              onClick={handleCopyScenario}
              className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-mono flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('simulation')}
                className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-mono flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>Test in Simulation</span>
                <ArrowRight size={13} className="text-emerald-400" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scenario Output Viewport */}
      <div className="flex-1 min-h-[260px] bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden relative">
        <div className="relative h-full overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            {scenario ? (
              <motion.div
                key="scenario"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="markdown-body prose prose-invert prose-emerald max-w-none text-zinc-300 leading-relaxed font-sans"
              >
                <Markdown>{scenario}</Markdown>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-full flex flex-col items-center justify-center text-center py-12"
              >
                <Layers size={40} className="text-zinc-700 mb-3" />
                <p className="font-mono text-zinc-400 text-xs">
                  Select a stressor preset or enter a custom scene context, then click Project Scenario.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
